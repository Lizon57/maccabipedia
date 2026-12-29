"""The season numbers (T79): a season's official games and their boxscores -> `SeasonNumbers`.

Store-agnostic and pure (D65). The rules (what is recorded, the half rule, what is left out)
are in `domain/season_numbers.py`; the wins and the score come from `assemble.official_record`,
so the "all" kind equals the hero's record.
"""

from collections.abc import Sequence

from maccabipedia.api.parts import assemble
from maccabipedia.api.parts.facts import SportFacts
from maccabipedia.api.parts.kinds import ALL, ORDER, kind_of
from maccabipedia.api.schemas.numbers import NumbersKind, SeasonNumber, SeasonNumbers
from maccabipedia.domain import rules, season_numbers
from maccabipedia.domain.models import Game


def build_numbers(facts: SportFacts, official_games: Sequence[Game]) -> SeasonNumbers | None:
    """The numbers of ``official_games``; ``None`` when there is none (so no section)."""
    sport, refs = facts.sport, facts.refs
    if not official_games:
        return None
    by_kind: dict[str, list[Game]] = {ALL: list(official_games)}
    for game in official_games:
        kind = kind_of(refs.competitions[game.competition_id])
        if kind is not None:
            by_kind.setdefault(kind, []).append(game)
    of_games = {
        game.id: season_numbers.game_facts(
            sport, game, facts.boxes.get(game.id), facts.periods.get(game.id, ())
        )
        for game in official_games
    }
    tabs = {
        kind: season_numbers.numbers_of(sport, len(of_kind), [of_games[g.id] for g in of_kind])
        for kind, of_kind in by_kind.items()
    }
    unrecorded, sparse = season_numbers.left_out(sport, tabs)
    hidden = {*unrecorded, *sparse}
    draws = season_numbers.shows_draws(sport, [rules.derive_result(g) for g in official_games])
    kinds: list[NumbersKind] = []
    for kind in ORDER:
        of_kind = by_kind.get(kind)
        if of_kind is None:
            continue
        record = assemble.official_record(of_kind, sport, refs)
        kinds.append(
            NumbersKind(
                kind=kind,
                games=record.games,
                wins=record.wins,
                draws=record.draws if draws else None,
                losses=record.losses,
                no_result=record.no_result,
                numbers=[
                    SeasonNumber(
                        name=number.name,
                        recorded=number.recorded,
                        total=number.total,
                        average=number.average,
                        against=number.against,
                        against_average=number.against_average,
                    )
                    for number in tabs[kind].values()
                    if number.name not in hidden
                ],
            )
        )
    return SeasonNumbers(
        kinds=kinds,
        unrecorded=unrecorded,
        sparse=sparse,
    )
