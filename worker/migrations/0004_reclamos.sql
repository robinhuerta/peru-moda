-- Libro de Reclamaciones. Ejecutar UNA sola vez, después de 0003_codigo_barras.sql:
--   npx wrangler d1 execute peru-moda-catalog --remote --file=migrations/0004_reclamos.sql
CREATE TABLE IF NOT EXISTS claims (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  documento TEXT NOT NULL,
  numero_documento TEXT NOT NULL,
  domicilio TEXT NOT NULL,
  telefono TEXT NOT NULL,
  email TEXT NOT NULL,
  apoderado TEXT NOT NULL DEFAULT '',
  tipo_bien TEXT NOT NULL,
  monto TEXT NOT NULL DEFAULT '',
  descripcion_bien TEXT NOT NULL,
  tipo_reclamo TEXT NOT NULL,
  detalle TEXT NOT NULL,
  pedido TEXT NOT NULL,
  respuesta TEXT NOT NULL DEFAULT '',
  answered_at TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
