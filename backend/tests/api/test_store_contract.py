"""Store contract on the sample (``tests/sample.py``): the answers of any store.

The numbers are worked out by hand from the raw fixture rows and the sample's additions; the
committed ``data/`` is only read by ``tests/test_real_data.py``.
"""

import hashlib
import itertools
import json
import re
import shutil
from collections import defaultdict
from collections.abc import Callable
from dataclasses import replace
from pathlib import Path
from typing import Any

import pytest

from maccabipedia.api.pages import player as player_page
from maccabipedia.api.parts import assemble
from maccabipedia.api.parts.facts import Refs
from maccabipedia.api.schemas.common import SEASON_SLUG_PATTERN, Score
from maccabipedia.api.schemas.game import Boxscore, GameDetail
from maccabipedia.api.store.read_model import ReadModel
from maccabipedia.api.store.static import read_records
from maccabipedia.api.store.store import Store, load_store
from maccabipedia.dataset import validate
from maccabipedia.domain import appearances, shelf
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import Achievement, Competition, Game
from maccabipedia.domain.season_slug import season_slug
from maccabipedia.static_files import FORMAT_VERSION, CheckError
from maccabipedia.text.names import MACCABI_NAME
from tests.sample import SECOND_COACH


@pytest.fixture(params=["static"])
def store(request: pytest.FixtureRequest, sample_store: Store) -> Store:
    if request.param == "static":
        return sample_store
    raise ValueError(f"unknown store param: {request.param!r}")


@pytest.fixture
def root(sample: Path) -> Path:
    return sample / "static"


def test_data_version_is_the_manifest_hash(store: Store, root: Path) -> None:
    manifest = root / "manifest.json"
    assert store.data_version() == hashlib.sha256(manifest.read_bytes()).hexdigest()


def _all_games(store: Store, sport: Sport) -> list[GameDetail]:
    """Every game of a sport as details, walking the seasons in order."""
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


def test_the_sports_have_the_seasons_and_games_of_the_sample(store: Store) -> None:
    # Football: 1937/38 (a title, no games), 1947/48 (4), 1966/68 (titles, no games), 1976/77 (9),
    # 1993/94 (4), 2021/22 (4) = 21 games. Basketball: 1976/77 (8), 2011/12 (10: T32 ranked
    # season), 2025/26 (4) = 22.
    # Volleyball: 1972/73 (1), 1976/77 (7), 1985/86 (12), 2011/12 (4), 2022/23 (4) = 28.
    counts = {s.sport: (s.season_count, s.game_count) for s in store.sports()}
    assert counts == {
        Sport.FOOTBALL: (6, 21),
        Sport.BASKETBALL: (3, 22),
        Sport.VOLLEYBALL: (5, 28),
    }


def test_basketball_1976_77_has_eight_games_and_six_official(store: Store) -> None:
    page = store.season_games(Sport.BASKETBALL, "1976-77")
    assert page is not None
    assert page.season.label == "1976/77"
    # 52229, 64608, 58323, 9000011, 9000012, 52232, 64595, 64219; the two 9000011/2 are in the
    # unofficial `ליגה לאומית`, so the record counts 6.
    assert len(page.games) == 8
    assert page.record.games == 6


def test_awarded_basketball_game(store: Store) -> None:
    game = _by_wiki_page(store, Sport.BASKETBALL, 64608)
    assert game.played_on.isoformat() == "1976-12-16"
    assert game.awarded == "win"
    assert game.score == Score(maccabi=2, opponent=1)  # the raw row's 2:1 is the awarded score
    assert game.played_score is None
    assert game.result == "win"


def test_football_cup_game_won_on_penalties(store: Store) -> None:
    game = _by_wiki_page(store, Sport.FOOTBALL, 23940)  # the sample sets Penalties=1 (won)
    assert game.played_on.isoformat() == "2021-08-22"
    assert game.score == Score(maccabi=1, opponent=1)
    assert game.penalties == "won"
    assert game.result == "win"


def test_radius_game(store: Store) -> None:
    game = _by_wiki_page(store, Sport.FOOTBALL, 8963)  # the sample sets HomeAway=רדיוס
    assert game.played_on.isoformat() == "1994-02-19"
    assert game.home_away == "radius"


