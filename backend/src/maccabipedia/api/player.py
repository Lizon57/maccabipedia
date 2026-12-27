"""A player's career (T29): the rows of his official games -> the `PlayerPage` response model.

Store-agnostic and pure (D65): a store passes the player's official games (those in which he has
a Maccabi line) with their boxscore rows, and the lookups. What he did in a game is
`domain/appearances.py`; periods, titles and the order of rows are `domain/career.py`. Who has
a page, and which seasons count as known, is `sport_careers`, asked once per sport at load.
"""

from collections import defaultdict
from collections.abc import Collection, Container, Mapping, Sequence
from dataclasses import dataclass
from datetime import date

from maccabipedia.api import assemble
from maccabipedia.api.assemble import FOOT_NAMES, POSITION_NAMES, Refs
from maccabipedia.api.schemas.common import PositionName, TeamRef
from maccabipedia.api.schemas.player import (
    BasketballTotals,
    CareerTotals,
    CompetitionTotals,
    FootballTotals,
    KindTotals,
    OpponentTotals,
    PlayerAlbumCounts,
    PlayerPage,
    PlayerPeriod,
    PlayerSeason,
    PlayerSong,
    TitleGroup,
    VolleyballTotals,
)
from maccabipedia.domain import appearances, career, rules, shelf, squad
from maccabipedia.domain.appearances import Appearance, Totals
from maccabipedia.domain.enums import CompetitionKind, Sport
from maccabipedia.domain.known import BoxscoreRows
from maccabipedia.domain.models import (
    Achievement,
    Competition,
    Game,
    Person,
    PlayerAlbum,
    Profile,
    Song,
)
from maccabipedia.domain.season_slug import season_slug, season_years
from maccabipedia.text.names import is_placeholder_name


@dataclass(frozen=True)
class SportView:
    """What a player's page needs from his sport's data (a store fills it)."""

    refs: Refs
    boxes: Mapping[int, BoxscoreRows]
    profiles: Mapping[int, Profile]
    known_seasons: Collection[career.SeasonKey]  # seasons with a full Maccabi lineup somewhere
    shelves: Mapping[int, Sequence[Achievement]]  # season id -> its achievement rows
    captains: Mapping[str, Collection[int]]  # season slug -> the season page's captains
    pages: Container[int]  # the people who have a player page


@dataclass(frozen=True)
class Careers:
    """What the whole sport says about its players, worked out once at load."""

    pages: frozenset[int]  # people with a player page: took part in an official game (T29)
    games: Mapping[int, Sequence[Game]]  # person id -> official games with a Maccabi line of his
    known_seasons: frozenset[career.SeasonKey]  # official game, full Maccabi lineup (T29)


def sport_careers(
    sport: Sport,
    games: Sequence[Game],
    boxes: Mapping[int, BoxscoreRows],
    refs: Refs,
    people: Mapping[int, Person],
) -> Careers:
    """Who has a player page, the official games of every Maccabi person (date order), and the
    sport's known seasons: those with an official game whose Maccabi lineup is full."""
    took_part: set[int] = set()
    player_games: dict[int, list[Game]] = defaultdict(list)
    partial: dict[career.SeasonKey, list[bool]] = defaultdict(list)
    for game in games:
        if not refs.competitions[game.competition_id].is_official:
            continue
        rows = boxes.get(game.id)
        lines = [] if rows is None else [line for line in rows.lineups if line.side == "maccabi"]
        partial[season_years(refs.seasons[game.season_id].label)].append(
            squad.lineup_is_partial(sport, len(lines))
        )
        if rows is None:
            continue
        for person_id in {line.person_id for line in lines}:
            player_games[person_id].append(game)
        took_part |= appearances.participants(sport, rows)
    pages = frozenset(
        person_id for person_id in took_part if not is_placeholder_name(people[person_id].name)
    )
    return Careers(pages, dict(player_games), frozenset(career.known_seasons_of(partial)))


@dataclass(frozen=True)
class PlayerRows:
    """What one player's page reads: his official games and his sport's data."""

    sport: Sport
    person: Person
    games: Sequence[Game]  # official games with a Maccabi line of his, in date order
    view: SportView
    songs: Sequence[Song]  # his songs, the one to show first first (`SongIndex.player_songs`)
    album: PlayerAlbum | None  # his sticker and photo numbers; none when the wiki has neither


