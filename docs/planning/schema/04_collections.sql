-- Part 4: the collection portals. These are the tables the config engine
-- (defineCollection) will generate; they are written by hand here only to agree
-- on their shape. Each row is also an `entities` row, so it gets a detail page,
-- a slug, media and the free blocks area for free.

-- Kits (Uniforms, Football_/Basketball_/Volleyball_/Handball_Uniforms).
CREATE TABLE kits (
  id            bigint PRIMARY KEY REFERENCES entities(id),
  sport         sport  NOT NULL,
  season_id     bigint NOT NULL REFERENCES seasons(id),
  name          text   NOT NULL,             -- 'בית', 'חוץ', 'שלישית', 'שוער'
  kind          text,                        -- today KitType (numeric)
  manufacturer  text,
  main_sponsor  text,
  other_sponsors text[] NOT NULL DEFAULT '{}',
  is_official   boolean NOT NULL DEFAULT true,
  is_main       boolean NOT NULL DEFAULT false
);

-- Which kit was worn in which game (Football_Games_Uniforms, Basketball_Games_Uniforms).
CREATE TABLE game_kits (
  game_id  bigint NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  kit_id   bigint NOT NULL REFERENCES kits(id),
  role     text   NOT NULL DEFAULT 'outfield' CHECK (role IN ('outfield', 'goalkeeper')),
  PRIMARY KEY (game_id, role)
);

-- Songs (Songs, Songs_Videos, tiny_Original_Songs_Caralog).
CREATE TABLE songs (
  id               bigint PRIMARY KEY REFERENCES entities(id),
  sport            sport,                    -- NULL = all branches
  category         text,
  supporters_group text,
  premiere_season_id bigint REFERENCES seasons(id),
  premiere_game_id   bigint REFERENCES games(id),
  original_title   text,
  original_artist  text,
  lyrics           text
);
CREATE TABLE song_videos (
  song_id   bigint NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
  url       text   NOT NULL,
  position  int    NOT NULL,
  PRIMARY KEY (song_id, position)
);

-- Tifo displays (Tifo_MetaData).
CREATE TABLE tifos (
  id          bigint PRIMARY KEY REFERENCES entities(id),
  supporters  text,
  game_id     bigint REFERENCES games(id)
);

-- Books (Maccabi_Books).
CREATE TABLE books (
  id               bigint PRIMARY KEY REFERENCES entities(id),
  sport            sport,
  authors          text[] NOT NULL DEFAULT '{}',
  publishers       text[] NOT NULL DEFAULT '{}',
  published_year   int,
  page_count       int,
  biography_of     bigint REFERENCES people(id),
  is_about_club    boolean NOT NULL DEFAULT false,
  review_season_id bigint REFERENCES seasons(id)  -- seasonal review books
);

-- Sticker albums and their stickers (Stickers_Pages, Stickers_Singles).
CREATE TABLE sticker_albums (
  id         bigint PRIMARY KEY REFERENCES entities(id),
  sport      sport  NOT NULL,
  season_id  bigint REFERENCES seasons(id),
  publisher  text
);
CREATE TABLE stickers (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  album_id    bigint NOT NULL REFERENCES sticker_albums(id) ON DELETE CASCADE,
  part        int,
  person_id   bigint REFERENCES people(id),  -- NULL for team / page stickers
  is_team     boolean NOT NULL DEFAULT false,
  is_page     boolean NOT NULL DEFAULT false,
  image_id    bigint NOT NULL                -- FK in 05
);

-- Scarves (Scarves, Basketball_Game_Scarfs).
CREATE TABLE scarves (
  id               bigint PRIMARY KEY REFERENCES entities(id),
  sport            sport,
  season_id        bigint REFERENCES seasons(id),
  game_id          bigint REFERENCES games(id),
  supporters_group text,
  kind             text,
  is_official      boolean NOT NULL DEFAULT false
);

-- Memorial (In_Memory_Of — 0 rows today, kept because the portal exists).
CREATE TABLE memorials (
  id          bigint PRIMARY KEY REFERENCES entities(id),
  person_id   bigint REFERENCES people(id),
  died_at     text,
  is_fallen   boolean NOT NULL DEFAULT false
);

-- Posters, tickets and newspaper clips are not tables of their own: they are media
-- files linked to a game with a role (see media_links in 05).
