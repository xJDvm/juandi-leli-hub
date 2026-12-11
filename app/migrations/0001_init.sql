-- Esquema inicial (Cloudflare D1 / SQLite)
CREATE TABLE IF NOT EXISTS movies (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'por_ver' CHECK (status IN ('por_ver', 'viendo', 'vista')),
  seen_before TEXT NOT NULL DEFAULT 'nadie' CHECK (seen_before IN ('nadie', 'juandi', 'leli', 'ambos')),
  watched_on TEXT,
  place TEXT,
  rating_juandi REAL CHECK (rating_juandi BETWEEN 0 AND 5),
  rating_leli REAL CHECK (rating_leli BETWEEN 0 AND 5),
  recommended_by TEXT NOT NULL DEFAULT '[]', -- JSON: ["juandi","leli"]
  notes TEXT,
  poster_url TEXT,
  tmdb_id INTEGER,
  year INTEGER,
  overview TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS quotes (
  id TEXT PRIMARY KEY,
  text TEXT NOT NULL,
  said_by TEXT CHECK (said_by IN ('juandi', 'leli', 'ambos')),
  said_on TEXT,
  context TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
