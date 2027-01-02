"""A season's squad (T30): rows of its **official** games -> the `Squad` response model.

Store-agnostic and pure (D65): it takes the sport's facts, the season's official games and the
captains and staff the season page names. Every rule is in
`domain/squad.py`; nothing is stored beyond the dataset's tables.
"""

from collections import defaultdict
from collections.abc import Collection, Container, Mapping, Sequence
from dataclasses import dataclass, field
from datetime import date

from maccabipedia.api.parts.assemble import person_ref, profile_marks
from maccabipedia.api.parts.facts import SportFacts
from maccabipedia.api.schemas.season import (
    Squad,
    SquadCoach,
    SquadPlayer,
    SquadStaff,
)
from maccabipedia.domain import known, leaders, squad
from maccabipedia.domain.appearances import Found, Totals
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.known import BoxscoreRows
from maccabipedia.domain.models import Game, Official, Person, SeasonStaff
from maccabipedia.text.names import canonical_text, is_placeholder_name


@dataclass
class _Tally:
    """What one person did in the season's official games."""

    totals: Totals
    clean_sheets: int = 0
    captain_games: int = 0
    worn: list[tuple[date, int, int | None]] = field(default_factory=list)


def _tallies(sport: Sport, official_games: Sequence[Game], found: Found) -> dict[int, _Tally]:
    tallies: dict[int, _Tally] = defaultdict(lambda: _Tally(Totals(sport)))
    for game in official_games:
        for person_id, appearance in found.get(game.id, {}).items():
            tally = tallies[person_id]
            tally.clean_sheets += appearance.clean_sheet
            tally.captain_games += appearance.captain
            tally.worn.extend((game.played_on, game.id, number) for number in appearance.numbers)
            if appearance.took_part:  # the player page's totals: one rule for both
                tally.totals.add(game, appearance)
    return tallies


def _recorded_games(
    sport: Sport, official_games: Sequence[Game], boxes: Mapping[int, BoxscoreRows]
) -> int:
    """The official games whose goals (football) or points are recorded: what the top scorer is
    named from."""
    count = 0
    for game in official_games:
        rows = boxes.get(game.id)
        if rows is None:
            continue
        if sport is Sport.FOOTBALL:
            count += known.goals_known(game, rows)
        else:
            count += known.points_recorded(sport, rows)
    return count


def _coaches(
    official_games: Sequence[Game],
    officials: Mapping[int, Sequence[Official]],
    people: Mapping[int, Person],
    pages: Container[int],
) -> list[SquadCoach]:
    coached = [
        (game, person_id)
        for game in official_games
        for person_id in squad.maccabi_head_coaches(officials.get(game.id, ()))
    ]
    tallies = squad.tally_coaches(coached)
    ordered = sorted(tallies, key=lambda person: (tallies[person].first_game, people[person].name))
    return [
        SquadCoach(
            person=person_ref(people[person], pages),
            first_game=tallies[person].first_game,
            last_game=tallies[person].last_game,
            games=tallies[person].games,
            wins=tallies[person].wins,
            draws=tallies[person].draws,
            losses=tallies[person].losses,
        )
        for person in ordered
    ]


def _staff(rows: Sequence[SeasonStaff]) -> list[SquadStaff]:
    """The page's staff in its order; a head coach comes from the games, so a row naming one
    is dropped."""
    return [
        SquadStaff(name=row.name, role=row.role)
        for row in sorted(rows, key=lambda row: row.line)
        if row.role is None or canonical_text(row.role) not in squad.HEAD_COACH_ROLES
    ]


def build_squad(
    facts: SportFacts,
    official_games: Sequence[Game],
    stored_captains: Collection[int],
    staff: Sequence[SeasonStaff],
) -> Squad:
    """The squad of one season. ``official_games`` are its own, in date order."""
    sport, people, pages, boxes = facts.sport, facts.people, facts.pages.players, facts.boxes
    profiles, found = facts.profiles, facts.found
    tallies = _tallies(sport, official_games, found)
    # Goals (football: known in at least half of his games, D115) or the points of the games he
    # played whose points are recorded: the player page's own rule (T73).
    scored = {
        person: tally.totals.scored_or_none
        for person, tally in tallies.items()
        if not is_placeholder_name(people[person].name)
    }
    ranked = leaders.is_named(_recorded_games(sport, official_games, boxes), len(official_games))
    top = squad.top_scorers(scored, named=ranked)
    captains = squad.season_captains(
        stored_captains, {person: tally.captain_games for person, tally in tallies.items()}
    )
    players: list[tuple[tuple[int, int, int, str], SquadPlayer]] = []
    for person_id in scored:
        tally = tallies[person_id]
        profile = profiles.get(person_id)
        position = None if profile is None else profile.position
        marks = profile_marks(profile)
        player = SquadPlayer(
            person=person_ref(people[person_id], pages),
            number=squad.main_number(sport, tally.worn),
            position=marks.position,
            games=tally.totals.games,
            scored=scored[person_id],
            scored_partial=tally.totals.scored_games < tally.totals.games,
            clean_sheets=tally.clean_sheets,
            captain=person_id in captains,
            home_player=marks.home_player,
            naturalized=marks.naturalized,
            foreign=marks.foreign,
            origin=marks.origin,
            top_scorer=person_id in top,
            height_cm=None if profile is None else profile.height_cm,
        )
        key = squad.player_sort_key(
            position, tally.totals.games, scored[person_id], player.person.name
        )
        players.append((key, player))
    partial = any(
        squad.needs_lineup(game)
        and squad.lineup_is_partial(
            sport,
            sum(1 for line in boxes[game.id].lineups if line.side == "maccabi")
            if game.id in boxes
            else 0,
        )
        for game in official_games
    )
    return Squad(
        coaches=_coaches(official_games, facts.officials, people, facts.pages.coaches),
        staff=_staff(staff),
        players=[player for _, player in sorted(players, key=lambda item: item[0])],
        scorers_ranked=ranked,
        lineups_partial=partial,
    )
