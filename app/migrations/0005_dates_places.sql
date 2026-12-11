-- Fechas especiales: aniversarios, cumpleaños y planes con cuenta regresiva.
CREATE TABLE IF NOT EXISTS special_dates (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  date TEXT NOT NULL,                       -- YYYY-MM-DD (la fecha original)
  kind TEXT NOT NULL DEFAULT 'otro',        -- aniversario | cumple | plan | otro
  repeats INTEGER NOT NULL DEFAULT 1,       -- 1 = se repite cada año
  notes TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- Lugares por visitar: restaurantes, cafés, paseos y viajes.
CREATE TABLE IF NOT EXISTS places (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'otro',        -- restaurante | cafe | bar | paseo | viaje | otro
  status TEXT NOT NULL DEFAULT 'por_ir',    -- por_ir | fuimos
  area TEXT,                                -- zona o ciudad
  link TEXT,                                -- Maps, Instagram…
  visited_on TEXT,
  rating_juandi REAL,
  rating_leli REAL,
  recommended_by TEXT NOT NULL DEFAULT '[]',
  notes TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
