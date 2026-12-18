-- Datos de ejemplo: las 17 playeras polo, las 4 camisas Oxford, las 4 prendas de equipo alimenticio y las 3 gorras del catálogo del frontend (productos.data.ts).
-- Se ejecuta en cada arranque: ON CONFLICT / NOT EXISTS evitan duplicados.
INSERT INTO material (nombre) VALUES ('Dry fit'), ('Pique'), ('Gabardina'), ('Poliester-algodon') ON CONFLICT DO NOTHING;
INSERT INTO color (nombre, hex) VALUES
  ('Azul', '#1D4ED8'), ('Naranja', '#F0A030'), ('Amarillo', '#F4E63C'), ('Verde', '#3CC93C'),
  ('Rojo', '#E0201E'), ('Negro', '#151515'),
  ('Original', '#9CA3AF') -- color de fábrica de la prenda; el hex es solo de relleno
ON CONFLICT DO NOTHING;
INSERT INTO talla (nombre) VALUES
  ('28'), ('30'), ('32'), ('34'), ('36'), ('38'), ('40'), ('42'), ('44'), ('46'), ('48'),
  ('XCH'), ('CH'), ('M'), ('G'), ('XG'), ('XXG'), ('XXXG')
ON CONFLICT DO NOTHING;

-- Los datos personales van cifrados: los clientes y el pedido de ejemplo los crea Arranque.java, no este archivo.
-- Las columnas se ensanchan porque el texto cifrado ocupa más que el original.
ALTER TABLE cliente ALTER COLUMN nombre TYPE varchar(1000);
ALTER TABLE cliente ALTER COLUMN correo TYPE varchar(1000);
ALTER TABLE cliente ALTER COLUMN direccion TYPE varchar(2000);

-- sin = color que no se ofrece como variante.
CREATE TEMP TABLE IF NOT EXISTS seed_polo (clave varchar(50), tela varchar(50), genero varchar(10), sin varchar(50));
DELETE FROM seed_polo;
INSERT INTO seed_polo VALUES
  ('Trimen', 'Dry fit', 'Hombre', 'Rojo'), ('Versa', 'Dry fit', 'Hombre', 'Azul'),
  ('Clintec', 'Pique', 'Hombre', 'Azul'), ('Subem', 'Pique', 'Hombre', 'Negro'),
  ('Activ', 'Pique', 'Mujer', 'Negro'), ('Just', 'Pique', 'Hombre', ''),
  ('Mariner', 'Pique', 'Mujer', 'Negro'), ('Uros', 'Pique', 'Mujer', 'Negro'),
  ('Olimpia', 'Pique', 'Hombre', 'Negro'), ('Comand', 'Pique', 'Hombre', 'Negro'),
  ('Dualp', 'Pique', 'Hombre', ''), ('Rectum', 'Pique', 'Hombre', 'Negro'),
  ('Jobs', 'Pique', 'Hombre', ''), ('Storm', 'Pique', 'Hombre', ''),
  ('Ardey', 'Pique', 'Hombre', 'Rojo'), ('Payis', 'Pique', 'Hombre', 'Negro'),
  ('Stuk', 'Pique', 'Hombre', 'Negro');

INSERT INTO modelo (nombre) SELECT clave FROM seed_polo ON CONFLICT DO NOTHING;

INSERT INTO producto (slug, nombre, modelo_id, material_id)
SELECT 'polo-' || lower(s.clave), 'Playera Polo ' || s.clave, m.id, t.id
FROM seed_polo s JOIN modelo m ON m.nombre = s.clave JOIN material t ON t.nombre = s.tela
ON CONFLICT DO NOTHING;

INSERT INTO producto_color (producto_id, color_id)
SELECT p.id, c.id FROM seed_polo s
JOIN producto p ON p.slug = 'polo-' || lower(s.clave)
JOIN color c ON c.nombre IN ('Azul', 'Naranja', 'Amarillo', 'Verde', 'Rojo', 'Negro', 'Original') AND c.nombre <> s.sin
ON CONFLICT DO NOTHING;

-- Hombre: tallas numéricas (28 a 48). Mujer: tallas por letra (XCH a XXXG).
INSERT INTO producto_talla (producto_id, talla_id)
SELECT p.id, t.id FROM seed_polo s
JOIN producto p ON p.slug = 'polo-' || lower(s.clave)
JOIN talla t ON (s.genero = 'Hombre' AND t.nombre ~ '^[0-9]+$') OR (s.genero = 'Mujer' AND t.nombre !~ '^[0-9]+$')
ON CONFLICT DO NOTHING;

