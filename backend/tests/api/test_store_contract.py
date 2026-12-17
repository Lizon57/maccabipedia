"""Store contract on the real `data/static/`; a Postgres param is added later."""

import itertools
import json
import re
import shutil
from collections.abc import Iterator
from pathlib import Path

import pytest

from maccabipedia.api import assemble
from maccabipedia.api.schemas import SEASON_SLUG_PATTERN, GameDetail, Score
from maccabipedia.api.store.base import Store
from maccabipedia.api.store.static import StaticStore
from maccabipedia.cli import default_data_dir
from maccabipedia.dataset.enums import Sport
from maccabipedia.dataset.models import Game
from maccabipedia.dataset.validate import CheckError


@pytest.fixture(params=["static"])
def store(request: pytest.FixtureRequest) -> Store:
    if request.param == "static":
        return StaticStore.load(default_data_dir())
    raise ValueError(f"unknown store param: {request.param!r}")


def _all_games(store: Store, sport: Sport) -> list[GameDetail]:
    """Every game of a sport as details, walking the whole sport via `next`."""
    ids = [
        g.id
        for s in store.seasons(sport)
        for g in (store.season_games(sport, s.season.slug) or pytest.fail("no games")).games
    ]
    details = [store.game(sport, i) for i in ids]
    return [d for d in details if d is not None]


def _by_wiki_page(store: Store, sport: Sport, page_id: int) -> GameDetail:
    for detail in _all_games(store, sport):
        if detail.wiki_page_id == page_id:
            return detail
    pytest.fail(f"wiki page {page_id} not found")


def test_sports_in_enum_order(store: Store) -> None:
    summaries = store.sports()
    assert [s.sport for s in summaries] == list(Sport)
    for summary in summaries:
        seasons = store.seasons(summary.sport)
        assert summary.season_count == len(seasons)
        assert summary.game_count == sum(s.record.games for s in seasons)


def test_basketball_1976_77_has_42_games(store: Store) -> None:
    page = store.season_games(Sport.BASKETBALL, "1976-77")
    assert page is not None
    assert page.season.label == "1976/77"
    assert page.record.games == 42
    assert len(page.games) == 42


def test_awarded_basketball_game(store: Store) -> None:
    game = _by_wiki_page(store, Sport.BASKETBALL, 64609)
    assert game.played_on.isoformat() == "1976-12-09"
    assert game.awarded == "win"
    assert game.score == Score(maccabi=2, opponent=1)
    assert game.played_score is None
    assert game.result == "win"


def test_football_cup_semi_final_penalties(store: Store) -> None:
    game = _by_wiki_page(store, Sport.FOOTBALL, 8979)
    assert game.played_on.isoformat() == "1994-05-17"
    assert game.score == Score(maccabi=3, opponent=3)
    assert game.penalties == "won"
    assert game.result == "win"


def test_radius_game(store: Store) -> None:
    game = _by_wiki_page(store, Sport.FOOTBALL, 28696)
    assert game.played_on.isoformat() == "2022-05-07"
    assert game.home_away == "radius"


def test_every_record_adds_up_and_equals_record_of_games(store: Store) -> None:
    root = default_data_dir() / "static"
    for sport in Sport:
        for summary in store.seasons(sport):
            r = summary.record
            assert r.wins + r.draws + r.losses + r.no_result == r.games
            path = root / sport.value / "games" / f"{summary.season.slug}.json"
            rows = [
                Game.model_validate_json(json.dumps(raw))
                for raw in json.loads(path.read_text("utf-8"))
            ]
            assert assemble.record(rows, sport) == r
            page = store.season_games(sport, summary.season.slug)
            assert page is not None
            assert page.record == r
            assert len(page.games) == r.games


def test_previous_next_are_inverse_and_follow_date_order(store: Store) -> None:
    for sport in Sport:
        games = _all_games(store, sport)
        if not games:
            continue
        keys = [(g.played_on, g.id) for g in games]
        assert keys == sorted(keys)
        assert games[0].previous is None
        assert games[-1].next is None
        for before, after in itertools.pairwise(games):
            assert before.next is not None
            assert after.previous is not None
            assert before.next.id == after.id
            assert after.previous.id == before.id


def test_games_of_other_sports_and_non_games_are_none(store: Store) -> None:
    basketball_id = _all_games(store, Sport.BASKETBALL)[0].id
    assert store.game(Sport.FOOTBALL, basketball_id) is None
    assert store.game(Sport.BASKETBALL, basketball_id) is not None
    team_ids = {
        t["id"]
        for t in json.loads(
            (default_data_dir() / "static" / "football" / "teams.json").read_text("utf-8")
        )
    }
    for team_id in team_ids:
        assert store.game(Sport.FOOTBALL, team_id) is None
    assert store.game(Sport.FOOTBALL, -1) is None


def test_seasons_ascending_with_valid_slugs(store: Store) -> None:
    for sport in Sport:
        seasons = store.seasons(sport)
        years = [s.season.start_year for s in seasons]
        assert years == sorted(years)
        for summary in seasons:
            assert re.fullmatch(SEASON_SLUG_PATTERN, summary.season.slug)
            assert store.season_games(sport, summary.season.slug) is not None


def test_unknown_or_malformed_season_is_none(store: Store) -> None:
    assert store.season_games(Sport.FOOTBALL, "1976") is None
    assert store.season_games(Sport.FOOTBALL, "2030-31") is None
    # basketball has 1976-77 and football too, but a season with no games of the sport is None
    absent = {s.season.slug for s in store.seasons(Sport.FOOTBALL)} - {
        s.season.slug for s in store.seasons(Sport.BASKETBALL)
    }
    for slug in absent:
        assert store.season_games(Sport.BASKETBALL, slug) is None


@pytest.fixture
def data_copy(tmp_path: Path) -> Iterator[Path]:
    shutil.copytree(default_data_dir() / "static", tmp_path / "static")
    yield tmp_path


def test_unknown_season_label_shape_stops_start_up(data_copy: Path) -> None:
    static = data_copy / "static"
    seasons = json.loads((static / "seasons.json").read_text("utf-8"))
    seasons.append({"id": 10_000_000, "label": "1976/1977", "start_year": 1976})
    (static / "seasons.json").write_text(json.dumps(seasons, ensure_ascii=False), "utf-8")
    manifest = json.loads((static / "manifest.json").read_text("utf-8"))
    manifest["row_counts"]["seasons.json"] += 1
    (static / "manifest.json").write_text(json.dumps(manifest), "utf-8")

    with pytest.raises(ValueError, match="1976/1977"):
        StaticStore.load(data_copy)


def test_invalid_data_stops_start_up(data_copy: Path) -> None:
    (data_copy / "static" / "manifest.json").unlink()
    with pytest.raises(CheckError):
        StaticStore.load(data_copy)