def _refs(root: Path, sport: Sport) -> Refs:
    """Only `competitions` is read by `official_record`."""
    path = root / sport.value / "competitions.json"
    comps = [Competition.model_validate(raw) for raw in json.loads(path.read_text("utf-8"))]
    return Refs(seasons={}, teams={}, competitions={c.id: c for c in comps}, venues={})


def test_every_record_adds_up_and_equals_record_of_games(store: Store, root: Path) -> None:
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
            assert assemble.official_record(rows, sport, _refs(root, sport)) == r
            page = store.season_games(sport, summary.season.slug)
            assert page is not None
            assert page.record == r
            official = [g for g in page.games if g.competition.official]
            assert len(official) == r.games
            assert r.clean_sheets <= r.games


def test_previous_next_are_inverse_and_follow_date_order(store: Store) -> None:
    for sport in Sport:
        games = _all_games(store, sport)
        keys = [(g.played_on, g.id) for g in games]
        assert keys == sorted(keys)
        assert games[0].previous is None
        assert games[-1].next is None
        for before, after in itertools.pairwise(games):
            assert before.next is not None
            assert after.previous is not None
            assert before.next.id == after.id
            assert after.previous.id == before.id


def test_games_of_other_sports_and_non_games_are_none(store: Store, root: Path) -> None:
    basketball_id = _all_games(store, Sport.BASKETBALL)[0].id
    assert store.game(Sport.FOOTBALL, basketball_id) is None
    assert store.game(Sport.BASKETBALL, basketball_id) is not None
    team_ids = {t["id"] for t in json.loads((root / "football" / "teams.json").read_text("utf-8"))}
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
    assert [s.season.slug for s in store.seasons(Sport.FOOTBALL)] == [
        "1937-38",
        "1947-48",
        "1966-68",
        "1976-77",
        "1993-94",
        "2021-22",
    ]


def test_unknown_or_malformed_season_is_none(store: Store) -> None:
    assert store.season_games(Sport.FOOTBALL, "1976") is None
    assert store.season_games(Sport.FOOTBALL, "2030-31") is None
    assert store.season_games(Sport.FOOTBALL, "1000-01") is None
    # a season with no games of the sport is None (football has 1993-94, basketball does not)
    absent = {s.season.slug for s in store.seasons(Sport.FOOTBALL)} - {
        s.season.slug for s in store.seasons(Sport.BASKETBALL)
    }
    assert absent == {"1937-38", "1947-48", "1966-68", "1993-94", "2021-22"}
    for slug in absent:
        assert store.season_games(Sport.BASKETBALL, slug) is None


def test_a_season_with_a_shown_title_and_no_games_is_listed_and_served(store: Store) -> None:
    """Football 1937/38: one official entry (`גביע המדינה`, a win) and no game (T36; D100)."""
    summary = next(s for s in store.seasons(Sport.FOOTBALL) if s.season.slug == "1937-38")
    assert summary.record.games == 0
    assert (summary.record.wins, summary.record.scored, summary.record.clean_sheets) == (0, 0, 0)
    page = store.season_games(Sport.FOOTBALL, "1937-38")
    assert page is not None
    assert page.games == []
    assert page.record == summary.record
    assert [a.competition.name for a in page.achievements] == ["גביע המדינה"]
    assert (page.squad.players, page.squad.coaches) == ([], [])


def test_a_season_with_only_an_unofficial_title_and_no_games_is_not_a_season(
    store: Store,
) -> None:
    """Football 1942/43: one entry in `גביע לייבו`, which is not official."""
    assert "1942-43" not in [s.season.slug for s in store.seasons(Sport.FOOTBALL)]
    assert store.season_games(Sport.FOOTBALL, "1942-43") is None


@pytest.fixture
def data_copy(root: Path, tmp_path: Path) -> Path:
    shutil.copytree(root, tmp_path / "static")
    return tmp_path


