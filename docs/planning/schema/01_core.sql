-- MaccabiPedia — initial schema (migration 0001), part 1: shared core.
-- PostgreSQL 18. Started as the reviewed draft in docs/planning/schema (2026-11-06/09);
-- from M1 on these files are the source of truth. Later changes are new migrations.
--
-- Rule: every addressable thing (person, team, game, song, poster...) gets one row
-- in `entities`. Its own table's PK is also an FK to entities.id. That gives slugs,
-- media links, revisions and page blocks a real foreign key instead of a
-- loose (type, id) pair that nothing checks.

CREATE TYPE sport AS ENUM ('football', 'basketball', 'volleyball', 'handball');
CREATE TYPE entity_kind AS ENUM (
  'person', 'team', 'venue', 'season', 'competition', 'game',
  'song', 'tifo', 'book', 'sticker_album', 'scarf', 'kit', 'memorial', 'page', 'tag'
);

CREATE TABLE entities (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kind        entity_kind NOT NULL,
  title       text NOT NULL,                 -- display title, Hebrew
  body        jsonb,                         -- the free "blocks" area of the detail page
  status      text NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  version     int  NOT NULL DEFAULT 1,       -- bumped on every save; a stale save is an edit conflict
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

-- Seasons are shared by all sports: '2024/25' is one row.
CREATE TABLE seasons (
  id          bigint PRIMARY KEY REFERENCES entities(id),
  label       text NOT NULL UNIQUE,          -- '2024/25'
  start_year  int  NOT NULL UNIQUE
);

-- One person, any number of roles across sports (player, coach, referee, staff) — D36.
-- Replaces Profiles, Basketball_Players, Volleyball_Players, *_Staff.
-- Opponent players are stubs (D37): one row per name per sport, no page, no slug.
CREATE TABLE people (
  id                bigint PRIMARY KEY REFERENCES entities(id),
  is_stub           boolean NOT NULL DEFAULT false, -- name-only opponent player
  stub_sport        sport,                   -- the sport a stub was created for
  name_he           text NOT NULL,           -- short name used in lists ('ערן זהבי')
  full_name_he      text,
  full_name_foreign text,
  birth_date        date,
  death_date        date,
  birth_city        text,
  birth_country     text,
  height_cm         int,
  preferred_foot    text CHECK (preferred_foot IN ('left', 'right', 'both')),
  photo_id          bigint,                  -- FK added in 05_content_media.sql
  CHECK (is_stub = (stub_sport IS NOT NULL))
);
-- One stub per name per sport; the importer finds-or-creates through this index.
CREATE UNIQUE INDEX people_one_stub_per_name ON people (stub_sport, name_he) WHERE is_stub;

-- Per-sport facts about a person. Derived counts (titles won, seasons) are NOT
-- stored here: they live in the read side (06), computed from games/achievements.
CREATE TABLE person_sport_profiles (
  person_id      bigint NOT NULL REFERENCES people(id),
  sport          sport  NOT NULL,
  main_position  text,                       -- 'goalkeeper', 'guard', 'libero'...
  positions      text[] NOT NULL DEFAULT '{}',
  main_number    int,
  roles          text[] NOT NULL DEFAULT '{}', -- 'player', 'head_coach', 'assistant_coach', 'referee'...
  is_home_grown  boolean NOT NULL DEFAULT false,
  is_foreign     boolean NOT NULL DEFAULT false,
  whole_career   boolean NOT NULL DEFAULT false,
  PRIMARY KEY (person_id, sport)
);

-- Spells at Maccabi (Profiles.DoJ / DoL lists).
CREATE TABLE person_spells (
  person_id  bigint NOT NULL REFERENCES people(id),
  sport      sport  NOT NULL,
  role       text   NOT NULL,
  joined     date,
  left_on    date,
  PRIMARY KEY (person_id, sport, role, joined)
);

-- Maccabi and every opponent, per sport. Replaces Opponents, Basketball_Opponents,
-- Volleyball_Opponents. 'הפועל תל אביב' in football and in basketball are two rows.
CREATE TABLE teams (
  id          bigint PRIMARY KEY REFERENCES entities(id),
  sport       sport NOT NULL,
  name_he     text  NOT NULL,                -- canonical spelling, quotes kept ('בית"ר ירושלים')
  country     text,
  is_maccabi  boolean NOT NULL DEFAULT false,
  UNIQUE (sport, name_he)
);

-- Replaces Stadiums, Football_Stadiums, Basketball_Stadiums, Volleyball_Stadiums.
CREATE TABLE venues (
  id            bigint PRIMARY KEY REFERENCES entities(id),
  name_he       text NOT NULL,
  full_name_he  text,
  opened_year   int,
  seats         int,
  renovations   text[] NOT NULL DEFAULT '{}',
  used_by_maccabi boolean NOT NULL DEFAULT false,
  is_defunct    boolean NOT NULL DEFAULT false
);

-- Replaces Competitions, Basketball_/Volleyball_Competitions.
CREATE TABLE competitions (
  id               bigint PRIMARY KEY REFERENCES entities(id),
  sport            sport NOT NULL,
  name_he          text  NOT NULL,           -- current name
  is_league        boolean NOT NULL DEFAULT false,
  is_cup           boolean NOT NULL DEFAULT false,
  is_international boolean NOT NULL DEFAULT false,
  is_official      boolean NOT NULL DEFAULT true,
  UNIQUE (sport, name_he)
);

-- Every other spelling of a team / venue / competition / person: old names,
-- names without quotes, names as basket.co.il prints them. Replaces the
-- OriginalName/CanonicalName columns and the *_Competitions_Map tables.
-- Importers and the chatbot's find_entity resolve names through this one table.
CREATE TABLE name_aliases (
  entity_id   bigint NOT NULL REFERENCES entities(id),
  alias       text   NOT NULL,
  alias_norm  text   NOT NULL,               -- quotes/geresh stripped, for matching only
  valid_from  date,                          -- e.g. a competition's former name
  valid_to    date,
  PRIMARY KEY (entity_id, alias)
);
CREATE INDEX name_aliases_norm_idx ON name_aliases (alias_norm);

-- Hand-assigned topics: the part of today's 18,781 categories that is NOT derived
-- from data (chant categories, fan-culture themes...). Categories that are derived
-- from data (players of a season, games vs an opponent) are filtered list pages,
-- not tags. Maintenance categories become admin reports.
CREATE TABLE tags (
  id         bigint PRIMARY KEY REFERENCES entities(id),  -- a tag has its own page and URL
  name_he    text   NOT NULL UNIQUE,
  parent_id  bigint REFERENCES tags(id)                   -- category tree
);
CREATE TABLE entity_tags (
  entity_id  bigint NOT NULL REFERENCES entities(id) ON DELETE CASCADE,
  tag_id     bigint NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  sort_key   text,                                        -- today's category sort keys
  PRIMARY KEY (entity_id, tag_id)
);
