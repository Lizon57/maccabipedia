-- Part 6: the read side. Precomputed from parts 2-3, never edited by hand.
-- Refreshed by the worker after every game upload or edit (REFRESH MATERIALIZED VIEW
-- CONCURRENTLY, a few hundred ms at our size). Pages, the API and the chatbot read
-- these; they replace the per-page Cargo/Lua aggregation that costs 1-3 s today.

-- One row per player per game, every sport: the base all stats roll up from.
CREATE MATERIALIZED VIEW player_game_stats AS
SELECT g.id AS game_id, g.sport, g.season_id, g.competition_id, g.opponent_id,
       g.home_away, g.played_on, l.person_id, l.side, l.is_starter, l.is_captain,
       COALESCE(fe.goals, bl.points, vl.points, 0)       AS goals_or_points,
       COALESCE(fe.assists, bl.assists, 0)                AS assists,
       COALESCE(fe.yellows, 0)                            AS yellows,
       COALESCE(fe.reds, 0)                               AS reds,
       bl.minutes, bl.reb_off + bl.reb_def               AS rebounds,
       sign(g.score_maccabi - g.score_opponent)           AS result   -- 1 win, 0 draw, -1 loss
FROM game_lineups l
JOIN games g ON g.id = l.game_id
LEFT JOIN LATERAL (
  SELECT count(*) FILTER (WHERE e.event = 'goal')                         AS goals,
         count(*) FILTER (WHERE e.event = 'assist')                       AS assists,
         count(*) FILTER (WHERE e.event IN ('yellow', 'second_yellow'))   AS yellows,
         count(*) FILTER (WHERE e.event IN ('red', 'second_yellow'))      AS reds
  FROM football_events e
  WHERE e.game_id = l.game_id AND e.person_id = l.person_id
) fe ON g.sport = 'football'
LEFT JOIN basketball_player_lines bl ON bl.game_id = l.game_id AND bl.person_id = l.person_id
LEFT JOIN volleyball_player_lines vl ON vl.game_id = l.game_id AND vl.person_id = l.person_id
WHERE l.played;
CREATE UNIQUE INDEX ON player_game_stats (game_id, person_id);
CREATE INDEX ON player_game_stats (person_id, sport);

-- Player x season x competition: player pages, season squads, leaderboards.
CREATE MATERIALIZED VIEW player_season_stats AS
SELECT person_id, sport, season_id, competition_id, side,
       count(*)                      AS games,
       count(*) FILTER (WHERE is_starter) AS starts,
       sum(goals_or_points)          AS goals_or_points,
       sum(assists)                  AS assists,
       sum(yellows)                  AS yellows,
       sum(reds)                     AS reds,
       sum(minutes)                  AS minutes
FROM player_game_stats
GROUP BY person_id, sport, season_id, competition_id, side;
CREATE UNIQUE INDEX ON player_season_stats (person_id, sport, season_id, competition_id, side);

-- Head to head per opponent: opponent pages (the 3.3 s 'הפועל תל אביב' page today).
CREATE MATERIALIZED VIEW opponent_record AS
SELECT sport, opponent_id, competition_id, home_away,
       count(*)                                              AS games,
       count(*) FILTER (WHERE score_maccabi > score_opponent) AS wins,
       count(*) FILTER (WHERE score_maccabi = score_opponent) AS draws,
       count(*) FILTER (WHERE score_maccabi < score_opponent) AS losses,
       sum(score_maccabi)  AS scored,
       sum(score_opponent) AS conceded,
       min(played_on)      AS first_game,
       max(played_on)      AS last_game
FROM games
WHERE score_maccabi IS NOT NULL
GROUP BY sport, opponent_id, competition_id, home_away;
CREATE UNIQUE INDEX ON opponent_record (sport, opponent_id, competition_id, home_away);

-- More views follow the same pattern as portals need them: season_summary,
-- venue_record, referee_record, coach_record, player_career_titles
-- (replaces ChampionsWinCount etc. stored on the player today).