def _rewrite(data_copy: Path, relative: str, rows: list[dict[str, Any]]) -> None:
    """Replace one static file's rows and fix its manifest hash, so only the rows are bad."""
    static = data_copy / "static"
    changed = json.dumps(rows, ensure_ascii=False, indent=2).encode("utf-8")
    (static / relative).write_bytes(changed)
    manifest = json.loads((static / "manifest.json").read_text("utf-8"))
    manifest["file_sha256"][relative] = hashlib.sha256(changed).hexdigest()
    (static / "manifest.json").write_text(json.dumps(manifest), "utf-8")


GAMES_FILE = "football/games/1976-77.json"


def _start_problems(data_copy: Path) -> list[str]:
    with pytest.raises(CheckError) as caught:
        load_store(data_copy)
    return caught.value.problems


def test_start_up_without_a_build_says_so(tmp_path: Path) -> None:
    assert _start_problems(tmp_path) == [
        f"{tmp_path / 'static' / 'manifest.json'}: missing (run `mp-data build`)"
    ]


def test_start_up_refuses_a_hand_edited_missing_and_extra_file(data_copy: Path) -> None:
    static = data_copy / "static"
    venues = static / "venues.json"
    venues.write_bytes(venues.read_bytes() + b"\n")
    (static / "seasons.json").unlink()
    (static / "extra.json").write_text("[]\n", "utf-8")
    assert _start_problems(data_copy) == [
        "extra.json: file is not in manifest.json",
        "seasons.json: file is missing",
        "venues.json: sha256 differs from manifest.json",
    ]


def test_start_up_refuses_another_format_version(data_copy: Path) -> None:
    path = data_copy / "static" / "manifest.json"
    manifest = json.loads(path.read_text("utf-8"))
    manifest["format_version"] = 1
    path.write_text(json.dumps(manifest), "utf-8")
    assert _start_problems(data_copy) == [f"manifest.json: format_version is not {FORMAT_VERSION}"]


def _games(data_copy: Path) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = json.loads((data_copy / "static" / GAMES_FILE).read_text("utf-8"))
    return rows


@pytest.mark.parametrize(
    ("damage", "words"),
    [
        (lambda row: row.pop("won_title"), "won_title"),  # a file from before the field
        (lambda row: row.update(weekday=3), "weekday"),
        (lambda row: row.update(crowd="many"), "crowd"),
    ],
    ids=["missing", "added", "other type"],
)
def test_start_up_refuses_a_field_missing_added_or_of_another_type_with_the_hashes_right(
    data_copy: Path, damage: Callable[[dict[str, Any]], object], words: str
) -> None:
    rows = _games(data_copy)
    damage(rows[1])
    _rewrite(data_copy, GAMES_FILE, rows)
    [problem] = _start_problems(data_copy)
    assert problem.startswith(f"{GAMES_FILE}: 1 invalid value(s), the first at row 1")
    assert words in problem
    assert problem.endswith("(run `mp-data build`)")
    assert len(problem) < 400  # one line, not one per row


def test_start_up_names_a_file_that_is_cut_off(data_copy: Path) -> None:
    path = data_copy / "static" / GAMES_FILE
    cut = path.read_bytes()[:-20]
    path.write_bytes(cut)
    manifest_path = data_copy / "static" / "manifest.json"
    manifest = json.loads(manifest_path.read_text("utf-8"))
    manifest["file_sha256"][GAMES_FILE] = hashlib.sha256(cut).hexdigest()
    manifest_path.write_text(json.dumps(manifest), "utf-8")
    [problem] = _start_problems(data_copy)
    assert problem.startswith(f"{GAMES_FILE}: 1 invalid value(s), the first")


def test_start_up_does_not_run_the_row_rules(data_copy: Path) -> None:
    """Rows that break a rule with the hashes right start (only `mp-data check` tells, D112);
    that the start cannot run the check is `test_paths.py`: it imports no `dataset` module."""
    rows = _games(data_copy)
    rows.reverse()  # games no longer sorted by date and id
    _rewrite(data_copy, GAMES_FILE, rows)
    with pytest.raises(CheckError, match="not sorted by date and id"):
        validate.check(data_copy)

    store = load_store(data_copy)
    assert store.sports()


