"""The player page over the sample (T29). Every number is worked out by hand from the raw fixture
rows and the sample's additions (``tests/sample.py``); the rules that hold for any data are in
``tests/test_real_data.py``.
"""

from collections.abc import Iterator
from datetime import date
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient

from maccabipedia.api.app import default_app
from maccabipedia.api.schemas.player import PlayerPage
from maccabipedia.api.store.store import Store
from maccabipedia.domain.enums import Sport
from maccabipedia.paths import DATA_DIR_VARIABLE
from tests.sample import (
    BASKETBALL_ZERO,
    BENCH,
    FOREIGNER,
    FRIENDLY_SCORER,
    KEEPER,
    NEW_NAME,
    STAND_IN,
    STRIKER,
)


@pytest.fixture(scope="module")
def client(sample: Path) -> Iterator[TestClient]:
    with pytest.MonkeyPatch.context() as patch:
        patch.setenv(DATA_DIR_VARIABLE, str(sample))
        with TestClient(default_app()) as test_client:
            yield test_client


def person_id(store: Store, sport: Sport, slug: str, name: str) -> int:
    """The ID of a player named in a season's squad."""
    page = store.season_games(sport, slug)
    assert page is not None
    return next(p.person.id for p in page.squad.players if p.person.name == name)


def page_of(store: Store, sport: Sport, slug: str, name: str) -> PlayerPage:
    found = store.player(person_id(store, sport, slug, name))
    assert found is not None
    return found


def test_the_high_points_are_games_of_his_with_the_keepers_clean_sheet(
    sample_store: Store,
) -> None:
    # His two games (below): 8254 is the debut; 8273, the last, is his first clean sheet.
    page = page_of(sample_store, Sport.FOOTBALL, "1976-77", KEEPER)
    assert [[e.kind for e in s.events] for s in page.moments] == [
        ["debut"],
        ["first_clean_sheet", "last"],
    ]
    assert [(s.game_number, s.game.score and s.game.score.opponent) for s in page.moments] == [
        (1, 2),
        (2, 0),
    ]


def test_the_goalkeeper(sample_store: Store) -> None:
    page = page_of(sample_store, Sport.FOOTBALL, "1976-77", KEEPER)
    assert (page.sport, page.person.name, page.person.has_page) == (Sport.FOOTBALL, KEEPER, True)
    # His profile row (sample.py): goalkeeper, a home player, the facts of the page.
    assert (page.position, page.home_player, page.naturalized, page.foreign) == (
        "goalkeeper",
        True,
        False,
        False,
    )
    assert (page.foreign_name, page.birth_date, page.death_date) == (
        "Danny Keeper",
        "1950-03-04",
        None,
    )
    assert (page.birth_city, page.birth_country, page.height_cm, page.foot) == (
        "חיפה",
        "ישראל",
        185,
        "both",
    )
    assert page.numbers == [1]
    # 8254 (league, 4:2) and 8273 (cup, 2:0): he started both and both were won; only the second
    # has a clean sheet. The keeper has no goals.
    total = page.total
    assert (total.games, total.wins, total.draws, total.losses) == (2, 2, 0, 0)
    assert (total.scored, total.scored_games) == (0, 2)
    assert total.football is not None
    assert (total.football.starts, total.football.clean_sheets) == (2, 1)
    assert (total.football.penalties, total.football.assists, total.football.red) == (0, 0, 0)
    assert total.basketball is None and total.volleyball is None
    assert [(k.kind, k.total.games) for k in page.kinds] == [("league", 1), ("cup", 1)]
    # The 1976/77 football shelf (the fixture) has a league title and a State Cup title.
    assert [(t.title, t.name, t.seasons) for t in page.titles] == [
        ("championship", "אליפות", ["1976/77"]),
        ("trophy", "גביע המדינה", ["1976/77"]),
    ]
    assert page.opponent_count == 2 and len(page.opponents) == 2


