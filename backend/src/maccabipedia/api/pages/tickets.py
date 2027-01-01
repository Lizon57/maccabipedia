"""The tickets and posters portals (T183, T193): a sport's items and games -> the `TicketList`
answer.

Pure (D65, D134). Each portal lists its own kinds; a count of the items it shows for a season or a
club equals the number on that page's tile (`parts/collectibles.py` counts the same items).
"""

from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from datetime import date

from maccabipedia.api.parts.assemble import RESULT_NAMES
from maccabipedia.api.parts.facts import SportFacts
from maccabipedia.api.schemas.common import Score
from maccabipedia.api.schemas.tickets import (
    TicketClub,
    TicketGame,
    TicketGroupName,
    TicketItem,
    TicketList,
)
from maccabipedia.domain import rules
from maccabipedia.domain.enums import CompetitionKind
from maccabipedia.domain.models import Competition, Game, Item, ItemKind
from maccabipedia.domain.search import stage_of
from maccabipedia.domain.season_slug import season_slug
from maccabipedia.text.hebrew_dates import date_spellings
from maccabipedia.text.names import search_text

TICKET_KINDS: tuple[ItemKind, ...] = ("ticket", "season_card")
POSTER_KINDS: tuple[ItemKind, ...] = ("poster",)


@dataclass(frozen=True)
class TicketRows:
    """What a portal reads."""

    facts: SportFacts
    items: Sequence[Item]  # the sport's, every kind
    games: Mapping[int, Game]  # the sport's, by ID


def _group(competition: Competition) -> TicketGroupName | None:
    match rules.competition_kind(competition):
        case CompetitionKind.LEAGUE:
            return "league"
        case CompetitionKind.CUP:
            return "cup"
        case CompetitionKind.INTERNATIONAL:
            return "international"
        case CompetitionKind.OTHER:
            return "cup" if competition.is_official else None


def _game(facts: SportFacts, game: Game) -> TicketGame:
    competition = facts.refs.competitions[game.competition_id]
    team = facts.refs.teams[game.opponent_id]
    shown = rules.shown_score(game, facts.sport)
    result = rules.derive_result(game)
    return TicketGame(
        id=game.id,
        played_on=game.played_on,
        opponent=team.name,
        club_id=team.group_id,
        competition=competition.name,
        group=_group(competition),
        score=None if shown is None else Score(maccabi=shown[0], opponent=shown[1]),
        result=None if result is None else RESULT_NAMES[result],
        final=stage_of(game.fixture) == "final",
    )


def _item(rows: TicketRows, item: Item) -> TicketItem:
    facts = rows.facts
    games = sorted(
        (rows.games[game_id] for game_id in set(item.game_ids) if game_id in rows.games),
        key=lambda game: (game.played_on, game.id),
    )
    seasons = sorted(
        (facts.refs.seasons[season_id] for season_id in set(item.season_ids)),
        key=lambda season: season.start_year,
    )
    played_on = games[0].played_on if games else item.file_date
    teams = [facts.refs.teams[game.opponent_id] for game in games]
    days = [game.played_on for game in games] or ([] if played_on is None else [played_on])
    return TicketItem(
        kind=item.kind,
        wiki_page_id=item.files[0].wiki_page_id,
        played_on=played_on,
        seasons=[season.label for season in seasons],
        search=search_text(
            *(name for team in teams for name in (team.name, team.group_name)),
            *(season.label for season in seasons),
            *(season_slug(season.label) for season in seasons),
            # "04/05", as readers type it; a season of one year has no short form
            *(season.label[2:] for season in seasons if "/" in season.label),
            *(spelling for day in days for spelling in date_spellings(day)),
        ),
        games=[_game(facts, game) for game in games],
    )


def _newest(item: TicketItem) -> tuple[date, int]:
    """A season card has no date: it stands at the start of its newest season."""
    day = item.played_on or date(int(item.seasons[-1][:4]), 8, 1)
    return day, item.wiki_page_id


def build_tickets(rows: TicketRows, kinds: Sequence[ItemKind]) -> TicketList:
    items = [_item(rows, item) for item in rows.items if item.kind in kinds]
    teams = (
        rows.facts.refs.teams[rows.games[game.id].opponent_id]
        for item in items
        for game in item.games
    )
    clubs = {team.group_id: team.group_name for team in teams}
    return TicketList(
        sport=rows.facts.sport,
        items=sorted(items, key=_newest, reverse=True),
        clubs=[
            TicketClub(id=club_id, name=name)
            for club_id, name in sorted(clubs.items(), key=lambda club: (club[1], club[0]))
        ],
    )