-- Imágenes reales del frontend (public/). La foto del catálogo es la imagen por defecto de cada polo;
-- el recorte sin fondo es la base sobre la que el frontend aplica el color elegido.
INSERT INTO imagen (url, por_defecto, producto_id, color_id)
SELECT '/polos/' || lower(s.clave) || '.jpg', true, p.id, c.id FROM seed_polo s
JOIN producto p ON p.slug = 'polo-' || lower(s.clave)
JOIN color c ON c.nombre = 'Original'
ON CONFLICT DO NOTHING;

INSERT INTO imagen (url, por_defecto, producto_id, color_id)
SELECT '/polos-recorte/' || lower(s.clave) || '.webp', false, p.id, c.id FROM seed_polo s
JOIN producto p ON p.slug = 'polo-' || lower(s.clave)
JOIN color c ON c.nombre = 'Original'
ON CONFLICT DO NOTHING;

-- Precios de EJEMPLO, no reales: cámbialos por los del catálogo UNI+ (precio de lista en pesos y descuento en %).
-- Solo se rellenan los productos sin precio, así un cambio manual no se pisa en el siguiente arranque.
UPDATE producto SET precio = 289.00, descuento = 15
WHERE precio IS NULL AND slug LIKE 'polo-%' AND material_id = (SELECT id FROM material WHERE nombre = 'Dry fit');
UPDATE producto SET precio = 249.00, descuento = 10
WHERE precio IS NULL AND slug LIKE 'polo-%' AND material_id = (SELECT id FROM material WHERE nombre = 'Pique');
-- El equipo alimenticio queda sin precio ("por cotizar"): el catálogo UNI+ 2024 no trae precios.

DROP TABLE seed_polo;

-- Equipo alimenticio (Sección 3, páginas 36 a 39). Unisex: tallas de hombre y de mujer. sin = color que no se ofrece
-- como variante (el de fábrica de la prenda, que ya se ve con «Predeterminado»).
CREATE TEMP TABLE IF NOT EXISTS seed_alim (slug varchar(50), nombre varchar(80), clave varchar(50), tela varchar(50), sin varchar(50));
DELETE FROM seed_alim;
INSERT INTO seed_alim VALUES
  ('filipina-baki', 'Filipina Chef Baki', 'baki', 'Poliester-algodon', 'Negro'),
  ('delantal-premon', 'Delantal Premon', 'premon', 'Gabardina', 'Rojo'),
  ('mandil-service', 'Mandil Completo Service', 'service', 'Pique', 'Negro'),
  ('mandil-simter', 'Mandil Completo Simter', 'simter', 'Pique', 'Negro');

INSERT INTO modelo (nombre) SELECT clave FROM seed_alim ON CONFLICT DO NOTHING;

INSERT INTO producto (slug, nombre, modelo_id, material_id)
SELECT s.slug, s.nombre, m.id, t.id
FROM seed_alim s JOIN modelo m ON m.nombre = s.clave JOIN material t ON t.nombre = s.tela
ON CONFLICT DO NOTHING;

INSERT INTO producto_color (producto_id, color_id)
SELECT p.id, c.id FROM seed_alim s
JOIN producto p ON p.slug = s.slug
JOIN color c ON c.nombre IN ('Azul', 'Naranja', 'Amarillo', 'Verde', 'Rojo', 'Negro', 'Original') AND c.nombre <> s.sin
ON CONFLICT DO NOTHING;

INSERT INTO producto_talla (producto_id, talla_id)
SELECT p.id, t.id FROM seed_alim s JOIN producto p ON p.slug = s.slug JOIN talla t ON TRUE
ON CONFLICT DO NOTHING;

INSERT INTO imagen (url, por_defecto, producto_id, color_id)
SELECT '/alimenticio/' || s.clave || '.jpg', true, p.id, c.id FROM seed_alim s
JOIN producto p ON p.slug = s.slug
JOIN color c ON c.nombre = 'Original'
ON CONFLICT DO NOTHING;

INSERT INTO imagen (url, por_defecto, producto_id, color_id)
SELECT '/alimenticio-recorte/' || s.clave || '.webp', false, p.id, c.id FROM seed_alim s
JOIN producto p ON p.slug = s.slug
JOIN color c ON c.nombre = 'Original'
ON CONFLICT DO NOTHING;

DROP TABLE seed_alim;

-- Camisas Oxford (Sección 1, páginas 17 a 20). Unisex: tallas de hombre y de mujer. Sin precio ("por cotizar").
-- sin = color que no se ofrece como variante (Imperial es negra: ese color ya se ve con «Predeterminado»).
INSERT INTO material (nombre) VALUES ('Oxford') ON CONFLICT DO NOTHING;
CREATE TEMP TABLE IF NOT EXISTS seed_cam (clave varchar(50), nombre varchar(80), sin varchar(50));
DELETE FROM seed_cam;
INSERT INTO seed_cam VALUES
  ('taurus', 'Camisa Taurus', ''), ('elegant', 'Camisa Elegant', ''),
  ('imperial', 'Camisa Imperial', 'Negro'), ('vermun', 'Camisa Vermun', '');

