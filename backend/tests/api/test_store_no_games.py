"""A season with a shown title and no games is served, empty (T36; D100)."""

from pathlib import Path

import pytest

from maccabipedia.api.store.static import StaticStore
from maccabipedia.dataset import build
from maccabipedia.domain.enums import Sport
from tests.dataset.helpers import copy_fixture
from tests.dataset.test_build import entry_row, replace_rows

SEASON = "2021-22"
ACHIEVEMENTS = "achievements/f_achievements/2021-22.json"
GAMES = "games/f_games/2021-22.json"


def _built(tmp_path: Path, competition: str) -> Path:
    """The fixture data with football 2021/22 turned into a season with one entry and no games."""
    data_dir = copy_fixture(tmp_path)
    replace_rows(data_dir, ACHIEVEMENTS, [entry_row("2021/22", competition, "גמר")])
    build.build(data_dir)  # the season has games here: its id is made
    replace_rows(data_dir, GAMES, [])
    build.run(data_dir)
    return data_dir


def test_a_season_with_a_shown_title_and_no_games_is_listed_and_served(tmp_path: Path) -> None:
    store = StaticStore.load(_built(tmp_path, "גביע הטוטו"))
    slugs = [summary.season.slug for summary in store.seasons(Sport.FOOTBALL)]
    assert SEASON in slugs
    assert slugs == sorted(slugs)  # the neighbours stay in order
    summary = next(s for s in store.seasons(Sport.FOOTBALL) if s.season.slug == SEASON)
    assert summary.record.games == 0
    assert (summary.record.wins, summary.record.scored, summary.record.clean_sheets) == (0, 0, 0)
    page = store.season_games(Sport.FOOTBALL, SEASON)
    assert page is not None
    assert page.games == []
    assert page.record == summary.record
    assert [a.competition.name for a in page.achievements] == ["גביע הטוטו"]
    assert (page.squad.players, page.squad.coaches) == ([], [])
    football = next(s for s in store.sports() if s.sport is Sport.FOOTBALL)
    assert football.season_count == len(store.seasons(Sport.FOOTBALL))


def test_a_season_with_only_an_unofficial_title_and_no_games_is_not_a_season(
    tmp_path: Path,
) -> None:
    store = StaticStore.load(_built(tmp_path, "גביע לייבו"))
    assert SEASON not in [s.season.slug for s in store.seasons(Sport.FOOTBALL)]
    assert store.season_games(Sport.FOOTBALL, SEASON) is None


@pytest.mark.parametrize("slug", ["1000-01", "2021-22"])
def test_a_season_with_no_games_and_no_title_is_none(tmp_path: Path, slug: str) -> None:
    data_dir = copy_fixture(tmp_path)
    replace_rows(data_dir, ACHIEVEMENTS, [])
    build.build(data_dir)
    replace_rows(data_dir, GAMES, [])
    build.run(data_dir)
    store = StaticStore.load(data_dir)
    assert store.season_games(Sport.FOOTBALL, slug) is None
