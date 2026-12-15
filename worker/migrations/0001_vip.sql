-- Zona VIP. Ejecutar UNA sola vez, antes de desplegar el worker (desde la carpeta worker):
--   npx wrangler d1 execute peru-moda-catalog --remote --file=migrations/0001_vip.sql
ALTER TABLE products ADD COLUMN vip INTEGER NOT NULL DEFAULT 0;
ALTER TABLE products ADD COLUMN reserved_for TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN vip_client_id TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN vip_client_name TEXT NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS vip_clients (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  code TEXT NOT NULL UNIQUE,
  activo INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);
