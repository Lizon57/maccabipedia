"""Checks on the written static files (``mp-data check``). Reads only ``data/static/``."""

import re
from collections import Counter
from collections.abc import Sequence
from pathlib import Path
from typing import Any, get_args

from pydantic import BaseModel, ValidationError

from maccabipedia.dataset import validate_albums, validate_groups, validate_items, validate_squad
from maccabipedia.domain import shelf
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import (
    Achievement,
    BasketballLine,
    Competition,
    FootballEvent,
    Game,
    LibraryItem,
    Lineup,
    Official,
    Period,
    PeriodKind,
    Person,
    Season,
    SeasonTable,
    Song,
    SongRun,
    Team,
    Venue,
    VolleyballLine,
)
from maccabipedia.domain.rules import awarded_winner_agrees
from maccabipedia.domain.season_slug import (
    date_allowed,
    is_multi_year,
    season_slug,
    season_years,
)
from maccabipedia.static_files import CheckError, check_manifest, read_rows
from maccabipedia.tables import (
    ACHIEVEMENTS,
    ALBUMS,
    BASKETBALL_LINES,
    COMPETITIONS,
    EVENTS,
    GAMES,
    ITEMS,
    LIBRARY,
    LINEUPS,
    OFFICIALS,
    PEOPLE,
    PERIODS,
    SEASON_TABLES,
    SEASONS,
    SONGS,
    TEAMS,
    VENUES,
    VOLLEYBALL_LINES,
    Table,
    check_files,
    file_name,
    season_paths,
    table_path,
)
from maccabipedia.text.names import MACCABI_NAME, fixture_text


def _load[M: BaseModel](path: Path, model: type[M], static: Path, problems: list[str]) -> list[M]:
    """Parse one file with its model and check its order; a bad file is one more problem."""
    name = path.relative_to(static).as_posix()
    if not path.exists():
        problems.append(f"{name}: file is missing")
        return []
    try:
        rows = read_rows(path, model)
    except ValidationError as error:
        # a whole-file error (cut-off JSON) has no row, and its input is the entire file
        whole_file = not error.errors()[0]["loc"]
        shown = error.errors(include_input=not whole_file)[:3]
        problems.append(f"{name}: {error.error_count()} invalid value(s): {shown}")
        return []
    if model is Achievement:  # no id: sorted by its key
        keys = [
            (r.season_id, r.competition_id, r.edition or "")
            for r in rows
            if isinstance(r, Achievement)
        ]
        if keys != sorted(keys):
            problems.append(f"{name}: rows are not sorted by season, competition and edition")
    elif model is Season:  # sorted by year, not by id: later seasons get later ids
        years = [y for r in rows if isinstance(r, Season) and (y := _years(r.label)) is not None]
        if years != sorted(years):
            problems.append(f"{name}: rows are not sorted by first, then last year")
    elif model is not Game and "id" in model.model_fields:
        ids: list[int] = [row.id for row in rows]  # type: ignore[attr-defined]
        if ids != sorted(ids):
            problems.append(f"{name}: rows are not sorted by id")
    return rows


