"""The players portal (T44): all players, the current squad and the all-time leaders of a sport,
and its most titled players (T93), shown on the portal and in the trophy cabinet.

Store-agnostic and pure (D65). Every number is the player page's own (`Totals`, the half rule):
`sport_sums` adds each player's official games up once, at load, and the answers read them. So
the leaders here are not `parts/leaders.py`'s, which counts a season's recorded games.
"""

from collections import Counter
from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass, field
from datetime import date

from maccabipedia.api.parts.assemble import person_ref, profile_marks, season_ref
from maccabipedia.api.parts.facts import SportFacts
from maccabipedia.api.parts.kinds import ALL, ORDER, kind_of
from maccabipedia.api.schemas.common import PersonRef
from maccabipedia.api.schemas.leaders import LeaderKindName
from maccabipedia.api.schemas.players import (
    CurrentSquad,
    PlayerLeaderKind,
    PlayerLeaderList,
    PlayerLeaderRow,
    PlayerLeaders,
    PlayerLeadersFull,
    PlayerList,
    PlayerRow,
    PlayerSpell,
    PlayerTitles,
    SquadMember,
    TitledPlayer,
)
from maccabipedia.api.schemas.titles import CupCount
from maccabipedia.domain import career, rules, shelf, squad, titles
from maccabipedia.domain.appearances import Totals
from maccabipedia.domain.enums import Position, Sport
from maccabipedia.domain.leaders import LeaderStatName
from maccabipedia.domain.models import (
    Achievement,
    Game,
    SquadListEntry,
)
from maccabipedia.domain.season_slug import season_years
from maccabipedia.text.names import search_text

# The leaders of each sport, in the page's order.
STATS: Mapping[Sport, tuple[LeaderStatName, ...]] = {
    Sport.FOOTBALL: ("goals", "appearances", "assists", "yellow"),
    Sport.BASKETBALL: ("points", "appearances", "assists", "rebounds"),
    Sport.VOLLEYBALL: ("points", "appearances"),
}
TOP = 7  # the rows a card shows before "הצג הכל"
TITLED_TOP = 5  # the same for "שיאני התארים": the leader and four more


@dataclass
class PlayerSums:
    """One player's official games added up: by kind of competition, his seasons and titles."""

    totals: dict[LeaderKindName, Totals] = field(default_factory=dict)
    # season -> the dates of his first and last game in it
    seasons: dict[career.SeasonKey, tuple[date, date]] = field(default_factory=dict)
    # his titles as his page counts them, less the promotions: no cup is drawn for one (D174)
    cups: Counter[titles.Cup] = field(default_factory=Counter)


def sport_sums(
    facts: SportFacts,
    official_games: Mapping[int, Sequence[Game]],
    shelves: Mapping[int, Sequence[Achievement]],
) -> dict[int, PlayerSums]:
    """``official_games``: each person's, in date order (`Careers`); ``shelves``:
    season id -> its achievement rows."""
    sport, refs, found = facts.sport, facts.refs, facts.found
    won = {
        season_id: Counter(
            titles.cup_of(each)
            for each in shelf.won_competitions(rows, refs.competitions)
            if shelf.won_kind(each) is not shelf.TitleKind.PROMOTION
        )
        for season_id, rows in shelves.items()
    }
    sums: dict[int, PlayerSums] = {}
    for person_id, his_games in official_games.items():
        if person_id not in facts.pages.players:
            continue
        mine = sums[person_id] = PlayerSums()
        season_ids: set[int] = set()
        for game in his_games:
            appearance = found[game.id][person_id]
            if not appearance.took_part:
                continue
            kind = kind_of(refs.competitions[game.competition_id])
            for name in (ALL,) if kind is None else (ALL, kind):
                totals = mine.totals.get(name)
                if totals is None:
                    totals = mine.totals[name] = Totals(sport)
                totals.add(game, appearance)
            season = season_years(refs.seasons[game.season_id].label)
            first = mine.seasons.get(season, (game.played_on, game.played_on))[0]
            mine.seasons[season] = (first, game.played_on)
            season_ids.add(game.season_id)
        for season_id in season_ids:
            mine.cups.update(won.get(season_id, {}))
    return sums


@dataclass(frozen=True)
class SportPlayers:
    """What the players portal of one sport reads."""

    facts: SportFacts
    sums: Mapping[int, PlayerSums]  # one per person with a page
    known_seasons: frozenset[career.SeasonKey]
    season_games: Sequence[Game]  # of the newest listed season
    squad: Sequence[SquadListEntry]


