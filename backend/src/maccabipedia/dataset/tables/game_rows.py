"""One raw Cargo game row -> ``DecodedGame``, one code path for every sport.

The row is what the build read from the raw file, with its strings already decoded once
(``unescape_row``, in ``common``); integers may still be text.
Problems are collected, not raised one by one: ``decode_games`` returns the good games and the
problems of the bad rows, each led by its ``_pageID``. This module never touches the ID registry.
"""

import re
from collections.abc import Iterable
from dataclasses import dataclass
from datetime import date

from maccabipedia.dataset.tables.common import Row, numeric_text, page_id_of
from maccabipedia.domain.enums import Awarded, HomeAway, Penalties, Sport
from maccabipedia.domain.rules import (
    awarded_winner_agrees,
    default_awarded_score,
)
from maccabipedia.text.names import canonical_text, fixture_text


@dataclass(frozen=True)
class SportColumns:
    """The only per-sport input: where the score and the shoot-out live in the Cargo row."""

    score_maccabi: str
    score_opponent: str
    penalties: str | None
    zero_zero_is_score: bool


SPORT_COLUMNS: dict[Sport, SportColumns] = {
    Sport.FOOTBALL: SportColumns("ResultMaccabi", "ResultOpponent", "Penalties", True),
    Sport.BASKETBALL: SportColumns("TotalPointsMaccabi", "TotalPointsOpponent", None, False),
    Sport.VOLLEYBALL: SportColumns("TotalSetsMaccabi", "TotalSetsOpponent", None, False),
}

HOME_AWAY_BY_TEXT: dict[str, HomeAway] = {
    "בית": HomeAway.HOME,
    "חוץ": HomeAway.AWAY,
    "נייטרלי": HomeAway.NEUTRAL,
    "רדיוס": HomeAway.RADIUS,
}

_HOUR = re.compile(r"^(\d{1,2}):(\d{2})(?::(\d{2}))?$")
# A typo on the wiki: one stray character, or none, between the hour and the minutes
# (`21"00`, `20L00`, `2000`). Read as the time it means, with a warning.
_HOUR_TYPO = re.compile(r"^(\d{1,2})\D?(\d{2})$")


@dataclass(frozen=True)
class DecodedGame:
    """Every ``Game`` field except the IDs. Names are already ``canonical_text``."""

    page_id: int
    page_name: str
    season_label: str
    played_on: date
    kickoff: str | None
    competition_name: str
    fixture: str | None
    opponent_name: str
    home_away: HomeAway | None  # null: the wiki leaves it blank (D100)
    venue_name: str | None
    crowd: int | None
    score_maccabi: int | None
    score_opponent: int | None
    penalties: Penalties | None
    awarded: Awarded | None
    awarded_maccabi: int | None
    awarded_opponent: int | None
    result_opt: int | None  # raw ``ResultOpt``, only for the build's check
    warnings: tuple[str, ...] = ()  # what was read with a guess (an hour typo)


class DecodeError(ValueError):
    """One or more rows could not be decoded; ``problems`` lists them as ``pageID: text``."""

    def __init__(self, problems: list[str]) -> None:
        self.problems = problems
        super().__init__(f"{len(problems)} problem(s):\n" + "\n".join(problems))


class _RowReader:
    """Reads the fields of one row and collects every problem instead of stopping."""

    def __init__(self, row: Row) -> None:
        self.row = row
        self.problems: list[str] = []
        self.warnings: list[str] = []

    def problem(self, text: str) -> None:
        self.problems.append(text)

    def text(self, column: str, *, required: bool = False) -> str | None:
        value = self.row.get(column)
        if value is None or (isinstance(value, str) and not value.strip()):
            if required:
                self.problem(f"{column} is missing")
            return None
        found = numeric_text(value)  # Cargo sends digits-only text as a number
        if found is None:
            self.problem(f"{column} is not text: {value!r}")
        return found

    def name(self, column: str, *, required: bool = False) -> str | None:
        value = self.text(column, required=required)
        if value is None:
            return None
        try:
            result = canonical_text(value)
        except ValueError as error:
            self.problem(f"{column} cannot be decoded: {error}")
            return None
        if not result:
            if required:
                self.problem(f"{column} is empty")
            return None
        return result

    def integer(self, column: str) -> int | None:
        value = self.row.get(column)
        if value is None or (isinstance(value, str) and not value.strip()):
            return None
        if isinstance(value, bool):
            self.problem(f"{column} is not an integer: {value!r}")
            return None
        if isinstance(value, int):
            return value
        if isinstance(value, str) and re.fullmatch(r"-?\d+", value.strip()):
            return int(value)
        self.problem(f"{column} is not an integer: {value!r}")
        return None

    def count(self, column: str) -> int | None:
        value = self.integer(column)
        if value is not None and value < 0:
            self.problem(f"{column} is negative: {value}")
            return None
        return value


_DATE = re.compile(r"\d{4}-\d{2}-\d{2}")
# Cargo's ``Date__precision``: the live data has 1 on every game row (a full day).
_DAY_PRECISIONS = (0, 1)


def _read_date(reader: _RowReader) -> date | None:
    text = reader.text("Date", required=True)
    if text is None:
        return None
    precision = reader.row.get("Date__precision")
    if precision is not None and precision not in _DAY_PRECISIONS:
        reader.problem(f"Date has precision {precision!r}, not a full day: {text!r}")
        return None
    try:
        if _DATE.fullmatch(text.strip()) is None:
            raise ValueError(text)
        return date.fromisoformat(text.strip())
    except ValueError:
        reader.problem(f"Date is not a date: {text!r}")
        return None


