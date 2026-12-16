-- Código de barras por gorra. Ejecutar UNA sola vez, después de 0002_tallas.sql:
--   npx wrangler d1 execute peru-moda-catalog --remote --file=migrations/0003_codigo_barras.sql
ALTER TABLE products ADD COLUMN barcode TEXT NOT NULL DEFAULT '';
UPDATE products SET barcode = CAST(10000000 + rowid AS TEXT);
CREATE UNIQUE INDEX IF NOT EXISTS idx_products_barcode ON products (barcode) WHERE barcode != '';