def check(data_dir: Path, static: Path | None = None) -> dict[str, int]:
    """Validate ``data/static/`` (or the given folder, e.g. the build's ``static.new/``);
    returns the row count per file or raises ``CheckError``."""
    static = static if static is not None else data_dir / "static"
    problems: list[str] = []
    manifest = check_manifest(static, problems)
    expected_counts: dict[str, int] = manifest.get("row_counts", {})

    counts: dict[str, int] = {}
    all_ids: Counter[int] = Counter()
    page_ids: Counter[int] = Counter()
    sides: dict[int, tuple[Sport, str]] = {}  # `_check_boxscores`
    lineup_people: dict[Sport, dict[str, set[int]]] = {}
    song_pages: Counter[int] = Counter()
    library_pages: Counter[int] = Counter()

    def load_path[M: BaseModel](path: Path, model: type[M]) -> list[M]:
        rows = _load(path, model, static, problems)
        counts[path.relative_to(static).as_posix()] = len(rows)
        return rows

    def load[M: BaseModel](table: Table[M], sport: Sport | None = None) -> list[M]:
        return load_path(table_path(static, table, sport), table.model)

    def record(
        rows: Sequence[Season | Venue | Person | Team | Competition | Game | Song | LibraryItem],
    ) -> None:
        all_ids.update(row.id for row in rows)

    seasons = load(SEASONS)
    venues = load(VENUES)
    record(seasons)
    record(venues)
    people = load(PEOPLE)
    record(people)
    season_by_id = {season.id: season for season in seasons}
    venue_ids = {venue.id for venue in venues}
    validate_groups.check(file_name(VENUES), venues, problems)
    for season in seasons:
        if _years(season.label) is None:
            problems.append(f"season {season.id}: label {season.label!r} has an unknown shape")
        elif season.start_year != season_years(season.label)[0]:
            problems.append(f"season {season.id}: start_year does not match {season.label!r}")

    for sport in Sport:
        teams = load(TEAMS, sport)
        competitions = load(COMPETITIONS, sport)
        record(teams)
        record(competitions)
        validate_groups.check(file_name(TEAMS, sport), teams, problems)
        validate_groups.check(file_name(COMPETITIONS, sport), competitions, problems)
        team_ids = {team.id for team in teams}
        competition_ids = {competition.id for competition in competitions}
        game_file: dict[int, str] = {}  # game id -> its season file's stem
        game_season: dict[int, int] = {}  # game id -> its season id
        for path in season_paths(static, GAMES, sport):
            games = load_path(path, GAMES.model)
            record(games)
            game_file.update({game.id: path.stem for game in games})
            game_season.update({game.id: game.season_id for game in games})
            for game in games:
                _check_game(
                    game, path, sport, season_by_id, team_ids, competition_ids, venue_ids, problems
                )
                page_ids[game.wiki_page_id] += 1
            keys = [(game.played_on, game.id) for game in games]
            if keys != sorted(keys):
                problems.append(f"{path.name}: games are not sorted by date and id")
        in_lineups = lineup_people.setdefault(sport, {})
        found = _check_boxscores(sport, static, game_file, people, problems, in_lineups, sides)
        for relative, count in found.items():
            counts[relative] = count
        songs = load(SONGS, sport)
        record(songs)
        song_pages.update(song.wiki_page_id for song in songs)
        _check_songs(sport, songs, problems)
        library = load(LIBRARY, sport)
        record(library)
        library_pages.update(item.wiki_page_id for item in library)
        tables = load(SEASON_TABLES, sport)
        _check_season_tables(sport, tables, season_by_id, competition_ids, team_ids, problems)
        found_items = load(ITEMS, sport)
        validate_items.check(
            file_name(ITEMS, sport), found_items, set(season_by_id), game_season, problems
        )
        entries = load(ACHIEVEMENTS, sport)
        _check_achievements(sport, entries, competitions, season_by_id, problems)

    # After every sport's lineups: an opponent of any of them is no person of ours.
    opponents = {person_id for person_id, (_, side) in sides.items() if side == "opponent"}
    ours = {person.id for person in people} - opponents
    for sport in Sport:
        in_lineups = lineup_people[sport]
        validate_squad.check(sport, load, people, opponents, season_by_id, in_lineups, problems)
        validate_albums.check(file_name(ALBUMS, sport), load(ALBUMS, sport), ours, problems)

    problems += [f"id {i} is used {n} times" for i, n in sorted(all_ids.items()) if n > 1]
    problems += [f"wiki_page_id {i} used {n} times" for i, n in sorted(page_ids.items()) if n > 1]
    problems += [
        f"song wiki_page_id {i} used {n} times" for i, n in sorted(song_pages.items()) if n > 1
    ]
    problems += [
        f"library wiki_page_id {i} used {n} times"
        for i, n in sorted(library_pages.items())
        if n > 1
    ]
    if counts != expected_counts:
        problems.append(
            "row counts differ from manifest.json: "
            f"{sorted(set(counts.items()) ^ set(expected_counts.items()))}"
        )
    if problems:
        raise CheckError(problems)
    return counts


