-- Usuario de la base para el servidor, con lo mínimo: leer, y escribir solo clientes y pedidos. No puede crear, cambiar ni
-- borrar tablas, ni tocar productos o precios. El dueño queda para cambios de estructura y migraciones.
-- 1) Crear el usuario con su contraseña (no escribirla aquí): CREATE ROLE uni_app LOGIN PASSWORD '...' NOSUPERUSER NOCREATEDB NOCREATEROLE;
-- 2) Correr este archivo como dueño. Se puede repetir.
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO uni_app;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM uni_app;
GRANT SELECT ON cliente, pedido, producto, producto_color, producto_talla, imagen, color, talla, material, modelo TO uni_app;
GRANT INSERT, UPDATE ON cliente, pedido TO uni_app;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO uni_app;
