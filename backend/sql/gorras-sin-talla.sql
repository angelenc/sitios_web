-- Las gorras no llevan talla. Para una base que ya existe: correr una vez como dueño, ANTES de publicar el servidor nuevo.
-- Ensayar primero en una rama (docs/modelo-encriptacion.md, sección 11). Los pedidos anteriores conservan su talla.
BEGIN;
ALTER TABLE pedido ALTER COLUMN talla_id DROP NOT NULL;
DELETE FROM producto_talla WHERE producto_id IN (SELECT id FROM producto WHERE slug LIKE 'gorra-%');
COMMIT;