def build_page(rows: PlayerRows) -> PlayerPage | None:
    """The player's page; ``None`` when he took part in no game (he has no page)."""
    appeared = player_appearances(rows.sport, rows.person.id, rows.games, rows.view.boxes)
    return build_player(rows.sport, rows.person, appeared, rows.view, rows.songs, rows.album)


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


def career_totals(sport: Sport, totals: Totals) -> CareerTotals:
    football = basketball = volleyball = None
    if sport is Sport.FOOTBALL:
        football = FootballTotals(
            starts=totals.starts_or_none,
            penalties=totals.penalties_or_none,
            assists=totals.assists_or_none,
            yellow=totals.yellow_or_none,
            red=totals.red_or_none,
            assist_games=totals.assist_games,
            card_games=totals.card_games,
            clean_sheets=totals.clean_sheets_or_none,
        )
    elif sport is Sport.BASKETBALL:
        basketball = BasketballTotals(
            two_made=totals.sum_of("two_made"),
            two_att=totals.sum_of("two_att"),
            three_made=totals.sum_of("three_made"),
            three_att=totals.sum_of("three_att"),
            ft_made=totals.sum_of("ft_made"),
            ft_att=totals.sum_of("ft_att"),
            rebounds=totals.sum_of("rebounds"),
            assists=totals.sum_of("assists"),
            steals=totals.sum_of("steals"),
            partial=totals.partial,
        )
    else:
        known = totals.scored_games > 0
        volleyball = VolleyballTotals(
            best=totals.best if known else None, ten_plus=totals.ten_plus if known else None
        )
    return CareerTotals(
        games=totals.games,
        wins=totals.wins,
        draws=totals.draws,
        losses=totals.losses,
        scored=totals.scored_or_none,
        scored_games=totals.scored_games,
        football=football,
        basketball=basketball,
        volleyball=volleyball,
    )


class _Leaf:
    """One season in one competition: his totals and the date of its first game."""

    def __init__(self, sport: Sport, first_game: date) -> None:
        self.totals = Totals(sport)
        self.first_game = first_game


def _merged(sport: Sport, parts: Sequence[Totals]) -> Totals:
    total = Totals(sport)
    for part in parts:
        total.merge(part)
    return total


