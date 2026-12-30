"""The album counts of the build (T51): one case per rule with invented people, the sample against
the table worked out by hand in `tests/sample_albums.py`, the checks and the falls."""

import json
from pathlib import Path
from typing import Any

import pytest

from maccabipedia.dataset import build, fall_checks, output, validate_albums
from maccabipedia.dataset.ids import person_key
from maccabipedia.dataset.report import BuildError, BuildReport
from maccabipedia.dataset.tables import albums
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import PlayerAlbum
from maccabipedia.text.names import match_key
from tests import sample_albums
from tests.dataset import helpers
from tests.sample import build_sample

F, B, V = Sport.FOOTBALL, Sport.BASKETBALL, Sport.VOLLEYBALL
STICKERS = sample_albums.STICKERS
CATEGORY = sample_albums.CATEGORY


def row(title: str, files: int) -> dict[str, Any]:
    return {"_pageName": title, "files": files}


def photos(name: str, files: int) -> dict[str, Any]:
    return row(f"{CATEGORY}{name}/תמונות", files)


def people(*named: tuple[Sport, str]) -> list[str]:
    return [person_key(sport, match_key(name)) for sport, name in named]


def numbers(parts: albums.AlbumParts) -> dict[tuple[str, str], tuple[int, int]]:
    """`(sport, name) -> (stickers, photos)`."""
    return {
        (sport.value, draft.person_key.split(":", 2)[2]): (draft.stickers, draft.photos)
        for sport, drafts in parts.drafts.items()
        for draft in drafts
    }


def collect(
    raw: list[dict[str, Any]],
    known: list[str],
    clubs: tuple[str, ...] = (),
    problems: list[str] | None = None,
) -> albums.AlbumParts:
    return albums.collect(raw, known, clubs, [] if problems is None else problems)


# --- the title -------------------------------------------------------------------------------


@pytest.mark.parametrize(
    ("title", "expected"),
    [
        (f"{STICKERS}ערן זהבי (כדורגל)", ("stickers", "ערן זהבי", F)),
        (f"{STICKERS}אבי כהן (הירושלמי) (כדורגל)", ("stickers", "אבי כהן (הירושלמי)", F)),
        (f"{STICKERS}אורי כהן (כדורסל)", ("stickers", "אורי כהן", B)),
        (f"{CATEGORY}ערן זהבי/תמונות", ("photos", "ערן זהבי", None)),
        (f"{CATEGORY}טל ברודי (כדורסל)/תמונות", ("photos", "טל ברודי", B)),
        (f"{CATEGORY}א ב (כדורעף)/תמונות", ("photos", "א ב", V)),
        # a bracket that is no sport word is part of the name
        (f"{CATEGORY}טל בן חיים (החלוץ)/תמונות", ("photos", "טל בן חיים (החלוץ)", None)),
        # only the last bracket, and only when it holds a sport word alone
        (f"{CATEGORY}א (כדורסל) ב/תמונות", ("photos", "א (כדורסל) ב", None)),
        (f"{CATEGORY}א (שחקן כדורסל)/תמונות", ("photos", "א (שחקן כדורסל)", None)),
        # entities and underscores are the wiki's, read once as everywhere
        (f"{CATEGORY}בית&quot;ר_ירושלים/תמונות", ("photos", 'בית"ר ירושלים', None)),
    ],
)
def test_the_title_gives_the_kind_the_name_and_a_sport_only_from_a_sport_word(
    title: str, expected: tuple[str, str, Sport | None]
) -> None:
    assert albums.split_title(title) == expected


@pytest.mark.parametrize("title", [f"{CATEGORY}אחר", f"{CATEGORY}מדבקות"])
def test_a_title_of_neither_kind_is_nothing(title: str) -> None:
    assert albums.split_title(title) is None


def test_a_title_with_no_name_has_an_empty_name() -> None:
    assert albums.split_title(f"{CATEGORY}/תמונות") == ("photos", "", None)
    assert albums.split_title(f"{STICKERS}(כדורגל)") == ("stickers", "", F)