def test_the_striker_has_one_period_because_no_football_season_is_known(
    sample_store: Store,
) -> None:
    page = page_of(sample_store, Sport.FOOTBALL, "1976-77", STRIKER)
    assert (page.position, page.naturalized, page.foot) == ("attacker", True, "left")
    # A birth date known only as a year is the year; a death date is a day.
    assert (page.birth_date, page.death_date, page.height_cm) == ("1960", "2020-02-02", None)
    total = page.total
    # He plays 8254, 8255, 8273 and 23936 (2021/22). Goals: 8254 three (the opponent's own goal
    # is nobody's), 8255 one, 8273 two, one of them a penalty: 6 in 4 games.
    assert (total.games, total.scored) == (4, 6)
    # one of the four games has goals that do not add up to its score: known in 3 (`*` on the page)
    assert total.scored_games == 3
    assert total.football is not None and total.football.penalties == 1
    # a first yellow and a red in 8273 (the second yellow counts as the red)
    assert (total.football.yellow, total.football.red) == (1, 1)
    # No football season of the sample is known (1993/94 has one bench line), so the 45 years
    # between 1976/77 and 2021/22 do not split him, and he is "current": nothing is known after.
    assert len(page.periods) == 1
    period = page.periods[0]
    assert (period.first_game, period.last_game, period.current) == (
        date(1976, 9, 18),
        date(2021, 8, 19),
        True,
    )
    assert [s.season.label for s in period.seasons] == ["1976/77", "2021/22"]
    assert [c.competition.kind for c in period.seasons[0].competitions] == ["league", "cup"]
    # the league and the cup of 1976/77; the tote cup of 2021/22 (T75)
    assert [s.titles for s in period.seasons] == [2, 1]
    assert not page.captain


def test_a_basketball_player_who_skips_a_known_season_has_two_periods(
    sample_store: Store,
) -> None:
    page = page_of(sample_store, Sport.BASKETBALL, "1976-77", "שחקן 1")
    # Five official games of 1976/77, 10 points each and all won, then 56169 of 2025/26: a loss
    # with 7 points, but that game has one Maccabi line, so its points are not known (T32: 2 lines
    # make a record). 2011/12 (one game with a full lineup, nobody of his) is a known season he
    # missed, so the 2025/26 game is a second period.
    assert (page.total.games, page.total.wins, page.total.losses) == (6, 5, 1)
    assert (page.total.scored, page.total.scored_games) == (50, 5)
    first, second = page.periods
    assert (first.first_game, first.last_game, first.current) == (
        date(1976, 11, 1),
        date(1977, 4, 25),
        False,
    )
    assert (first.total.games, first.total.scored) == (5, 50)
    assert (second.first_game, second.last_game, second.current) == (
        date(2026, 1, 6),
        date(2026, 1, 6),
        True,
    )
    assert (second.total.games, second.total.losses) == (1, 1)
    assert page.numbers == [11]
    assert page.captain  # the season page of 1976/77 names him; 2025/26 does not
    assert [(s.season.label, s.captain) for p in page.periods for s in p.seasons] == [
        ("1976/77", True),
        ("2025/26", False),
    ]
    # Kinds: the two league games, the State Cup game and the two European games of 1976/77 and
    # the 2025/26 game (Euroleague, international too).
    assert [(k.kind, k.total.games) for k in page.kinds] == [
        ("league", 2),
        ("cup", 1),
        ("international", 3),
    ]
    assert [(c.competition.name, c.total.games) for c in page.kinds[2].competitions] == [
        ("גביע אירופה לאלופות", 2),
        ("יורוליג", 1),
    ]
    # The fixture's shelves: 1976/77 a league, a State Cup and a European title; 2025/26 a
    # State Cup.
    assert [(t.name, t.seasons) for t in page.titles] == [
        ("אליפות", ["1976/77"]),
        ("גביע המדינה", ["1976/77", "2025/26"]),
        ("גביע אירופה", ["1976/77"]),
    ]
    assert [s.titles for p in page.periods for s in p.seasons] == [3, 1]
    assert page.opponent_count == 6 and len(page.opponents) == 6  # six different opponents


def test_a_club_met_under_two_names_is_one_row_under_its_latest_name(
    sample_store: Store,
) -> None:
    page = page_of(sample_store, Sport.FOOTBALL, "1976-77", STRIKER)
    # He plays 8254 against `מכבי חיפה` (4:2), 8255 against `הפועל יהוד` (1:1, one goal), 8273
    # against `יהוד החדשה` (2:0 cup, two goals; the later game) and 23936: four games, three
    # clubs. The two names of the club are one row with the sum: 2 games, 1 win, 1 draw, 3 goals,
    # under the name of the latest game.
    assert page.opponent_count == 3 and len(page.opponents) == 3
    row = next(o for o in page.opponents if o.opponent.name == NEW_NAME)
    assert all(o.opponent.name != "הפועל יהוד" for o in page.opponents)
    total = row.total
    assert (total.games, total.wins, total.draws, total.losses, total.scored) == (2, 1, 1, 0, 3)
    assert sum(o.total.games for o in page.opponents) == 4