def _read_kickoff(reader: _RowReader, sport: Sport, page_id: int | None) -> str | None:
    text = reader.text("Hour")
    if text is None:
        return None
    match = _HOUR.fullmatch(text.strip())
    typo = False
    if match is None:
        match = _HOUR_TYPO.fullmatch(text.strip())
        typo = match is not None
    if match is None or int(match.group(1)) > 23 or int(match.group(2)) > 59:
        reader.problem(f"Hour is not a time: {text!r}")
        return None
    if not typo and match.group(3) is not None and int(match.group(3)) > 59:
        reader.problem(f"Hour is not a time: {text!r}")
        return None
    kickoff = f"{int(match.group(1)):02d}:{match.group(2)}"
    if typo:
        reader.warnings.append(f"{sport.value} {page_id}: Hour {text!r} read as {kickoff}")
    return None if kickoff == "00:00" else kickoff


def _read_home_away(reader: _RowReader) -> HomeAway | None:
    """Blank is unknown (null); any other text must be one of the four known values."""
    text = reader.name("HomeAway")
    if text is None:
        return None
    home_away = HOME_AWAY_BY_TEXT.get(text)
    if home_away is None:
        reader.problem(f"HomeAway has an unknown value: {text!r}")
    return home_away


def _read_awarded(reader: _RowReader) -> Awarded | None:
    value = reader.integer("Technical")
    if value in (None, -1, 0):
        return None
    if value == Awarded.WIN:
        return Awarded.WIN
    if value == Awarded.LOSS:
        return Awarded.LOSS
    reader.problem(f"Technical has an unknown value: {value}")
    return None


def _read_penalties(reader: _RowReader, columns: SportColumns) -> Penalties | None:
    if columns.penalties is None:
        return None
    value = reader.integer(columns.penalties)
    if value in (None, -1):
        return None
    if value == Penalties.WON:
        return Penalties.WON
    if value == Penalties.LOST:
        return Penalties.LOST
    reader.problem(f"{columns.penalties} has an unknown value: {value}")
    return None


def _read_scores(
    reader: _RowReader, sport: Sport, columns: SportColumns, awarded: Awarded | None
) -> tuple[int | None, int | None, int | None, int | None]:
    """(played Maccabi, played opponent, awarded Maccabi, awarded opponent)."""
    maccabi = reader.count(columns.score_maccabi)
    opponent = reader.count(columns.score_opponent)
    if (maccabi is None) != (opponent is None):
        reader.problem(f"only one of {columns.score_maccabi} / {columns.score_opponent} is set")
        return None, None, None, None
    if maccabi is None or opponent is None:
        return None, None, None, None
    if awarded is not None:
        if not awarded_winner_agrees(awarded, maccabi, opponent):
            reader.problem(
                f"awarded score {maccabi}:{opponent} contradicts Technical={int(awarded)}"
            )
            return None, None, None, None
        if (maccabi, opponent) == default_awarded_score(sport, awarded):
            return None, None, None, None
        return None, None, maccabi, opponent
    if (maccabi, opponent) == (0, 0) and not columns.zero_zero_is_score:
        return None, None, None, None
    return maccabi, opponent, None, None


def decode_game(row: Row, sport: Sport) -> DecodedGame:
    """Decode one raw row; raises ``DecodeError`` listing every problem of the row."""
    reader = _RowReader(row)
    columns = SPORT_COLUMNS[sport]

    page_id = reader.integer("_pageID")
    label = str(page_id) if page_id is not None else "?"
    if page_id is None:
        reader.problem("_pageID is missing")
    raw_page_name = reader.text("_pageName", required=True)
    page_name = raw_page_name.strip() if raw_page_name is not None else None
    season_label = reader.name("Season", required=True)
    played_on = _read_date(reader)
    kickoff = _read_kickoff(reader, sport, page_id)
    competition = reader.name("Competition", required=True)
    leg = reader.name("Leg")
    fixture = fixture_text(leg) if leg is not None else None
    opponent = reader.name("Opponent", required=True)
    home_away = _read_home_away(reader)
    venue = reader.name("Stadium")
    crowd = reader.count("Crowd") or None
    awarded = _read_awarded(reader)
    penalties = _read_penalties(reader, columns)
    played_m, played_o, awarded_m, awarded_o = _read_scores(reader, sport, columns, awarded)
    result_opt = reader.integer("ResultOpt")

    if reader.problems:
        raise DecodeError([f"{label}: {problem}" for problem in reader.problems])
    assert page_id is not None and page_name is not None and season_label is not None
    assert played_on is not None and competition is not None and opponent is not None
    return DecodedGame(
        page_id=page_id,
        page_name=page_name,
        season_label=season_label,
        played_on=played_on,
        kickoff=kickoff,
        competition_name=competition,
        fixture=fixture,
        opponent_name=opponent,
        home_away=home_away,
        venue_name=venue,
        crowd=crowd,
        score_maccabi=played_m,
        score_opponent=played_o,
        penalties=penalties,
        awarded=awarded,
        awarded_maccabi=awarded_m,
        awarded_opponent=awarded_o,
        result_opt=result_opt,
        warnings=tuple(reader.warnings),
    )


def decode_games(
    rows: Iterable[Row], sport: Sport
) -> tuple[list[DecodedGame], list[str], set[int]]:
    """Decode every row: the good games, the problems of the bad rows, and the ``_pageID`` of
    each bad row that has one (those rows are left out)."""
    games: list[DecodedGame] = []
    problems: list[str] = []
    refused: set[int] = set()
    for row in rows:
        try:
            games.append(decode_game(row, sport))
        except DecodeError as error:
            problems.extend(error.problems)
            page_id = page_id_of(row)
            if page_id is not None:
                refused.add(page_id)
    return games, problems, refused
