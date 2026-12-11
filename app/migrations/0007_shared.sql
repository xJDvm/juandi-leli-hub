-- Lista compartida, recuerdos con fotos, regalos privados, gastos, notas "pensé en ti" y push.

CREATE TABLE list_items (
  id TEXT PRIMARY KEY,
  text TEXT NOT NULL,
  done INTEGER NOT NULL DEFAULT 0,
  done_at TEXT,
  done_by TEXT,
  created_by TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- Algo que vivieron y quieren recordar (aparece en la línea de tiempo).
CREATE TABLE moments (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  happened_on TEXT NOT NULL,
  notes TEXT,
  created_by TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- Fotos en R2. owner = "movie:<id>", "place:<id>", "date:<id>" o "moment:<id>".
CREATE TABLE photos (
  id TEXT PRIMARY KEY,
  owner TEXT NOT NULL,
  width INTEGER,
  height INTEGER,
  created_by TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX photos_owner ON photos(owner);

-- Ideas de regalo: solo las ve quien las escribió (owner).
CREATE TABLE gifts (
  id TEXT PRIMARY KEY,
  owner TEXT NOT NULL,
  title TEXT NOT NULL,
  link TEXT,
  price TEXT,
  status TEXT NOT NULL DEFAULT 'idea',
  notes TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX gifts_owner ON gifts(owner);

-- Gastos compartidos. split: 'mitad' (cada uno la mitad) o 'otro' (lo debe todo el otro).
-- kind 'abono' = pago para saldar cuentas.
CREATE TABLE expenses (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  amount INTEGER NOT NULL,
  paid_by TEXT NOT NULL,
  split TEXT NOT NULL DEFAULT 'mitad',
  kind TEXT NOT NULL DEFAULT 'gasto',
  spent_on TEXT NOT NULL,
  notes TEXT,
  created_by TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE love_notes (
  id TEXT PRIMARY KEY,
  text TEXT NOT NULL,
  from_user TEXT NOT NULL,
  to_user TEXT NOT NULL,
  read_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE push_subscriptions (
  endpoint TEXT PRIMARY KEY,
  user TEXT NOT NULL,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  -- {"added": bool, "reminders": bool}
  prefs TEXT NOT NULL DEFAULT '{"added":true,"reminders":true}',
  created_at TEXT NOT NULL
);

-- Recordatorios ya enviados (el cron no repite).
CREATE TABLE push_log (
  key TEXT PRIMARY KEY,
  sent_at TEXT NOT NULL
);
