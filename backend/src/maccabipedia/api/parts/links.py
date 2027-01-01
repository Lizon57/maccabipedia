"""A wiki page title as a link, derived at load and never stored (D58).

A link stays a wiki page title in `static/`; it becomes a `PageLink` only when we hold the page, so
a later task that adds pages turns links on with no change to the data (T32). A page we do not hold
is plain text.
"""

import re
from collections.abc import Mapping, Sequence

from maccabipedia.api.parts.name_index import NameIndex
from maccabipedia.api.schemas.song import PageLink
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import Game, Song
from maccabipedia.domain.season_slug import LABEL_PATTERN
from maccabipedia.text.names import match_key

SPORT_PREFIX: dict[str, Sport] = {"כדורסל": Sport.BASKETBALL, "כדורעף": Sport.VOLLEYBALL}
_PREFIX = re.compile(r"(כדורסל|כדורעף)\s*:\s*(.*)", re.DOTALL)
# Its own pattern, not `season_page_label`'s: the prefix is cut off already and the wiki allows
# several spaces after `עונת`; only the label is shared.
_SEASON_TITLE = re.compile(rf"עונת\s+({LABEL_PATTERN})")
SONG_PAGE_PREFIX = "שיר:"
_NAMESPACE_SPACE = re.compile(r"^([^:]{1,12}):\s+")


def _page_name(title: str) -> str:
    """A page title without underscores and without spaces after its namespace colon."""
    name = " ".join(title.replace("_", " ").split()).lstrip(":")
    return _NAMESPACE_SPACE.sub(r"\1:", name)


def title_key(title: str) -> str:
    """A page title as a key: quotes do not matter either (`match_key`)."""
    return match_key(_page_name(title))


class Links:
    """The pages we hold, by wiki title: games and songs by their own, seasons and players
    through the name index (a name two players of a sport share is no link)."""

    def __init__(
        self,
        songs: Mapping[Sport, Sequence[Song]],
        games: Mapping[Sport, Sequence[Game]],
        names: NameIndex,
    ) -> None:
        self._names = names
        self._song_by_title = {
            title_key(song.wiki_page_name): song.id
            for song in sorted(
                (song for rows in songs.values() for song in rows), key=lambda song: song.id
            )
        }
        self._games: dict[str, tuple[Sport, int] | None] = {}
        self._sport_games: dict[Sport, dict[str, int]] = {sport: {} for sport in Sport}
        for sport, rows in games.items():
            for game in rows:
                key = title_key(game.wiki_page_name)
                self._sport_games[sport][key] = game.id
                # The same title in two sports is no link at all: it could lead to the wrong game.
                self._games[key] = None if key in self._games else (sport, game.id)

    def game_id(self, sport: Sport, title: str) -> int | None:
        """This sport's game of that page title."""
        return self._sport_games[sport].get(title_key(title))

    def season_slug(self, sport: Sport, label: str) -> str | None:
        """The slug, when the sport has a page for that season."""
        found = self._names.one(label, {"season"}, sport)
        return None if found is None else found.slug

    def player_id(self, sport: Sport, name: str) -> int | None:
        """The one player of the sport with a page who has that name."""
        found = self._names.one(name, {"player"}, sport)
        return None if found is None else found.id

    def split_sport(self, title: str) -> tuple[Sport | None, str]:
        """A title's branch prefix (None without one) and what is left of it."""
        name = _page_name(title)
        if prefixed := _PREFIX.fullmatch(name):
            return SPORT_PREFIX[prefixed.group(1)], prefixed.group(2).strip()
        return None, name

    def link(self, title: str | None) -> PageLink | None:
        """The link for a wiki page title, when we hold that page; else ``None``."""
        if not title:
            return None
        name = _page_name(title)
        # Football games are `משחק:...`, the other sports' `כדורסל:...` and `כדורעף:...`: a game
        # title is tried before a player of the same prefix.
        found = self._games.get(title_key(name))
        if found is not None:
            return PageLink(kind="game", sport=found[0], id=found[1], slug=None)
        if name.startswith("משחק:"):
            return None
        if name.startswith(SONG_PAGE_PREFIX):
            song_id = self._song_by_title.get(title_key(name))
            if song_id is None:
                return None
            return PageLink(kind="song", sport=None, id=song_id, slug=None)
        named, rest = self.split_sport(name)
        sport = named or Sport.FOOTBALL
        if season := _SEASON_TITLE.fullmatch(rest):
            slug = self.season_slug(sport, season.group(1))
            if slug is None:
                return None
            return PageLink(kind="season", sport=sport, id=None, slug=slug)
        person = self.player_id(sport, rest)
        if person is None:
            return None
        return PageLink(kind="player", sport=None, id=person, slug=None)
