"""What a build does to the site's addresses (T132): the pages of the data it replaces that are
gone (a dead link once the site is public) and the new IDs it gave. Who has a page is
`domain/existence.py`'s, the API's own rule."""

import json
from collections.abc import Mapping
from pathlib import Path

from maccabipedia.domain import existence, rules
from maccabipedia.domain.appearances import found_by_game
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.known import boxes_by_game, grouped
from maccabipedia.domain.season_slug import season_slug
from maccabipedia.static_files import CheckError
from maccabipedia.tables import (
    ACHIEVEMENTS,
    COMPETITIONS,
    EVENTS,
    GAMES,
    LIBRARY,
    LINEUPS,
    OFFICIALS,
    PEOPLE,
    SEASONS,
    SONGS,
    TEAMS,
    VENUES,
    read_table,
)

NEW_IDS_SHOWN = 20  # of each kind


def _check_listed_files(static: Path) -> None:
    """`read_table` takes a per-season table with no file for an empty one: here a lost file would
    be "its pages are gone", or with no lineups "none". So every file the manifest lists must be
    there."""
    manifest = json.loads((static / "manifest.json").read_text(encoding="utf-8"))
    missing = [name for name in manifest["file_sha256"] if not (static / name).is_file()]
    if missing:
        raise CheckError([f"{name}: file is missing" for name in missing])


def site_pages(static: Path) -> dict[str, str]:
    """Address (as `frontend/src/lib/routes.ts` writes it) -> what is there."""
    _check_listed_files(static)
    found: dict[str, str] = {}
    seasons = {season.id: season for season in read_table(static, SEASONS)}
    people = {person.id: person for person in read_table(static, PEOPLE)}
    venues = {venue.id: venue for venue in read_table(static, VENUES)}
    for sport in Sport:
        games = read_table(static, GAMES, sport)
        teams = {team.id: team for team in read_table(static, TEAMS, sport)}
        competitions = {row.id: row for row in read_table(static, COMPETITIONS, sport)}
        official = rules.official_games(games, competitions)
        boxes = boxes_by_game(
            sport,
            read_table(static, LINEUPS, sport),
            read_table(static, EVENTS, sport),
            {game.id: seasons[game.season_id].start_year for game in games},
        )
        for person_id in existence.player_pages(found_by_game(sport, official, boxes), people):
            found[f"/players/{person_id}"] = f"player {people[person_id].name}"
        officials = grouped(read_table(static, OFFICIALS, sport), lambda row: row.game_id)
        for person_id in existence.coach_games(official, officials, people):
            found[f"/coaches/{person_id}"] = f"coach {people[person_id].name}"
        for group_id in existence.club_games(official, teams):  # one page per club
            found[f"/{sport.value}/opponents/{group_id}"] = next(
                f"club {team.group_name}" for team in teams.values() if team.group_id == group_id
            )
        for group_id in existence.venue_games(official, venues):
            found[f"/{sport.value}/venues/{group_id}"] = next(
                f"venue {venue.group_name}"
                for venue in venues.values()
                if venue.group_id == group_id
            )
        for group_id, played in existence.competition_games(official, competitions).items():
            name = competitions[played[-1].competition_id].name
            found[f"/{sport.value}/competitions/{group_id}"] = f"competition {name}"
        titles = read_table(static, ACHIEVEMENTS, sport)
        for season in existence.listed_seasons(seasons.values(), games, titles, competitions):
            address = f"/{sport.value}/seasons/{season_slug(season.label)}"
            found[address] = f"season {season.label}"
        for song in read_table(static, SONGS, sport):
            found[f"/songs/{song.id}"] = f"song {song.name}"
        for item in read_table(static, LIBRARY, sport):
            found[f"/library/{item.id}"] = f"library {item.name}"
        for game in games:
            found[f"/{sport.value}/games/{game.id}"] = f"game {game.wiki_page_name}"
    return found


def gone_lines(old: Path, new: Path) -> list[str]:
    """The pages of ``old`` that ``new`` does not have, one line each."""
    if not old.exists():
        return ["pages gone: no earlier data to compare with"]
    unreadable = (CheckError, OSError, ValueError, KeyError, TypeError)
    try:
        before = site_pages(old)
    except unreadable as error:  # older data may not fit today's models
        why = " ".join(str(error).split())
        return [f"pages gone: the earlier data cannot be read ({why}): nothing was compared"]
    try:
        now = site_pages(new)  # a dry run goes on after a failed check
    except unreadable as error:
        why = " ".join(repr(error).split())
        return [f"pages gone: the new data cannot be read ({why}): nothing was compared"]
    gone = [f"  {address}: {what}" for address, what in before.items() if address not in now]
    return [f"pages gone: {len(gone) or 'none'}", *gone]


def new_id_lines(added: Mapping[str, int]) -> list[str]:
    """The IDs this build gave, a line per kind (`game`, `person`, `stub` ...)."""
    kinds: dict[str, list[str]] = {}
    for key, number in added.items():
        kind, _, rest = key.partition(":")
        kinds.setdefault(kind, []).append(f"{number} {rest}")
    lines = [f"new IDs: {len(added) or 'none'}"]
    for kind, shown in sorted(kinds.items()):
        more = len(shown) - NEW_IDS_SHOWN
        tail = f", and {more} more" if more > 0 else ""
        lines.append(f"  {kind} ({len(shown)}): {', '.join(shown[:NEW_IDS_SHOWN])}{tail}")
    return lines
