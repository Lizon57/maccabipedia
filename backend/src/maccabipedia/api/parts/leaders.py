"""Season leaders (T42): games and their boxscore rows -> the `Leaders` answer.

Store-agnostic and pure (D65). Takes any list of official games, so the opponent page can reuse
it, and counts them by kind of competition. The rules are in `domain/leaders.py`.
"""

from collections.abc import Sequence

from maccabipedia.api.parts.assemble import person_ref
from maccabipedia.api.parts.facts import SportFacts
from maccabipedia.api.parts.kinds import ALL, ORDER, kind_of
from maccabipedia.api.schemas.leaders import (
    LeaderKind,
    LeaderKindName,
    LeaderList,
    LeaderRow,
    Leaders,
)
from maccabipedia.domain import leaders
from maccabipedia.domain.models import Game
from maccabipedia.text.names import is_placeholder_name


def build_leaders(
    facts: SportFacts,
    official_games: Sequence[Game],
    named_only: bool,
    top: int | None = None,
) -> Leaders | None:
    """The leaders of ``official_games``; ``None`` when no list of any is recorded (so there
    is nothing to show). ``named_only`` (the season page): a list recorded in under
    `MIN_SHARE_NAMED` of the kind's games names nobody (`ranked` false). ``top``: send at most
    this many rows a list (`count` stays the true number, `people` holds only the rows sent)."""
    sport, people = facts.sport, facts.people
    tallies: dict[LeaderKindName, leaders.Tally] = {ALL: leaders.Tally(sport)}
    for game in official_games:
        competition = facts.refs.competitions[game.competition_id]
        rows = facts.boxes.get(game.id)
        of_game = facts.found.get(game.id, {})
        took_part = leaders.took_part_in(of_game.values())
        countable = {
            person: appearance
            for person, appearance in of_game.items()
            if not is_placeholder_name(people[person].name)
        }
        targets = [tallies[ALL]]
        kind = kind_of(competition)
        if kind is not None:
            targets.append(tallies.setdefault(kind, leaders.Tally(sport)))
        for tally in targets:
            tally.add(game, rows, countable, took_part)
    if not any(count for count in tallies[ALL].recorded.values()):
        return None
    names = {
        person: people[person].name
        for tally in tallies.values()
        for totals in tally.totals.values()
        for person in totals
    }
    kinds: list[LeaderKind] = []
    shown: set[int] = set()
    for kind_name in ORDER:
        of_kind = tallies.get(kind_name)
        if of_kind is None:
            continue
        lists: list[LeaderList] = []
        for stat in leaders.LISTS[sport]:
            recorded = of_kind.recorded[stat]
            ranked = not (named_only and recorded and not leaders.is_named(recorded, of_kind.games))
            everyone = leaders.ordered(of_kind.totals[stat], names) if recorded and ranked else []
            rows_of = everyone if top is None else everyone[:top]
            shown.update(person for person, _ in rows_of)
            lists.append(
                LeaderList(
                    stat=stat,
                    recorded=recorded,
                    ranked=ranked,
                    count=len(everyone),
                    rows=[LeaderRow(person_id=person, value=value) for person, value in rows_of],
                )
            )
        kinds.append(LeaderKind(kind=kind_name, games=of_kind.games, lists=lists))
    return Leaders(
        people=[person_ref(people[person], facts.pages.players) for person in sorted(shown)],
        kinds=kinds,
    )