def test_game_pages_keep_the_name_of_their_time_and_link_to_the_club(
    sample_store: Store,
) -> None:
    football = sample_store.model.facts(Sport.FOOTBALL)
    details = {
        game.wiki_page_id: sample_store.game(Sport.FOOTBALL, game.id)
        for game in football.games
        if game.wiki_page_id in (8255, 8273)
    }
    old, new = details[8255], details[8273]
    assert old is not None and new is not None
    assert (old.opponent.name, new.opponent.name) == ("הפועל יהוד", NEW_NAME)
    assert old.opponent.id == new.opponent.id  # one club: the group's ID
    page = page_of(sample_store, Sport.FOOTBALL, "1976-77", STRIKER)
    assert new.opponent.id in {o.opponent.id for o in page.opponents}


def test_basketball_stats_nobody_recorded_are_null_and_partial(sample_store: Store) -> None:
    page = page_of(sample_store, Sport.BASKETBALL, "2025-26", BASKETBALL_ZERO)
    assert page.numbers == [0]  # 0 is a real basketball number
    basketball = page.total.basketball
    assert basketball is not None
    # The sample's lines record points and nothing else: every other sum is unknown, not 0.
    assert (basketball.two_made, basketball.rebounds, basketball.assists) == (None, None, None)
    assert basketball.partial
    assert page.total.scored is None  # its one Maccabi line is not a record of points (T32)


def test_volleyball_points_known_in_one_game_of_two(sample_store: Store) -> None:
    page = page_of(sample_store, Sport.VOLLEYBALL, "2022-23", "א א")
    total = page.total
    # 40218 (1976/77) has no points, 36517 (2022/23) 20: two games, one known.
    assert (total.games, total.scored, total.scored_games) == (2, 20, 1)
    assert total.volleyball is not None
    assert (total.volleyball.best, total.volleyball.ten_plus) == (20, 1)
    old = page.periods[0].seasons[0]
    assert old.season.label == "1976/77" and old.total.scored is None  # unknown, not 0
    assert old.total.volleyball is not None and old.total.volleyball.best is None
    assert page.captain  # the 2022/23 season page


def test_only_someone_who_played_has_a_page(sample_store: Store) -> None:
    # The stand-in name of 8254, the opponent's player, the scorer of an unofficial game, a
    # player listed on the bench who never played and a head coach are people of the data, none
    # of them has a page.
    no_page = {STAND_IN, FOREIGNER, FRIENDLY_SCORER, BENCH, "יעקב גרונדמן"}
    football = sample_store.model.facts(Sport.FOOTBALL)
    people = [p for p in football.people.values() if p.name in no_page]
    assert {p.name for p in people} == no_page
    for person in people:
        assert sample_store.player(person.id) is None, person.name
    assert sample_store.player(999_999) is None
    assert sample_store.player(next(iter(football.refs.teams))) is None  # a team's ID


def test_has_page_marks_the_squad_and_the_boxscore(sample_store: Store) -> None:
    squad = sample_store.season_games(Sport.FOOTBALL, "1976-77")
    assert squad is not None
    assert [(p.person.name, p.person.has_page) for p in squad.squad.players] == [
        (KEEPER, True),
        (STRIKER, True),
    ]
    assert not any(c.person.has_page for c in squad.squad.coaches)  # a coach who never played
    # 8254 lists the keeper, the striker, the stand-in name and the opponent's player.
    game = next(g for g in sample_store.model.facts(Sport.FOOTBALL).games if g.wiki_page_id == 8254)
    detail = sample_store.game(Sport.FOOTBALL, game.id)
    assert detail is not None and detail.boxscore is not None
    assert {
        f"{side.side}:{line.person.name}": line.person.has_page
        for side in detail.boxscore.sides
        for line in side.players
    } == {
        f"maccabi:{KEEPER}": True,
        f"maccabi:{STRIKER}": True,
        f"maccabi:{STAND_IN}": False,
        f"opponent:{FOREIGNER}": False,
    }


