"""`data/static/` read into `Records` (D65): it reads the files and derives nothing.

`check_files` runs first (manifest, format version, the file list and hashes; a `CheckError` stops
start-up), then every table is read with its model. The row rules are `mp-data check`'s, run by the
build and CI, not at start (D112).
"""

import hashlib
from pathlib import Path

from maccabipedia import tables
from maccabipedia.api.store.records import Records, SportRecords
from maccabipedia.domain.enums import Sport
from maccabipedia.tables import check_files, read_table


def _sport(static: Path, sport: Sport) -> SportRecords:
    return SportRecords(
        teams=read_table(static, tables.TEAMS, sport),
        competitions=read_table(static, tables.COMPETITIONS, sport),
        games=read_table(static, tables.GAMES, sport),
        achievements=read_table(static, tables.ACHIEVEMENTS, sport),
        profiles=read_table(static, tables.PROFILES, sport),
        current_squad=read_table(static, tables.CURRENT_SQUAD, sport),
        season_captains=read_table(static, tables.SEASON_CAPTAINS, sport),
        season_staff=read_table(static, tables.SEASON_STAFF, sport),
        season_articles=read_table(static, tables.SEASON_ARTICLES, sport),
        season_tables=read_table(static, tables.SEASON_TABLES, sport),
        songs=read_table(static, tables.SONGS, sport),
        items=read_table(static, tables.ITEMS, sport),
        albums=read_table(static, tables.ALBUMS, sport),
        library=read_table(static, tables.LIBRARY, sport),
        lineups=read_table(static, tables.LINEUPS, sport),
        officials=read_table(static, tables.OFFICIALS, sport),
        events=read_table(static, tables.EVENTS, sport),
        basketball_lines=read_table(static, tables.BASKETBALL_LINES, sport),
        volleyball_lines=read_table(static, tables.VOLLEYBALL_LINES, sport),
        periods=read_table(static, tables.PERIODS, sport),
    )


def read_records(data_dir: Path) -> Records:
    check_files(data_dir)  # raises CheckError with every problem
    static = data_dir / "static"
    return Records(
        data_version=hashlib.sha256((static / "manifest.json").read_bytes()).hexdigest(),
        seasons=read_table(static, tables.SEASONS),
        venues=read_table(static, tables.VENUES),
        people=read_table(static, tables.PEOPLE),
        sports={sport: _sport(static, sport) for sport in Sport},
    )
