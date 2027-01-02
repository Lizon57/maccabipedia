"""Invariants of the committed ``data/`` (T37): rules that hold for every season, game and title,
today and on the whole wiki. No fact of a committed game is pinned here: facts are in the sample
(``tests/sample.py``). One load and one walk over all games, shared by every test.
"""

import json
import re
import time
from collections import Counter
from collections.abc import Callable, Iterable
from dataclasses import dataclass
from functools import partial
from itertools import pairwise
from pathlib import Path
from typing import get_args

import pytest
from pydantic import BaseModel

from maccabipedia.api.pages.players import TITLE_FILTERS, TITLED_TOP, PlayerFilter
from maccabipedia.api.pages.titles import LATEST, wins_of
from maccabipedia.api.parts.games_list import FIRST_GAMES
from maccabipedia.api.schemas.common import (
    SEASON_SLUG_PATTERN,
    Collectibles,
    GameSummary,
    OriginName,
)
from maccabipedia.api.schemas.game import GameDetail
from maccabipedia.api.schemas.player import CareerTotals, PlayerPage
from maccabipedia.api.schemas.players import TitleFilterName
from maccabipedia.api.schemas.search import SearchQuery
from maccabipedia.api.schemas.season import SeasonGames
from maccabipedia.api.schemas.song import SongPage
from maccabipedia.api.store.store import Store, load_store
from maccabipedia.cargo.config import SPORTS
from maccabipedia.corrections.same_club import SAME_CLUB
from maccabipedia.dataset.pages import site_pages
from maccabipedia.domain import shelf as shelf_rules
from maccabipedia.domain import titles
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import Item, ItemKind, SeasonTable, Team
from maccabipedia.paths import repo_data_dir
from maccabipedia.static_files import read_rows
from maccabipedia.text.names import MACCABI_NAME, is_placeholder_name, match_key
from maccabipedia.text.wikitext import name_list

# One walk is built per worker that runs one of these tests (about 20 s alone, far more beside
# other workers), so under `--dist loadgroup` the whole file goes to one worker (T72); xdist queues
# the largest group first, so it starts at once and is not the tail of the run.
pytestmark = pytest.mark.xdist_group("real-data")

MAX_SEASON_ANSWER = 70_000  # characters: a season page stays a small answer (T57: 60,000 left 13)
MAX_PLAYER_ANSWER = 60_000  # a player page too (the largest on the whole wiki is 34,000)
MAX_OPPONENT_ANSWER = 120_000  # the newest games of each view, not every game (T116: ~80,000)
MAX_SONG_ANSWER = 60_000  # a song page too (the largest today is 5 KB)
MAX_SEARCH_ANSWER = 20_000  # the search with 30 games (16,000 measured)
MAX_LONGEST_SEARCH_ANSWER = 160_000  # and with 300 (140,000 measured)
MAX_CHOICES_ANSWER = 30_000  # a long filter's list (the clubs of football: 23,000)
MAX_SEARCH_SECONDS = 0.1  # the answer without its JSON: about 0.01, 0.03 beside a busy gate
# The files that may read the committed data (`repo_data_dir`): this one and the checks that
# are about the committed files themselves.
READS_COMMITTED_DATA = {
    "test_real_data.py",
    "test_static_up_to_date.py",
    "test_cli.py",
    "test_paths.py",
}
POSITION_ORDER = [
    "goalkeeper",
    "defender",
    "midfielder",
    "attacker",
    "guard",
    "forward",
    "center",
    "libero",
    "outside_hitter",
    "setter",
    "middle_blocker",
    "opposite",
]


@dataclass(frozen=True)
class Walk:
    """Every season page of the committed data, and every game of it as its own page."""

    pages: list[tuple[Sport, SeasonGames]]
    details: dict[Sport, list[GameDetail]]
    store: Store
    players: list[PlayerPage]  # every person any squad or boxscore says has a page


@pytest.fixture(scope="module")
def walk() -> Walk:
    store = load_store(repo_data_dir())
    pages: list[tuple[Sport, SeasonGames]] = []
    details: dict[Sport, list[GameDetail]] = {sport: [] for sport in Sport}
    for sport in Sport:
        for summary in store.seasons(sport):
            page = store.season_games(sport, summary.season.slug)
            assert page is not None, f"{sport.value} {summary.season.slug} is listed, not served"
            pages.append((sport, page))
            for card in page.games:
                game = store.game(sport, card.id)
                assert game is not None, f"{sport.value} game {card.id} is listed, not served"
                details[sport].append(game)
    ids = {p.person.id for _, page in pages for p in page.squad.players if p.person.has_page}
    for games in details.values():
        for game in games:
            if game.boxscore is not None:
                ids |= {
                    line.person.id
                    for side in game.boxscore.sides
                    for line in side.players
                    if line.person.has_page
                }
    found = [store.player(person_id) for person_id in sorted(ids)]
    assert None not in found, "has_page says a page, the store has none"
    return Walk(pages, details, store, [page for page in found if page is not None])


def _where(sport: Sport, page: SeasonGames) -> str:
    return f"{sport.value} {page.season.slug}"


# --- Seasons ---------------------------------------------------------------------------------


def test_every_slug_is_valid_and_every_answer_is_small(walk: Walk) -> None:
    for sport, page in walk.pages:
        assert re.fullmatch(SEASON_SLUG_PATTERN, page.season.slug), _where(sport, page)
        assert len(page.model_dump_json()) < MAX_SEASON_ANSWER, _where(sport, page)


def test_every_seasons_song_count_is_what_the_songs_page_lists(walk: Walk) -> None:
    """The songs tile says what the songs page shows for that sport and season."""
    songs = walk.store.songs().songs
    for sport, page in walk.pages:
        listed = [
            s
            for s in songs
            if s.sport is sport and s.season and s.season.label == page.season.label
        ]
        assert page.song_count == len(listed), _where(sport, page)
    assert any(page.song_count > 0 for _, page in walk.pages), "no season has songs"


def test_every_seasons_tables_are_whole_with_a_window_of_seven_round_maccabi(walk: Walk) -> None:
    """T96: every table of the files is sent whole; closed it shows seven rows at most (T78, the
    owner's rule), Maccabi among them; the headings fall inside the table."""
    static = repo_data_dir() / "static"
    whole: dict[Sport, dict[int, list[SeasonTable]]] = {}
    for sport in Sport:
        by_season: dict[int, list[SeasonTable]] = {}
        for table in read_rows(static / sport.value / "season_tables.json", SeasonTable):
            by_season.setdefault(table.season_id, []).append(table)
        whole[sport] = by_season
    shown = 0
    for sport, page in walk.pages:
        kept = whole[sport].get(page.season.id, [])
        assert len(page.tables) == len(kept), _where(sport, page)
        for sent, full in zip(page.tables, kept, strict=True):
            where = f"{_where(sport, page)} {sent.competition.name} {sent.stage}"
            shown += 1
            assert [row.name for row in sent.rows] == [row.name for row in full.rows], where
            assert [row.place for row in sent.rows] == list(
                range(full.first_place, full.first_place + len(full.rows))
            ), where
            start, stop = sent.window.start, sent.window.stop
            assert 0 <= start < stop <= len(sent.rows), where
            assert stop - start == min(7, len(sent.rows)), where
            maccabi = [index for index, row in enumerate(sent.rows) if row.maccabi]
            assert [sent.rows[i].name for i in maccabi] == [MACCABI_NAME], where
            assert start <= maccabi[0] < stop, where
            assert sent.rows[maccabi[0]].place == sent.place, where
            assert (sent.total is None) == (full.first_place > 1), where
            rows = [group.row for group in sent.groups]
            assert rows == sorted(rows) and all(0 <= r < len(sent.rows) for r in rows), where
            assert sent.columns and not (sport is Sport.VOLLEYBALL and "difference" in sent.columns)
            assert page.tables.index(sent) == full.order - 1, where
    assert shown >= 250, "the tables of the wiki are missing"


