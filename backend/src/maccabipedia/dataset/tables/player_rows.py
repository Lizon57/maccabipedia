"""Raw player rows -> drafts, one decoder per sport (T15).

Football's table is a list of *events* (lineup, goal, card ...), so a player is the sum of the
rows with the same name on a side. Basketball and volleyball have one row per player. Every
decoder returns the same ``PlayerDraft`` (the lineup columns), plus its sport's own parts.
Problems are collected with the game's ``_pageID``, never raised one by one.
"""

from collections import defaultdict
from collections.abc import Mapping, Sequence
from dataclasses import dataclass, field

from maccabipedia.dataset.tables.common import Row
from maccabipedia.domain.models import EventHow, EventName, SideName
from maccabipedia.domain.squad import MAX_SHIRT_NUMBER
from maccabipedia.text.names import canonical_text, match_key

SIDE_ORDER: dict[SideName, int] = {"maccabi": 0, "opponent": 1}

# Football `Games_Events`: EventType -> the SubTypes the build knows (None = no subtype).
# Goals 30-39 are one table (the wiki bot's maccabistats parser names 36 bicycle, 37 unknown, 38
# corner, 39 chest); only 32 header, 33 own goal, 34 free kick and 35 penalty change `how`.
# Assists 40-47, cards 71-74 (74 is the first yellow of a two-yellows dismissal), 81-84.
KNOWN_SUBTYPES: dict[int, set[int | None]] = {
    1: {None, 111},
    2: {None, 211},
    3: set(range(30, 40)),
    4: set(range(40, 48)),
    5: {None},
    6: {None},
    7: {71, 72, 73, 74},
    8: {81, 82, 83, 84},
    9: {None},
}
GOAL_HOW: dict[int, EventHow | None] = {
    30: None,
    31: None,
    32: "header",
    33: "own_goal",
    34: "free_kick",
    35: "penalty",
    36: None,
    37: None,
    38: None,
    39: None,
}
DISALLOWED_GOAL = 13  # EventType 13 (15 rows, subtypes 131-133): no goal, so not stored
EVENT_OF_TYPE: dict[int, EventName] = {3: "goal", 4: "assist", 5: "sub_in", 6: "sub_out"}
CARD_OF_SUBTYPE: dict[int, EventName] = {71: "yellow", 74: "yellow", 72: "second_yellow", 73: "red"}
BASKETBALL_STATS: dict[str, str] = {  # our column -> the wiki's column
    "minutes": "MinutesPlayed",
    "points": "TotalPoints",
    "two_made": "FieldGoalsScored",
    "two_att": "FieldGoalsAttempts",
    "three_made": "ThreePointsScored",
    "three_att": "ThreePointsAttempts",
    "ft_made": "FreeThrowsScored",
    "ft_att": "FreeThrowsAttempts",
    "rebounds": "TotalRebounds",
    "assists": "Assists",
    "steals": "Steals",
    "blocks": "Blocks",
    "turnovers": "Turnovers",
    "fouls": "TotalPersonalFouls",
}
# The wiki writes `TotalRebounds` 0 where nobody recorded it, and leaves these empty there (T174).
KEPT_WITH_REBOUNDS = ("steals", "blocks", "turnovers", "fouls")


@dataclass(frozen=True)
class PlayerDraft:
    """One ``lineups`` row, still with the name instead of the person and no IDs."""

    page_id: int
    line: int  # unique within the game, Maccabi's lines first
    side: SideName
    name: str
    number: int | None
    starter: bool | None
    captain: bool
    goalkeeper: bool | None
    played: bool | None


@dataclass(frozen=True)
class EventDraft:
    page_id: int
    line: int
    event: EventName
    how: EventHow | None
    minute: int | None


@dataclass(frozen=True)
class StatDraft:
    """A basketball stat line (every value as stored) or a volleyball one (``points`` only)."""

    page_id: int
    line: int
    values: Mapping[str, int | None]


@dataclass
class Decoded:
    players: list[PlayerDraft] = field(default_factory=list)
    events: list[EventDraft] = field(default_factory=list)
    stats: list[StatDraft] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)  # rows left out or read with a guess


def _int(row: Row, column: str, where: str, problems: list[str]) -> int | None:
    value = row.get(column)
    if value is None:
        return None
    if isinstance(value, bool) or not isinstance(value, int):
        problems.append(f"{where}: {column} is not an integer: {value!r}")
        return None
    return value


def _name(row: Row, where: str, problems: list[str]) -> str | None:
    value = row.get("PlayerName")
    if not isinstance(value, str) or not value.strip():
        problems.append(f"{where}: PlayerName is missing")
        return None
    try:
        name = canonical_text(value)
    except ValueError as error:
        problems.append(f"{where}: PlayerName cannot be decoded: {error}")
        return None
    return name or None


