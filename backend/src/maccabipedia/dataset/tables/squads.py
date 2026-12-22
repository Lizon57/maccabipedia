"""The squad tables of the build (T30), put together: profiles, and the season pages' captains and
staff. ``collect`` matches them to the people the boxscore tables met; ``rows`` turns them into the
model rows of each output file. Nothing here reads or writes files.
"""

from collections.abc import Sequence
from dataclasses import dataclass

from pydantic import BaseModel

from maccabipedia.dataset.ids import IdRegistry, season_key
from maccabipedia.dataset.tables import achievements, boxscores, profiles, season_pages
from maccabipedia.dataset.tables.common import SPORT_ORDER, RawFile
from maccabipedia.dataset.tables.game_rows import DecodedGame
from maccabipedia.dataset.tables.people import key_of
from maccabipedia.domain.enums import Sport


@dataclass
class SquadParts:
    profiles: profiles.ProfileParts
    texts: season_pages.SeasonTextParts
    warnings: list[str]


def collect(
    raw_files: Sequence[RawFile],
    decoded: dict[Sport, list[DecodedGame]],
    entries: dict[Sport, list[achievements.AchievementDraft]],
    parts: boxscores.Parts,
    problems: list[str],
) -> SquadParts:
    """T30: the profiles and the season pages' captains and staff, matched to the people met."""
    prefixes = {sport: f"person:{sport.value}:" for sport in SPORT_ORDER}
    people = {
        sport: {key for key in boxscores.keys(parts) if key.startswith(prefixes[sport])}
        for sport in SPORT_ORDER
    }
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
    return SquadParts(found_profiles, texts, [*found_profiles.warnings, *texts.warnings])


def rows(squad_parts: SquadParts, registry: IdRegistry) -> dict[str, Sequence[BaseModel]]:
    """``profiles.json`` of every sport, and the captains and staff of basketball and volleyball."""
    outputs: dict[str, Sequence[BaseModel]] = {}
    season_ids = {label: registry.id_of(season_key(label)) for label in labels(squad_parts)}
    for sport in SPORT_ORDER:
        outputs[f"{sport.value}/profiles.json"] = profiles.rows(
            squad_parts.profiles.drafts[sport], registry
        )
        if sport is Sport.FOOTBALL:
            continue
        outputs[f"{sport.value}/season_captains.json"] = season_pages.captain_rows(
            squad_parts.texts.captains[sport], season_ids, registry
        )
        outputs[f"{sport.value}/season_staff.json"] = season_pages.staff_rows(
            squad_parts.texts.texts[sport], season_ids
        )
    return outputs


def labels(squad_parts: SquadParts) -> set[str]:
    return {text.season_label for texts in squad_parts.texts.texts.values() for text in texts}
