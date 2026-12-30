"""The game search (T13) on the sample, against a plain count written here: for every game of a
sport, the values it has for each filter, read off the card a list of games shows."""

import itertools
from collections.abc import Iterator, Mapping, Sequence
from dataclasses import replace
from datetime import timedelta
from typing import Any

import pytest
from fastapi.testclient import TestClient

from maccabipedia.api.app import create_app
from maccabipedia.api.pages import search
from maccabipedia.api.parts import games_list
from maccabipedia.api.schemas.common import ListedGame
from maccabipedia.api.schemas.search import Choice, GameSearch, LongFilterName, SearchQuery
from maccabipedia.api.store.store import Store
from maccabipedia.domain.enums import Sport
from tests.api.conftest import SampleIds

LONG: tuple[LongFilterName, ...] = ("opponent", "competition", "season", "venue", "coach")
SHORT = ("kind", "stage", "place", "result", "decade", "margin")
# Choosing a filter of a pair on the page lets go of the other, so its counts put aside both.
PAIRS = ({"kind", "competition"}, {"season", "decade"})

Values = dict[str, set[Any]]


def _stage(fixture: str) -> str | None:
    words = fixture.split()
    for first, second in itertools.pairwise(words):
        rounds = first in ("חצי", "רבע", "שמינית") and "בית" not in words
        if rounds and second in ("גמר", "הגמר"):
            return {"חצי": "semi", "רבע": "quarter", "שמינית": "last16"}[first]
    return "final" if "גמר" in words else None


def _margins(sport: Sport, card: ListedGame) -> set[str]:
    if card.awarded is not None or card.score is None:
        return set()
    apart = 0 if card.penalties else abs(card.score.maccabi - card.score.opponent)
    close, big, huge = {
        Sport.FOOTBALL: (range(1, 2), 3, 5),
        Sport.BASKETBALL: (range(6), 20, 30),
        Sport.VOLLEYBALL: (range(1, 2), 3, None),
    }[sport]
    found = {"close"} if apart in close else set()
    if apart >= big:
        found.add("big")
    if huge is not None and apart >= huge:
        found.add("huge")
    return found