@pytest.mark.parametrize(
    "relative",
    [
        "seasons.json",
        "football/teams.json",
        "football/profiles.json",
        "basketball/season_staff.json",
    ],
)
def test_start_up_refuses_a_file_missing_from_disk_and_manifest(
    data_copy: Path, relative: str
) -> None:
    """An older build from before a table existed: no hash tells, so the read must."""
    static = data_copy / "static"
    (static / relative).unlink()
    manifest_path = static / "manifest.json"
    manifest = json.loads(manifest_path.read_text("utf-8"))
    del manifest["file_sha256"][relative]
    manifest_path.write_text(json.dumps(manifest), "utf-8")
    assert _start_problems(data_copy) == [f"{relative}: file is missing (run `mp-data build`)"]


def test_achievements_equal_season_shelf_of_the_rows(store: Store, root: Path) -> None:
    """Official entries only, by rank, as `shelf.season_shelf` (a Postgres store must match)."""
    for sport in Sport:
        refs = _refs(root, sport)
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
    box = _box(store, Sport.FOOTBALL, 8254)  # 4:2, every goal has a minute
    assert box is not None
    assert [s.side for s in box.sides] == ["maccabi", "opponent"]
    assert [s.team_name for s in box.sides] == ["מכבי תל אביב", "מכבי חיפה"]
    assert [s.coach.name if s.coach else None for s in box.sides] == [
        "יעקב גרונדמן",
        "שמעון שנהר",
    ]
    lines = [p.line for s in box.sides for p in s.players]
    assert len(lines) == len(set(lines))  # unique across both sides
    assert [p.person.name for p in box.sides[0].players] == ["שוער", "חלוץ", "לא ידוע"]
    goals = [e for e in box.events if e.event == "goal"]
    # In the wiki's order: Maccabi at 10, 20, 60, the opponent's own goal at 30 (it counts for
    # Maccabi), the opponent at 40 and 50. By minute 1:0, 2:0, 3:0 (own goal), 3:1, 3:2, 4:2.
    assert [e.minute for e in goals] == [10, 20, 60, 30, 40, 50]
    assert [(e.score_after.maccabi, e.score_after.opponent) for e in goals if e.score_after] == [
        (1, 0),
        (2, 0),
        (4, 2),
        (3, 0),
        (3, 1),
        (3, 2),
    ]
    own = goals[3]
    assert (own.how, own.side, own.counts_for) == ("own_goal", "opponent", "maccabi")
    assert box.extra_time is False and box.periods == []


def test_a_football_game_with_two_coaches_in_a_season_names_each_one(store: Store) -> None:
    page = store.season_games(Sport.FOOTBALL, "1993-94")
    assert page is not None
    assert [c.person.name for c in page.squad.coaches] == ["אברהם גרנט", SECOND_COACH]


def test_a_basketball_boxscore_has_periods_and_stat_lines(store: Store) -> None:
    box = _box(store, Sport.BASKETBALL, 55558)  # 105:103 after three overtimes
    assert box is not None
    assert [(p.kind, p.number) for p in box.periods] == [
        ("quarter", 1),
        ("quarter", 2),
        ("quarter", 3),
        ("quarter", 4),
        ("overtime", 1),
        ("overtime", 2),
        ("overtime", 3),
    ]
    players = [p for s in box.sides for p in s.players]
    assert all(p.basketball is not None for p in players)
    # Maccabi's one line has 20 points and the opponent's 5, but one Maccabi line is no record:
    # the game's points are unknown (T32), so every stat is null.
    assert all(p.basketball.points is None for p in players if p.basketball)
    assert [p.number for p in box.sides[0].players] == [0]


def test_a_volleyball_boxscore_totals_the_sets(store: Store) -> None:
    box = _box(store, Sport.VOLLEYBALL, 36517)  # sets 20:25 26:24 25:19 25:21, golden set 15:12
    assert box is not None
    # Maccabi 20 + 26 + 25 + 25 + 15 = 111; the opponent 25 + 24 + 19 + 21 + 12 = 101.
    assert [s.total_points for s in box.sides] == [111, 101]
    assert [p.kind for p in box.periods] == ["set"] * 4 + ["golden_set"]


