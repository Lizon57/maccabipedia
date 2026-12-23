"""The committed data marks exactly the 14 title games of our seasons (T35)."""

import json

from maccabipedia.cli import default_data_dir

# Page IDs and dates of the games the wiki's title-game categories mark in our 9 seasons.
TITLE_GAMES = {
    "football": {8287: "1977-05-28", 8288: "1977-06-01", 8983: "1994-06-07"},
    "basketball": {
        52252: "1977-03-28",
        64595: "1977-04-07",
        64219: "1977-04-25",
        53987: "2011-10-13",
        64257: "2012-02-16",
        58172: "2026-02-19",
        62830: "2026-06-23",
    },
    "volleyball": {
        38287: "1998-03-25",
        37394: "2022-10-07",
        37033: "2023-02-26",
        37387: "2023-04-29",
    },
}


def test_the_committed_games_mark_exactly_the_title_games() -> None:
    for sport, expected in TITLE_GAMES.items():
        found: dict[int, str] = {}
        for path in (default_data_dir() / "static" / sport / "games").glob("*.json"):
            for game in json.loads(path.read_text(encoding="utf-8")):
                if game["won_title"]:
                    found[game["wiki_page_id"]] = game["played_on"]
        assert found == expected, sport
