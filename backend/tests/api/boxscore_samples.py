"""One small boxscore per sport, to prove the contract's shape (T15, D60)."""

from maccabipedia.api.schemas.common import PersonRef, Score
from maccabipedia.api.schemas.game import (
    BasketballLine,
    Boxscore,
    FootballEvent,
    Period,
    PlayerLine,
    Side,
)


def _person(person_id: int, name: str, *, placeholder: bool = False) -> PersonRef:
    return PersonRef(id=person_id, name=name, placeholder=placeholder, has_page=False)


def _player(
    line: int,
    person: PersonRef,
    *,
    number: int | None = None,
    starter: bool | None = None,
    captain: bool = False,
    goalkeeper: bool | None = None,
    played: bool | None = None,
    basketball: BasketballLine | None = None,
    points: int | None = None,
) -> PlayerLine:
    return PlayerLine(
        line=line,
        person=person,
        number=number,
        starter=starter,
        captain=captain,
        goalkeeper=goalkeeper,
        played=played,
        basketball=basketball,
        points=points,
    )


def football_boxscore() -> Boxscore:
    """Maccabi 1:1 (an own goal counts for the other side), one goal without a minute."""
    scorer = _person(1, "שחקן א")
    keeper = _person(2, "שוער א", placeholder=False)
    unknown = _person(3, "לא-ידוע-האקן", placeholder=True)
    rival = _person(4, "יריב א")
    return Boxscore(
        sides=[
            Side(
                side="maccabi",
                team_name="מכבי תל אביב",
                coach=_person(5, "מאמן א"),
                total_points=None,
                players=[
                    _player(1, scorer, number=9, starter=True, captain=True, goalkeeper=False),
                    _player(2, keeper, number=1, starter=True, goalkeeper=True),
                    _player(3, unknown, starter=False, goalkeeper=False),
                ],
            ),
            Side(
                side="opponent",
                team_name="הפועל חולון",
                coach=None,
                total_points=None,
                players=[_player(4, rival, number=5, starter=True, goalkeeper=False)],
            ),
        ],
        periods=[],
        events=[
            FootballEvent(
                line=1,
                side="maccabi",
                event="goal",
                how="penalty",
                minute=12,
                counts_for="maccabi",
                score_after=Score(maccabi=1, opponent=0),
            ),
            FootballEvent(
                line=4,
                side="opponent",
                event="goal",
                how="own_goal",
                minute=30,
                counts_for="maccabi",
                score_after=Score(maccabi=2, opponent=0),
            ),
            FootballEvent(
                line=3,
                side="maccabi",
                event="sub_in",
                how=None,
                minute=60,
                counts_for=None,
                score_after=None,
            ),
        ],
        extra_time=False,
    )


def _line(points: int, minutes: int | None) -> BasketballLine:
    return BasketballLine(
        minutes=minutes,
        points=points,
        two_made=1,
        two_att=2,
        three_made=None,
        three_att=None,
        ft_made=0,
        ft_att=0,
        rebounds=3,
        assists=None,
        steals=None,
        blocks=None,
        turnovers=1,
        fouls=2,
    )


def basketball_boxscore() -> Boxscore:
    """Four quarters and an overtime, a side with no starters flagged."""
    return Boxscore(
        sides=[
            Side(
                side="maccabi",
                team_name="מכבי תל אביב",
                coach=_person(5, "מאמן א"),
                total_points=None,
                players=[
                    _player(
                        1,
                        _person(1, "שחקן א"),
                        number=7,
                        starter=True,
                        played=True,
                        basketball=_line(2, 30),
                    ),
                    _player(2, _person(2, "שחקן ב"), number=8, played=False),
                ],
            ),
            Side(
                side="opponent",
                team_name="ריאל מדריד",
                coach=None,
                total_points=None,
                players=[
                    _player(
                        3,
                        _person(3, "יריב א"),
                        number=4,
                        played=True,
                        basketball=_line(2, None),
                    )
                ],
            ),
        ],
        periods=[
            Period(kind="quarter", number=1, maccabi=20, opponent=18),
            Period(kind="quarter", number=2, maccabi=20, opponent=22),
            Period(kind="quarter", number=3, maccabi=20, opponent=20),
            Period(kind="quarter", number=4, maccabi=20, opponent=20),
            Period(kind="overtime", number=1, maccabi=12, opponent=11),
        ],
        events=[],
        extra_time=None,
    )


def volleyball_boxscore() -> Boxscore:
    """Three sets and a golden set, player points on one side only."""
    return Boxscore(
        sides=[
            Side(
                side="maccabi",
                team_name="מכבי תל אביב",
                coach=_person(5, "מאמן א"),
                total_points=70,
                players=[
                    _player(1, _person(1, "שחקן א"), number=3, played=True, points=12),
                    _player(2, _person(2, "שחקן ב"), number=None, played=False, points=0),
                ],
            ),
            Side(
                side="opponent",
                team_name="הפועל עכו",
                coach=None,
                total_points=68,
                players=[_player(3, _person(3, "יריב א"), number=1, played=True, points=None)],
            ),
        ],
        periods=[
            Period(kind="set", number=1, maccabi=25, opponent=20),
            Period(kind="set", number=2, maccabi=20, opponent=25),
            Period(kind="set", number=3, maccabi=25, opponent=23),
            Period(kind="golden_set", number=1, maccabi=15, opponent=13),
        ],
        events=[],
        extra_time=None,
    )
