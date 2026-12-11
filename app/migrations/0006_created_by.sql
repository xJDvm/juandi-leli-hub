-- Quién agregó cada cosa (lo pone el servidor con la sesión; los registros viejos quedan sin autor).
ALTER TABLE movies ADD COLUMN created_by TEXT;
ALTER TABLE quotes ADD COLUMN created_by TEXT;
ALTER TABLE special_dates ADD COLUMN created_by TEXT;
ALTER TABLE places ADD COLUMN created_by TEXT;
