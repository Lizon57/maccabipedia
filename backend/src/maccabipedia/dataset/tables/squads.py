"""The squad tables of the build (T30), put together: profiles, and the season pages' captains and
staff. ``collect`` matches them to the people the boxscore tables met; ``rows`` turns them into the
model rows of each output file. Nothing here reads or writes files.
"""

from collections.abc import Sequence
from dataclasses import dataclass

from pydantic import BaseModel

from maccabipedia.dataset.ids import IdRegistry, season_key
from maccabipedia.dataset.tables import (
    achievements,
    boxscores,
    current_squads,
    profiles,
    season_pages,
)
from maccabipedia.dataset.tables.common import SPORT_ORDER, RawFile, Row
from maccabipedia.dataset.tables.game_rows import DecodedGame
from maccabipedia.dataset.tables.people import key_of
from maccabipedia.domain.enums import Sport
from maccabipedia.tables import PROFILES, SEASON_ARTICLES, SEASON_CAPTAINS, SEASON_STAFF, file_name


@dataclass
class SquadParts:
    profiles: profiles.ProfileParts
    texts: season_pages.SeasonTextParts
    current: current_squads.SquadLists
    warnings: list[str]


def collect(
    raw_files: Sequence[RawFile],
    decoded: dict[Sport, list[DecodedGame]],
    entries: dict[Sport, list[achievements.AchievementDraft]],
    parts: boxscores.Parts,
    squad_pages: Sequence[Row],
    problems: list[str],
) -> SquadParts:
    """T30: the profiles and the season pages' captains and staff, matched to the people met.
    T44: the current squads first, since a listed name with only a profile becomes a person."""
    current = current_squads.collect(
        squad_pages,
        _keys_of(parts),
        profiles.page_keys(raw_files),
        parts.people,
        problems,
    )
    people = _keys_of(parts)
    found_profiles = profiles.collect(raw_files, people, problems)
    labels = {
        sport: {g.season_label for g in decoded[sport]} | {e.season_label for e in entries[sport]}
        for sport in SPORT_ORDER
    }
    lineup_people: dict[tuple[Sport, str], set[str]] = {}
    for sport in SPORT_ORDER:
        season_of = {game.page_id: game.season_label for game in decoded[sport]}
        for player in parts.sports[sport].decoded.players:
            if player.side == "maccabi":
                key = key_of(sport, "maccabi", player.name)
                lineup_people.setdefault((sport, season_of[player.page_id]), set()).add(key)
    texts = season_pages.collect(raw_files, labels, lineup_people, problems)
    warnings = [*found_profiles.warnings, *texts.warnings, *current.warnings]
    return SquadParts(found_profiles, texts, current, warnings)


def _keys_of(parts: boxscores.Parts) -> dict[Sport, set[str]]:
    """The `person:` keys of each sport among the people met so far."""
    return {
        sport: {k for k in boxscores.keys(parts) if k.startswith(f"person:{sport.value}:")}
        for sport in SPORT_ORDER
    }


def rows(squad_parts: SquadParts, registry: IdRegistry) -> dict[str, Sequence[BaseModel]]:
    """``profiles.json`` of every sport; basketball's and volleyball's captains, staff, articles."""
    outputs: dict[str, Sequence[BaseModel]] = {}
    season_ids = {label: registry.id_of(season_key(label)) for label in labels(squad_parts)}
    for sport in SPORT_ORDER:
        outputs[file_name(PROFILES, sport)] = profiles.rows(
            squad_parts.profiles.drafts[sport], registry
        )
        if sport not in SEASON_CAPTAINS.sports:
            continue
        outputs[file_name(SEASON_CAPTAINS, sport)] = season_pages.captain_rows(
            squad_parts.texts.captains[sport], season_ids, registry
        )
        outputs[file_name(SEASON_STAFF, sport)] = season_pages.staff_rows(
            squad_parts.texts.texts[sport], season_ids
        )
        outputs[file_name(SEASON_ARTICLES, sport)] = season_pages.article_rows(
            squad_parts.texts.texts[sport], season_ids
        )
    outputs.update(current_squads.rows(squad_parts.current, registry))
    return outputs


def labels(squad_parts: SquadParts) -> set[str]:
    return {text.season_label for texts in squad_parts.texts.texts.values() for text in texts}