# --- who gets a number -----------------------------------------------------------------------


def test_a_sport_names_that_sports_person_and_no_other() -> None:
    known = people((F, "גל"), (B, "גל"), (B, "דן"))
    parts = collect(
        [row(f"{STICKERS}גל (כדורסל)", 5), photos("דן (כדורגל)", 2), photos("גל (כדורגל)", 3)],
        known,
    )
    assert numbers(parts) == {("basketball", "גל"): (5, 0), ("football", "גל"): (0, 3)}


def test_a_bare_name_needs_exactly_one_person_in_all_three_sports() -> None:
    known = people((F, "אורי כהן"), (B, "אורי כהן"), (V, "רן"), (B, "שי"))
    parts = collect([photos("אורי כהן", 9), photos("רן", 4), photos("שי", 2)], known)
    assert numbers(parts) == {("volleyball", "רן"): (0, 4), ("basketball", "שי"): (0, 2)}
    assert "אורי כהן" in parts.warnings[0]  # two people: named as matching nobody


def test_the_bracket_of_a_homonym_is_part_of_the_name_so_a_bare_name_matches_neither() -> None:
    known = people((F, "טל בן חיים (החלוץ)"), (F, "טל בן חיים (המגן)"))
    parts = collect(
        [
            photos("טל בן חיים", 5),
            photos("טל בן חיים (החלוץ)", 6),
            photos("טל בן חיים (כדורגל)", 7),
        ],
        known,
    )
    assert numbers(parts) == {("football", "טל בן חיים (החלוץ)"): (0, 6)}


def test_an_opponents_player_is_never_matched() -> None:
    parts = collect([photos("זר", 5)], [])  # `people` holds Maccabi keys only
    assert numbers(parts) == {}


def test_a_category_with_no_files_gives_no_number_and_two_categories_give_the_larger() -> None:
    known = people((B, "טל ברודי"), (B, "אפס"))
    parts = collect(
        [
            photos("טל ברודי", 1),
            photos("טל ברודי (כדורסל)", 9),  # a file may be in both: not 10
            row(f"{STICKERS}אפס (כדורסל)", 0),
        ],
        known,
    )
    assert numbers(parts) == {("basketball", "טל ברודי"): (0, 9)}
    assert any("photos of טל ברודי: two categories (1 and 9 files)" in w for w in parts.warnings)


def test_a_person_with_two_kinds_is_one_row() -> None:
    known = people((F, "גל"))
    parts = collect([row(f"{STICKERS}גל (כדורגל)", 32), photos("גל", 54)], known)
    assert numbers(parts) == {("football", "גל"): (32, 54)}


def test_names_are_matched_without_quotes_and_in_any_spelling_of_them() -> None:
    known = people((F, "דני סנדרסון ג'וניור"))
    parts = collect([photos("דני סנדרסון ג’וניור", 3)], known)
    assert numbers(parts) == {("football", "דני סנדרסון גוניור"): (0, 3)}


def test_a_row_that_is_no_category_or_has_no_count_is_a_problem() -> None:
    problems: list[str] = []
    collect(
        [
            row(f"{CATEGORY}אחר", 1),
            {"_pageName": f"{CATEGORY}גל/תמונות", "files": "3"},
            {"_pageName": f"{CATEGORY}גל/תמונות", "files": -1},
            {"_pageName": 5, "files": 1},
            photos("גל", 1),
        ],
        people((F, "גל")),
        problems=problems,
    )
    assert len(problems) == 4 and all(p.startswith("albums: not a category") for p in problems)


def test_two_titles_of_one_key_and_a_title_with_no_name_are_no_problem() -> None:
    problems: list[str] = []
    parts = collect(
        [
            photos("ג'ורדי קרויף", 9),
            photos("גורדי קרויף", 3),  # the wiki has both spellings: one key, the larger
            photos("", 29),  # `קטגוריה:/תמונות`
        ],
        people((F, "גורדי קרויף")),
        problems=problems,
    )
    assert problems == []
    assert numbers(parts) == {("football", "גורדי קרויף"): (0, 9)}
    assert any("two categories (9 and 3 files)" in w for w in parts.warnings)
    assert "(1 more are games, seasons or our clubs)" in parts.warnings[-2]