def test_the_hand_kept_club_spellings_are_all_used_and_link_no_club_twice() -> None:
    """T82: every name of `SAME_CLUB` is an opponent of its sport, every spelling stands in a table
    and is linked to another name than its own, and no table links two rows to one club."""
    static = repo_data_dir() / "static"
    for sport in Sport:
        teams = read_rows(static / sport.value / "teams.json", Team)
        known = {match_key(team.name) for team in teams}
        by_id = {team.id: team for team in teams}
        listed = {match_key(spelling): ours for spelling, ours in SAME_CLUB[sport].items()}
        unknown = [n for ours in listed.values() for n in ours if match_key(n) not in known]
        assert not unknown, f"{sport.value}: no opponent is called {unknown}"
        used: set[str] = set()
        for table in read_rows(static / sport.value / "season_tables.json", SeasonTable):
            linked = [(row.name, by_id[row.team_id]) for row in table.rows if row.team_id]
            where = f"{sport.value} {table.wiki_page_name}"
            assert len({team.id for _, team in linked}) == len(linked), where
            # By group only for the listed spellings: the lookups already group two teams that
            # played each other (football 1975/76, 1979/80, 1983/84: the Ramat Gan clubs).
            groups = Counter(team.group_id for _, team in linked)
            for name, team in linked:
                assert match_key(name) not in listed or groups[team.group_id] == 1, (where, name)
            used |= {match_key(n) for n, team in linked if match_key(team.name) != match_key(n)}
        assert not set(listed) - used, f"{sport.value}: stale {sorted(set(listed) - used)}"


def _record_of(cards: Iterable[GameSummary]) -> tuple[int, ...]:
    """(games, wins, draws, losses, no result, scored, conceded, clean sheets) of cards."""
    total = wins = draws = losses = none = scored = conceded = clean = 0
    for card in cards:
        total += 1
        wins += card.result == "win"
        draws += card.result == "draw"
        losses += card.result == "loss"
        none += card.result is None
        if card.score is not None:
            scored += card.score.maccabi
            conceded += card.score.opponent
            clean += card.score.opponent == 0
    return total, wins, draws, losses, none, scored, conceded, clean


def test_every_record_adds_up_and_equals_its_official_games(walk: Walk) -> None:
    for sport, page in walk.pages:
        r = page.record
        assert r.wins + r.draws + r.losses + r.no_result == r.games, _where(sport, page)
        official = [card for card in page.games if card.competition.official]
        expected = (r.games, r.wins, r.draws, r.losses, r.no_result, r.scored, r.conceded)
        assert _record_of(official)[:7] == expected, _where(sport, page)
        assert _record_of(official)[7] == r.clean_sheets, _where(sport, page)
        assert r.clean_sheets <= r.games, _where(sport, page)


# --- Opponents -------------------------------------------------------------------------------


def test_every_listed_opponent_answers_and_its_views_add_up(walk: Walk) -> None:
    for entry in walk.store.pages().sports:
        for club in entry.opponents:
            page = walk.store.opponent(entry.sport, club)
            where = f"{entry.sport.value} opponent {club}"
            assert page is not None and page.id == club, where
            assert len(page.model_dump_json()) < MAX_OPPONENT_ANSWER, where
            whole, *names = page.views
            every = walk.store.opponent_games(entry.sport, club)
            assert every is not None, where
            assert whole.name is None and len(every.games) == whole.record.games > 0, where
            # the page's games: each once, newest first, from the whole list, a view's 10 at least
            shown = {game.id for game in page.games}
            assert len(shown) == len(page.games), where
            assert shown <= {game.id for game in every.games}, where
            assert page.games[:FIRST_GAMES] == every.games[:FIRST_GAMES], where
            assert len(page.games) <= FIRST_GAMES * len(page.views), where
            assert len(names) != 1, where  # one name has no view of its own
            for view in page.views:
                r = view.record
                assert r.wins + r.draws + r.losses + r.no_result == r.games, where
                assert sum(c.record.games for c in view.competitions) == r.games, where
                assert sum(p.record.games for p in view.places) <= r.games, where
                assert (view.memory is None) == (r.games <= 5), where
            assert sum(v.record.games for v in names) in (0, whole.record.games), where
            for games in (page.games, every.games):
                assert [g.played_on for g in games] == sorted(
                    (g.played_on for g in games), reverse=True
                ), where


# --- Venues ----------------------------------------------------------------------------------


def test_every_listed_venue_answers_and_adds_up_to_its_card(walk: Walk) -> None:
    for entry in walk.store.pages().sports:
        cards = {row.id: row for row in walk.store.venues(entry.sport).venues}
        assert list(cards) and sorted(cards) == entry.venues
        for place, card in cards.items():
            page = walk.store.venue(entry.sport, place)
            every = walk.store.venue_games(entry.sport, place)
            where = f"{entry.sport.value} venue {place}"
            assert page is not None and every is not None, where
            view, r = page.view, page.view.record
            assert r == card.record and page.home_games == card.home_games, where
            assert page.city == card.city, where
            assert r.wins + r.draws + r.losses + r.no_result == r.games == len(every.games), where
            assert sum(c.record.games for c in view.competitions) == r.games, where
            assert sum(g.home_away == "home" for g in every.games) == page.home_games, where
            assert page.games == every.games[:FIRST_GAMES], where
            assert (view.memory is None) == (r.games <= 5), where
            assert view.leaders is None or r.games > 5, where
            assert all(g.venue_page_id == place for g in every.games), where


def test_every_link_to_a_venue_is_to_a_listed_page(walk: Walk) -> None:
    listed = {entry.sport: set(entry.venues) for entry in walk.store.pages().sports}
    for sport in Sport:
        for game in walk.details[sport]:
            assert game.venue_page_id is None or game.venue_page_id in listed[sport], game.id


# --- Squads ----------------------------------------------------------------------------------


