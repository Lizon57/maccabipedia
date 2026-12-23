"""Store contract on the real `data/static/`; a Postgres param is added later."""

import hashlib
import itertools
import json
import re
import shutil
from collections.abc import Iterator
from pathlib import Path

import pytest

from maccabipedia.api import assemble
from maccabipedia.api.schemas import SEASON_SLUG_PATTERN, Boxscore, GameDetail, Score
from maccabipedia.api.store.base import Store
from maccabipedia.api.store.static import StaticStore
from maccabipedia.dataset.validate import CheckError
from maccabipedia.domain import shelf
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import Achievement, Competition, Game
from maccabipedia.domain.season_slug import season_slug
from maccabipedia.paths import repo_data_dir


@pytest.fixture(params=["static"])
def store(request: pytest.FixtureRequest) -> Store:
    if request.param == "static":
        return StaticStore.load(repo_data_dir())
    raise ValueError(f"unknown store param: {request.param!r}")


def test_data_version_is_the_manifest_hash(store: Store) -> None:
    manifest = repo_data_dir() / "static" / "manifest.json"
    assert store.data_version() == hashlib.sha256(manifest.read_bytes()).hexdigest()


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
        # `game_count` is every game; a season's record counts official games only (D82).
        pages = [store.season_games(summary.sport, s.season.slug) for s in seasons]
        assert summary.game_count == sum(len(p.games) for p in pages if p is not None)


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


def _refs(sport: Sport) -> assemble.Refs:
    """Only `competitions` is read by `season_record`."""
    path = repo_data_dir() / "static" / sport.value / "competitions.json"
    comps = [Competition.model_validate(raw) for raw in json.loads(path.read_text("utf-8"))]
    return assemble.Refs(seasons={}, teams={}, competitions={c.id: c for c in comps}, venues={})


def test_every_record_adds_up_and_equals_record_of_games(store: Store) -> None:
    root = repo_data_dir() / "static"
    for sport in Sport:
        for summary in store.seasons(sport):
            r = summary.record
            assert r.wins + r.draws + r.losses + r.no_result == r.games
            path = root / sport.value / "games" / f"{summary.season.slug}.json"
            # a season with a shown title and no games has no games file (whole wiki, T36)
            rows = [
                Game.model_validate_json(json.dumps(raw))
                for raw in (json.loads(path.read_text("utf-8")) if path.exists() else [])
            ]
            assert assemble.season_record(rows, sport, _refs(sport)) == r
            page = store.season_games(sport, summary.season.slug)
            assert page is not None
            assert page.record == r
            official = [g for g in page.games if g.competition.official]
            assert len(official) == r.games
            assert r.clean_sheets <= r.games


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
            (repo_data_dir() / "static" / "football" / "teams.json").read_text("utf-8")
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
    shutil.copytree(repo_data_dir() / "static", tmp_path / "static")
    yield tmp_path


def test_unknown_season_label_shape_stops_start_up(data_copy: Path) -> None:
    static = data_copy / "static"
    seasons = json.loads((static / "seasons.json").read_text("utf-8"))
    seasons.append({"id": 10_000_000, "label": "1976/1977", "start_year": 1976})
    changed = json.dumps(seasons, ensure_ascii=False).encode("utf-8")
    (static / "seasons.json").write_bytes(changed)
    manifest = json.loads((static / "manifest.json").read_text("utf-8"))
    manifest["row_counts"]["seasons.json"] += 1
    manifest["file_sha256"]["seasons.json"] = hashlib.sha256(changed).hexdigest()
    (static / "manifest.json").write_text(json.dumps(manifest), "utf-8")

    with pytest.raises(CheckError, match=r"1976/1977.*unknown shape"):
        StaticStore.load(data_copy)


def test_invalid_data_stops_start_up(data_copy: Path) -> None:
    (data_copy / "static" / "manifest.json").unlink()
    with pytest.raises(CheckError):
        StaticStore.load(data_copy)


def test_achievements_equal_season_shelf_of_the_rows(store: Store) -> None:
    """Official entries only, by rank, as `shelf.season_shelf` (a Postgres store must match)."""
    root = repo_data_dir() / "static"
    for sport in Sport:
        refs = _refs(sport)
        rows = [
            Achievement.model_validate(raw)
            for raw in json.loads((root / sport.value / "achievements.json").read_text("utf-8"))
        ]
        seasons = {
            s["id"]: season_slug(s["label"])
            for s in json.loads((root / "seasons.json").read_text("utf-8"))
        }
        for summary in store.seasons(sport):
            page = store.season_games(sport, summary.season.slug)
            assert page is not None
            mine = [r for r in rows if seasons[r.season_id] == summary.season.slug]
            expected = [
                assemble.achievement(r, refs) for r in shelf.season_shelf(mine, refs.competitions)
            ]
            assert page.achievements == expected
            assert all(a.competition.official for a in page.achievements)
            ranks = [refs.competitions[a.competition.id].shelf_rank for a in page.achievements]
            assert ranks == sorted(ranks)  # type: ignore[type-var]


def _box(store: Store, sport: Sport, page_id: int) -> Boxscore | None:
    return _by_wiki_page(store, sport, page_id).boxscore


def test_a_football_boxscore_has_lines_events_coaches_and_a_running_score(store: Store) -> None:
    box = _box(store, Sport.FOOTBALL, 27914)  # the derby, 3:2
    assert box is not None
    assert [s.side for s in box.sides] == ["maccabi", "opponent"]
    lines = [p.line for s in box.sides for p in s.players]
    assert len(lines) == len(set(lines))  # unique across both sides
    assert all(s.coach is not None for s in box.sides)
    goals = [e for e in box.events if e.event == "goal"]
    assert len(goals) == 5 and all(e.score_after is not None for e in goals)
    last = max(goals, key=lambda e: e.minute or 0).score_after
    assert last is not None and (last.maccabi, last.opponent) == (3, 2)
    assert box.extra_time is False and box.periods == []


def test_football_goals_without_a_minute_have_no_running_score(store: Store) -> None:
    box = _box(store, Sport.FOOTBALL, 15375)  # 1993/94, four goals, no minutes
    assert box is not None
    goals = [e for e in box.events if e.event == "goal"]
    assert len(goals) == 4 and all(e.minute is None and e.score_after is None for e in goals)


def test_extra_time_and_a_second_yellow_come_from_the_events(store: Store) -> None:
    box = _box(store, Sport.FOOTBALL, 8979)
    assert box is not None and box.extra_time is True
    assert "second_yellow" in {e.event for e in box.events}


def test_a_basketball_boxscore_has_periods_and_stat_lines(store: Store) -> None:
    box = _box(store, Sport.BASKETBALL, 55196)  # one overtime
    assert box is not None
    assert [(p.kind, p.number) for p in box.periods][-1] == ("overtime", 1)
    players = [p for s in box.sides for p in s.players]
    assert all(p.basketball is not None for p in players)
    assert sum(p.basketball.points or 0 for p in box.sides[0].players if p.basketball) == 107


def test_a_volleyball_boxscore_totals_the_sets(store: Store) -> None:
    box = _box(store, Sport.VOLLEYBALL, 37372)
    assert box is not None
    assert [s.total_points for s in box.sides] == [105, 100]
    assert [p.kind for p in box.periods] == ["set"] * 5


@pytest.mark.parametrize(("sport", "page"), [(Sport.BASKETBALL, 64608), (Sport.VOLLEYBALL, 47696)])
def test_an_awarded_game_has_no_boxscore(store: Store, sport: Sport, page: int) -> None:
    assert _box(store, sport, page) is None
