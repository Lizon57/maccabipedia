"""Season leaders (T42): games and their boxscore rows -> the `Leaders` answer.

Store-agnostic and pure (D65). Takes any list of games, so the opponent page can reuse it: the
official ones are counted, by kind of competition. The rules are in `domain/leaders.py`.
"""

from collections.abc import Container, Mapping, Sequence

from maccabipedia.api.assemble import person_ref
from maccabipedia.api.schemas.leaders import (
    LeaderKind,
    LeaderKindName,
    LeaderList,
    LeaderRow,
    Leaders,
)
from maccabipedia.domain import appearances, leaders, rules
from maccabipedia.domain.appearances import BoxscoreRows
from maccabipedia.domain.enums import CompetitionKind, Sport
from maccabipedia.domain.models import Competition, Game, Person
from maccabipedia.text.names import is_placeholder_name

ALL: LeaderKindName = "all"
_KINDS: Mapping[CompetitionKind, LeaderKindName] = {
    CompetitionKind.LEAGUE: "league",
    CompetitionKind.CUP: "cup",
    CompetitionKind.INTERNATIONAL: "international",
}


def build_leaders(
    sport: Sport,
    games: Sequence[Game],
    competitions: Mapping[int, Competition],
    boxes: Mapping[int, BoxscoreRows],
    people: Mapping[int, Person],
    pages: Container[int],
    named_only: bool,
    top: int | None = None,
) -> Leaders | None:
    """The leaders of the official ``games``; ``None`` when no list of any is recorded (so there
    is nothing to show). ``named_only`` (the season page): a list recorded in under
    `MIN_SHARE_NAMED` of the kind's games names nobody (`ranked` false). ``top``: send at most
    this many rows a list (`count` stays the true number, `people` holds only the rows sent)."""
    tallies: dict[LeaderKindName, leaders.Tally] = {ALL: leaders.Tally(sport)}
    for game in games:
        competition = competitions[game.competition_id]
        if not competition.is_official:
            continue
        rows = boxes.get(game.id)
        found = {} if rows is None else appearances.appearances(sport, game, rows)
        took_part = leaders.took_part_in(found.values())
        countable = {
            person: appearance
            for person, appearance in found.items()
            if not is_placeholder_name(people[person].name)
        }
        targets = [tallies[ALL]]
        kind = _KINDS.get(rules.competition_kind(competition))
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
    order: list[LeaderKindName] = [ALL, *_KINDS.values()]
    kinds: list[LeaderKind] = []
    shown: set[int] = set()
    for kind_name in order:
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
                    stat=stat,  # type: ignore[arg-type]
                    recorded=recorded,
                    ranked=ranked,
                    count=len(everyone),
                    rows=[LeaderRow(person_id=person, value=value) for person, value in rows_of],
                )
            )
        kinds.append(LeaderKind(kind=kind_name, games=of_kind.games, lists=lists))
    return Leaders(
        people=[person_ref(people[person], pages) for person in sorted(shown)],
        kinds=kinds,
    )
