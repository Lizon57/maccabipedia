"""Maccabi's homes (T146): a place that was the home court for a whole season."""

from collections import Counter, defaultdict
from collections.abc import Iterable, Mapping

from maccabipedia.domain.enums import HomeAway
from maccabipedia.domain.models import Competition, Game, Venue

# A game or two of a season is often moved (a punishment, a concert, works), so "a whole season" is
# this share of its league home games, of those whose place is known.
WHOLE_SEASON = 0.75
# With fewer known places than this share of the league home games, a season says nothing.
PLACES_KNOWN = 0.5


def home_seasons(
    games: Iterable[Game],
    competitions: Mapping[int, Competition],
    venues: Mapping[int, Venue],
    newest_season: int | None,
) -> dict[int, int]:
    """Venue group ID -> in how many seasons it was home for the whole season. Only the league
    counts: cup and European home games are few and often moved. The sport's newest season may
    still be played, so it is not whole yet."""
    places: defaultdict[int, Counter[int]] = defaultdict(Counter)
    played: Counter[int] = Counter()
    for game in games:
        if game.home_away is not HomeAway.HOME or game.season_id == newest_season:
            continue
        if not competitions[game.competition_id].is_league:
            continue
        played[game.season_id] += 1
        if game.venue_id is not None:
            places[game.season_id][venues[game.venue_id].group_id] += 1
    found: Counter[int] = Counter()
    for season_id, by_venue in places.items():
        known = by_venue.total()
        venue, most = by_venue.most_common(1)[0]
        if known >= played[season_id] * PLACES_KNOWN and most >= known * WHOLE_SEASON:
            found[venue] += 1
    return dict(found)
