"""The importance order of the competitions on the season shelf (D83)."""

from maccabipedia.domain.enums import Sport

# The agreed importance order of the competitions that have title entries on the wiki (structure
# knowledge §8b), per sport: a competition's position is its rank.
# Names as the wiki writes them, matched with ``match_key``. Official competitions only:
# the unofficial ones (football גביע לייבו, מגן שמשון, גביע יד לעשרה, גביע העשור, גביע הכה,
# הליגה המחוזית; volleyball טורניר הסתיו, מגן ההתאחדות) are never on a shelf and need no rank.
SHELF_ORDER: dict[Sport, tuple[str, ...]] = {
    Sport.FOOTBALL: (
        # league
        "ליגת העל",
        "ליגה לאומית",
        "הליגה הארצית",
        "ליגה א",
        # State Cup (Mandate era: Eretz Israel Cup)
        "גביע המדינה",
        "הגביע הארץ ישראלי",
        "גביע המלחמה",
        # league cup
        "גביע הטוטו",
        # Super Cup
        "אלוף האלופים",
        # other domestic cups
        "גביע ליליאן",
        # Europe, by tier
        "ליגת האלופות",
        "גביע אירופה למחזיקות גביע",
        "גביע אופא",
        "הליגה האירופית",
        "הליגה האזורית",
        "גביע האינטרטוטו",
        # other international
        "גביע אסיה לאלופות",
    ),
    Sport.BASKETBALL: (
        # league
        "ליגת העל",
        "הליגה הלאומית",
        "ליגה לאומית א",
        "הליגה הארצית",
        # State Cup
        "גביע המדינה",
        # league cup
        "גביע ווינר סל",
        "גביע צ'אנס",
        "גביע הליגה",
        # Super Cup
        "הסופרקאפ הישראלי",
        # Europe, by tier (הליגה האירופית is the 1990s FIBA top tier: CurrentName יורוליג)
        "יורוליג",
        "גביע אירופה לאלופות",
        "פיבא יורוליג",
        "סופרוליג",
        "הליגה האירופית",
        "גביע אירופה למחזיקות",
        "גביע קוראץ'",
        "יורוקאפ",
        # other international
        "הגביע הבין יבשתי",
        "הליגה האדריאטית",
    ),
    Sport.VOLLEYBALL: (
        # league (ליגה ארצית, ליגה א, ליגה ב have no wiki row: ``own_rows.py`` gives them, as second
        # tier leagues, T32)
        "ליגת העל",
        "הליגה הלאומית",
        "ליגה ארצית",
        "ליגה א",
        "ליגה ב",
        # State Cup
        "גביע המדינה",
        # league cup
        "גביע אטקין",
        # Europe, by tier
        "ליגת האלופות",
        "גביע המחזיקות",
        "CEV Cup",
        "גביע האתגר",
    ),
}
