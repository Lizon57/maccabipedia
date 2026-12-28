-- Part 2: games, shared by all sports. Replaces Football_Games, Basketball_Games,
-- Volleyball_Games, Football_Games_Metadata, Games_Referees, Games_Videos.

CREATE TYPE home_away AS ENUM ('home', 'away', 'neutral');
CREATE TYPE game_side AS ENUM ('maccabi', 'opponent');

-- The stages of a competition in a season: 'שלב הבתים', 'רבע גמר', 'גמר', 'פלייאוף'...
-- Replaces the free-text stage labels (D39); `basketball stage labels` in the old
-- knowledge base list today's values.
CREATE TABLE competition_stages (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  competition_id  bigint NOT NULL REFERENCES competitions(id),
  season_id       bigint REFERENCES seasons(id),   -- NULL = a stage used in every season
  name_he         text   NOT NULL,
  kind            text   NOT NULL CHECK (kind IN ('league', 'group', 'knockout', 'playoff', 'final', 'qualifying', 'friendly')),
  sort_order      int    NOT NULL DEFAULT 0,       -- order on season and competition pages
  UNIQUE NULLS NOT DISTINCT (competition_id, season_id, name_he)
);

CREATE TABLE games (
  id              bigint PRIMARY KEY REFERENCES entities(id),
  sport           sport  NOT NULL,
  played_on       date   NOT NULL,
  kickoff         time,                      -- NULL when unknown (today: '' / 00:00)
  season_id       bigint NOT NULL REFERENCES seasons(id),
  competition_id  bigint NOT NULL REFERENCES competitions(id),
  stage_id        bigint REFERENCES competition_stages(id),
  match_day       int CHECK (match_day > 0),       -- league round ('מחזור 10' -> 10)
  leg             smallint CHECK (leg BETWEEN 1 AND 5), -- leg of a tie / game number in a series
  opponent_id     bigint NOT NULL REFERENCES teams(id),
  home_away       home_away NOT NULL,
  venue_id        bigint REFERENCES venues(id),
  crowd           int,
  score_maccabi   int,                       -- goals / points / sets won
  score_opponent  int,
  went_to_extra   boolean NOT NULL DEFAULT false,  -- extra time / overtime
  shootout_maccabi  int,                     -- penalty shootout, football only
  shootout_opponent int,
  is_awarded      boolean NOT NULL DEFAULT false,  -- technical result
  awarded_maccabi   int,
  awarded_opponent  int,
  won_title       boolean NOT NULL DEFAULT false,  -- in the wiki's title-game category (T35, D106)
  series_id       bigint,                    -- groups the games of one tie/series (FK below)
  summary         text                       -- '|סיכום משחק='; longer prose goes in entities.body
);
CREATE INDEX games_sport_date_idx ON games (sport, played_on);
CREATE INDEX games_opponent_idx   ON games (opponent_id);
CREATE INDEX games_season_idx     ON games (season_id, competition_id);

-- A tie or playoff series ('סדרת חצי גמר 2024/25 נגד הפועל').
CREATE TABLE game_series (
  id        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  sport     sport NOT NULL,
  label     text  NOT NULL
);
ALTER TABLE games ADD FOREIGN KEY (series_id) REFERENCES game_series(id);

-- Quarters, halves, overtimes, sets, golden set: one row each.
-- Replaces the ~30 fixed columns (FirstQuarterPointsMaccabi, FifthSetPointsOpponent...).
CREATE TABLE game_periods (
  game_id        bigint NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  period_kind    text   NOT NULL CHECK (period_kind IN ('half', 'quarter', 'overtime', 'set', 'golden_set')),
  period_no      int    NOT NULL,
  maccabi        int    NOT NULL,
  opponent       int    NOT NULL,
  PRIMARY KEY (game_id, period_kind, period_no)
);

-- Coaches and referees of a game (CoachMaccabi, CoachOpponent, MainReferee, AssistantReferees).
CREATE TABLE game_officials (
  game_id    bigint NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  person_id  bigint NOT NULL REFERENCES people(id),
  role       text   NOT NULL CHECK (role IN ('head_coach', 'assistant_coach', 'main_referee', 'assistant_referee', 'var')),
  side       game_side,                      -- NULL for referees
  PRIMARY KEY (game_id, person_id, role)
);

-- Who was in the squad, for both sides and all sports: number, captain, starter.
-- Every lineup and stats query starts here, so `person_id` is a real FK, never a name.
CREATE TABLE game_lineups (
  game_id     bigint NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  person_id   bigint NOT NULL REFERENCES people(id),
  side        game_side NOT NULL,
  shirt_no    int,                           -- NULL = unknown (today 0 means unknown)
  is_starter  boolean NOT NULL DEFAULT false,
  is_captain  boolean NOT NULL DEFAULT false,
  played      boolean NOT NULL DEFAULT true,
  PRIMARY KEY (game_id, person_id)
);

-- Game videos (Games_Videos, FullGameVideo/2, HighlightsVideo/2, FansVideo/2).
CREATE TABLE game_videos (
  game_id   bigint NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  kind      text   NOT NULL CHECK (kind IN ('full_game', 'highlights', 'fans', 'interview')),
  url       text   NOT NULL,
  position  int    NOT NULL DEFAULT 1,
  PRIMARY KEY (game_id, kind, position)
);
