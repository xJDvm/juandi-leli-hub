-- Generic person slots: the two people are stored as 'p1' and 'p2' instead of hard-coded ids.
-- Migrations 0001–0008 are kept unchanged on purpose: they are the history existing databases
-- already applied. This one rewrites every stored id, renames the per-person rating columns and
-- updates the CHECK constraints (SQLite needs a table rebuild for those).
--
-- Slot 1 is the first id of the old CHECK lists, slot 2 the second (same order as couple.config.ts).
-- Installed copies of the app from before this migration keep working through shared/legacy.ts.
--
-- Foreign keys: sessions and passkeys reference users ON DELETE CASCADE. Dropping `users` while they
-- still point at it would delete every passkey, so the children are rebuilt first, pointing at the
-- new table, and only then the old tables are dropped.

-- ---------- Accounts ----------
CREATE TABLE users_new (
  id TEXT PRIMARY KEY CHECK (id IN ('p1', 'p2')),
  password_hash TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
INSERT INTO users_new (id, password_hash, updated_at)
  SELECT CASE id WHEN 'juandi' THEN 'p1' WHEN 'leli' THEN 'p2' END, password_hash, updated_at FROM users;

CREATE TABLE sessions_new (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users_new(id) ON DELETE CASCADE,
  method TEXT NOT NULL CHECK (method IN ('password', 'passkey')),
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
INSERT INTO sessions_new (token_hash, user_id, method, created_at, expires_at)
  SELECT token_hash, CASE user_id WHEN 'juandi' THEN 'p1' WHEN 'leli' THEN 'p2' END, method, created_at, expires_at FROM sessions;

CREATE TABLE passkeys_new (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users_new(id) ON DELETE CASCADE,
  public_key TEXT NOT NULL,
  counter INTEGER NOT NULL DEFAULT 0,
  transports TEXT NOT NULL DEFAULT '[]',
  label TEXT,
  created_at INTEGER NOT NULL,
  last_used_at INTEGER
);
INSERT INTO passkeys_new (id, user_id, public_key, counter, transports, label, created_at, last_used_at)
  SELECT id, CASE user_id WHEN 'juandi' THEN 'p1' WHEN 'leli' THEN 'p2' END, public_key, counter, transports, label, created_at, last_used_at
  FROM passkeys;

-- Children first: nothing references the old `users` any more when it is dropped.
DROP TABLE sessions;
DROP TABLE passkeys;
DROP TABLE users;
-- Renaming users_new also rewrites the REFERENCES clauses of sessions_new and passkeys_new.
ALTER TABLE users_new RENAME TO users;
ALTER TABLE sessions_new RENAME TO sessions;
ALTER TABLE passkeys_new RENAME TO passkeys;
CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS passkeys_user ON passkeys(user_id);

UPDATE auth_challenges SET user_id = CASE user_id WHEN 'juandi' THEN 'p1' WHEN 'leli' THEN 'p2' ELSE user_id END;
UPDATE auth_failures SET key = CASE key WHEN 'user:juandi' THEN 'user:p1' WHEN 'user:leli' THEN 'user:p2' ELSE key END;

-- ---------- Movies (CHECK on seen_before and the ratings → rebuild) ----------
CREATE TABLE movies_new (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'por_ver' CHECK (status IN ('por_ver', 'viendo', 'vista')),
  seen_before TEXT NOT NULL DEFAULT 'nadie' CHECK (seen_before IN ('nadie', 'p1', 'p2', 'ambos')),
  watched_on TEXT,
  place TEXT,
  rating_p1 REAL CHECK (rating_p1 BETWEEN 0 AND 5),
  rating_p2 REAL CHECK (rating_p2 BETWEEN 0 AND 5),
  recommended_by TEXT NOT NULL DEFAULT '[]', -- JSON: ["p1","p2"]
  notes TEXT,
  poster_url TEXT,
  tmdb_id INTEGER,
  year INTEGER,
  overview TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  created_by TEXT
);
INSERT INTO movies_new (id, title, status, seen_before, watched_on, place, rating_p1, rating_p2, recommended_by,
                        notes, poster_url, tmdb_id, year, overview, created_at, updated_at, created_by)
  SELECT id, title, status,
         CASE seen_before WHEN 'juandi' THEN 'p1' WHEN 'leli' THEN 'p2' ELSE seen_before END,
         watched_on,
         CASE place WHEN 'casa_juandi' THEN 'casa_p1' WHEN 'casa_leli' THEN 'casa_p2' ELSE place END,
         rating_juandi, rating_leli,
         replace(replace(recommended_by, '"juandi"', '"p1"'), '"leli"', '"p2"'),
         notes, poster_url, tmdb_id, year, overview, created_at, updated_at,
         CASE created_by WHEN 'juandi' THEN 'p1' WHEN 'leli' THEN 'p2' ELSE created_by END
  FROM movies;
DROP TABLE movies;
ALTER TABLE movies_new RENAME TO movies;

-- ---------- Quotes (CHECK on said_by → rebuild) ----------
CREATE TABLE quotes_new (
  id TEXT PRIMARY KEY,
  text TEXT NOT NULL,
  said_by TEXT CHECK (said_by IN ('p1', 'p2', 'ambos')),
  said_on TEXT,
  context TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  created_by TEXT
);
INSERT INTO quotes_new (id, text, said_by, said_on, context, created_at, updated_at, created_by)
  SELECT id, text,
         CASE said_by WHEN 'juandi' THEN 'p1' WHEN 'leli' THEN 'p2' ELSE said_by END,
         said_on, context, created_at, updated_at,
         CASE created_by WHEN 'juandi' THEN 'p1' WHEN 'leli' THEN 'p2' ELSE created_by END
  FROM quotes;
DROP TABLE quotes;
ALTER TABLE quotes_new RENAME TO quotes;

-- ---------- Places (no CHECK: rename in place) ----------
ALTER TABLE places RENAME COLUMN rating_juandi TO rating_p1;
ALTER TABLE places RENAME COLUMN rating_leli TO rating_p2;
UPDATE places SET
  recommended_by = replace(replace(recommended_by, '"juandi"', '"p1"'), '"leli"', '"p2"'),
  created_by = CASE created_by WHEN 'juandi' THEN 'p1' WHEN 'leli' THEN 'p2' ELSE created_by END;

-- ---------- Authorship and ownership columns ----------
UPDATE special_dates SET created_by = CASE created_by WHEN 'juandi' THEN 'p1' WHEN 'leli' THEN 'p2' ELSE created_by END;
UPDATE list_items SET
  created_by = CASE created_by WHEN 'juandi' THEN 'p1' WHEN 'leli' THEN 'p2' ELSE created_by END,
  done_by = CASE done_by WHEN 'juandi' THEN 'p1' WHEN 'leli' THEN 'p2' ELSE done_by END;
UPDATE moments SET created_by = CASE created_by WHEN 'juandi' THEN 'p1' WHEN 'leli' THEN 'p2' ELSE created_by END;
UPDATE photos SET created_by = CASE created_by WHEN 'juandi' THEN 'p1' WHEN 'leli' THEN 'p2' ELSE created_by END;
UPDATE gifts SET owner = CASE owner WHEN 'juandi' THEN 'p1' WHEN 'leli' THEN 'p2' ELSE owner END;
UPDATE love_notes SET
  from_user = CASE from_user WHEN 'juandi' THEN 'p1' WHEN 'leli' THEN 'p2' ELSE from_user END,
  to_user = CASE to_user WHEN 'juandi' THEN 'p1' WHEN 'leli' THEN 'p2' ELSE to_user END;
UPDATE push_subscriptions SET user = CASE user WHEN 'juandi' THEN 'p1' WHEN 'leli' THEN 'p2' ELSE user END;
UPDATE expenses SET
  paid_by = CASE paid_by WHEN 'juandi' THEN 'p1' WHEN 'leli' THEN 'p2' ELSE paid_by END,
  created_by = CASE created_by WHEN 'juandi' THEN 'p1' WHEN 'leli' THEN 'p2' ELSE created_by END;
