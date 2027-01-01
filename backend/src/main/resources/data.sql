-- Datos de ejemplo: las 17 playeras polo, las 4 camisas Oxford, las 4 prendas de equipo alimenticio las 3 gorras, las 15 chamarras y chalecos y las 14 de equipo de trabajo del catálogo del frontend (src/app/data/).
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
CREATE TEMP TABLE IF NOT EXISTS seed_polo (clave varchar(50), tela varchar(50), sin varchar(50));
DELETE FROM seed_polo;
INSERT INTO seed_polo VALUES
  ('Trimen', 'Dry fit', 'Rojo'), ('Versa', 'Dry fit', 'Azul'),
  ('Clintec', 'Pique', 'Azul'), ('Subem', 'Pique', 'Negro'),
  ('Activ', 'Pique', 'Negro'), ('Just', 'Pique', ''),
  ('Mariner', 'Pique', 'Negro'), ('Uros', 'Pique', 'Negro'),
  ('Olimpia', 'Pique', 'Negro'), ('Comand', 'Pique', 'Negro'),
  ('Dualp', 'Pique', ''), ('Rectum', 'Pique', 'Negro'),
  ('Jobs', 'Pique', ''), ('Storm', 'Pique', ''),
  ('Ardey', 'Pique', 'Rojo'), ('Payis', 'Pique', 'Negro'),
  ('Stuk', 'Pique', 'Negro');

INSERT INTO modelo (nombre) SELECT clave FROM seed_polo ON CONFLICT DO NOTHING;

INSERT INTO producto (slug, nombre, modelo_id, material_id)
SELECT 'polo-' || lower(s.clave), ' ' || s.clave, m.id, t.id
FROM seed_polo s JOIN modelo m ON m.nombre = s.clave JOIN material t ON t.nombre = s.tela
ON CONFLICT DO NOTHING;

INSERT INTO producto_color (producto_id, color_id)
SELECT p.id, c.id FROM seed_polo s
JOIN producto p ON p.slug = 'polo-' || lower(s.clave)
JOIN color c ON c.nombre IN ('Azul', 'Naranja', 'Amarillo', 'Verde', 'Rojo', 'Negro', 'Original') AND c.nombre <> s.sin
ON CONFLICT DO NOTHING;

-- Todas las prendas del catálogo traen las dos listas: hombre (28 a 48) y mujer (XCH a XXXG).
INSERT INTO producto_talla (producto_id, talla_id)
SELECT p.id, t.id FROM seed_polo s
JOIN producto p ON p.slug = 'polo-' || lower(s.clave)
JOIN talla t ON TRUE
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

-- Gorras (página 77 del catálogo: Moun, Albein y Gerou). No llevan talla. Sin precio ("por cotizar").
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

-- Bases creadas antes: se quitan las tallas de las gorras y la talla del pedido deja de ser obligatoria.
DELETE FROM producto_talla WHERE producto_id IN (SELECT id FROM producto WHERE slug LIKE 'gorra-%');
ALTER TABLE pedido ALTER COLUMN talla_id DROP NOT NULL;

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

