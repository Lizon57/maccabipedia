"""A season's squad (T30): rows of its **official** games -> the `Squad` response model.

Store-agnostic and pure (D65): a store passes the season's official games, their boxscore rows
and head coaches, the profiles, the captains and staff the season page names. Every rule is in
`domain/squad.py`; nothing is stored beyond the dataset's tables.
"""

from collections import defaultdict
from collections.abc import Collection, Container, Mapping, Sequence
from dataclasses import dataclass, field
from datetime import date

from maccabipedia.api.assemble import person_ref
from maccabipedia.api.schemas import (
    PositionName,
    Squad,
    SquadCoach,
    SquadPlayer,
    SquadStaff,
)
from maccabipedia.domain import appearances, squad
from maccabipedia.domain.appearances import BoxscoreRows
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


def _tallies(
    sport: Sport, games: Sequence[Game], boxes: Mapping[int, BoxscoreRows]
) -> dict[int, _Tally]:
    tallies: dict[int, _Tally] = defaultdict(_Tally)
    for game in games:
        rows = boxes.get(game.id)
        if rows is None:
            continue
        for person_id, appearance in appearances.appearances(sport, game, rows).items():
            tally = tallies[person_id]
            tally.games += appearance.took_part
            tally.clean_sheets += appearance.clean_sheet
            tally.captain_games += appearance.captain
            tally.worn.extend((game.played_on, game.id, number) for number in appearance.numbers)
            if appearance.points is not None:
                tally.scored = (tally.scored or 0) + appearance.points
    return tallies


def _coaches(
    games: Sequence[Game],
    officials: Mapping[int, Sequence[Official]],
    people: Mapping[int, Person],
    pages: Container[int],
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
    sport: Sport,
    games: Sequence[Game],
    boxes: Mapping[int, BoxscoreRows],
    officials: Mapping[int, Sequence[Official]],
    profiles: Mapping[int, Profile],
    stored_captains: Collection[int],
    staff: Sequence[SeasonStaff],
    people: Mapping[int, Person],
    pages: Container[int],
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
            person=person_ref(people[person_id], pages),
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
        coaches=_coaches(games, officials, people, pages),
        staff=_staff(staff),
        players=[player for _, player in sorted(players, key=lambda item: item[0])],
        lineups_partial=partial,
    )