def test_every_squad_follows_its_rules(walk: Walk) -> None:
    for sport, page in walk.pages:
        where = _where(sport, page)
        squad = page.squad
        people = [p.person.id for p in squad.players]
        assert len(people) == len(set(people)), f"{where}: a person twice"
        assert not [p for p in squad.players if p.person.placeholder], f"{where}: a stand-in"
        assert not [p for p in squad.players if is_placeholder_name(p.person.name)], where
        keys = [
            (
                POSITION_ORDER.index(p.position) if p.position else 99,
                -p.games,
                -(p.scored if p.scored is not None else -1),
                p.person.name,
            )
            for p in squad.players
        ]
        assert keys == sorted(keys), f"{where}: not in the owner's order"
        assert all(p.games <= page.record.games for p in squad.players), where
        known = [p.scored for p in squad.players if p.scored is not None]
        best = max(known, default=0)
        top = {p.person.id for p in squad.players if p.top_scorer}
        ranked = squad.scorers_ranked  # the 80% rule (T32): no mark when the list is not ranked
        expected = {p.person.id for p in squad.players if ranked and best > 0 and p.scored == best}
        assert top == expected, f"{where}: the top scorers are not those with the most"
        credited = sum(p.clean_sheets for p in squad.players)
        assert credited <= page.record.clean_sheets, where
        if sport is not Sport.FOOTBALL:
            assert credited == 0, f"{where}: clean sheets outside football"


def test_every_seasons_leaders_in_all_agree_with_its_squad(walk: Walk) -> None:
    """T42: the "all" appearances and goals / points are the squad cards' own numbers; a leader
    list with rows is ordered best first, a tie by name, and names every person once."""
    for sport, page in walk.pages:
        where = _where(sport, page)
        found = page.leaders
        if found is None:
            continue
        names = {p.id: p.name for p in found.people}
        assert len(names) == len(found.people), f"{where}: a person twice"
        assert found.kinds[0].kind == "all", where
        assert found.kinds[0].games == page.record.games, where
        for kind in found.kinds:
            for item in kind.lists:
                assert (item.recorded == 0) <= (item.rows == []), f"{where}: rows of no record"
                assert item.recorded <= kind.games, where
                keys = [(-row.value, names[row.person_id]) for row in item.rows]
                assert keys == sorted(keys), f"{where} {kind.kind} {item.stat}: not in order"
                assert all(row.value > 0 for row in item.rows), where
        squad = {p.person.id: p for p in page.squad.players}
        scored_stat = "goals" if sport is Sport.FOOTBALL else "points"
        for item in found.kinds[0].lists:
            if (
                item.recorded == 0
                or not item.ranked
                or item.stat not in ("appearances", scored_stat)
            ):
                continue
            expected = {
                pid: value
                for pid, p in squad.items()
                if (value := p.games if item.stat == "appearances" else p.scored)
            }
            assert {r.person_id: r.value for r in item.rows} == expected, f"{where}: {item.stat}"


def test_every_squad_has_its_coaches_in_order_within_the_record(walk: Walk) -> None:
    for sport, page in walk.pages:
        where = _where(sport, page)
        coaches = page.squad.coaches
        assert all(c.first_game <= c.last_game for c in coaches), where
        firsts = [c.first_game for c in coaches]
        assert firsts == sorted(firsts), f"{where}: not by first game"
        for name in ("games", "wins", "draws", "losses"):
            total = sum(getattr(c, name) for c in coaches)
            assert total <= getattr(page.record, name), f"{where}: coaches' {name} too many"


# --- Players ---------------------------------------------------------------------------------

_SUMMED = ("games", "wins", "draws", "losses", "scored_games")


def _flat(totals: CareerTotals) -> dict[str, int]:
    """Every sum of a row as a number (an unknown sum is 0 here, both sides alike); `best` is a
    maximum, so it is left out."""
    out = {name: getattr(totals, name) for name in _SUMMED}
    for part in (totals.football, totals.volleyball):
        if part is not None:
            for name, value in part.model_dump().items():
                if name != "best" and name not in _NULLABLE:
                    out[name] = value or 0
    return out


# Sums that are null when known in under half of the row's own games (D115, T32): a row can be null
# while the total, or another row, is not, so they are checked like the basketball stats.
_NULLABLE = ("penalties", "assists", "yellow", "red")


def _nullable_adds_up(total: CareerTotals, rows: list[CareerTotals], where: str) -> None:
    """Goals / points and the football sums: the rows equal the total when none is null, at most
    the total when one is, and nothing is said when the total is null."""
    pairs: list[tuple[str, int | None, list[int | None]]] = [
        ("scored", total.scored, [row.scored for row in rows])
    ]
    if total.football is not None:
        for name in _NULLABLE:
            parts = [getattr(row.football, name) for row in rows if row.football is not None]
            pairs.append((name, getattr(total.football, name), parts))
    for name, whole, parts in pairs:
        if whole is None:
            continue
        added = sum(part or 0 for part in parts)
        if None in parts:
            assert added <= whole, f"{where}: {name} rows {added} above the total {whole}"
        else:
            assert added == whole, f"{where}: {name} rows {added} are not the total {whole}"


def _sums_add_up(total: CareerTotals, rows: list[CareerTotals], where: str) -> None:
    _nullable_adds_up(total, rows, where)
    _basketball_adds_up(total, rows, where)


def _basketball_adds_up(total: CareerTotals, rows: list[CareerTotals], where: str) -> None:
    """A basketball stat shows its stored sum, or is null when recorded in under half the games
    (each row by its own games): the rows equal the total when none is null, at most the total
    when one is, and nothing is said when the total is null."""
    if total.basketball is None:
        return
    for name in (
        "two_made",
        "two_att",
        "three_made",
        "three_att",
        "ft_made",
        "ft_att",
        "rebounds",
        "assists",
        "steals",
    ):
        whole = getattr(total.basketball, name)
        if whole is None:
            continue
        parts = [getattr(row.basketball, name) for row in rows if row.basketball is not None]
        added = sum(part or 0 for part in parts)
        if None in parts:
            assert added <= whole, f"{where}: {name} rows {added} above the total {whole}"
        else:
            assert added == whole, f"{where}: {name} rows {added} are not the total {whole}"


def _added(rows: Iterable[CareerTotals]) -> dict[str, int]:
    total: dict[str, int] = {}
    for row in rows:
        for name, value in _flat(row).items():
            total[name] = total.get(name, 0) + value
    return total