# --- what the build says about the rest ------------------------------------------------------


def test_the_warning_names_what_looks_like_a_person_and_only_counts_games_seasons_and_clubs() -> (
    None
):
    parts = collect(
        [
            photos("איש לא ידוע", 2),
            photos("משחק:01-01-2000 א נגד ב - ליגה", 4),
            photos("עונת 1976/77", 4),
            photos("1999 משחקים", 4),  # no date: looks like a person, so it is listed
            photos("מכבי חיפה", 4),
            row(f"{STICKERS}מישהו (כדורגל)", 4),
        ],
        people((F, "גל")),
        clubs=("מכבי חיפה",),
    )
    photos_line = next(w for w in parts.warnings if w.startswith("albums: photos:"))
    assert photos_line == (
        "albums: photos: 2 categories look like a person and match nobody "
        "(3 more are games, seasons or our clubs): 1999 משחקים, איש לא ידוע"
    )
    stickers_line = next(w for w in parts.warnings if w.startswith("albums: stickers:"))
    assert stickers_line.startswith("albums: stickers: 1 categories look like a person")
    assert parts.warnings[-1] == "albums: people with stickers 0, with photos 0"


# --- the sample, by the table in `tests/sample_albums.py` ------------------------------------


def static_albums(sample: Path, sport: str) -> list[dict[str, Any]]:
    return json.loads((sample / "static" / sport / "albums.json").read_text(encoding="utf-8"))  # type: ignore[no-any-return]


def named(sample: Path, sport: str) -> dict[str, tuple[int, int]]:
    """`name -> (stickers, photos)` of a sport's albums file."""
    ids = {
        p["id"]: p["name"] for p in json.loads((sample / "static/people.json").read_text("utf-8"))
    }
    return {ids[a["person_id"]]: (a["stickers"], a["photos"]) for a in static_albums(sample, sport)}


def test_the_sample_albums_per_sport(sample: Path) -> None:
    assert named(sample, "football") == {"חלוץ": (12, 30), "שוער": (3, 0)}
    assert named(sample, "basketball") == {"דן לוי": (0, 6), "שחקן 1": (0, 9)}
    assert named(sample, "volleyball") == {"א א": (0, 15)}


def test_the_sample_albums_are_in_person_order_with_no_row_of_two_zeros(sample: Path) -> None:
    for sport in ("football", "basketball", "volleyball"):
        rows = static_albums(sample, sport)
        assert [r["person_id"] for r in rows] == sorted(r["person_id"] for r in rows)
        assert all(r["stickers"] or r["photos"] for r in rows)
        assert list(rows[0]) == ["person_id", "stickers", "photos"]


def test_the_build_report_of_the_sample_lists_the_unmatched_names(tmp_path: Path) -> None:
    report = build.build(build_sample(tmp_path))  # a second build of the same raw files
    lines = [w for w in report.warnings if w.startswith("albums:")]
    assert lines == [
        "albums: photos of שחקן 1: two categories (4 and 9 files), the larger counts",
        "albums: stickers: 1 categories look like a person and match nobody "
        "(0 more are games, seasons or our clubs): זר (כדורגל)",
        "albums: photos: 3 categories look like a person and match nobody "
        "(3 more are games, seasons or our clubs): איש לא ידוע, שחקן 3 (החלוץ), שחקן 3 (כדורגל)",
        "albums: people with stickers 2, with photos 4",
    ]


# --- the checks and the falls ----------------------------------------------------------------


def album(person: int, stickers: int, photos: int) -> PlayerAlbum:
    return PlayerAlbum(person_id=person, stickers=stickers, photos=photos)