def test_the_route_answers_and_404s(client: TestClient, sample_store: Store) -> None:
    keeper = person_id(sample_store, Sport.FOOTBALL, "1976-77", KEEPER)
    response = client.get(f"/api/players/{keeper}")
    assert response.status_code == 200
    body: dict[str, Any] = response.json()
    assert body["person"] == {"id": keeper, "name": KEEPER, "placeholder": False, "has_page": True}
    assert "\\u" not in response.text  # Hebrew as is
    for path in ("/api/players/999999", "/api/players/abc", "/api/players/-1", "/api/players/0"):
        missing = client.get(path)
        assert (missing.status_code, missing.json()) == (404, {"detail": "Not Found"}), path


def test_old_football_goals_are_a_floor_unknown_and_assists_and_cards_are_not_known(
    sample_store: Store,
) -> None:
    first = page_of(sample_store, Sport.FOOTBALL, "1947-48", "ותיק א").total
    # 3 goals (2 in the 2:0, 1 of the 3:1), known in 2 of 4 games: shown, with `*` on the page
    assert (first.games, first.scored, first.scored_games) == (4, 3, 2)
    assert first.football is not None
    # before the seasons assists and cards were written down: null, not 0
    assert (first.football.assists, first.football.yellow, first.football.red) == (None,) * 3
    assert (first.football.assist_games, first.football.card_games) == (0, 0)
    second = page_of(sample_store, Sport.FOOTBALL, "1947-48", "ותיק ב").total
    assert (second.games, second.scored, second.scored_games) == (2, None, 0)
    assert second.football is not None and second.football.penalties is None


def test_a_second_tier_title_is_one_promotion_row_after_the_others(
    sample_store: Store,
) -> None:
    page = page_of(sample_store, Sport.VOLLEYBALL, "1972-73", "עולה")
    assert [(t.title, t.name, t.seasons) for t in page.titles] == [
        ("promotion", "עליית ליגה", ["1972/73"])
    ]


# --- the song and the album tiles (T51): `tests/sample_songs.py`, `tests/sample_albums.py` ---


def test_the_strikers_song_is_the_one_named_as_he_is_with_the_count_of_both(
    sample_store: Store,
) -> None:
    # `חלוץ` has two player songs: 900002 (page `שיר:חלוץ`, a Facebook video first) and 900003 (page
    # `שיר:חלוץ 2`); both are of 1976/77 and sung to the same invented tune.
    page = page_of(sample_store, Sport.FOOTBALL, "1976-77", STRIKER)
    song = page.song
    assert song is not None
    assert (song.name, song.season, song.count) == ("חלוץ", "1976/77", 2)
    assert (song.original_name, song.original_performer) == ("שיר דוגמה", "זמר דוגמה")
    assert song.youtube_id is None  # the first video is a Facebook one: no still
    assert sample_store.song(song.id) is not None  # the song page the tile opens
    assert (page.album.stickers, page.album.photos) == (12, 30)


def test_a_player_with_only_stickers_has_no_song_and_no_photos(sample_store: Store) -> None:
    page = page_of(sample_store, Sport.FOOTBALL, "1976-77", KEEPER)
    assert page.song is None
    assert (page.album.stickers, page.album.photos) == (3, 0)


@pytest.mark.parametrize(
    ("sport", "slug", "name", "numbers"),
    [
        (Sport.BASKETBALL, "2011-12", "דן לוי", (0, 6)),  # a bare name of one person
        (Sport.BASKETBALL, "1976-77", "שחקן 1", (0, 9)),  # two categories (4, 9): the larger
        (Sport.BASKETBALL, "1976-77", "שחקן 2", (0, 0)),  # a category with 0 files: nothing
        (Sport.BASKETBALL, "1976-77", "שחקן 3", (0, 0)),  # categories that name another sport
        (Sport.VOLLEYBALL, "2022-23", "א א", (0, 15)),
    ],
)
def test_the_other_sports_albums_and_a_player_with_nothing(
    sample_store: Store, sport: Sport, slug: str, name: str, numbers: tuple[int, int]
) -> None:
    page = page_of(sample_store, sport, slug, name)
    assert (page.album.stickers, page.album.photos) == numbers
    assert page.song is None  # the sample's basketball and volleyball songs are stands songs


def test_the_page_answers_with_the_song_and_the_album(
    client: TestClient, sample_store: Store
) -> None:
    striker = person_id(sample_store, Sport.FOOTBALL, "1976-77", STRIKER)
    body = client.get(f"/api/players/{striker}").json()
    assert body["album"] == {"stickers": 12, "photos": 30}
    assert list(body["song"]) == [
        "id",
        "name",
        "season",
        "original_name",
        "original_performer",
        "youtube_id",
        "count",
    ]