def _values(store: Store, sport: Sport) -> list[tuple[ListedGame, Values]]:
    """Every game of the sport, newest first, with its values."""
    facts = store.model.facts(sport)
    out = []
    for card in games_list.listed(facts, facts.games):
        coaches = {
            row.person_id
            for row in facts.officials.get(card.id, [])
            if row.side == "maccabi" and not facts.people[row.person_id].name.startswith("לא")
        }
        venue = None if card.venue is None else facts.refs.venues[card.venue.id].group_id
        values: Values = {
            "opponent": {card.opponent.id},
            "competition": {card.competition_group_id},
            "kind": {card.competition.kind},
            "stage": {_stage(card.fixture or "")} - {None},
            "place": {card.home_away} - {None},
            "result": {card.result} - {None},
            "season": {card.season.slug},
            "decade": {card.season.start_year // 10 * 10},
            "venue": {venue} - {None},
            "coach": coaches,
            "margin": _margins(sport, card),
        }
        out.append((card, values))
    return out


Games = list[tuple[ListedGame, Values]]


def _found(games: Games, asked: Mapping[str, Any], *, every: bool = False) -> list[ListedGame]:
    return [
        card
        for card, values in games
        if (every or card.competition.official)
        and all(value in values[name] for name, value in asked.items())
    ]


def _count(games: Games, asked: Mapping[str, Any], name: str, value: Any, *, every: bool) -> int:
    aside = next((pair for pair in PAIRS if name in pair), {name})
    others = {key: each for key, each in asked.items() if key not in aside}
    return len(_found(games, {**others, name: value}, every=every))


def _mixes(games: Games) -> Iterator[dict[str, Any]]:
    """Nothing; each value of each filter alone; then filters two and three at a time, with the
    values of a game, and of two games so that some find nothing."""
    yield {}
    for name in (*LONG, *SHORT):
        for value in sorted({each for _, values in games for each in values[name]}, key=str):
            yield {name: value}
    official = [values for card, values in games if card.competition.official]
    richest = max(official, key=lambda values: sum(map(bool, values.values())))
    for other in (richest, official[0]):
        for names in itertools.combinations((*LONG, *SHORT), 2):
            sources = dict(zip(names, (richest, other), strict=True))
            if all(sources[name][name] for name in names):
                yield {name: min(sources[name][name], key=str) for name in names}
    mixed = ("kind", "competition", "season", "decade", "result")
    for three in itertools.combinations(mixed, 3):
        yield {name: min(richest[name], key=str) for name in three}


def _search(store: Store, sport: Sport, **asked: Any) -> GameSearch:
    found = store.game_search(sport, SearchQuery(**asked))
    assert found is not None, asked
    return found


def _expected_record(cards: list[ListedGame]) -> dict[str, int]:
    scores = [card.score for card in cards if card.score is not None]
    return {
        "games": len(cards),
        "wins": sum(card.result == "win" for card in cards),
        "draws": sum(card.result == "draw" for card in cards),
        "losses": sum(card.result == "loss" for card in cards),
        "no_result": sum(card.result is None for card in cards),
        "scored": sum(score.maccabi for score in scores),
        "conceded": sum(score.opponent for score in scores),
        "clean_sheets": sum(score.opponent == 0 for score in scores),
    }


def _size(card: ListedGame, sign: int) -> tuple[int, int] | None:
    """How big a win (``sign`` 1) or a loss (-1) on the played score; ``None``: it is neither."""
    wanted = "win" if sign == 1 else "loss"
    if card.score is None or card.awarded is not None or card.result != wanted:
        return None
    mine, theirs = card.score.maccabi, card.score.opponent
    apart = (mine - theirs) * sign
    return (apart, mine if sign == 1 else theirs) if apart > 0 else None


def _ordered(cards: list[ListedGame], sort: str | None) -> list[ListedGame]:
    """``cards``: newest first."""
    if sort is None:
        return cards
    if sort == "old":
        return cards[::-1]
    sign = 1 if sort == "win" else -1
    ranked = [card for card in cards if _size(card, sign) is not None]
    ranked.sort(key=lambda card: _size(card, sign) or (0, 0), reverse=True)
    return ranked + [card for card in cards if _size(card, sign) is None]


@pytest.mark.parametrize("sport", list(Sport))
def test_what_is_found_is_the_plain_count(sample_store: Store, sport: Sport) -> None:
    games = _values(sample_store, sport)
    for every in (False, True):
        for asked in _mixes(games):
            found = _search(sample_store, sport, **asked, official="all" if every else None)
            cards = _found(games, asked, every=every)
            where = f"{asked} every={every}"
            assert found.total == len(cards), where
            assert found.record.model_dump() == _expected_record(cards), where
            assert found.games == cards[:30], where
            assert found.first == (cards[-1] if cards else None), where
            assert found.last == (cards[0] if cards else None), where
            wins = _ordered(cards, "win")
            assert found.biggest_win == (wins[0] if wins and _size(wins[0], 1) else None), where


@pytest.mark.parametrize("sport", list(Sport))
def test_every_choice_is_counted_with_its_own_filter_or_pair_put_aside(
    sample_store: Store, sport: Sport
) -> None:
    games = _values(sample_store, sport)
    for every in (False, True):
        official: dict[str, Any] = {"official": "all" if every else None}
        for asked in _mixes(games):
            short = _search(sample_store, sport, **asked, **official).choices
            for name in SHORT:
                for choice in getattr(short, name):
                    value = int(choice.value) if name == "decade" else choice.value
                    expected = _count(games, asked, name, value, every=every)
                    assert choice.games == expected, (asked, name, value, every)
        # The long lists cost a pass each, so fewer mixes: every third.
        for asked in itertools.islice(_mixes(games), 0, None, 3):
            query = SearchQuery(**asked, **official)
            for name in LONG:
                listed = sample_store.game_choices(sport, name, query)
                assert listed is not None
                values = {str(v): v for _, have in games for v in have[name]}
                assert sorted(choice.value for choice in listed.choices) == sorted(values)
                for choice in listed.choices:
                    expected = _count(games, asked, name, values[choice.value], every=every)
                    assert choice.games == expected, (asked, name, choice.value, every)


@pytest.mark.parametrize(
    ("filters", "one", "other"),
    [(("kind", "competition"), "kind", "competition"), (("season", "decade"), "season", "decade")],
)
def test_choosing_one_of_a_pair_leaves_the_others_choices(
    sample_store: Store, filters: tuple[str, str], one: str, other: str
) -> None:
    games = _values(sample_store, Sport.FOOTBALL)
    _, values = next(item for item in games if item[0].competition.official)

    def counts(**asked: Any) -> list[dict[str, int]]:
        out = []
        for name in filters:
            choices: Sequence[Choice]
            if name in SHORT:
                short = _search(sample_store, Sport.FOOTBALL, **asked).choices
                choices = getattr(short, name)
            else:
                long = next(each for each in LONG if each == name)
                listed = sample_store.game_choices(Sport.FOOTBALL, long, SearchQuery(**asked))
                assert listed is not None
                choices = listed.choices
            out.append({choice.value: choice.games for choice in choices})
        return out

    nothing = counts()
    assert sum(games > 0 for games in nothing[0].values()) > 1
    for name in (one, other):
        assert counts(**{name: min(values[name], key=str)}) == nothing, name
    both = {name: min(values[name], key=str) for name in filters}
    assert counts(**both) == nothing
    # What is found applies both.
    assert _search(sample_store, Sport.FOOTBALL, **both).total == len(_found(games, both))


@pytest.mark.parametrize("sport", list(Sport))
def test_the_orders_and_the_limit(sample_store: Store, sport: Sport) -> None:
    cards = _found(_values(sample_store, sport), {}, every=True)
    for sort in (None, "old", "win", "loss"):
        expected = _ordered(cards, sort)
        for limit in (30, 60, 300):
            found = _search(sample_store, sport, official="all", sort=sort, limit=limit)
            assert found.games == expected[:limit], (sort, limit)
            assert found.total == len(cards)
            # first and last go by date, whatever the sort
            assert (found.first, found.last) == (cards[-1], cards[0])


def test_a_long_answer_is_cut_at_the_limit_in_the_order_of_its_sort(sample_store: Store) -> None:
    """The sample has under 30 games of a sport: here football's, over and over, a day apart."""
    facts = sample_store.model.facts(Sport.FOOTBALL)
    day = facts.games[-1].played_on
    games = [
        game.model_copy(update={"id": 10_000 + n, "played_on": day + timedelta(days=n)})
        for n, game in enumerate(list(facts.games) * 5)
    ]
    index = search.build_index(replace(facts, games=games, officials={}))
    cards = games_list.listed(facts, games)
    official = [card for card in cards if card.competition.official]
    assert len(official) > 60
    for sort in (None, "old", "win", "loss"):
        expected = _ordered(official, sort)
        for limit in (30, 60, 300):
            found = search.build_search(index, SearchQuery(sort=sort, limit=limit))
            assert found is not None
            assert found.games == expected[:limit], (sort, limit)
            assert found.total == len(official)


def test_the_names_of_what_is_chosen(sample_store: Store) -> None:
    facts = sample_store.model.facts(Sport.FOOTBALL)
    games = _values(sample_store, Sport.FOOTBALL)
    card, values = next(
        item for item in games if all(item[1][name] for name in LONG) and item[0].venue
    )
    chosen = _search(
        sample_store,
        Sport.FOOTBALL,
        official="all",
        **{name: min(values[name], key=str) for name in LONG},
    ).chosen
    competition = facts.refs.competitions[card.competition.id]
    club = next(t for t in facts.refs.teams.values() if t.group_id == card.opponent.id)
    assert chosen.opponent == club.group_name
    assert chosen.competition == (competition.current_name or competition.name)
    assert chosen.season == card.season.label
    assert card.venue is not None
    assert chosen.venue == facts.refs.venues[card.venue.id].group_name
    assert chosen.coach == facts.people[min(values["coach"], key=str)].name
    assert _search(sample_store, Sport.FOOTBALL).chosen.model_dump() == dict.fromkeys(LONG)


def test_the_addresses_that_are_404(sample_store: Store, sample_ids: SampleIds) -> None:
    football, volleyball = (
        "/api/sports/football/games",
        "/api/sports/volleyball/games",
    )
    with TestClient(create_app(lambda: sample_store)) as client:
        assert client.get(f"{football}?opponent={sample_ids.club}&limit=300").status_code == 200
        assert client.get(f"{football}?margin=huge&decade=1900").status_code == 200
        assert client.get(f"{football}/choices/coach?sort=old").status_code == 200
        for address in (
            f"{football}?opponent=999999",
            f"/api/sports/basketball/games?opponent={sample_ids.club}",
            f"{football}?competition=999999",
            f"{football}?venue=999999",
            f"{football}?coach=999999",
            f"{football}?season=1800-01",
            f"{football}?season=1993",
            f"{football}/choices/season?opponent=999999",
            f"{football}/choices/nope",
            f"{volleyball}?margin=huge",
            f"{football}?result=nope",
            f"{football}?kind=",
            f"{football}?official=no",
            f"{football}?limit=31",
            f"{football}?limit=330",
            f"{football}?limit=030",
            f"{football}?decade=1995",
            f"{football}?opponent=0{sample_ids.club}",
            f"{football}?page=2",
            f"{football}?sort=old&sort=win",
            "/api/sports/handball/games",
        ):
            assert client.get(address).status_code == 404, address
