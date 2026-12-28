-- Part 3: per-sport facts — the only tables that really differ between sports.

-- Football: a timeline. Replaces Games_Events (150k rows) + its 3 mapping tables.
-- Today's EventType 1/2/9 (started / bench / captain) are squad facts and move to
-- game_lineups. The rest are events on the clock.
CREATE TYPE football_event AS ENUM (
  'goal', 'assist', 'sub_in', 'sub_out', 'yellow', 'second_yellow', 'red',
  'penalty_scored', 'penalty_missed', 'penalty_saved', 'penalty_won'
);

CREATE TABLE football_events (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  game_id     bigint NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  person_id   bigint NOT NULL REFERENCES people(id),
  side        game_side NOT NULL,
  event       football_event NOT NULL,
  how         text,                          -- goal/assist detail: 'header', 'free_kick', 'own_goal', 'bicycle', 'corner'...; NULL = unknown
  minute      int,                           -- NULL = unknown
  added_time  int,                           -- 90+3 -> minute 90, added_time 3
  part        text CHECK (part IN ('first_half', 'second_half', 'extra_first', 'extra_second', 'shootout')),
  related_id  bigint REFERENCES football_events(id)  -- assist -> its goal, sub_in -> its sub_out
);
CREATE INDEX football_events_game_idx   ON football_events (game_id);
CREATE INDEX football_events_person_idx ON football_events (person_id, event);

-- Basketball: a box-score line per player per game.
-- Replaces Basketball_Player_Game_Events_Summary (58k rows). Number/captain/starter
-- live in game_lineups.
CREATE TABLE basketball_player_lines (
  game_id     bigint NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  person_id   bigint NOT NULL REFERENCES people(id),
  side        game_side NOT NULL,
  minutes     int,
  points      int,
  fg_made     int, fg_att  int,              -- all field goals (2 + 3)
  three_made  int, three_att int,
  ft_made     int, ft_att  int,
  reb_off     int, reb_def int,              -- total = off + def, derived
  assists     int,
  steals      int,
  blocks      int,
  turnovers   int,
  fouls       int,
  tech_fouls  int,
  PRIMARY KEY (game_id, person_id),
  FOREIGN KEY (game_id, person_id) REFERENCES game_lineups (game_id, person_id)
);
CREATE INDEX basketball_lines_person_idx ON basketball_player_lines (person_id);

-- Volleyball: points per player per game. Replaces Volleyball_Players_Game_Events.
-- Note: today Team=2 marks the opponent here (1/0 in the other sports); `side` ends that.
CREATE TABLE volleyball_player_lines (
  game_id     bigint NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  person_id   bigint NOT NULL REFERENCES people(id),
  side        game_side NOT NULL,
  points      int,
  PRIMARY KEY (game_id, person_id),
  FOREIGN KEY (game_id, person_id) REFERENCES game_lineups (game_id, person_id)
);

-- Titles per season (Achievements, Basketball_/Volleyball_Achievements).
CREATE TABLE achievements (
  season_id       bigint NOT NULL REFERENCES seasons(id),
  competition_id  bigint NOT NULL REFERENCES competitions(id),
  result          text   NOT NULL,           -- 'זכייה', 'מקום שני', 'גמר'...
  PRIMARY KEY (season_id, competition_id)
);

-- Season captains (Volleyball_Season_Captain); per sport via the team row.
CREATE TABLE season_captains (
  season_id  bigint NOT NULL REFERENCES seasons(id),
  sport      sport  NOT NULL,
  person_id  bigint NOT NULL REFERENCES people(id),
  PRIMARY KEY (season_id, sport, person_id)
);