def test_every_player_page_adds_up_in_every_view(walk: Walk) -> None:
    assert walk.players, "no player page"
    for page in walk.players:
        where = f"{page.sport.value} {page.person.name}"
        total = _flat(page.total)
        seasons = [s for period in page.periods for s in period.seasons]
        for rows in (
            [p.total for p in page.periods],
            [s.total for s in seasons],
            [c.total for s in seasons for c in s.competitions],
            [k.total for k in page.kinds],
            [c.total for k in page.kinds for c in k.competitions],
        ):
            _sums_add_up(page.total, rows, where)
        for period in page.periods:
            _sums_add_up(period.total, [s.total for s in period.seasons], where)
        for season in seasons:
            _sums_add_up(season.total, [c.total for c in season.competitions], where)
        assert _added(p.total for p in page.periods) == total, f"{where}: periods"
        assert _added(s.total for s in seasons) == total, f"{where}: seasons"
        assert _added(c.total for s in seasons for c in s.competitions) == total, where
        assert _added(k.total for k in page.kinds) == total, f"{where}: kinds"
        assert _added(c.total for k in page.kinds for c in k.competitions) == total, where
        for period in page.periods:
            assert _added(s.total for s in period.seasons) == _flat(period.total), where
        for season in seasons:
            assert _added(c.total for c in season.competitions) == _flat(season.total), where
        for kind in page.kinds:
            assert _added(c.total for c in kind.competitions) == _flat(kind.total), where
            _sums_add_up(kind.total, [c.total for c in kind.competitions], where)
        if page.opponent_count <= len(page.opponents):
            assert _added(o.total for o in page.opponents) == total, f"{where}: opponents"
            _sums_add_up(page.total, [o.total for o in page.opponents], where)
        assert sum(s.titles for s in seasons) == sum(len(t.seasons) for t in page.titles), where
        wins_draws_losses = page.total.wins + page.total.draws + page.total.losses
        assert wins_draws_losses <= page.total.games, where


def test_every_player_page_is_in_order(walk: Walk) -> None:
    for page in walk.players:
        where = f"{page.sport.value} {page.person.name}"
        assert page.total.games >= 1 and page.person.has_page and not page.person.placeholder
        assert not is_placeholder_name(page.person.name), where
        starts = [period.first_game for period in page.periods]
        assert starts == sorted(starts), f"{where}: periods"
        for period in page.periods:
            assert period.first_game <= period.last_game, where
            years = [s.season.start_year for s in period.seasons]
            assert years == sorted(years), f"{where}: seasons"
        assert [p.current for p in page.periods[:-1]] == [False] * (len(page.periods) - 1), where
        assert page.opponent_count >= len(page.opponents) and len(page.opponents) <= 15, where
        games = [o.total.games for o in page.opponents]
        assert games == sorted(games, reverse=True), f"{where}: opponents"
        assert all(0 <= number <= 99 for number in page.numbers), f"{where}: a typo number"
        assert page.captain == any(s.captain for p in page.periods for s in p.seasons), where
        assert len(page.model_dump_json()) < MAX_PLAYER_ANSWER, where
        kinds = [k.kind for k in page.kinds]
        assert kinds == sorted(set(kinds), key=["league", "cup", "international", "other"].index)
        assert (page.foot is None) or page.sport is Sport.FOOTBALL, where


def test_every_player_has_up_to_four_high_points_in_date_order(walk: Walk) -> None:
    for page in walk.players:
        where = f"{page.sport.value} {page.person.name}"
        stops = page.moments
        assert len(stops) == min(4, page.total.games), where
        assert len({s.game.id for s in stops}) == len(stops), f"{where}: a game twice"
        order = [(s.game.played_on, s.game.id) for s in stops]
        assert order == sorted(order), where
        numbers = [s.game_number for s in stops]
        assert numbers[0] == 1 and numbers[-1] == page.total.games, where
        assert all(s.game.competition.official and s.events for s in stops), where


def test_has_page_is_exactly_who_has_a_page(walk: Walk) -> None:
    has_page = {page.person.id for page in walk.players}  # a page per person, built once
    for sport, games in walk.details.items():
        for game in games:
            if game.boxscore is None:
                continue
            for side in game.boxscore.sides:
                for line in side.players:
                    where = f"{sport.value} game {game.id} {line.person.name}"
                    if line.person.has_page:
                        assert line.person.id in has_page, where
                    else:
                        assert walk.store.player(line.person.id) is None, where
                    if side.side == "opponent" or line.person.placeholder:
                        assert not line.person.has_page, where


def test_the_builds_addresses_are_exactly_the_apis(walk: Walk) -> None:
    listed = walk.store.pages()
    served = {f"/players/{person}" for person in listed.players}
    served |= {f"/coaches/{person}" for person in listed.coaches}
    served |= {f"/songs/{song}" for song in listed.songs}
    served |= {f"/library/{item}" for item in listed.library}
    for sport in listed.sports:
        root = f"/{sport.sport.value}"
        served |= {f"{root}/seasons/{slug}" for slug in sport.seasons}
        served |= {f"{root}/games/{game}" for game in sport.games}
        served |= {f"{root}/opponents/{club}" for club in sport.opponents}
        served |= {f"{root}/venues/{place}" for place in sport.venues}
        served |= {f"{root}/competitions/{each}" for each in sport.competitions}
    assert set(site_pages(repo_data_dir() / "static")) == served


def test_every_library_item_has_a_page_and_leads_where_it_should(walk: Walk) -> None:
    """T194: both branches whole, every biography to its person and every reviewed season to it."""
    store = walk.store
    rows = store.library().items
    raw = json.loads(
        (repo_data_dir() / "raw" / "cargo" / "lookups" / "library.json").read_text("utf-8")
    )
    assert {row.wiki_page_id for row in rows} == {page["_pageID"] for page in raw}
    branches = Counter(row.sport for row in rows)
    assert branches[Sport.FOOTBALL] >= 22 and branches[Sport.BASKETBALL] >= 9
    index = store.model.library_index()
    for row in rows:
        page = store.library_item(row.id)
        found = index.find(row.id)
        assert page is not None and found is not None
        item = found[1]
        if item.about is not None:
            assert page.person is not None, f"{row.wiki_page_id}: {item.about} leads nowhere"
            assert match_key(page.person.name) == match_key(item.about.split(":")[-1])
            has_page = page.person.id in store.pages().players
            assert page.person.page == ("player" if has_page else "coach")
        if item.season is not None:
            assert page.season is not None, f"{row.wiki_page_id}: {item.season} leads nowhere"
            assert page.season.label == item.season and page.season.games > 0


# --- Coaches ---------------------------------------------------------------------------------


def test_every_coach_adds_up_in_every_view(walk: Walk) -> None:
    store = walk.store
    listed = store.pages().coaches
    assert len(listed) >= 90, "the coaches of the wiki are missing"
    for person in listed:
        page, games = store.coach(person), store.coach_games(person)
        assert page is not None and games is not None, person
        count = page.total.record.games
        where = f"{page.sport.value} {page.person.name}"
        assert count == len(games.games), where
        assert count == sum(s.total.record.games for p in page.periods for s in p.seasons), where
        assert count == sum(kind.total.record.games for kind in page.kinds), where
        assert page.person.has_page and (count >= 6 or not page.moments), where


def test_who_played_and_coached_says_it_on_both_pages(walk: Walk) -> None:
    listed = walk.store.pages()
    both = set(listed.players) & set(listed.coaches)
    assert both
    for player in walk.players:
        assert (player.as_coach is not None) == (player.person.id in both), player.person.name
    for person in listed.coaches:
        page = walk.store.coach(person)
        assert page is not None and (page.as_player is not None) == (person in both)