-- Chamarras y chalecos (Sección 4, páginas 21 a 35) y equipo de trabajo (Sección 2, páginas 40 a 52 y 72). Unisex, sin precio
-- ("por cotizar"). foto = carpeta/clave en public/. sin = colores que no se ofrecen, separados por comas: el de fábrica y los
-- que el catálogo no trae. «Sin modelo»: el catálogo no les da nombre.
INSERT INTO material (nombre) VALUES ('Mezclilla') ON CONFLICT DO NOTHING;
CREATE TEMP TABLE IF NOT EXISTS seed_nuevas (slug varchar(50), nombre varchar(80), modelo varchar(50), tela varchar(50), foto varchar(80), sin varchar(80));
DELETE FROM seed_nuevas;
INSERT INTO seed_nuevas VALUES
  ('chamarra-onefort', 'Chamarra Onefort', 'Onefort', 'Poliester-algodon', 'chamarras/onefort', 'Negro'),
  ('chamarra-dimens', 'Chamarra Dimens', 'Dimens', 'Poliester-algodon', 'chamarras/dimens', 'Negro'),
  ('chamarra-transpo', 'Chamarra Transpo', 'Transpo', 'Tela por confirmar', 'chamarras/transpo', 'Negro'),
  ('chamarra-paris', 'Chamarra Paris', 'Paris', 'Poliester-algodon', 'chamarras/paris', ''),
  ('chamarra-fresh', 'Chamarra Fresh', 'Fresh', 'Tela por confirmar', 'chamarras/fresh', ''),
  ('chamarra-coold', 'Chamarra Coold', 'Coold', 'Poliester-algodon', 'chamarras/coold', 'Negro'),
  ('chamarra-dompay', 'Chamarra Dompay', 'Dompay', 'Tela por confirmar', 'chamarras/dompay', 'Negro'),
  ('chamarra-impala', 'Chamarra Impala', 'Impala', 'Poliester-algodon', 'chamarras/impala', ''),
  ('chamarra-summer', 'Chamarra Summer', 'Summer', 'Poliester-algodon', 'chamarras/summer', 'Negro'),
  ('chamarra-onix', 'Chamarra Onix', 'Onix', 'Poliester-algodon', 'chamarras/onix', 'Negro'),
  ('chamarra-naski', 'Chamarra Naski', 'Naski', 'Poliester-algodon', 'chamarras/naski', 'Rojo'),
  ('chamarra-freener', 'Chamarra Freener', 'Freener', 'Tela por confirmar', 'chamarras/freener', 'Negro'),
  ('chaleco-capity', 'Chaleco Capity', 'Capity', 'Poliester-algodon', 'chamarras/capity', 'Negro'),
  ('chaleco-mesum', 'Chaleco Mesum', 'Mesum', 'Poliester-algodon', 'chamarras/mesum', 'Negro'),
  ('chaleco-minet', 'Chaleco Minet', 'Minet', 'Gabardina', 'chamarras/minet', 'Negro'),
  ('overol-fersa', 'Overol Completo Fersa', 'Fersa', 'Poliester-algodon', 'trabajo/fersa', 'Negro'),
  ('overol-reicer', 'Overol Completo Reicer', 'Reicer', 'Poliester-algodon', 'trabajo/reicer', 'Negro'),
  ('camisola-hoont', 'Camisola Industrial Hoont', 'Hoont', 'Tela por confirmar', 'trabajo/hoont', 'Negro'),
  ('camisola-vigi', 'Camisola para Seguridad Vigi', 'Vigi', 'Poliester-algodon', 'trabajo/vigi', ''),
  ('bata-estradir', 'Bata Industrial Estradir', 'Estradir', 'Poliester-algodon', 'trabajo/estradir', 'Azul'),
  ('camisola-fogel', 'Camisola Industrial Fogel', 'Fogel', 'Tela por confirmar', 'trabajo/fogel', 'Azul'),
  ('bata-goodin', 'Bata de Laboratorio Goodin', 'Goodin', 'Tela por confirmar', 'trabajo/goodin', ''),
  ('bata-oster', 'Bata Industrial Oster', 'Oster', 'Poliester-algodon', 'trabajo/oster', 'Azul,Negro'),
  ('chaleco-seguridad-lima', 'Chaleco de Seguridad Lima', 'Sin modelo', 'Tela por confirmar', 'trabajo/seguridad-lima', 'Azul,Amarillo,Verde,Rojo,Negro'),
  ('chaleco-seguridad-marino', 'Chaleco de Seguridad Marino', 'Sin modelo', 'Tela por confirmar', 'trabajo/seguridad-marino', 'Azul,Amarillo,Rojo,Negro'),
  ('bata-cargo', 'Bata con Bolsa de Cargo', 'Sin modelo', 'Tela por confirmar', 'trabajo/cargo', 'Negro'),
  ('pantalon-mezclilla', 'Pantalón Recto de Mezclilla', 'Sin modelo', 'Mezclilla', 'trabajo/mezclilla', 'Naranja,Amarillo,Verde,Rojo'),
  ('pantalon-recto-cargo', 'Pantalón Recto con Bolsa de Cargo', 'Sin modelo', 'Tela por confirmar', 'trabajo/recto-cargo', 'Negro'),
  ('filipina-odevalo', 'Filipina Odevalo', 'Odevalo', 'Poliester-algodon', 'trabajo/odevalo', 'Negro');

INSERT INTO modelo (nombre) SELECT DISTINCT modelo FROM seed_nuevas ON CONFLICT DO NOTHING;

INSERT INTO producto (slug, nombre, modelo_id, material_id)
SELECT s.slug, s.nombre, m.id, t.id
FROM seed_nuevas s JOIN modelo m ON m.nombre = s.modelo JOIN material t ON t.nombre = s.tela
ON CONFLICT DO NOTHING;

INSERT INTO producto_color (producto_id, color_id)
SELECT p.id, c.id FROM seed_nuevas s
JOIN producto p ON p.slug = s.slug
JOIN color c ON c.nombre IN ('Azul', 'Naranja', 'Amarillo', 'Verde', 'Rojo', 'Negro', 'Original') AND c.nombre <> ALL (string_to_array(s.sin, ','))
ON CONFLICT DO NOTHING;

INSERT INTO producto_talla (producto_id, talla_id)
SELECT p.id, t.id FROM seed_nuevas s JOIN producto p ON p.slug = s.slug JOIN talla t ON TRUE
ON CONFLICT DO NOTHING;

INSERT INTO imagen (url, por_defecto, producto_id, color_id)
SELECT '/' || s.foto || '.jpg', true, p.id, c.id FROM seed_nuevas s
JOIN producto p ON p.slug = s.slug
JOIN color c ON c.nombre = 'Original'
ON CONFLICT DO NOTHING;

INSERT INTO imagen (url, por_defecto, producto_id, color_id)
SELECT '/' || replace(s.foto, '/', '-recorte/') || '.webp', false, p.id, c.id FROM seed_nuevas s
JOIN producto p ON p.slug = s.slug
JOIN color c ON c.nombre = 'Original'
ON CONFLICT DO NOTHING;

DROP TABLE seed_nuevas;
