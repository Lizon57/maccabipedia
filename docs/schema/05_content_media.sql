-- Part 5: what MediaWiki gave for free and we now own: URLs, files, users,
-- history, search.

-- URLs. Every old wiki title keeps working: one canonical path per entity, all
-- other paths (old titles, redirects, quote variants) 301 to it.
-- Stub people (opponent players, D37) get no slug: no page, nothing for Google to index.
CREATE TABLE slugs (
  path         text   PRIMARY KEY,           -- 'ערן_זהבי', 'משחק:06-11-2026_מכבי_תל_אביב_נגד_...'
  entity_id    bigint NOT NULL REFERENCES entities(id),
  is_canonical boolean NOT NULL DEFAULT false
);
CREATE UNIQUE INDEX slugs_one_canonical ON slugs (entity_id) WHERE is_canonical;

-- Files (18k today). Binaries live in object storage; this is the catalogue.
CREATE TABLE media_files (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  storage_key  text   NOT NULL UNIQUE,       -- path in R2/S3
  legacy_name  text   UNIQUE,                -- 'Eran Zahavi Profile.png', keeps old file links resolvable
  mime_type    text   NOT NULL,
  width        int,
  height       int,
  bytes        bigint,
  caption      text,
  source       text,                         -- newspaper / photographer / credit
  taken_on     date,
  uploaded_by  bigint,                       -- FK to users below
  uploaded_at  timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE people   ADD FOREIGN KEY (photo_id) REFERENCES media_files(id);
ALTER TABLE stickers ADD FOREIGN KEY (image_id) REFERENCES media_files(id);

-- A file attached to any entity in a role. Replaces Football_/Basketball_/
-- Volleyball_/Handball_Game_Posters, Basketball_Game_Tickets, the newspaper
-- tagging template and every gallery.
CREATE TABLE media_links (
  file_id    bigint NOT NULL REFERENCES media_files(id) ON DELETE CASCADE,
  entity_id  bigint NOT NULL REFERENCES entities(id) ON DELETE CASCADE,
  role       text   NOT NULL,                -- 'poster', 'ticket', 'newspaper', 'profile', 'gallery', 'kit_front'...
  position   int    NOT NULL DEFAULT 0,
  PRIMARY KEY (file_id, entity_id, role)
);
CREATE INDEX media_links_entity_idx ON media_links (entity_id, role);

-- Editors. Roles replace MediaWiki groups. Email is nullable so imported
-- MediaWiki authors without an email still have a row (review note R6).
CREATE TABLE users (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email        text   UNIQUE,
  display_name text   NOT NULL,
  legacy_name  text   UNIQUE,                -- MediaWiki user name, for imported history
  role         text   NOT NULL DEFAULT 'editor' CHECK (role IN ('viewer', 'editor', 'reviewer', 'admin', 'bot')),
  created_at   timestamptz NOT NULL DEFAULT now(),
  last_login   timestamptz
);
ALTER TABLE media_files ADD FOREIGN KEY (uploaded_by) REFERENCES users(id);

-- History and revert for every entity: a full snapshot of the entity (its row,
-- its child rows such as lineups/events, and its blocks) per save.
-- Snapshots, not diffs: simple to show, simple to revert, and small at our size.
-- Ready for the MediaWiki history import (D38, later): an imported revision has the
-- old wikitext instead of a structured snapshot, its MediaWiki revision id, and an
-- author created as a `users` row with `legacy_name` and no email.
CREATE TABLE revisions (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  entity_id     bigint NOT NULL REFERENCES entities(id),
  author_id     bigint NOT NULL REFERENCES users(id),
  source        text   NOT NULL DEFAULT 'app' CHECK (source IN ('app', 'mediawiki')),
  snapshot      jsonb,                       -- every revision made in the new site
  legacy_rev_id bigint UNIQUE,               -- MediaWiki revision id, imported only
  legacy_text   text,                        -- MediaWiki wikitext, imported only
  comment       text,
  created_at    timestamptz NOT NULL DEFAULT now(),  -- set to the original time on import
  CHECK ((source = 'app' AND snapshot IS NOT NULL)
      OR (source = 'mediawiki' AND legacy_rev_id IS NOT NULL AND legacy_text IS NOT NULL))
);
CREATE INDEX revisions_entity_idx ON revisions (entity_id, created_at DESC);

-- Site search and the chatbot's search_text tool, in the same database.
-- One row per entity, rebuilt on save. pgvector is installed now, used after launch.
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE TABLE search_documents (
  entity_id   bigint PRIMARY KEY REFERENCES entities(id) ON DELETE CASCADE,
  content     text   NOT NULL,               -- title + aliases + body text, flattened and normalised
  tsv         tsvector GENERATED ALWAYS AS (to_tsvector('simple', content)) STORED,
  embedding   vector(1024)                   -- size depends on the embedding model chosen
);
CREATE INDEX search_documents_tsv_idx ON search_documents USING gin (tsv);
CREATE INDEX name_aliases_trgm_idx ON name_aliases USING gin (alias_norm gin_trgm_ops);