def test_every_coach_that_links_has_a_page(walk: Walk) -> None:
    listed = set(walk.store.pages().coaches)
    for sport, games in walk.details.items():
        for game in games:
            if game.boxscore is None:
                continue
            for side in game.boxscore.sides:
                if side.coach is None or not side.coach.has_page:
                    continue
                where = f"{sport.value} game {game.id} {side.coach.name}"
                assert side.side == "maccabi" and side.coach.id in listed, where
    for _, page in walk.pages:
        for coached in page.squad.coaches:
            assert coached.person.has_page == (coached.person.id in listed), coached.person.name


def test_grants_coach_page_is_the_wikis(walk: Walk) -> None:
    """The owner's check of the coach page (T135)."""
    grant = walk.store.coach(852)
    assert grant is not None
    record = grant.total.record
    assert (record.games, record.wins, record.draws, record.losses) == (369, 212, 67, 90)
    assert sum(len(title.seasons) for title in grant.titles) == 5
    assert sum(len(period.seasons) for period in grant.periods) == 8


# --- Games -----------------------------------------------------------------------------------


def test_every_game_card_equals_its_own_page(walk: Walk) -> None:
    fields = set(GameSummary.model_fields)
    for sport, page in walk.pages:
        by_id = {game.id: game for game in walk.details[sport]}
        for card in page.games:
            own = by_id[card.id].model_dump(include=fields)
            assert own == card.model_dump(), f"{_where(sport, page)} game {card.id}"


def test_previous_and_next_are_inverse_in_date_order(walk: Walk) -> None:
    for sport, games in walk.details.items():
        ordered = sorted(games, key=lambda game: (game.played_on, game.id))
        assert len({game.id for game in ordered}) == len(ordered), sport.value
        assert ordered[0].previous is None and ordered[-1].next is None, sport.value
        for before, after in pairwise(ordered):
            assert before.next is not None and after.previous is not None, sport.value
            assert (before.next.id, after.previous.id) == (after.id, before.id), sport.value


def test_running_scores_are_all_known_or_all_unknown_and_end_at_the_score(walk: Walk) -> None:
    for game in walk.details[Sport.FOOTBALL]:
        if game.boxscore is None:
            continue
        goals = [e for e in game.boxscore.events if e.event == "goal"]
        known = [e.score_after is not None for e in goals]
        assert all(known) or not any(known), f"game {game.id}: some running scores unknown"
        if not goals or not all(known):
            continue
        last = max(range(len(goals)), key=lambda i: (goals[i].minute or 0, i))
        final = goals[last].score_after
        played = game.played_score or game.score
        assert final is not None and played is not None, f"game {game.id}"
        assert final == played, f"game {game.id}: the running score ends at {final}"


# --- Titles ----------------------------------------------------------------------------------


def test_the_marked_title_games_are_the_raw_category_pages_that_are_ours(walk: Walk) -> None:
    lookups = repo_data_dir() / "raw" / "cargo" / "lookups"
    for sport, games in walk.details.items():
        raw = json.loads((lookups / f"{sport.value[0]}_title_games.json").read_text("utf-8"))
        category = {row["_pageID"] for row in raw}
        ours = {game.wiki_page_id for game in games}
        marked = {game.wiki_page_id for game in games if game.title is not None}
        assert marked == category & ours, sport.value
        assert all(game.competition.official for game in games if game.title is not None)


# --- Songs (T49) -----------------------------------------------------------------------------


def _every_song(walk: Walk) -> list[SongPage]:
    registry = json.loads((repo_data_dir() / "ids.json").read_text("utf-8"))
    found = [walk.store.song(i) for k, i in sorted(registry.items()) if k.startswith("song:wiki:")]
    assert None not in found, "a song has an ID and no page"
    return [page for page in found if page is not None]


def test_every_song_answers_small_and_whole(walk: Walk) -> None:
    songs = _every_song(walk)
    assert songs, "the data holds no song"
    assert len({s.wiki_page_id for s in songs}) == len(songs)
    for song in songs:
        where = f"song {song.wiki_page_id}"
        assert len(song.model_dump_json()) < MAX_SONG_ANSWER, where
        assert song.name and song.wiki_page_name.endswith(song.name), where
        assert [n.number for n in song.line_notes] == list(range(1, len(song.line_notes) + 1))
        assert [v.site for v in song.videos if v.site == "youtube" and not v.youtube_id] == []


def test_a_song_never_lists_itself_and_player_songs_are_one_players(walk: Walk) -> None:
    for song in _every_song(walk):
        assert song.id not in {r.id for r in song.same_tune}, song.wiki_page_id
        if song.player is None:
            assert song.kind != "player", song.wiki_page_id
            continue
        assert song.id not in {r.id for r in song.player.other_songs}, song.wiki_page_id
        assert song.player.sport == song.sport


# --- Guard -----------------------------------------------------------------------------------


def test_only_the_committed_data_checks_read_the_committed_data() -> None:
    tests = Path(__file__).parent
    readers = {
        path.name
        for path in tests.rglob("*.py")
        if "repo_data_dir" in path.read_text(encoding="utf-8")
    }
    assert readers == READS_COMMITTED_DATA, "a test file reads data/: use the sample instead"


FIRST_FULL_GOALS_YEAR = 1950  # from here on the scorers of every game are written down (T32)


def test_no_football_player_who_started_after_1949_has_a_partial_goals_total(walk: Walk) -> None:
    modern = [
        page
        for page in walk.players
        if page.sport is Sport.FOOTBALL and page.periods[0].first_game.year >= FIRST_FULL_GOALS_YEAR
    ]
    assert modern, "no such player"
    for page in modern:
        where = f"{page.person.name} (first game {page.periods[0].first_game})"
        assert page.total.scored_games == page.total.games, f"{where}: a partial goals total"


def test_every_seasons_numbers_in_all_equal_its_record_and_follow_the_half_rule(
    walk: Walk,
) -> None:
    """T79: the "all" kind is the hero's record; the results of every kind add up; a total that
    is shown stands on half of the games, and a name left out is in no kind."""
    for sport, page in walk.pages:
        where = _where(sport, page)
        found = page.numbers
        if page.record.games == 0:
            assert found is None, where
            continue
        assert found is not None, where
        record = page.record
        everything = found.kinds[0]
        assert everything.kind == "all", where
        assert (everything.games, everything.wins, everything.losses, everything.no_result) == (
            record.games,
            record.wins,
            record.losses,
            record.no_result,
        ), where
        # A sport that hides its draws has none to hide (basketball: only a season with one shows).
        assert everything.draws in (None, record.draws), where
        assert everything.draws is not None or record.draws == 0, where
        left_out = {*found.unrecorded, *found.sparse}
        for kind in found.kinds:
            results = kind.wins + (kind.draws or 0) + kind.losses + kind.no_result
            assert results == kind.games, f"{where} {kind.kind}: results do not add up"
            for item in kind.numbers:
                assert item.name not in left_out, f"{where}: {item.name} is left out and shown"
                assert item.recorded <= kind.games, where
                if item.total is None:
                    assert item.average is None, where
                elif item.name not in ("score", "clean_sheets"):
                    assert item.recorded * 2 >= kind.games, f"{where} {kind.kind} {item.name}"
        score = next(item for item in everything.numbers if item.name == "score")
        if score.total is not None:
            assert (score.total, score.against) == (record.scored, record.conceded), where