def _check_season_tables(
    sport: Sport,
    tables: Sequence[SeasonTable],
    season_by_id: dict[int, Season],
    competition_ids: set[int],
    team_ids: set[int],
    problems: list[str],
) -> None:
    """The rules every season table obeys (T78): references resolve, Maccabi is in it once, the
    headings fall inside it, and the tables of a season are numbered 1, 2, 3 in file order."""
    name = file_name(SEASON_TABLES, sport)
    keys = [(table.season_id, table.order) for table in tables]
    if keys != sorted(keys):
        problems.append(f"{name}: tables are not sorted by season and order")
    if len(set(keys)) != len(keys):
        problems.append(f"{name}: a season has two tables with one order")
    pages = Counter(table.wiki_page_id for table in tables)
    problems += [f"{name}: wiki_page_id {i} used {n} times" for i, n in pages.items() if n > 1]
    next_order: dict[int, int] = {}
    for table in tables:
        where = f"{name} page {table.wiki_page_id}"
        if table.season_id not in season_by_id:
            problems.append(f"{where}: season {table.season_id} does not exist")
        if table.competition_id not in competition_ids:
            problems.append(f"{where}: competition {table.competition_id} does not exist")
        next_order[table.season_id] = next_order.get(table.season_id, 0) + 1
        if table.order != next_order[table.season_id]:
            problems.append(f"{where}: order {table.order} is not the next one of its season")
        if table.first_place < 1 or not table.rows:
            problems.append(f"{where}: no rows, or a first place below 1")
        maccabi = [row for row in table.rows if row.name == MACCABI_NAME]
        if len(maccabi) != 1 or maccabi[0].team_id is not None:
            problems.append(f"{where}: Maccabi is not in the table once, as no club")
        problems += [
            f"{where}: team {row.team_id} does not exist"
            for row in table.rows
            if row.team_id is not None and row.team_id not in team_ids
        ]
        starts = [group.first_row for group in table.groups]
        if starts != sorted(set(starts)) or any(not 0 <= s < len(table.rows) for s in starts):
            problems.append(f"{where}: the headings are not in order inside the table")
        if min(table.relegated, table.test_teams) < 0 or (
            table.relegated + table.test_teams >= len(table.rows) and table.relegated
        ):
            problems.append(f"{where}: more teams going down or to the test games than rows")


def _check_songs(sport: Sport, songs: Sequence[Song], problems: list[str]) -> None:
    """The song rules that hold for any data (T49): notes, sources and videos agree with the
    text that points to them, and a chord stands only on a word."""
    for song in songs:
        where = f"{sport.value} song {song.wiki_page_id}"
        numbers = [note.number for note in song.line_notes]
        if numbers != list(range(1, len(numbers) + 1)):
            problems.append(f"{where}: line notes are not numbered 1, 2, 3 ...")
        pointed = [n for stanza in song.stanzas for line in stanza for n in line.notes]
        if len(pointed) != len(set(pointed)) or not set(pointed) <= set(numbers):
            problems.append(f"{where}: a line points to a note twice or to one that does not exist")
        runs: list[SongRun] = [
            *song.performer,
            *song.source_link,
            *(run for stanza in song.stanzas for line in stanza for run in line.runs),
            *(run for paragraph in song.about for run in paragraph),
            *(run for note in song.line_notes for run in note.runs),
            *(run for source in song.sources for run in source),
            *(run for extra in song.extras for paragraph in extra.paragraphs for run in paragraph),
        ]
        for run in runs:
            if run.source is not None and not 1 <= run.source <= len(song.sources):
                problems.append(f"{where}: a footnote points to source {run.source}, none there")
            if run.source is not None and run.text:
                problems.append(f"{where}: a footnote run has text")
            if run.chord is not None and not run.text:
                problems.append(f"{where}: a chord on an empty run")
        videos = [*song.videos, *(video for extra in song.extras for video in extra.videos)]
        for video in videos:
            if (video.site == "youtube") != (video.youtube_id is not None) or (
                video.youtube_id is not None and len(video.youtube_id) != 11
            ):
                problems.append(f"{where}: video {video.url!r} has a wrong YouTube ID")
        if song.chords is not None and any(
            not re.fullmatch(r"[x0-9]{6}", shape.frets) for shape in song.chords.shapes
        ):
            problems.append(f"{where}: a chord shape does not have six frets")


