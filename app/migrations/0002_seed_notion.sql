-- Intentionally empty.
--
-- In the original deployment this migration imported a personal Notion export. The data was
-- removed from the public repository, but the file stays (as a no-op) so migration numbering and
-- the `d1_migrations` history of existing databases remain consistent.
--
-- A fresh install starts with empty tables. Use `npm run dev` for demo data.
SELECT 1;
