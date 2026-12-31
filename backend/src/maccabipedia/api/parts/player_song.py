"""The song tile of a person's page (T51): the player's and the coach's."""

from collections.abc import Sequence

from maccabipedia.api.schemas.player import PlayerSong
from maccabipedia.domain.models import Song


def player_song(songs: Sequence[Song]) -> PlayerSong | None:
    """The first of his songs for the tile, with how many he has; none when he has none."""
    if not songs:
        return None
    song = songs[0]
    first = song.videos[0] if song.videos else None
    return PlayerSong(
        id=song.id,
        name=song.name,
        season=song.season,
        original_name=song.original_name,
        original_performer=song.original_performer,
        youtube_id=None if first is None else first.youtube_id,
        count=len(songs),
    )