def test_a_game_with_a_coach_and_no_lineup_still_has_a_boxscore(store: Store) -> None:
    box = _box(store, Sport.FOOTBALL, 8261)
    assert box is not None
    assert [s.players for s in box.sides] == [[], []]
    assert [s.coach.name if s.coach else None for s in box.sides] == ["יעקב גרונדמן", "יחיאל מור"]
    assert box.extra_time is None and box.events == [] and box.periods == []


def test_a_game_with_periods_and_a_coach_but_no_lineup_keeps_both(store: Store) -> None:
    basketball = _box(store, Sport.BASKETBALL, 53942)
    assert basketball is not None and [s.players for s in basketball.sides] == [[], []]
    assert basketball.periods and any(s.coach for s in basketball.sides)
    volleyball = _box(store, Sport.VOLLEYBALL, 40222)
    assert volleyball is not None and [s.players for s in volleyball.sides] == [[], []]
    assert volleyball.periods and any(s.coach for s in volleyball.sides)
    assert all(s.total_points is not None for s in volleyball.sides)


def test_a_game_with_nothing_at_all_has_no_boxscore(store: Store) -> None:
    empty = [
        g
        for sport in Sport
        for g in _all_games(store, sport)
        if g.boxscore is None and g.awarded is None
    ]
    assert empty  # the sample has such games


@pytest.mark.parametrize(
    ("sport", "page"), [(Sport.BASKETBALL, 64608), (Sport.VOLLEYBALL, 9000021)]
)
def test_an_awarded_game_has_no_boxscore(store: Store, sport: Sport, page: int) -> None:
    assert _by_wiki_page(store, sport, page).awarded == "win"
    assert _box(store, sport, page) is None


def test_a_player_has_a_page_and_anyone_else_has_none(store: Store) -> None:
    squad = store.season_games(Sport.FOOTBALL, "1976-77")
    assert squad is not None
    for player in squad.squad.players:
        page = store.player(player.person.id)
        assert page is not None and page.person == player.person and player.person.has_page
        assert page.sport is Sport.FOOTBALL
    # a coach's `has_page` is of his coach page, not a player's
    assert all(coach.person.has_page for coach in squad.squad.coaches)
    assert store.player(999_999) is None


def _blocks(store: Store, page_id: int) -> list[int | None]:
    box = _box(store, Sport.BASKETBALL, page_id)
    assert box is not None
    return [p.basketball.blocks for s in box.sides for p in s.players if p.basketball]


def test_a_stat_one_line_has_is_known_only_when_the_games_rebounds_are(store: Store) -> None:
    # 52229: one block on one line and no rebounds anywhere: a stray value, null on every line.
    assert set(_blocks(store, 52229)) == {None}
    # 64595: the same block, but two Maccabi lines have rebounds: the block is known (the others
    # are 0, not null).
    known = _blocks(store, 64595)
    assert 1 in known and None not in known


# --- The season tables (T78): tests/sample_tables.py works the numbers out by hand ---------------


def _table_names(page: Any) -> list[str]:
    return [row.name for row in page.rows]


def test_a_football_league_is_whole_with_a_window_round_maccabi(store: Store) -> None:
    page = store.season_games(Sport.FOOTBALL, "1976-77")
    assert page is not None and len(page.tables) == 1
    table = page.tables[0]
    # 14 teams, Maccabi 7th: closed, rows 4 to 10 (three above, three below)
    assert [row.place for row in table.rows] == list(range(1, len(table.rows) + 1))
    assert (table.window.start, table.window.stop) == (3, 10)
    assert [row.maccabi for row in table.rows].index(True) == 6
    assert (table.place, table.total, table.stage, table.finished) == (7, 14, None, True)
    assert table.competition.name == "ליגה לאומית" and table.competition.kind == "league"
    assert len(table.rows) == 14
    assert table.columns == ["played", "won", "drawn", "lost", "scored", "difference", "points"]
    maccabi = table.rows[6]
    assert (maccabi.played, maccabi.won, maccabi.drawn, maccabi.lost) == (26, 10, 8, 8)
    assert (maccabi.scored, maccabi.conceded, maccabi.difference, maccabi.points) == (38, 34, 4, 28)