def _years(label: str) -> tuple[int, int] | None:
    """The (first, last) year of a label; ``None`` for an unknown shape (reported elsewhere)."""
    try:
        return season_years(label)
    except ValueError:
        return None


def _is_multi_year(label: str) -> bool:
    return _years(label) is not None and is_multi_year(label)


def _check_boxscores(
    sport: Sport,
    static: Path,
    game_file: dict[int, str],
    people: Sequence[Person],
    problems: list[str],
    lineup_people: dict[str, set[int]],
    sides: dict[int, tuple[Sport, str]],
) -> dict[str, int]:
    """The boxscore tables of one sport (T15): every reference resolves, lines are unique.

    Fills ``lineup_people``: season file stem -> the IDs of the Maccabi people in its lineups.
    Fills ``sides``: person ID -> the sport and side met, shared by the sports: one ID is on one.
    """
    person_by_id = {person.id: person for person in people}
    counts: dict[str, int] = {}

    def files[M: Lineup | Official | FootballEvent | BasketballLine | VolleyballLine | Period](
        table: Table[M],
    ) -> list[tuple[Path, list[M]]]:
        found = season_paths(static, table, sport)
        loaded = [(path, _load(path, table.model, static, problems)) for path in found]
        for path, rows in loaded:
            counts[path.relative_to(static).as_posix()] = len(rows)
            for row in rows:
                game_id = row.game_id
                if game_id not in game_file:
                    problems.append(f"{sport.value} {path.name}: game {game_id} does not exist")
                elif game_file[game_id] != path.stem:
                    problems.append(
                        f"{sport.value} {path.name}: game {game_id} is in another season"
                    )
        return loaded

    def sorted_by(path: Path, rows: Sequence[Any], key: Any) -> None:
        keys = [key(row) for row in rows]
        if keys != sorted(keys):
            problems.append(f"{sport.value} {path.name}: rows are not sorted")

    def person_ok(where: str, person_id: int, side: str) -> None:
        person = person_by_id.get(person_id)
        if person is None:
            problems.append(f"{where}: person {person_id} does not exist")
        elif sides.setdefault(person_id, (sport, side)) != (sport, side):
            other_sport, other_side = sides[person_id]
            problems.append(
                f"{where}: person {person_id} is also on the {other_side} side in {other_sport}"
            )

    lines: dict[tuple[int, int], Lineup] = {}
    for path, rows in files(LINEUPS):
        sorted_by(path, rows, lambda r: (r.game_id, r.line))
        for row in rows:
            where = f"{sport.value} {path.name} game {row.game_id} line {row.line}"
            if (row.game_id, row.line) in lines:
                problems.append(f"{where}: line appears twice in the game")
            lines[(row.game_id, row.line)] = row
            if row.side == "maccabi":
                lineup_people.setdefault(path.stem, set()).add(row.person_id)
            if row.line < 1 or (row.number is not None and row.number < 0):
                problems.append(f"{where}: line is below 1 or number is negative")
            person_ok(where, row.person_id, row.side)
            football = sport is Sport.FOOTBALL
            if (row.goalkeeper is not None) != football or (row.played is None) != football:
                problems.append(f"{where}: goalkeeper / played do not fit {sport.value}")

    for path, coach_rows in files(OFFICIALS):
        sorted_by(path, coach_rows, lambda r: (r.game_id, r.side != "maccabi"))
        seen: set[tuple[int, str]] = set()
        for coach in coach_rows:
            where = f"{sport.value} {path.name} game {coach.game_id}"
            if (coach.game_id, coach.side) in seen:
                problems.append(f"{where}: two {coach.side} coaches")
            seen.add((coach.game_id, coach.side))
            person_ok(where, coach.person_id, coach.side)

    def points_to_line(path: Path, rows: Sequence[Any]) -> None:
        for row in rows:
            if (row.game_id, row.line) not in lines:
                problems.append(
                    f"{sport.value} {path.name}: game {row.game_id} has no line {row.line}"
                )
        keys = [(row.game_id, row.line) for row in rows]
        if len(set(keys)) != len(keys):
            problems.append(f"{sport.value} {path.name}: a line has two stat rows")
        sorted_by(path, rows, lambda r: (r.game_id, r.line))

    if sport is Sport.FOOTBALL:
        for path, event_rows in files(EVENTS):
            sorted_by(path, event_rows, lambda r: r.game_id)
            for event in event_rows:
                if (event.game_id, event.line) not in lines:
                    problems.append(
                        f"{sport.value} {path.name}: game {event.game_id} has no line {event.line}"
                    )
                if event.minute is not None and event.minute < 1:
                    problems.append(f"{sport.value} {path.name}: minute below 1: {event.minute}")
                if event.how is not None and event.event != "goal":
                    problems.append(f"{sport.value} {path.name}: only a goal has a `how`")
    elif sport is Sport.BASKETBALL:
        for path, stat_rows in files(BASKETBALL_LINES):
            points_to_line(path, stat_rows)
    else:
        for path, point_rows in files(VOLLEYBALL_LINES):
            points_to_line(path, point_rows)
    if sport is not Sport.FOOTBALL:
        _check_periods(sport, files(PERIODS), sorted_by, problems)
    return counts


