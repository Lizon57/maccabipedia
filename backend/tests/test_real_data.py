"""Invariants of the committed ``data/`` (T37): rules that hold for every season, game and title,
today and on the whole wiki. No fact of a committed game is pinned here: facts are in the sample
(``tests/sample.py``). One load and one walk over all games, shared by every test.
"""

import json
import re
from collections.abc import Iterable
from dataclasses import dataclass
from itertools import pairwise
from pathlib import Path

import pytest

from maccabipedia.api.schemas import SEASON_SLUG_PATTERN, GameDetail, GameSummary, SeasonGames
from maccabipedia.api.store.static import StaticStore
from maccabipedia.domain.enums import Sport
from maccabipedia.paths import repo_data_dir
from maccabipedia.text.names import is_placeholder_name

MAX_SEASON_ANSWER = 60_000  # characters: a season page stays a small answer, with room to grow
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


@pytest.fixture(scope="module")
def walk() -> Walk:
    store = StaticStore.load(repo_data_dir())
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
    return Walk(pages, details)


def _where(sport: Sport, page: SeasonGames) -> str:
    return f"{sport.value} {page.season.slug}"


# --- Seasons ---------------------------------------------------------------------------------


def test_every_slug_is_valid_and_every_answer_is_small(walk: Walk) -> None:
    for sport, page in walk.pages:
        assert re.fullmatch(SEASON_SLUG_PATTERN, page.season.slug), _where(sport, page)
        assert len(page.model_dump_json()) < MAX_SEASON_ANSWER, _where(sport, page)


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
        expected = {p.person.id for p in squad.players if best > 0 and p.scored == best}
        assert top == expected, f"{where}: the top scorers are not those with the most"
        credited = sum(p.clean_sheets for p in squad.players)
        assert credited <= page.record.clean_sheets, where
        if sport is not Sport.FOOTBALL:
            assert credited == 0, f"{where}: clean sheets outside football"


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


# --- Guard -----------------------------------------------------------------------------------


def test_only_the_committed_data_checks_read_the_committed_data() -> None:
    tests = Path(__file__).parent
    readers = {
        path.name
        for path in tests.rglob("*.py")
        if "repo_data_dir" in path.read_text(encoding="utf-8")
    }
    assert readers == READS_COMMITTED_DATA, "a test file reads data/: use the sample instead"