def _number(
    row: Row,
    where: str,
    problems: list[str],
    warnings: list[str],
    sport: str,
    *,
    zero_is_unknown: bool,
) -> int | None:
    """The shirt number. A negative number is unknown in every sport (volleyball page 38287 has
    -1); 0 is unknown only in football (in basketball 0 is a real shirt). A number above
    ``MAX_SHIRT_NUMBER`` is a typo: unknown, with one warning per game and number."""
    number = _int(row, "PlayerNumber", where, problems)
    if number is None or number < 0 or (number == 0 and zero_is_unknown):
        return None
    if number > MAX_SHIRT_NUMBER:
        game = where.split(" ", 1)[0]  # `where` starts with the game's page ID
        warning = f"{sport} {game}: shirt number {number} is above {MAX_SHIRT_NUMBER}, dropped"
        if warning not in warnings:
            warnings.append(warning)
        return None
    return number


def _page_id(row: Row, problems: list[str]) -> int | None:
    page_id = row.get("_pageID")
    if isinstance(page_id, bool) or not isinstance(page_id, int):
        problems.append(f"player row: _pageID is not an integer: {page_id!r}")
        return None
    return page_id


def _side(row: Row, opponent_value: int, where: str, problems: list[str]) -> SideName | None:
    team = row.get("Team")
    if team == 1:
        return "maccabi"
    if team == opponent_value:
        return "opponent"
    problems.append(f"{where}: Team is {team!r}, not 1 or {opponent_value}")
    return None


def _by_page(rows: Sequence[Row], problems: list[str]) -> dict[int, list[Row]]:
    pages: dict[int, list[Row]] = defaultdict(list)
    for row in rows:
        page_id = _page_id(row, problems)
        if page_id is not None:
            pages[page_id].append(row)
    return dict(sorted(pages.items()))


def _number_lines(found: list[tuple[SideName, int]]) -> dict[int, int]:
    """Line numbers 1.. for ``(side, first row index)``: Maccabi first, then wiki order."""
    ordered = sorted(found, key=lambda item: (SIDE_ORDER[item[0]], item[1]))
    return {item[1]: number for number, item in enumerate(ordered, start=1)}


@dataclass
class _Footballer:
    side: SideName
    first: int
    name: str
    number: int | None = None
    lineup_number: int | None = None
    starter: bool | None = None  # null: only event rows, no lineup or bench row
    captain: bool = False
    goalkeeper: bool = False


def decode_football(rows: Sequence[Row], problems: list[str]) -> Decoded:
    decoded = Decoded()
    for page_id, page_rows in _by_page(rows, problems).items():
        people: dict[tuple[SideName, str], _Footballer] = {}
        events: list[tuple[tuple[SideName, str], int, int | None, int | None]] = []
        for index, row in enumerate(page_rows):
            where = f"{page_id} Games_Events row {index + 1}"
            side = _side(row, 0, where, problems)
            name = _name(row, where, problems)
            kind = _int(row, "EventType", where, problems)
            sub = _int(row, "SubType", where, problems)
            minute = _int(row, "Minute", where, problems)
            if side is None or name is None or kind is None:
                continue
            if kind == DISALLOWED_GOAL:  # known, and not stored: it never changed the score
                continue
            if sub not in KNOWN_SUBTYPES.get(kind, set()):
                problems.append(f"{where}: unknown EventType/SubType {kind}/{sub}")
                continue
            if minute is not None and minute < 0:
                problems.append(f"{where}: Minute is negative: {minute}")
                continue
            who = people.setdefault((side, match_key(name)), _Footballer(side, index, name))
            number = _number(
                row, where, problems, decoded.warnings, "football", zero_is_unknown=True
            )
            if kind in (1, 2):
                who.starter = True if kind == 1 else who.starter or False
                who.goalkeeper = who.goalkeeper or sub in (111, 211)
                who.lineup_number = who.lineup_number or number
            elif kind == 9:
                who.captain = True
            who.number = who.number or number
            if kind in EVENT_OF_TYPE or kind == 7:
                events.append(((side, match_key(name)), kind, sub, minute or None))
        lines = _number_lines([(w.side, w.first) for w in people.values()])
        for who in people.values():
            decoded.players.append(
                PlayerDraft(
                    page_id=page_id,
                    line=lines[who.first],
                    side=who.side,
                    name=who.name,
                    number=who.lineup_number or who.number,
                    starter=who.starter,
                    captain=who.captain,
                    goalkeeper=who.goalkeeper,
                    played=None,
                )
            )
        for key, kind, sub, minute in events:
            assert sub is not None or kind in (5, 6)
            event: EventName
            how: EventHow | None
            if kind == 7:
                event, how = CARD_OF_SUBTYPE[int(sub or 0)], None
            else:
                event = EVENT_OF_TYPE[kind]
                how = GOAL_HOW[int(sub or 0)] if kind == 3 else None
            decoded.events.append(EventDraft(page_id, lines[people[key].first], event, how, minute))
    decoded.players.sort(key=lambda p: (p.page_id, p.line))
    return decoded


