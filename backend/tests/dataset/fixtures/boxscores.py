"""Raw Cargo rows for the boxscore tests (T15): the shapes the real data has, small."""

from typing import Any

Row = dict[str, Any]

# Basketball: regulation ties 85:85, then three overtimes (6:6, 5:5, 9:7): 105:103.
THREE_OVERTIMES: Row = {
    "FirstQuarterPointsMaccabi": 20,
    "FirstQuarterPointsOpponent": 22,
    "SecondQuarterPointsMaccabi": 25,
    "SecondQuarterPointsOpponent": 23,
    "ThirdQuarterPointsMaccabi": 22,
    "ThirdQuarterPointsOpponent": 22,
    "FourthQuarterPointsMaccabi": 18,
    "FourthQuarterPointsOpponent": 18,
    "FirstOvertimePointsMaccabi": 6,
    "FirstOvertimePointsOpponent": 6,
    "SecondOvertimePointsMaccabi": 5,
    "SecondOvertimePointsOpponent": 5,
    "ThirdOvertimePointsMaccabi": 9,
    "ThirdOvertimePointsOpponent": 7,
    "TotalPointsMaccabi": 105,
    "TotalPointsOpponent": 103,
    "ResultOpt": 1,
}
# Basketball 1976/77: halves only, 119:93.
HALVES_ONLY: Row = {
    "FirstHalfPointsMaccabi": 56,
    "FirstHalfPointsOpponent": 40,
    "SecondHalfPointsMaccabi": 63,
    "SecondHalfPointsOpponent": 53,
    "TotalPointsMaccabi": 119,
    "TotalPointsOpponent": 93,
    "ResultOpt": 1,
}
# Volleyball page 32036 (2012, home to אולימפיאקוס): 3:1 in sets, then a golden set. The wiki's
# TotalSets leave the golden set out; TotalPoints include it (111:101).
GOLDEN_SET: Row = {
    "FirstSetPointsMaccabi": 20,
    "FirstSetPointsOpponent": 25,
    "SecondSetPointsMaccabi": 26,
    "SecondSetPointsOpponent": 24,
    "ThirdSetPointsMaccabi": 25,
    "ThirdSetPointsOpponent": 19,
    "FourthSetPointsMaccabi": 25,
    "FourthSetPointsOpponent": 21,
    "FifthSetPointsMaccabi": None,
    "FifthSetPointsOpponent": None,
    "GoldenSetPointsMaccabi": 15,
    "GoldenSetPointsOpponent": 12,
    "TotalSetsMaccabi": 3,
    "TotalSetsOpponent": 1,
    "TotalPointsMaccabi": 111,
    "TotalPointsOpponent": 101,
    "ResultOpt": 1,
}
# Volleyball page 37467 (away): the match is lost 1:3, but Maccabi wins the golden set 15:8.
GOLDEN_SET_LOST: Row = {
    "FirstSetPointsMaccabi": 19,
    "FirstSetPointsOpponent": 25,
    "SecondSetPointsMaccabi": 25,
    "SecondSetPointsOpponent": 21,
    "ThirdSetPointsMaccabi": 17,
    "ThirdSetPointsOpponent": 25,
    "FourthSetPointsMaccabi": 19,
    "FourthSetPointsOpponent": 25,
    "FifthSetPointsMaccabi": None,
    "FifthSetPointsOpponent": None,
    "GoldenSetPointsMaccabi": 15,
    "GoldenSetPointsOpponent": 8,
    "TotalSetsMaccabi": 1,
    "TotalSetsOpponent": 3,
    "TotalPointsMaccabi": 95,
    "TotalPointsOpponent": 104,
    "ResultOpt": 3,
}


def football_row(
    page_id: int,
    name: str,
    team: int,
    kind: int,
    sub: int | None = None,
    minute: int = 0,
    number: int | None = None,
) -> Row:
    """A `Games_Events` row: team 1 Maccabi, 0 the opponent; kind 1 lineup, 3 goal, 7 card ..."""
    return {
        "PlayerName": name,
        "PlayerNumber": number,
        "Minute": minute,
        "EventType": kind,
        "SubType": sub,
        "Team": team,
        "Part": None,
        "_pageName": f"game {page_id}",
        "_pageID": page_id,
    }


def basketball_row(
    page_id: int,
    name: str,
    team: int,
    *,
    points: int | None = 0,
    minutes: int | None = 10,
    starter: int = 0,
    played: int = 1,
    number: int | None = None,
    assists: int | None = 0,
) -> Row:
    return {
        "PlayerName": name,
        "PlayerNumber": number,
        "IsCaptain": 0,
        "IsStartingFive": starter,
        "IsPlayed": played,
        "Team": team,
        "TotalPoints": points,
        "ThreePointsAttempts": 0,
        "ThreePointsScored": 0,
        "FieldGoalsAttempts": 0,
        "FieldGoalsScored": 0,
        "FreeThrowsAttempts": 0,
        "FreeThrowsScored": 0,
        "TotalRebounds": 0,
        "OffensiveRebounds": None,
        "DefensiveRebounds": None,
        "MinutesPlayed": minutes,
        "TotalPersonalFouls": 0,
        "TechnicalPersonalFouls": None,
        "Assists": assists,
        "Blocks": 0,
        "Steals": 0,
        "Turnovers": 0,
        "_pageName": f"game {page_id}",
        "_pageID": page_id,
    }


def volleyball_row(
    page_id: int,
    name: str,
    team: int,
    points: int | None = None,
    *,
    played: int = 1,
    number: int | None = None,
) -> Row:
    """A `Volleyball_Players_Game_Events` row: team 1 Maccabi, 2 the opponent."""
    return {
        "PlayerName": name,
        "PlayerNumber": number,
        "PlayerScore": points,
        "Team": team,
        "IsPlayed": played,
        "_pageName": f"game {page_id}",
        "_pageID": page_id,
    }