def test_the_headings_stand_where_they_are_in_the_whole_table(store: Store) -> None:
    page = store.season_games(Sport.FOOTBALL, "1976-77")
    assert page is not None
    # headings of the whole table: `עליון` at 0, `תחתון` at 8, the test game at 11, down at 12
    groups = [(group.row, group.kind, group.name) for group in page.tables[0].groups]
    assert groups == [
        (0, "playoff", "פלייאוף עליון"),
        (8, "playoff", "פלייאוף תחתון"),
        (11, "test", None),
        (12, "relegated", None),
    ]


def test_a_notes_list_holds_all_of_them_with_links_as_text(store: Store) -> None:
    page = store.season_games(Sport.FOOTBALL, "1976-77")
    assert page is not None
    assert page.tables[0].notes == ["באר שבע קיבלה הפסד טכני.", "מכבי נתניה ירדה נקודה."]


def test_a_club_we_met_links_to_its_page_and_any_other_name_is_plain_text(store: Store) -> None:
    page = store.season_games(Sport.FOOTBALL, "1976-77")
    assert page is not None
    by_name = {row.name: row.opponent_id for row in page.tables[0].rows}
    assert by_name["הפועל חיפה"] is None  # no game against it
    assert by_name["מכבי חיפה"] is not None and by_name["הפועל יהוד"] is not None
    assert by_name[MACCABI_NAME] is None


def test_a_table_that_holds_the_last_rows_only_says_no_total(store: Store) -> None:
    page = store.season_games(Sport.FOOTBALL, "2021-22")
    assert page is not None and len(page.tables) == 1
    table = page.tables[0]
    assert (table.place, table.total, table.stage) == (29, None, "שלב הליגה")
    assert [row.place for row in table.rows] == [26, 27, 28, 29, 30, 31, 32]
    assert (table.window.start, table.window.stop) == (0, 7)  # 7 of 7: nothing hidden


def test_the_newest_season_without_a_result_is_still_running(store: Store) -> None:
    running = store.season_games(Sport.FOOTBALL, "2021-22")
    over = store.season_games(Sport.FOOTBALL, "1976-77")
    assert running is not None and over is not None
    assert [t.finished for t in running.tables] == [False]
    assert [(g.row, g.kind) for g in running.tables[0].groups] == [(4, "not_advanced")]
    assert [t.finished for t in over.tables] == [True]


def test_basketball_has_three_tables_in_the_order_league_then_stage(store: Store) -> None:
    page = store.season_games(Sport.BASKETBALL, "1976-77")
    assert page is not None
    assert [(t.competition.name, t.stage) for t in page.tables] == [
        ("הליגה הלאומית", None),
        ("גביע אירופה לאלופות", "שלב הבתים"),
        ("גביע אירופה לאלופות", "בית הגמר"),
    ]
    league, group, final = page.tables
    # Maccabi last of 10: the last seven closed, the two going down at rows 8 and 9
    assert [row.place for row in league.rows] == list(range(1, 11))
    assert (league.window.start, league.window.stop) == (3, 10)
    assert (league.place, league.total) == (10, 10)
    assert [(g.row, g.kind) for g in league.groups] == [(8, "relegated")]
    assert group.place == 2  # of 4: one went on, three did not
    assert [(g.row, g.kind) for g in group.groups] == [(0, "advanced"), (1, "not_advanced")]
    assert (final.place, len(final.rows), final.groups) == (1, 6, [])  # under seven: whole


def test_a_points_column_the_wiki_left_blank_is_not_a_column(store: Store) -> None:
    page = store.season_games(Sport.VOLLEYBALL, "1976-77")
    assert page is not None
    (table,) = page.tables
    assert table.columns == ["played", "won", "lost", "sets", "points"]
    assert all(row.scored is None and row.difference is None for row in table.rows)
    assert (table.rows[3].sets_won, table.rows[3].sets_lost) == (16, 20)
    assert [(g.row, g.kind) for g in table.groups] == [(5, "relegated")]
    # The last team has its name only: it keeps its row and place, and every number is unknown
    last = table.rows[-1]
    assert (last.place, last.name) == (6, "הפועל עין המפרץ/כפר מסריק")
    assert [last.played, last.won, last.lost, last.sets_won, last.points] == [None] * 5