def problems_of(rows: list[PlayerAlbum], known: set[int]) -> list[str]:
    problems: list[str] = []
    validate_albums.check("football/albums.json", rows, known, problems)
    return problems


def test_a_good_albums_file_has_no_problem() -> None:
    assert problems_of([album(1, 2, 0), album(3, 0, 5)], {1, 3, 4}) == []


def test_the_check_refuses_an_unknown_person_a_double_a_double_zero_and_the_wrong_order() -> None:
    assert problems_of([album(9, 1, 1)], {1}) == [
        "football/albums.json person 9: not a Maccabi person we know"
    ]
    found = problems_of([album(3, 1, 0), album(1, 0, 0), album(1, 2, 2)], {1, 3})
    assert "football/albums.json: person 1 is listed 2 times" in found
    assert "football/albums.json: rows are not sorted by person ID" in found
    assert "football/albums.json person 1: both numbers are 0 (such a person has no row)" in found


def test_a_negative_number_cannot_be_a_row_at_all() -> None:
    with pytest.raises(ValueError, match="greater than or equal to 0"):
        album(1, -1, 2)


def _albums_folder(root: Path, rows: dict[str, list[dict[str, int]]]) -> Path:
    for sport, found in rows.items():
        (root / sport).mkdir(parents=True)
        (root / sport / "albums.json").write_text(json.dumps(found), encoding="utf-8")
    return root


def test_the_album_counts_are_people_and_files_per_kind_over_the_sports(tmp_path: Path) -> None:
    folder = _albums_folder(
        tmp_path / "a",
        {
            "football": [
                {"person_id": 1, "stickers": 5, "photos": 0},
                {"person_id": 2, "stickers": 0, "photos": 7},
            ],
            "basketball": [{"person_id": 3, "stickers": 1, "photos": 2}],
        },
    )
    assert output.album_counts(folder) == {
        "stickers people": 2,
        "stickers files": 6,
        "photos people": 2,
        "photos files": 9,
    }
    assert output.album_counts(tmp_path / "missing") == dict.fromkeys(
        ("stickers people", "stickers files", "photos people", "photos files"), 0
    )


def test_a_kind_of_album_keeps_ninety_percent_of_its_people_and_its_files(tmp_path: Path) -> None:
    def folder(name: str, stickers: int, photos: int) -> Path:
        rows = [{"person_id": n, "stickers": 1, "photos": 0} for n in range(stickers)]
        rows += [{"person_id": 1000 + n, "stickers": 0, "photos": 10} for n in range(photos)]
        return _albums_folder(tmp_path / name, {"football": rows})

    old = folder("old", 100, 50)
    report = BuildReport()
    # 90 of 100 people with stickers keep the 90%: a note; 40 of 50 with photos fall
    assert fall_checks.album_falls(old, folder("new", 90, 40), report) == [
        "photos files: 400 albums (was 500)",
        "photos people: 40 albums (was 50)",
    ]
    assert report.notes == [
        "smaller than the last build: stickers files: 90 albums (was 100)",
        "smaller than the last build: stickers people: 90 albums (was 100)",
    ]
    gone = BuildReport()
    assert len(fall_checks.album_falls(old, folder("gone", 0, 0), gone)) == 4


def test_an_older_build_without_albums_is_no_fall(tmp_path: Path) -> None:
    new = _albums_folder(
        tmp_path / "new", {"football": [{"person_id": 1, "stickers": 1, "photos": 0}]}
    )
    assert fall_checks.album_falls(tmp_path / "none", new, BuildReport()) == []


def test_a_raw_manifest_without_the_albums_file_stops_the_build(tmp_path: Path) -> None:
    data = helpers.copy_fixture(tmp_path)
    manifest = data / "raw/cargo/manifest.json"
    found = json.loads(manifest.read_text(encoding="utf-8"))
    found["files"] = [f for f in found["files"] if f["table"] != "albums"]
    manifest.write_text(json.dumps(found), encoding="utf-8")
    with pytest.raises(BuildError, match=r"no file lookups/albums\.json"):
        build.build(data)
