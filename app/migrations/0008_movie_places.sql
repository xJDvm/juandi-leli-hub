-- Dónde vieron cada película: de texto libre a códigos fijos (cine, casa de cada uno).
-- Lo que no encaja (p. ej. "Casa" sin dueño u "Online") queda como texto libre ("Otro").
UPDATE movies SET place = 'cine' WHERE lower(trim(place)) IN ('cine', 'el cine', 'teatro');
UPDATE movies SET place = 'casa_leli' WHERE lower(trim(place)) LIKE 'casa%leli%';
UPDATE movies SET place = 'casa_juandi' WHERE lower(trim(place)) LIKE 'casa%juandi%';
UPDATE movies SET place = NULL WHERE trim(place) = '';
