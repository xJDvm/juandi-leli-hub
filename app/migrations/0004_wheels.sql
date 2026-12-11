-- Ruleta general: ruedas guardadas para decidir cualquier cosa.
CREATE TABLE IF NOT EXISTS wheels (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  options TEXT NOT NULL DEFAULT '[]',   -- JSON: ["Sushi", "Tacos", ...]
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

INSERT OR IGNORE INTO wheels (id, name, options, created_at, updated_at) VALUES
  ('wheel-comida', '¿Qué comemos?', '["Sushi","Tacos","Pizza","Hamburguesas","Comida casera","Arepas"]', strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ('wheel-plan', '¿Qué hacemos hoy?', '["Ver una peli","Salir a caminar","Cocinar juntos","Juego de mesa","Ir por un café"]', strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now'));