PERIOD_KINDS: dict[Sport, tuple[str, ...]] = {
    Sport.BASKETBALL: ("half", "quarter", "overtime"),
    Sport.VOLLEYBALL: ("set", "golden_set"),
}


def _check_periods(
    sport: Sport,
    found: Sequence[tuple[Path, list[Period]]],
    sorted_by: Any,
    problems: list[str],
) -> None:
    order = get_args(PeriodKind)
    for path, rows in found:
        sorted_by(path, rows, lambda r: (r.game_id, order.index(r.kind), r.number))
        numbers: dict[tuple[int, str], list[int]] = {}
        for row in rows:
            where = f"{sport.value} {path.name} game {row.game_id}"
            if row.kind not in PERIOD_KINDS[sport]:
                problems.append(f"{where}: a {row.kind} is not a {sport.value} period")
            if min(row.maccabi, row.opponent) < 0:
                problems.append(f"{where}: a negative period score")
            numbers.setdefault((row.game_id, row.kind), []).append(row.number)
        for (game_id, kind), listed in numbers.items():
            if listed != list(range(1, len(listed) + 1)):
                problems.append(f"{sport.value} game {game_id}: {kind} numbers are not 1..n")
            if kind == "golden_set" and len(listed) > 1:
                problems.append(f"{sport.value} game {game_id}: two golden sets")
        for game_id in {g for g, k in numbers if k == "half"} & {
            g for g, k in numbers if k == "quarter"
        }:
            problems.append(f"{sport.value} game {game_id}: halves and quarters together")


