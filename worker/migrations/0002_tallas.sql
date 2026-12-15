-- Tallas por producto y talla en cada pedido. Ejecutar UNA sola vez, después de 0001_vip.sql:
--   npx wrangler d1 execute peru-moda-catalog --remote --file=migrations/0002_tallas.sql
-- sizes = [] significa talla única, que es el valor inicial de todas las gorras.
ALTER TABLE products ADD COLUMN sizes TEXT NOT NULL DEFAULT '[]';
ALTER TABLE order_items ADD COLUMN size TEXT NOT NULL DEFAULT '';
