"""A season's squad (T30): rows of its **official** games -> the `Squad` response model.

Store-agnostic and pure (D65): a store passes the season's official games, their boxscore rows
and head coaches, the profiles, the captains and staff the season page names. Every rule is in
`domain/squad.py`; nothing is stored beyond the dataset's tables.
"""

from collections import defaultdict
from collections.abc import Collection, Mapping, Sequence
from dataclasses import dataclass, field
from datetime import date

from maccabipedia.api.assemble import person_ref
from maccabipedia.api.boxscore import BoxscoreRows
from maccabipedia.api.schemas import (
    PositionName,
    Squad,
    SquadCoach,
    SquadPlayer,
    SquadStaff,
)
from maccabipedia.domain import rules, squad
from maccabipedia.domain.enums import Position, Sport
from maccabipedia.domain.models import Game, Official, Person, Profile, SeasonStaff
from maccabipedia.text.names import canonical_text, is_placeholder_name

POSITION_NAMES: dict[Position, PositionName] = {
    Position.GOALKEEPER: "goalkeeper",
    Position.DEFENDER: "defender",
    Position.MIDFIELDER: "midfielder",
    Position.ATTACKER: "attacker",
    Position.GUARD: "guard",
    Position.FORWARD: "forward",
    Position.CENTER: "center",
    Position.LIBERO: "libero",
    Position.OUTSIDE_HITTER: "outside_hitter",
    Position.SETTER: "setter",
    Position.MIDDLE_BLOCKER: "middle_blocker",
    Position.OPPOSITE: "opposite",
}


@dataclass
class _Tally:
    """What one person did in the season's official games."""

    games: int = 0
    scored: int | None = None  # null while every line of his is null
    clean_sheets: int = 0
    captain_games: int = 0
    worn: list[tuple[date, int, int | None]] = field(default_factory=list)


def _points(sport: Sport, rows: BoxscoreRows, line: int, goals: Mapping[int, int]) -> int | None:
    """The points of one line: goals (football, an own goal is nobody's), else the stat line."""
    if sport is Sport.FOOTBALL:
        return goals.get(line, 0)
    if sport is Sport.BASKETBALL:
        return rows.basketball[line].points if line in rows.basketball else None
    return rows.volleyball[line].points if line in rows.volleyball else None


def _tallies(
    sport: Sport, games: Sequence[Game], boxes: Mapping[int, BoxscoreRows]
) -> dict[int, _Tally]:
    tallies: dict[int, _Tally] = defaultdict(_Tally)
    for game in games:
        rows = boxes.get(game.id)
        if rows is None:
            continue
        events: dict[int, set[str]] = defaultdict(set)
        goals: dict[int, int] = defaultdict(int)
        for event in rows.events:
            events[event.line].add(event.event)
            if event.event == "goal" and event.how != "own_goal":
                goals[event.line] += 1
        clean = rules.is_clean_sheet(game, sport)
        by_person: dict[int, list[int]] = defaultdict(list)
        for index, line in enumerate(rows.lineups):
            if line.side == "maccabi":
                by_person[line.person_id].append(index)
        for person_id, indexes in by_person.items():
            tally = tallies[person_id]
            lines = [rows.lineups[index] for index in indexes]
            if any(squad.took_part(sport, line, events[line.line]) for line in lines):
                tally.games += 1
            if clean and any(squad.is_starting_goalkeeper(line) for line in lines):
                tally.clean_sheets += 1
            if any(line.captain for line in lines):
                tally.captain_games += 1
            for line in lines:
                tally.worn.append((game.played_on, game.id, line.number))
                points = _points(sport, rows, line.line, goals)
                if points is not None:
                    tally.scored = (tally.scored or 0) + points
    return tallies


def _coaches(
    games: Sequence[Game], officials: Mapping[int, Sequence[Official]], people: Mapping[int, Person]
) -> list[SquadCoach]:
    coached = [
        (game, official.person_id)
        for game in games
        for official in officials.get(game.id, ())
        if official.side == "maccabi" and official.role == "head_coach"
    ]
    tallies = squad.tally_coaches(coached)
    ordered = sorted(tallies, key=lambda person: (tallies[person].first_game, people[person].name))
    return [
        SquadCoach(
            person=person_ref(people[person]),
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
    sport: Sport,
    games: Sequence[Game],
    boxes: Mapping[int, BoxscoreRows],
    officials: Mapping[int, Sequence[Official]],
    profiles: Mapping[int, Profile],
    stored_captains: Collection[int],
    staff: Sequence[SeasonStaff],
    people: Mapping[int, Person],
) -> Squad:
    """The squad of one season. ``games`` are its official games, in date order."""
    tallies = _tallies(sport, games, boxes)
    scored = {
        person: tally.scored
        for person, tally in tallies.items()
        if not is_placeholder_name(people[person].name)
    }
    top = squad.top_scorers(scored)
    captains = squad.season_captains(
        stored_captains, {person: tally.captain_games for person, tally in tallies.items()}
    )
    players: list[tuple[tuple[int, int, int, str], SquadPlayer]] = []
    for person_id in scored:
        tally = tallies[person_id]
        profile = profiles.get(person_id)
        position = None if profile is None else profile.position
        player = SquadPlayer(
            person=person_ref(people[person_id]),
            number=squad.main_number(sport, tally.worn),
            position=None if position is None else POSITION_NAMES[position],
            games=tally.games,
            scored=tally.scored,
            clean_sheets=tally.clean_sheets,
            captain=person_id in captains,
            home_player=profile is not None and profile.home_player,
            naturalized=profile is not None and profile.naturalized,
            foreign=profile is not None and profile.foreign,
            top_scorer=person_id in top,
        )
        key = squad.player_sort_key(position, tally.games, tally.scored, player.person.name)
        players.append((key, player))
    partial = any(
        squad.needs_lineup(game)
        and squad.lineup_is_partial(
            sport,
            sum(1 for line in boxes[game.id].lineups if line.side == "maccabi")
            if game.id in boxes
            else 0,
        )
        for game in games
    )
    return Squad(
        coaches=_coaches(games, officials, people),
        staff=_staff(staff),
        players=[player for _, player in sorted(players, key=lambda item: item[0])],
        lineups_partial=partial,
    )