def test_the_euroleague_window_starts_inside_the_play_in(store: Store) -> None:
    page = store.season_games(Sport.BASKETBALL, "2025-26")
    assert page is not None
    (table,) = page.tables
    assert table.finished and table.competition.kind == "international"
    assert [row.place for row in table.rows] == list(range(1, 19))
    assert (table.window.start, table.window.stop) == (8, 15)
    assert [(g.row, g.kind, g.name) for g in table.groups] == [
        (0, "playoff", "פלייאוף"),
        (6, "play_in", "פליי-אין"),
        (10, "not_advanced", None),
    ]


def test_a_season_with_no_table_has_none(store: Store) -> None:
    for sport, slug in ((Sport.BASKETBALL, "2011-12"), (Sport.FOOTBALL, "1993-94")):
        page = store.season_games(sport, slug)
        assert page is not None and page.tables == []


def _every_page(store: Store) -> list[object]:
    """Every page and list the store answers."""
    asked: list[object] = []
    for sport in Sport:
        facts = store.model.facts(sport)
        asked += [store.opponent(sport, club) for club in facts.pages.clubs]
        asked += [store.opponent_games(sport, club) for club in facts.pages.clubs]
        asked += [store.venue(sport, place) for place in facts.pages.venues]
        asked += [store.venue_games(sport, place) for place in facts.pages.venues]
        asked += [store.season_games(sport, season_slug(s.label)) for s in facts.seasons]
        asked += [store.game(sport, game.id) for game in facts.games]
        for person in facts.pages.players:
            found = store.model.player_rows(sport, person)
            assert found is not None
            asked.append(player_page.build_page(found))
        asked += [
            store.player_list(sport),
            store.current_squad(sport),
            store.player_leaders(sport),
            store.player_leaders_full(sport, "all", "appearances"),
            store.player_titles(sport, everyone=True),
        ]
    club = next(iter(store.model.facts(Sport.FOOTBALL).pages.clubs))
    asked.append(store.opponent_leaders(Sport.FOOTBALL, club, "all", "appearances", None))
    asked += [store.song(song_id) for song_id in store.model.song_index().ids()]
    return [*asked, store.songs(), store.menu(), store.pages(), store.titles()]


def test_no_page_works_out_the_appearances_again_after_the_start(
    sample_store: Store, monkeypatch: pytest.MonkeyPatch
) -> None:
    def refuse(**_: object) -> None:
        raise AssertionError("appearances() was called by a request (T99)")

    # `appearances()` builds every `Appearance`, however the caller imported it
    monkeypatch.setattr(appearances, "Appearance", refuse)
    asked = _every_page(sample_store)
    assert asked and all(answer is not None for answer in asked)


def test_no_page_works_anything_out_on_the_shared_boxscore_rows(sample: Path) -> None:
    # Basketball's games are friendlies here: the start reads no friendly's rows, so only
    # `filled` works them out before a game page asks.
    records = read_records(sample)
    basketball = records.sports[Sport.BASKETBALL]
    friendlies = [c.model_copy(update={"is_official": False}) for c in basketball.competitions]
    sports = {**records.sports, Sport.BASKETBALL: replace(basketball, competitions=friendlies)}
    store = Store(ReadModel(replace(records, sports=sports)))  # fresh: nothing asked yet

    def kept() -> dict[tuple[Sport, int], set[str]]:
        return {
            (sport, game_id): set(vars(box))
            for sport in Sport
            for game_id, box in store.model.facts(sport).boxes.items()
        }

    before = kept()
    _every_page(store)
    assert before and kept() == before


def test_the_song_index_is_built_of_plain_dicts(sample_store: Store) -> None:
    # Shared by all requests: reading a missing key of a `defaultdict` would add it.
    held = vars(sample_store.model.song_index()).values()
    assert not any(isinstance(value, defaultdict) for value in held)