def _check_achievements(
    sport: Sport,
    entries: Sequence[Achievement],
    competitions: Sequence[Competition],
    season_by_id: dict[int, Season],
    problems: list[str],
) -> None:
    by_id = {competition.id: competition for competition in competitions}
    ranks = [c.shelf_rank for c in competitions if c.shelf_rank is not None]
    if len(ranks) != len(set(ranks)):
        problems.append(f"{sport.value}: shelf_rank is not unique")
    for competition in competitions:
        if competition.shelf_rank is not None and not competition.is_official:
            problems.append(f"{sport.value} competition {competition.id}: ranked but not official")
    seen: set[tuple[int, int, str | None]] = set()
    for entry in entries:
        where = f"{sport.value} achievement {entry.season_id}/{entry.competition_id}"
        season = season_by_id.get(entry.season_id)
        # A season with titles and no games is fine (D100). A competition twice in a season
        # needs an edition each, or the season spans over two years (`1966/68`).
        multi_year = season is not None and _is_multi_year(season.label)
        if season is None:
            problems.append(f"{where}: season_id does not exist")
        elif entry.edition is not None and not multi_year:
            problems.append(f"{where}: an edition, but season {season.label!r} is one season")
        found = by_id.get(entry.competition_id)
        if found is None:
            problems.append(f"{where}: competition_id is not a {sport.value} competition")
        elif found.is_official and found.shelf_rank is None:
            problems.append(f"{where}: an official competition with no shelf_rank")
        slot = (entry.season_id, entry.competition_id, entry.edition)
        if slot in seen and not (entry.edition is None and multi_year):
            problems.append(f"{where}: appears twice")
        seen.add(slot)
        try:
            clean = shelf.clean_result(entry.result)
        except ValueError as error:
            problems.append(f"{where}: {error}")
        else:
            if clean != entry.result:
                problems.append(f"{where}: result is not clean: {entry.result!r}")


def _check_game(
    game: Game,
    path: Path,
    sport: Sport,
    season_by_id: dict[int, Season],
    team_ids: set[int],
    competition_ids: set[int],
    venue_ids: set[int],
    problems: list[str],
) -> None:
    where = f"{sport.value} game {game.id}"
    season = season_by_id.get(game.season_id)
    if season is None:
        problems.append(f"{where}: season_id {game.season_id} does not exist")
    else:
        if path.stem != season_slug(season.label):
            problems.append(f"{where}: season {season.label!r} is in file {path.name}")
        if _years(season.label) is not None and not date_allowed(season.label, game.played_on):
            problems.append(f"{where}: played_on {game.played_on} is outside {season.label}")
    if game.opponent_id not in team_ids:
        problems.append(f"{where}: opponent_id {game.opponent_id} is not a {sport.value} team")
    if game.competition_id not in competition_ids:
        problems.append(
            f"{where}: competition_id {game.competition_id} is not a {sport.value} competition"
        )
    if game.venue_id is not None and game.venue_id not in venue_ids:
        problems.append(f"{where}: venue_id {game.venue_id} does not exist")

    over_m, over_o = game.awarded_maccabi, game.awarded_opponent
    if (over_m is None) != (over_o is None):
        problems.append(f"{where}: awarded_maccabi and awarded_opponent must be set together")
    if over_m is not None and over_o is not None:
        if game.awarded is None:
            problems.append(f"{where}: an awarded score without awarded")
        elif min(over_m, over_o) < 0:
            problems.append(f"{where}: awarded score is negative")
        elif not awarded_winner_agrees(game.awarded, over_m, over_o):
            problems.append(f"{where}: awarded score {over_m}:{over_o} contradicts awarded")
    for name in ("score_maccabi", "score_opponent", "crowd"):
        value = getattr(game, name)
        if value is not None and value < 0:
            problems.append(f"{where}: {name} is negative")
    if (game.score_maccabi is None) != (game.score_opponent is None):
        problems.append(f"{where}: score_maccabi and score_opponent must be set together")
    fixture = game.fixture
    if fixture is not None and (not fixture or fixture != " ".join(fixture.split())):
        problems.append(f"{where}: fixture has stray spaces or is empty: {fixture!r}")
    elif fixture is not None and fixture != fixture_text(fixture):
        problems.append(f"{where}: fixture has no ' - ' before its game number: {fixture!r}")


def summary(counts: dict[str, int]) -> str:
    games = sum(n for name, n in counts.items() if "/games/" in name)
    return f"static data is valid: {games} games in {len(counts)} files"


def run(data_dir: Path) -> None:
    """``mp-data check``: the files' rules, then what the API start refuses (not inside ``check``,
    which also runs on test data with no lineups or player lines)."""
    counts = check(data_dir)
    check_files(data_dir)
    print(summary(counts))