def test_every_squad_card_equals_the_players_own_season_row(walk: Walk) -> None:
    # T73: one number for points, on the season card and on the player page: the points of the
    # games he played whose points are known, `*` when some game he played has none.
    pages = {(p.sport, p.person.id): p for p in walk.players}
    checked = 0
    for sport, page in walk.pages:
        for card in page.squad.players:
            player = pages.get((sport, card.person.id))
            if player is None or not card.games:  # in a lineup, never played: no season row
                continue
            rows = [
                season.total
                for period in player.periods
                for season in period.seasons
                if season.season.slug == page.season.slug
            ]
            where = f"{_where(sport, page)}: {card.person.name}"
            assert len(rows) == 1, where
            row = rows[0]
            assert card.games == row.games, where
            assert card.scored == row.scored, f"{where}: card {card.scored}, page {row.scored}"
            assert card.scored_partial == (row.scored_games < row.games), where
            checked += 1
    assert checked > 1000, "the walk found too few cards"


# --- Collectibles (T57) ----------------------------------------------------------------------


def test_every_collectible_count_is_what_the_items_say_and_every_item_season_has_a_page(
    walk: Walk,
) -> None:
    for sport in Sport:
        items = read_rows(repo_data_dir() / "static" / sport.value / "items.json", Item)
        listed = {page.season.id for s, page in walk.pages if s is sport}
        assert {season for item in items for season in item.season_ids} <= listed, sport.value
        per_season: Counter[tuple[int, str]] = Counter(
            (season, item.kind) for item in items for season in item.season_ids
        )
        for found, page in walk.pages:
            if found is sport:
                for kind in Collectibles.model_fields:
                    got = getattr(page.collectibles, kind)
                    assert got == per_season[(page.season.id, kind)], _where(sport, page)
        # a club's number counts an item once however many of its games the item names
        facts = walk.store.model.facts(sport)
        club = {game.id: facts.refs.teams[game.opponent_id].group_id for game in facts.games}
        per_club: Counter[tuple[int, str]] = Counter(
            (group, item.kind) for item in items for group in {club[game] for game in item.game_ids}
        )
        for group in facts.pages.clubs:
            opponent = walk.store.opponent(sport, group)
            assert opponent is not None
            for kind in Collectibles.model_fields:
                got = getattr(opponent.collectibles, kind)
                assert got == per_club[(group, kind)], f"{sport.value} opponent {group} {kind}"


# --- Titles (T75) ----------------------------------------------------------------------------


def test_every_titles_shelf_adds_up_and_no_two_titles_share_a_game(walk: Walk) -> None:
    page = walk.store.titles()
    assert len(page.latest) == LATEST
    for order, sport in enumerate(page.sports):
        assert sport.count == sum(len(g.wins) for g in sport.groups), sport.sport.value
        assert [len(g.wins) for g in sport.groups] == sorted(
            (len(g.wins) for g in sport.groups), reverse=True
        ), sport.sport.value
        # every title of the sport, not only the latest: no game won two titles
        wins = wins_of(order, walk.store.model.facts(sport.sport))
        games = [win.game.id for win in wins if win.game is not None]
        assert len(games) == len(set(games)), f"{sport.sport.value}: two titles share a game"


def test_every_cup_opens_a_season_page_that_holds_that_very_title(walk: Walk) -> None:
    page = walk.store.titles()
    for sport in page.sports:
        refs = walk.store.model.facts(sport.sport).refs
        # what each season page says it won: (shelf name, edition or season label)
        held: dict[str, set[tuple[str, str]]] = {}
        for found, season in walk.pages:
            if found is sport.sport:
                held[season.season.slug] = {
                    (
                        titles.group_key(
                            refs.competitions[a.competition.id], titles.CHAMPIONSHIP_NAME
                        )[1],
                        a.edition or season.season.label,
                    )
                    for a in season.achievements
                    if a.title is not None
                }
        for shelf in sport.groups:
            for win in shelf.wins:
                assert (shelf.name, win.label) in held[win.slug], (
                    f"{sport.sport.value} {shelf.name} {win.label} is not on page {win.slug}"
                )
        for win in sport.promotions:
            assert (titles.PROMOTION_NAME, win.label) in held[win.slug], (
                f"{sport.sport.value} promotion {win.label} is not on page {win.slug}"
            )


# --- The players portal (T44) ----------------------------------------------------------------


def _expected_value(total: CareerTotals, stat: str) -> int | None:
    """The player page's number of a leaders stat."""
    if stat == "appearances":
        return total.games
    if stat in ("goals", "points"):
        return total.scored
    part = total.football or total.basketball
    assert part is not None
    return int(value) if (value := getattr(part, stat)) is not None else None


def _expected_partial(total: CareerTotals, stat: str) -> bool | None:
    """Whether some game lacks the stat, by what the player page says; ``None`` when it does not
    say it per stat (basketball's assists and rebounds)."""
    if stat == "appearances":
        return False
    if stat in ("goals", "points"):
        return total.scored_games < total.games
    if total.football is None:
        return None
    known = total.football.assist_games if stat == "assists" else total.football.card_games
    return known < total.games