def build_player(
    sport: Sport,
    person: Person,
    games: Sequence[tuple[Game, Appearance]],
    view: SportView,
    songs: Sequence[Song],
    album: PlayerAlbum | None,
) -> PlayerPage | None:
    """The page of one player. ``games``: every official game in which he has a Maccabi line,
    with what he did, in date order. ``None`` when he took part in none (he has no page)."""
    refs = view.refs
    played = [(game, app) for game, app in games if app.took_part]
    if not played:
        return None
    profile = view.profiles.get(person.id)

    def label_of(game: Game) -> str:
        return refs.seasons[game.season_id].label

    # seasons -> competitions: his totals
    leaves: dict[str, dict[int, _Leaf]] = defaultdict(dict)
    season_ids: dict[str, int] = {}
    # By club, not by name: a club that was renamed is one row (T11); the key is its `group_id`.
    opponent_totals: dict[int, Totals] = defaultdict(lambda: Totals(sport))
    for game, app in played:
        season_ids[label_of(game)] = game.season_id
        by_competition = leaves[label_of(game)]
        leaf = by_competition.setdefault(game.competition_id, _Leaf(sport, game.played_on))
        leaf.totals.add(game, app)
        opponent_totals[refs.teams[game.opponent_id].group_id].add(game, app)
    captain_games: dict[str, int] = defaultdict(int)
    for game, app in games:
        captain_games[label_of(game)] += app.captain
    captain_seasons = {
        label
        for label in leaves
        if person.id
        in squad.season_captains(
            view.captains.get(season_slug(label), ()), {person.id: captain_games[label]}
        )
    }

    # titles: the won official entries of the seasons he took part in
    won: list[tuple[str, Competition]] = []
    titles_of: dict[str, int] = defaultdict(int)
    for label, season_id in season_ids.items():
        for entry in shelf.season_shelf(view.shelves.get(season_id, ()), refs.competitions):
            if shelf.is_won(entry.result):
                won.append((label, refs.competitions[entry.competition_id]))
                titles_of[label] += 1
    season_key = {label: season_years(label) for label in leaves}

    def season_page(label: str) -> PlayerSeason:
        by_competition = leaves[label]
        order = sorted(by_competition, key=lambda c: (by_competition[c].first_game, c))
        return PlayerSeason(
            season=assemble.season_ref(refs.seasons[season_ids[label]]),
            captain=label in captain_seasons,
            titles=titles_of[label],
            total=career_totals(
                sport, _merged(sport, [leaf.totals for leaf in by_competition.values()])
            ),
            competitions=[
                CompetitionTotals(
                    competition=assemble.competition_ref(refs.competitions[c]),
                    total=career_totals(sport, by_competition[c].totals),
                )
                for c in order
            ],
        )

    periods: list[PlayerPeriod] = []
    groups = career.split_periods(season_key.values(), view.known_seasons)
    label_of_key = {key: label for label, key in season_key.items()}
    for index, keys in enumerate(groups):
        labels = [label_of_key[key] for key in keys]
        dates = [game.played_on for game, _ in played if label_of(game) in set(labels)]
        periods.append(
            PlayerPeriod(
                first_game=min(dates),
                last_game=max(dates),
                current=index == len(groups) - 1
                and career.is_current(keys[-1], view.known_seasons),
                total=career_totals(
                    sport,
                    _merged(
                        sport, [leaf.totals for label in labels for leaf in leaves[label].values()]
                    ),
                ),
                seasons=[season_page(label) for label in labels],
            )
        )

    # by competition kind
    by_kind: dict[CompetitionKind, dict[int, Totals]] = defaultdict(dict)
    for by_competition in leaves.values():
        for competition_id, leaf in by_competition.items():
            kind = rules.competition_kind(refs.competitions[competition_id])
            by_kind[kind].setdefault(competition_id, Totals(sport)).merge(leaf.totals)
    kinds = [
        KindTotals(
            kind=kind.value,
            total=career_totals(sport, _merged(sport, list(by_kind[kind].values()))),
            competitions=[
                CompetitionTotals(
                    competition=assemble.competition_ref(refs.competitions[c]),
                    total=career_totals(sport, by_kind[kind][c]),
                )
                for c in sorted(
                    by_kind[kind],
                    key=lambda c: (-by_kind[kind][c].games, refs.competitions[c].name),
                )
            ],
        )
        for kind in career.KIND_ORDER
        if kind in by_kind
    ]

    # by opponent: the 15 with the most games
    names = {group: refs.teams[group].group_name for group in opponent_totals}
    top = career.top_opponents({o: t.games for o, t in opponent_totals.items()}, names)
    opponents = [
        OpponentTotals(
            opponent=TeamRef(
                id=o, name=names[o]
            ),  # under the name of Maccabi's latest game against the club, whether or not he played
            total=career_totals(sport, opponent_totals[o]),
        )
        for o in top
    ]

    position: PositionName | None = (
        None if profile is None or profile.position is None else POSITION_NAMES[profile.position]
    )
    return PlayerPage(
        sport=sport,
        person=assemble.person_ref(person, view.pages),
        foreign_name=None if profile is None else profile.foreign_name,
        position=position,
        birth_date=None if profile is None else profile.birth_date,
        death_date=None if profile is None else profile.death_date,
        birth_city=None if profile is None else profile.birth_city,
        birth_country=None if profile is None else profile.birth_country,
        height_cm=None if profile is None else profile.height_cm,
        foot=None if profile is None or profile.foot is None else FOOT_NAMES[profile.foot],
        numbers=squad.worn_numbers(
            sport,
            [(game.played_on, game.id, n) for game, app in played for n in app.numbers],
        ),
        captain=bool(captain_seasons),
        home_player=profile is not None and profile.home_player,
        naturalized=profile is not None and profile.naturalized,
        foreign=profile is not None and profile.foreign,
        total=career_totals(
            sport, _merged(sport, [leaf.totals for by in leaves.values() for leaf in by.values()])
        ),
        periods=periods,
        titles=[
            TitleGroup(title=row.title.value, name=row.name, seasons=list(row.seasons))
            for row in career.title_rows(won, season_key)
        ],
        kinds=kinds,
        opponents=opponents,
        opponent_count=len(opponent_totals),
        song=player_song(songs),
        album=PlayerAlbumCounts(
            stickers=0 if album is None else album.stickers,
            photos=0 if album is None else album.photos,
        ),
    )


def player_appearances(
    sport: Sport, person_id: int, games: Sequence[Game], boxes: Mapping[int, BoxscoreRows]
) -> list[tuple[Game, Appearance]]:
    """What the person did in each of the games (all of which have his Maccabi line)."""
    return [
        (game, appearances.appearances(sport, game, boxes[game.id], (person_id,))[person_id])
        for game in games
    ]