def _flag(row: Row, column: str, where: str, problems: list[str]) -> bool:
    value = _int(row, column, where, problems)
    if value not in (None, 0, 1):
        problems.append(f"{where}: {column} is not 0 or 1: {value!r}")
    return value == 1


def _rebounds_recorded(lines: Sequence[Mapping[str, int | None]]) -> bool:
    """One side's lines: its zero rebounds are real zeros. Some line has a rebound, or a value,
    0 too, of a stat that is kept beside it."""
    return any(
        line["rebounds"] or any(line[stat] is not None for stat in KEPT_WITH_REBOUNDS)
        for line in lines
    )


def decode_basketball(rows: Sequence[Row], problems: list[str]) -> Decoded:
    decoded = Decoded()
    for page_id, page_rows in _by_page(rows, problems).items():
        parsed: list[tuple[SideName, int, Row, str]] = []
        starters: dict[int, bool] = {}
        for index, row in enumerate(page_rows):
            where = f"{page_id} Basketball_Player_Game_Events_Summary row {index + 1}"
            side = _side(row, 0, where, problems)
            name = _name(row, where, problems)
            if side is not None and name is not None:
                parsed.append((side, index, row, name))
                starters[index] = _flag(row, "IsStartingFive", where, problems)
        flagged = {side for side, index, _, _ in parsed if starters[index]}
        lines = _number_lines([(side, index) for side, index, _, _ in parsed])
        stats: dict[int, dict[str, int | None]] = {}  # by row index
        by_side: dict[SideName, list[dict[str, int | None]]] = defaultdict(list)
        for side, index, row, _ in parsed:
            where = f"{page_id} row {index + 1}"
            stats[index] = {
                column: _int(row, wiki, where, problems)
                for column, wiki in BASKETBALL_STATS.items()
            }
            by_side[side].append(stats[index])
        for side_lines in by_side.values():
            if not _rebounds_recorded(side_lines):
                for unrecorded in side_lines:
                    unrecorded["rebounds"] = None
        for side, index, row, name in parsed:
            where = f"{page_id} row {index + 1}"
            line = lines[index]
            values = stats[index]
            if values["points"] is None and values["minutes"] is not None:
                values["points"] = 0
            decoded.players.append(
                PlayerDraft(
                    page_id=page_id,
                    line=line,
                    side=side,
                    name=name,
                    number=_number(
                        row, where, problems, decoded.warnings, "basketball", zero_is_unknown=False
                    ),
                    starter=starters[index] if side in flagged else None,
                    captain=_flag(row, "IsCaptain", where, problems),
                    goalkeeper=None,
                    played=_flag(row, "IsPlayed", where, problems),
                )
            )
            decoded.stats.append(StatDraft(page_id, line, values))
    decoded.players.sort(key=lambda p: (p.page_id, p.line))
    decoded.stats.sort(key=lambda s: (s.page_id, s.line))
    return decoded


def _blank(value: object) -> bool:
    return value is None or (isinstance(value, str) and not value.strip())


def _empty_line(row: Row) -> bool:
    """An unfilled template line: no name, no number and no points (a nameless line with
    a number or points is a real mistake and stays refused)."""
    return all(_blank(row.get(column)) for column in ("PlayerName", "PlayerNumber", "PlayerScore"))


def decode_volleyball(rows: Sequence[Row], problems: list[str]) -> Decoded:
    decoded = Decoded()
    for page_id, page_rows in _by_page(rows, problems).items():
        parsed: list[tuple[SideName, int, Row, str, int | None]] = []
        for index, row in enumerate(page_rows):
            where = f"{page_id} Volleyball_Players_Game_Events row {index + 1}"
            if _empty_line(row):
                decoded.warnings.append(f"volleyball {page_id}: row {index + 1} is empty, left out")
                continue
            side = _side(row, 2, where, problems)
            name = _name(row, where, problems)
            if side is not None and name is not None:
                # read once: a bad value is one problem, not one per loop
                points = _int(row, "PlayerScore", f"{page_id} row {index + 1}", problems)
                parsed.append((side, index, row, name, points))
        scored = {side for side, _, _, _, points in parsed if points is not None}
        lines = _number_lines([(side, index) for side, index, _, _, _ in parsed])
        for side, index, row, name, points in parsed:
            where = f"{page_id} row {index + 1}"
            if points is None and side in scored:
                points = 0  # a side with recorded points: no entry means none scored
            decoded.players.append(
                PlayerDraft(
                    page_id=page_id,
                    line=lines[index],
                    side=side,
                    name=name,
                    number=_number(
                        row, where, problems, decoded.warnings, "volleyball", zero_is_unknown=False
                    ),
                    starter=None,
                    captain=False,
                    goalkeeper=None,
                    played=_flag(row, "IsPlayed", where, problems),
                )
            )
            decoded.stats.append(StatDraft(page_id, lines[index], {"points": points}))
    decoded.players.sort(key=lambda p: (p.page_id, p.line))
    decoded.stats.sort(key=lambda s: (s.page_id, s.line))
    return decoded