def _years(
    seasons: Mapping[career.SeasonKey, tuple[date, date]], keys: Iterable[career.SeasonKey]
) -> tuple[int, int]:
    """The years of his first and last game in these seasons."""
    dates = [seasons[key] for key in keys]
    return min(first for first, _ in dates).year, max(last for _, last in dates).year


def _row(rows: SportPlayers, person_id: int, mine: PlayerSums) -> PlayerRow:
    name = rows.facts.people[person_id].name
    profile = rows.facts.profiles.get(person_id)
    foreign_name = None if profile is None else profile.foreign_name
    totals = mine.totals[ALL]
    groups = career.split_periods(mine.seasons, rows.known_seasons)
    spells: list[PlayerSpell] = []
    for index, keys in enumerate(groups):
        first_year, last_year = _years(mine.seasons, keys)
        current = index == len(groups) - 1 and career.is_current(keys[-1], rows.known_seasons)
        spells.append(PlayerSpell(first_year=first_year, last_year=last_year, current=current))
    scored = totals.scored_or_none
    return PlayerRow(
        id=person_id,
        name=name,
        search=search_text(name, foreign_name),
        position=profile_marks(profile).position,
        spells=spells,
        seasons=len(mine.seasons),
        decades=sorted({first_year // 10 * 10 for first_year, _ in mine.seasons}),
        games=totals.games,
        scored=scored,
        scored_partial=scored is not None and totals.scored_games < totals.games,
        last_game=max(last for _, last in mine.seasons.values()),
    )


def build_list(rows: SportPlayers) -> PlayerList:
    players = [_row(rows, person_id, mine) for person_id, mine in rows.sums.items()]
    return PlayerList(
        sport=rows.facts.sport,
        players=sorted(players, key=lambda row: (-row.games, row.name, row.id)),
    )


def _numbers(rows: SportPlayers) -> dict[int, list[tuple[date, int, int | None]]]:
    """What each person wore in the newest season's official games, on the bench too: the season
    page's own rule (`squad._tallies`), so a player has one number on both."""
    worn: dict[int, list[tuple[date, int, int | None]]] = {}
    for game in rows.season_games:
        for person_id, appearance in rows.facts.found.get(game.id, {}).items():
            worn.setdefault(person_id, []).extend(
                (game.played_on, game.id, number) for number in appearance.numbers
            )
    return worn


def _coach(rows: SportPlayers) -> PersonRef | None:
    """The head coach of the latest official game."""
    facts = rows.facts
    official = rules.official_games(facts.games, facts.refs.competitions)
    if not official:
        return None
    coaches = squad.maccabi_head_coaches(facts.officials.get(official[-1].id, ()))
    return person_ref(facts.people[coaches[0]], facts.pages.coaches) if coaches else None


def build_squad(rows: SportPlayers) -> CurrentSquad:
    worn = _numbers(rows)
    facts = rows.facts
    members: list[tuple[tuple[int, int, int], SquadMember]] = []
    for entry in rows.squad:
        person_id = entry.person_id
        profile = None if person_id is None else facts.profiles.get(person_id)
        # What he wore this season, as the season page shows; before his first game of it, the
        # profile's number (football only: the other sports' profiles have none).
        number = None
        if person_id is not None:
            number = squad.main_number(facts.sport, worn.get(person_id, []))
        if number is None and profile is not None:
            number = profile.main_number
        position = None if profile is None else profile.position
        marks = profile_marks(profile)
        member = SquadMember(
            name=entry.name,
            player_id=person_id if person_id in facts.pages.players else None,
            number=number,
            position=marks.position,
            birth_date=None if profile is None else profile.birth_date,
            height_cm=None if profile is None else profile.height_cm,
            home_player=marks.home_player,
            naturalized=marks.naturalized,
            foreign=marks.foreign,
        )
        # by position, then number (none last in both); a tie keeps the wiki list's order
        key = (
            len(Position) + 1 if position is None else int(position),
            squad.MAX_SHIRT_NUMBER + 1 if number is None else number,
            entry.order,
        )
        members.append((key, member))
    return CurrentSquad(
        sport=facts.sport,
        season=season_ref(facts.seasons[-1]),
        coach=_coach(rows),
        players=[member for _, member in sorted(members, key=lambda item: item[0])],
    )


def _value(stat: LeaderStatName, totals: Totals) -> tuple[int | None, bool]:
    """The player page's number of one stat, and whether some game of his lacks it."""
    games = totals.games
    if stat == "appearances":
        return games, False
    if stat in ("goals", "points"):
        return totals.scored_or_none, totals.scored_games < games
    if totals.sport is Sport.FOOTBALL:
        if stat == "assists":
            return totals.assists_or_none, totals.assist_games < games
        return totals.yellow_or_none, totals.card_games < games
    return totals.sum_of(stat), totals.known[stat] < games


#: (-value, -games of the kind, name, person ID, partial): sorts as the list does.
type _Rank = tuple[int, int, str, int, bool]


def _ranked(rows: SportPlayers, kind: LeaderKindName, stat: LeaderStatName) -> list[_Rank]:
    """Everyone above 0: the best first, a tie by more games (of the kind), then name."""
    ranked: list[_Rank] = []
    for person_id, mine in rows.sums.items():
        totals = mine.totals.get(kind)
        if totals is None:
            continue
        value, partial = _value(stat, totals)
        if value is None or value <= 0:
            continue
        ranked.append(
            (-value, -totals.games, rows.facts.people[person_id].name, person_id, partial)
        )
    ranked.sort()  # the ID is unique, so ``partial`` never decides
    return ranked


def _leader_rows(ranked: list[_Rank]) -> list[PlayerLeaderRow]:
    """Built only for the ranks that are sent: thousands of players, 16 lists a request."""
    return [
        PlayerLeaderRow(person_id=person_id, value=-negated, partial=partial)
        for negated, _, _, person_id, partial in ranked
    ]


def _people(rows: SportPlayers, shown: set[int]) -> list[PersonRef]:
    people, pages = rows.facts.people, rows.facts.pages.players
    return [person_ref(people[person_id], pages) for person_id in sorted(shown)]


def build_leaders(rows: SportPlayers) -> PlayerLeaders:
    shown: set[int] = set()
    lists: list[PlayerLeaderList] = []
    for stat in STATS[rows.facts.sport]:
        kinds: list[PlayerLeaderKind] = []
        for kind in ORDER:
            everyone = _ranked(rows, kind, stat)
            top = _leader_rows(everyone[:TOP])
            shown.update(row.person_id for row in top)
            kinds.append(PlayerLeaderKind(kind=kind, count=len(everyone), rows=top))
        lists.append(PlayerLeaderList(stat=stat, kinds=kinds))
    return PlayerLeaders(sport=rows.facts.sport, people=_people(rows, shown), lists=lists)


def build_leaders_full(
    rows: SportPlayers, kind: LeaderKindName, stat: LeaderStatName
) -> PlayerLeadersFull | None:
    """``None`` when the sport has no list of the stat."""
    if stat not in STATS[rows.facts.sport]:
        return None
    everyone = _leader_rows(_ranked(rows, kind, stat))
    return PlayerLeadersFull(
        people=_people(rows, {row.person_id for row in everyone}),
        kind=kind,
        stat=stat,
        count=len(everyone),
        rows=everyone,
    )


def build_titles(rows: SportPlayers, *, everyone: bool) -> PlayerTitles:
    """Everyone with a title: the most first, a tie by more games, then name. The first
    ``TITLED_TOP``, or all of them."""
    ranked = sorted(
        (
            (
                -mine.cups.total(),
                -mine.totals[ALL].games,
                rows.facts.people[person_id].name,
                person_id,
            )
            for person_id, mine in rows.sums.items()
            if mine.cups
        ),
    )
    players = []
    for count, _, name, person_id in ranked if everyone else ranked[:TITLED_TOP]:
        mine = rows.sums[person_id]
        first_year, last_year = _years(mine.seasons, mine.seasons)
        players.append(
            TitledPlayer(
                id=person_id,
                name=name,
                first_year=first_year,
                last_year=last_year,
                current=career.is_current(max(mine.seasons), rows.known_seasons),
                titles=-count,
                cups=[
                    CupCount(cup=cup.value, count=mine.cups[cup])
                    for cup in titles.Cup
                    if mine.cups[cup]
                ],
            )
        )
    drawn = {cup for mine in rows.sums.values() for cup in mine.cups}
    return PlayerTitles(
        sport=rows.facts.sport,
        count=len(ranked),
        cups=[cup.value for cup in titles.Cup if cup in drawn],
        players=players,
    )