def test_every_row_and_leader_of_the_players_portal_is_the_player_pages(walk: Walk) -> None:
    by_sport = {
        sport: {p.person.id: p for p in walk.players if p.sport is sport} for sport in Sport
    }
    for sport in Sport:
        pages = by_sport[sport]
        players = walk.store.player_list(sport).players
        assert {row.id for row in players} == set(pages), sport.value
        for row in players:
            page = pages[row.id]
            where = f"{sport.value} {row.name}"
            total = page.total
            assert (row.games, row.scored) == (total.games, total.scored), where
            partial = total.scored is not None and total.scored_games < total.games
            assert row.scored_partial == partial, where
            seasons = [s for period in page.periods for s in period.seasons]
            assert row.seasons == len(seasons), where
            assert row.position == page.position, where
            decades = sorted({s.season.start_year // 10 * 10 for s in seasons})
            assert row.decades == decades, where
            assert [(s.first_year, s.last_year, s.current) for s in row.spells] == [
                (p.first_game.year, p.last_game.year, p.current) for p in page.periods
            ], where
            assert row.last_game == page.periods[-1].last_game, where
        leaders = walk.store.player_leaders(sport)
        for each in leaders.lists:
            for kind in each.kinds:
                full = walk.store.player_leaders_full(sport, kind.kind, each.stat)
                assert full is not None
                assert (full.count, full.rows[:7]) == (kind.count, kind.rows)
                expected = {}
                for person_id, page in pages.items():
                    total_of = (
                        page.total
                        if kind.kind == "all"
                        else next((k.total for k in page.kinds if k.kind == kind.kind), None)
                    )
                    value = None if total_of is None else _expected_value(total_of, each.stat)
                    if total_of is not None and value:
                        expected[person_id] = (value, _expected_partial(total_of, each.stat))
                where = f"{sport.value} {kind.kind} {each.stat}"
                assert set(expected) == {r.person_id for r in full.rows}, where
                for r in full.rows:
                    value, lacking = expected[r.person_id]
                    who = f"{where} {pages[r.person_id].person.name}"
                    assert r.value == value, who
                    if lacking is not None:
                        assert r.partial == lacking, who
                    elif r.partial:  # the page only says that some basketball stat is partial
                        total_of = next(
                            (k.total for k in pages[r.person_id].kinds if k.kind == kind.kind),
                            pages[r.person_id].total,
                        )
                        assert total_of.basketball and total_of.basketball.partial, who


def test_the_most_titled_players_have_the_titles_of_their_pages(walk: Walk) -> None:
    for sport in Sport:
        expected = {}
        for page in walk.players:
            if page.sport is sport:
                won = sum(len(g.seasons) for g in page.titles if g.title != "promotion")
                if won:
                    expected[page.person.id] = won
        found = walk.store.player_titles(sport, everyone=True)
        assert {p.id: p.titles for p in found.players} == expected, sport.value
        assert found.count == len(found.players), sport.value
        assert walk.store.player_titles(sport, everyone=False).players == found.players[:TITLED_TOP]
        counts = [p.titles for p in found.players]
        assert counts == sorted(counts, reverse=True), sport.value
        for player in found.players:
            assert sum(c.count for c in player.cups) == player.titles, player.name


def _origin_of(page: PlayerPage) -> str | None:
    if page.home_player:
        return "home"
    if page.naturalized:
        return "naturalized"
    return "foreign" if page.foreign else None


def test_every_filter_of_the_players_lists_leaves_who_the_player_pages_say(walk: Walk) -> None:
    for sport in Sport:
        pages = {p.person.id: p for p in walk.players if p.sport is sport}
        squad = walk.store.current_squad(sport)
        listed = {m.player_id for m in squad.players if m.player_id is not None}
        for member in squad.players:
            page = None if member.player_id is None else pages[member.player_id]
            assert member.games == (0 if page is None else page.total.games), member.name
        rows = {row.id: row for row in walk.store.player_list(sport).players}
        for person_id, row in rows.items():
            page = pages[person_id]
            where = f"{sport.value} {row.name}"
            assert (row.origin, row.in_squad) == (_origin_of(page), person_id in listed), where
            won = sum(len(g.seasons) for g in page.titles if g.title != "promotion")
            assert (row.titles, sum(c.count for c in row.cups)) == (won, won), where
            has = [
                ("song", page.song is not None),
                ("stickers", page.album.stickers > 0),
                ("photos", page.album.photos > 0),
                ("coach", page.as_coach is not None),
            ]
            assert row.on_site == [name for name, there in has if there], where

        found = walk.store.player_leaders(sport)
        chosen = [PlayerFilter(origin=origin) for origin in get_args(OriginName)]
        chosen += [
            PlayerFilter(position=p) for p in {row.position or "none" for row in rows.values()}
        ]
        chosen += [PlayerFilter(when=when) for when in ["now", *map(str, found.decades)]]
        chosen.append(PlayerFilter(origin="home", when="now"))
        for each in chosen:
            left = {
                i
                for i, row in rows.items()
                if (each.origin is None or row.origin == each.origin)
                and (each.position is None or (row.position or "none") == each.position)
                and (each.when != "now" or row.in_squad)
                and (each.when in (None, "now") or int(each.when) in row.decades)
            }
            where = f"{sport.value} {each}"
            full = walk.store.player_leaders_full(sport, "all", "appearances", each)
            assert full is not None
            assert (full.count, {r.person_id for r in full.rows}) == (len(left), left), where
            for cup in (None, *get_args(TitleFilterName)):
                titled = walk.store.player_titles(sport, each, cup=cup, everyone=True)
                drawn = TITLE_FILTERS.get(cup) if cup else None
                expected = {
                    i: sum(c.count for c in rows[i].cups if drawn is None or c.cup in drawn)
                    for i in left
                }
                assert {p.id: p.titles for p in titled.players} == {
                    i: count for i, count in expected.items() if count
                }, f"{where} {cup}"
                assert titled.count == len(titled.players), f"{where} {cup}"


def test_every_average_is_the_player_pages_numbers_over_his_games(walk: Walk) -> None:
    for sport in Sport:
        pages = {p.person.id: p for p in walk.players if p.sport is sport}
        places = 2 if sport is Sport.FOOTBALL else 1
        for each in walk.store.player_leaders(sport, per_game=True).lists:
            for kind in each.kinds:
                full = walk.store.player_leaders_full(sport, kind.kind, each.stat, per_game=True)
                assert full is not None and kind.least is not None
                assert (full.count, full.rows[:7]) == (kind.count, kind.rows)
                values = [row.value for row in full.rows]
                assert values == sorted(values, reverse=True)
                for row in full.rows:
                    page = pages[row.person_id]
                    total = (
                        page.total
                        if kind.kind == "all"
                        else next(k.total for k in page.kinds if k.kind == kind.kind)
                    )
                    where = f"{sport.value} {kind.kind} {each.stat} {page.person.name}"
                    assert total.games >= kind.least and row.value > 0, where
                    # Where every game of his is known, the page's sum over its games.
                    if not row.partial:
                        value = _expected_value(total, each.stat)
                        assert value is not None, where
                        assert row.value == round(value / total.games, places), where


def test_every_name_of_the_wikis_squad_lists_is_in_the_squad(walk: Walk) -> None:
    raw = repo_data_dir() / "raw/cargo/lookups/current_squads.json"
    listed = {
        row["_pageName"]: name_list(row["wikitext"])
        for row in json.loads(raw.read_text(encoding="utf-8"))
    }
    for config in SPORTS:
        squad = walk.store.current_squad(Sport(config.sport))
        names = set(listed[config.squad_template])  # a name listed twice is kept once
        assert sorted(member.name for member in squad.players) == sorted(names), config.sport
        for member in squad.players:
            if member.player_id is not None:
                assert walk.store.player(member.player_id) is not None, member.name


def test_the_portals_shirt_numbers_are_the_season_pages(walk: Walk) -> None:
    """One player, one number: whoever wore one this season has it on both pages (T127)."""
    for sport in Sport:
        portal = walk.store.current_squad(sport)
        page = next(p for s, p in walk.pages if s is sport and p.season.id == portal.season.id)
        worn = {p.person.id: p.number for p in page.squad.players if p.number is not None}
        both = [m for m in portal.players if m.player_id in worn]
        assert both, sport
        assert [(m.name, m.number) for m in both] == [
            (m.name, worn[m.player_id]) for m in both if m.player_id is not None
        ], sport


# --- The game search (T13) -------------------------------------------------------------------


def _fastest(ask: Callable[[], BaseModel | None]) -> tuple[float, int]:
    """(Seconds, characters) of the best of five asks: what the answer costs, not the machine."""
    times = []
    for _ in range(5):
        start = time.perf_counter()
        answer = ask()
        times.append(time.perf_counter() - start)
    assert answer is not None
    return min(times), len(answer.model_dump_json())


def test_a_searched_clubs_record_is_its_pages(walk: Walk) -> None:
    for sport in Sport:
        club = walk.store.opponents(sport).opponents[0]
        found = walk.store.game_search(sport, SearchQuery(opponent=club.id))
        assert found is not None
        assert found.record.model_dump() == club.record.model_dump(), sport.value


def test_no_game_counts_twice_in_a_short_filter(walk: Walk) -> None:
    for sport in Sport:
        found = walk.store.game_search(sport, SearchQuery(official="all"))
        assert found is not None
        for name in ("kind", "stage", "place", "result", "decade"):
            counted = sum(choice.games for choice in getattr(found.choices, name))
            assert 0 < counted <= found.total, (sport.value, name)
        # A huge margin is also a big one; the others do not meet.
        margins = {choice.value: choice.games for choice in found.choices.margin}
        assert margins.get("huge", 0) <= margins["big"], sport.value
        assert margins["close"] + margins["big"] <= found.total, sport.value


def test_the_search_answers_fast_and_small(walk: Walk) -> None:
    sport = max(Sport, key=lambda each: len(walk.store.model.facts(each).games))
    for limit, size in ((30, MAX_SEARCH_ANSWER), (300, MAX_LONGEST_SEARCH_ANSWER)):
        query = SearchQuery(official="all", limit=limit)
        seconds, characters = _fastest(partial(walk.store.game_search, sport, query))
        assert characters < size, limit
        # 300 games are built in about 30 ms: only the page's own first ask is held to the time.
        assert limit > 30 or seconds < MAX_SEARCH_SECONDS
    for each in Sport:
        for name in ("opponent", "competition", "season", "venue", "coach"):
            seconds, characters = _fastest(
                partial(walk.store.game_choices, each, name, SearchQuery(official="all"))
            )
            assert seconds < MAX_SEARCH_SECONDS, (each.value, name)
            assert characters < MAX_CHOICES_ANSWER, (each.value, name)


# --- Competitions ----------------------------------------------------------------------------


def test_every_listed_competition_adds_up_to_its_card_and_its_seasons(walk: Walk) -> None:
    for entry in walk.store.pages().sports:
        cards = {row.id: row for row in walk.store.competitions(entry.sport).competitions}
        assert list(cards) and sorted(cards) == entry.competitions
        for competition, card in cards.items():
            page = walk.store.competition(entry.sport, competition)
            every = walk.store.competition_games(entry.sport, competition)
            where = f"{entry.sport.value} competition {competition}"
            assert page is not None and every is not None, where
            view, r = page.view, page.view.record
            assert r == card.record, where
            assert (page.won, page.runner_up) == (card.won, card.runner_up), where
            assert r.wins + r.draws + r.losses + r.no_result == r.games == len(every.games), where
            assert sum(s.games for s in page.seasons) == r.games, where
            for season in page.seasons:
                assert season.games >= season.wins + season.draws + season.losses, where
                assert season.games or season.achievements, where
            assert page.games == every.games[:FIRST_GAMES], where
            assert (view.memory is None) == (r.games <= 5), where
            assert view.leaders is None or r.games > 5, where
            assert not view.competitions, where


def test_a_competitions_titles_are_the_titles_pages(walk: Walk) -> None:
    for order, sport in enumerate(walk.store.titles().sports):
        facts = walk.store.model.facts(sport.sport)
        refs = facts.refs
        won: Counter[tuple[str, str]] = Counter()
        promotions: Counter[tuple[str, str]] = Counter()
        listed: set[int] = set()
        for card in walk.store.competitions(sport.sport).competitions:
            page = walk.store.competition(sport.sport, card.id)
            assert page is not None
            listed.add(page.id)
            titled = [
                (season.season, each)
                for season in page.seasons
                for each in season.achievements
                if each.title is not None
            ]
            assert page.won == len(titled), f"{sport.sport.value} competition {page.id}"
            for season_ref, each in titled:
                label = each.edition or season_ref.label
                if each.title == "promotion":
                    promotions[(season_ref.slug, label)] += 1
                    continue
                competition = refs.competitions[each.competition.id]
                won[(titles.group_key(competition, titles.CHAMPIONSHIP_NAME)[1], label)] += 1
        # A title whose competition has no game has no page: the shelves have those too.
        for win in wins_of(order, facts):
            if win.competition.group_id in listed:
                continue
            if shelf_rules.won_kind(win.competition) is shelf_rules.TitleKind.PROMOTION:
                promotions[(win.slug, win.label)] += 1
            else:
                key = titles.group_key(win.competition, titles.CHAMPIONSHIP_NAME)[1]
                won[(key, win.label)] += 1
        shelves = Counter((each.name, win.label) for each in sport.groups for win in each.wins)
        assert won == shelves, sport.sport.value
        assert promotions == Counter((w.slug, w.label) for w in sport.promotions), sport.sport.value


def test_every_link_to_a_competition_is_to_a_listed_page(walk: Walk) -> None:
    listed = {entry.sport: set(entry.competitions) for entry in walk.store.pages().sports}
    for sport in Sport:
        refs = walk.store.model.facts(sport).refs
        for game in walk.details[sport]:
            official = refs.competitions[game.competition.id].is_official
            assert (game.competition_page_id is not None) == official, game.id
            assert game.competition_page_id is None or game.competition_page_id in listed[sport]
    for sport, season in walk.pages:
        assert set(season.competition_pages.values()) <= listed[sport], season.season.label


# --- The tickets and posters portals (T183, T193) --------------------------------------------


@pytest.mark.parametrize("kinds", [("ticket", "season_card"), ("poster",)])
def test_every_item_of_a_portals_kinds_is_in_it_and_the_tiles_count_them(
    walk: Walk, kinds: tuple[ItemKind, ...]
) -> None:
    ask = walk.store.posters if "poster" in kinds else walk.store.tickets
    listed = {sport: ask(sport).items for sport in Sport}
    for sport, items in listed.items():
        rows = read_rows(repo_data_dir() / "static" / sport.value / "items.json", Item)
        held = [r.files[0].wiki_page_id for r in rows if r.kind in kinds]
        assert sorted(item.wiki_page_id for item in items) == sorted(held), sport.value
    for sport, page in walk.pages:
        shown = sum(page.season.label in item.seasons for item in listed[sport])
        tile = sum(getattr(page.collectibles, kind) for kind in kinds)
        assert shown == tile, _where(sport, page)
    for sport in Sport:
        for club in walk.store.opponents(sport).opponents:
            opponent = walk.store.opponent(sport, club.id)
            assert opponent is not None
            shown = sum(any(g.club_id == club.id for g in item.games) for item in listed[sport])
            tile = sum(getattr(opponent.collectibles, kind) for kind in kinds)
            assert shown == tile, f"{sport.value} {club.name}"