INSERT INTO modelo (nombre) SELECT initcap(clave) FROM seed_cam ON CONFLICT DO NOTHING;

INSERT INTO producto (slug, nombre, modelo_id, material_id)
SELECT 'camisa-' || s.clave, s.nombre, m.id, t.id
FROM seed_cam s JOIN modelo m ON m.nombre = initcap(s.clave) JOIN material t ON t.nombre = 'Oxford'
ON CONFLICT DO NOTHING;

INSERT INTO producto_color (producto_id, color_id)
SELECT p.id, c.id FROM seed_cam s
JOIN producto p ON p.slug = 'camisa-' || s.clave
JOIN color c ON c.nombre IN ('Azul', 'Naranja', 'Amarillo', 'Verde', 'Rojo', 'Negro', 'Original') AND c.nombre <> s.sin
ON CONFLICT DO NOTHING;

INSERT INTO producto_talla (producto_id, talla_id)
SELECT p.id, t.id FROM seed_cam s JOIN producto p ON p.slug = 'camisa-' || s.clave JOIN talla t ON TRUE
ON CONFLICT DO NOTHING;

INSERT INTO imagen (url, por_defecto, producto_id, color_id)
SELECT '/camisas/' || s.clave || '.jpg', true, p.id, c.id FROM seed_cam s
JOIN producto p ON p.slug = 'camisa-' || s.clave
JOIN color c ON c.nombre = 'Original'
ON CONFLICT DO NOTHING;

INSERT INTO imagen (url, por_defecto, producto_id, color_id)
SELECT '/camisas-recorte/' || s.clave || '.webp', false, p.id, c.id FROM seed_cam s
JOIN producto p ON p.slug = 'camisa-' || s.clave
JOIN color c ON c.nombre = 'Original'
ON CONFLICT DO NOTHING;

DROP TABLE seed_cam;

-- Gorras (página 77 del catálogo: Moun, Albein y Gerou). Unisex: tallas de hombre y de mujer, como en el resto. Sin precio ("por cotizar").
-- sin = color que no se ofrece como variante (Gerou es negra: ese color ya se ve con «Predeterminado»).
INSERT INTO material (nombre) VALUES ('Tela por confirmar') ON CONFLICT DO NOTHING;
CREATE TEMP TABLE IF NOT EXISTS seed_gor (clave varchar(50), nombre varchar(80), sin varchar(50));
DELETE FROM seed_gor;
INSERT INTO seed_gor VALUES
  ('moun', 'Gorra Moun', ''), ('albein', 'Gorra Albein', ''), ('gerou', 'Gorra Gerou', 'Negro');

INSERT INTO modelo (nombre) SELECT initcap(clave) FROM seed_gor ON CONFLICT DO NOTHING;

INSERT INTO producto (slug, nombre, modelo_id, material_id)
SELECT 'gorra-' || s.clave, s.nombre, m.id, t.id
FROM seed_gor s JOIN modelo m ON m.nombre = initcap(s.clave) JOIN material t ON t.nombre = 'Tela por confirmar'
ON CONFLICT DO NOTHING;

INSERT INTO producto_color (producto_id, color_id)
SELECT p.id, c.id FROM seed_gor s
JOIN producto p ON p.slug = 'gorra-' || s.clave
JOIN color c ON c.nombre IN ('Azul', 'Naranja', 'Amarillo', 'Verde', 'Rojo', 'Negro', 'Original') AND c.nombre <> s.sin
ON CONFLICT DO NOTHING;

INSERT INTO producto_talla (producto_id, talla_id)
SELECT p.id, t.id FROM seed_gor s JOIN producto p ON p.slug = 'gorra-' || s.clave JOIN talla t ON TRUE
ON CONFLICT DO NOTHING;

INSERT INTO imagen (url, por_defecto, producto_id, color_id)
SELECT '/gorras/' || s.clave || '.jpg', true, p.id, c.id FROM seed_gor s
JOIN producto p ON p.slug = 'gorra-' || s.clave
JOIN color c ON c.nombre = 'Original'
ON CONFLICT DO NOTHING;

INSERT INTO imagen (url, por_defecto, producto_id, color_id)
SELECT '/gorras-recorte/' || s.clave || '.webp', false, p.id, c.id FROM seed_gor s
JOIN producto p ON p.slug = 'gorra-' || s.clave
JOIN color c ON c.nombre = 'Original'
ON CONFLICT DO NOTHING;

DROP TABLE seed_gor;
