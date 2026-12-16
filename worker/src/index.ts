export interface Env {
  DB: D1Database;
  IMAGES: R2Bucket;
  ADMIN_PASSWORD: string;
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type,X-Admin-Password,X-VIP-Code',
};

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
  });
}

function requireAuth(req: Request, env: Env): Response | null {
  if (req.headers.get('X-Admin-Password') !== env.ADMIN_PASSWORD) {
    return json({ error: 'unauthorized' }, 401);
  }
  return null;
}

const PRODUCT_COLUMNS = [
  'name', 'slug', 'price', 'tag', 'image', 'images', 'description',
  'vendor_slug', 'stock', 'needs_restock', 'activo', 'orden', 'vip', 'reserved_for', 'sizes', 'barcode',
];

const VENDOR_COLUMNS = [
  'name', 'slug', 'description', 'logo', 'cover', 'cover_banner', 'rating', 'sales', 'activo', 'orden',
];

const VIP_CLIENT_COLUMNS = ['name', 'phone', 'activo'];

const JSON_FIELDS = new Set(['images', 'sizes']);
const NUMBER_FIELDS = new Set(['stock', 'orden', 'rating', 'sales']);
const BOOLEAN_FIELDS = new Set(['activo', 'needs_restock', 'vip']);

function rowOut(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...row };
  for (const f of JSON_FIELDS) {
    if (typeof out[f] === 'string') {
      try { out[f] = JSON.parse(out[f] as string); } catch { out[f] = []; }
    }
  }
  for (const f of BOOLEAN_FIELDS) {
    if (f in out) out[f] = !!out[f];
  }
  return out;
}

function fieldIn(key: string, value: unknown): unknown {
  if (JSON_FIELDS.has(key)) return JSON.stringify(value ?? []);
  if (BOOLEAN_FIELDS.has(key)) return value ? 1 : 0;
  if (NUMBER_FIELDS.has(key)) return Number(value) || 0;
  return value ?? '';
}

function slugify(value: string): string {
  const accents: Record<string, string> = { á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u', ñ: 'n', ü: 'u' };
  return value
    .toLowerCase()
    .split('')
    .map((c) => accents[c] ?? c)
    .join('')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

async function listRows(env: Env, table: string, activeOnly: boolean) {
  const q = activeOnly
    ? `SELECT * FROM ${table} WHERE activo = 1 ORDER BY orden, created_at`
    : `SELECT * FROM ${table} ORDER BY orden, created_at`;
  const { results } = await env.DB.prepare(q).all();
  return results.map(rowOut);
}

// Lo que ve un cliente: si está separado o no, pero nunca para quién.
function publicProduct(row: Record<string, unknown>): Record<string, unknown> {
  const { reserved_for, barcode, ...rest } = rowOut(row);
  return { ...rest, reserved: !!reserved_for };
}

async function listActiveProducts(env: Env, vip: boolean) {
  const { results } = await env.DB.prepare(
    'SELECT * FROM products WHERE activo = 1 AND vip = ? ORDER BY orden, created_at'
  ).bind(vip ? 1 : 0).all();
  return results.map(publicProduct);
}

// Pedido mínimo en la zona VIP, sumando todos los modelos. 50 por lanzamiento; después será 100. Debe coincidir con lib/vip.ts.
const VIP_MIN_QUANTITY = 50;

type VipClient = { id: string; name: string };

// Sin letras ni números que se confunden (I, O, 0, 1). Son 32 símbolos, así el módulo no tiene sesgo.
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateVipCode(): string {
  const chars = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => CODE_ALPHABET[b % 32]).join('');
  return `VIP-${chars.slice(0, 4)}-${chars.slice(4)}`;
}

// Acepta el código en minúsculas, con espacios, sin guiones o sin el prefijo VIP.
function normalizeVipCode(value: string): string {
  const clean = value.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const chars = clean.length === 11 && clean.startsWith('VIP') ? clean.slice(3) : clean;
  return `VIP-${chars.slice(0, 4)}-${chars.slice(4)}`;
}

async function findVipClient(req: Request, env: Env): Promise<VipClient | null> {
  const code = req.headers.get('X-VIP-Code');
  if (!code) return null;
  return env.DB.prepare('SELECT id, name FROM vip_clients WHERE code = ? AND activo = 1')
    .bind(normalizeVipCode(code))
    .first<VipClient>();
}

async function handleVipCatalog(req: Request, env: Env): Promise<Response> {
  const client = await findVipClient(req, env);
  if (!client) return json({ error: 'invalid vip code' }, 401);
  return json({ client: { name: client.name }, products: await listActiveProducts(env, true) });
}

async function handleVipClients(req: Request, env: Env, id: string | undefined): Promise<Response | null> {
  if (req.method === 'GET' && !id) {
    const { results } = await env.DB.prepare('SELECT * FROM vip_clients ORDER BY created_at DESC').all();
    return json(results.map(rowOut));
  }
  if (req.method === 'POST' && !id) {
    const body = (await req.json()) as { name?: string; phone?: string };
    const name = String(body.name ?? '').trim();
    if (!name) return json({ error: 'missing name' }, 400);
    const client = {
      id: crypto.randomUUID(),
      name,
      phone: String(body.phone ?? '').trim(),
      code: generateVipCode(),
      activo: true,
      created_at: new Date().toISOString(),
    };
    await env.DB.prepare('INSERT INTO vip_clients (id, name, phone, code, activo, created_at) VALUES (?, ?, ?, ?, 1, ?)')
      .bind(client.id, client.name, client.phone, client.code, client.created_at)
      .run();
    return json(client, 201);
  }
  if (req.method === 'PATCH' && id) {
    await updateRow(req, env, 'vip_clients', VIP_CLIENT_COLUMNS, id);
    return json({ ok: true });
  }
  if (req.method === 'DELETE' && id) {
    await deleteRow(env, 'vip_clients', id);
    return json({ ok: true });
  }
  return null;
}

// 8 dígitos: corto para la etiqueta. Los códigos 1xxxxxxx son de las gorras creadas antes de esta función.
function generateBarcode(): string {
  return String(20000000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 80000000));
}

async function createRow(req: Request, env: Env, table: string, columns: string[]) {
  const body = (await req.json()) as Record<string, unknown>;
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const hasSlug = columns.includes('slug');
  const slug = hasSlug ? String(body.slug || slugify(String(body.name || ''))) || id : undefined;
  const cols = ['id', ...columns, 'created_at'];
  const values = [
    id,
    ...columns.map((c) => {
      if (c === 'slug' && slug !== undefined) return slug;
      if (c === 'barcode' && !body[c]) return generateBarcode();
      return fieldIn(c, body[c]);
    }),
    createdAt,
  ];
  const placeholders = cols.map(() => '?').join(',');
  await env.DB.prepare(`INSERT INTO ${table} (${cols.join(',')}) VALUES (${placeholders})`)
    .bind(...values)
    .run();
  return { id, slug, created_at: createdAt };
}

async function updateRow(req: Request, env: Env, table: string, columns: string[], id: string) {
  const body = (await req.json()) as Record<string, unknown>;
  const keys = columns.filter((c) => c in body && (c !== 'barcode' || body[c]));
  if (keys.length === 0) return;
  const setClause = keys.map((k) => `${k} = ?`).join(', ');
  const values = keys.map((k) => fieldIn(k, body[k]));
  await env.DB.prepare(`UPDATE ${table} SET ${setClause} WHERE id = ?`)
    .bind(...values, id)
    .run();
}

async function deleteRow(env: Env, table: string, id: string) {
  await env.DB.prepare(`DELETE FROM ${table} WHERE id = ?`).bind(id).run();
}

async function handleUpload(req: Request, env: Env): Promise<Response> {
  const form = await req.formData();
  const file = form.get('file');
  if (!(file instanceof File)) return json({ error: 'no file' }, 400);
  const ext = file.name.split('.').pop() || 'jpg';
  const key = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
  await env.IMAGES.put(key, await file.arrayBuffer(), {
    httpMetadata: { contentType: file.type },
  });
  const url = new URL(req.url);
  return json({ url: `${url.origin}/images/${key}` });
}

async function handleUploadProof(req: Request, env: Env): Promise<Response> {
  const form = await req.formData();
  const file = form.get('file');
  if (!(file instanceof File)) return json({ error: 'no file' }, 400);
  if (!file.type.startsWith('image/')) return json({ error: 'invalid file type' }, 400);
  if (file.size > 5 * 1024 * 1024) return json({ error: 'file too large' }, 400);
  const ext = file.name.split('.').pop() || 'jpg';
  const key = `proof-${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
  await env.IMAGES.put(key, await file.arrayBuffer(), {
    httpMetadata: { contentType: file.type },
  });
  const url = new URL(req.url);
  return json({ url: `${url.origin}/images/${key}` });
}

type OrderItemInput = { productId: string; quantity: number; size?: string };

// Igual que parsePrice en lib/utils.ts: toma el primer número, así "S/. 20" es 20 y no 0.20.
function parsePrice(price: string): number {
  return parseFloat(String(price).replace(/,/g, '').match(/\d+(\.\d+)?/)?.[0] ?? '') || 0;
}

// Una lista de tallas vacía significa talla única.
function orderItemSize(sizesJson: string, size: string | undefined): string {
  const sizes = JSON.parse(sizesJson || '[]') as string[];
  if (sizes.length === 0) return 'Talla única';
  return size && sizes.includes(size) ? size : 'Sin indicar';
}

type CreateOrderBody = {
  customer?: { name?: string; phone?: string; dni?: string };
  delivery?: {
    department?: string;
    province?: string;
    district?: string;
    address?: string;
    addressReference?: string;
    method?: string;
  };
  payment?: { method?: string; proofUrl?: string };
  notes?: string;
  items?: OrderItemInput[];
};

// inStore: venta registrada por el admin en la tienda física. Se entrega en el momento
// y no aplican el código ni el mínimo VIP.
async function handleCreateOrder(req: Request, env: Env, inStore = false): Promise<Response> {
  const body = (await req.json()) as CreateOrderBody;
  if (inStore) {
    body.customer = { ...body.customer, name: body.customer?.name || 'Venta en tienda' };
    body.delivery = { method: 'store' };
  }
  const items = (body.items || []).filter((i) => i && i.productId && i.quantity > 0);

  if (!body.customer?.name || (!inStore && !body.customer.phone)) return json({ error: 'missing customer data' }, 400);
  if (!body.delivery?.method || !body.payment?.method) return json({ error: 'missing delivery or payment method' }, 400);
  if (items.length === 0) return json({ error: 'empty order' }, 400);

  // La misma gorra puede venir en varias tallas: el stock se valida por el total.
  const quantities = new Map<string, number>();
  for (const item of items) {
    quantities.set(item.productId, (quantities.get(item.productId) ?? 0) + item.quantity);
  }

  const ids = [...quantities.keys()];
  const placeholders = ids.map(() => '?').join(',');
  const { results } = await env.DB.prepare(
    `SELECT id, name, price, stock, vip, reserved_for, sizes FROM products WHERE id IN (${placeholders})${inStore ? '' : ' AND activo = 1'}`
  ).bind(...ids).all();

  const products = new Map(
    (results as { id: string; name: string; price: string; stock: number; vip: number; reserved_for: string; sizes: string }[]).map((p) => [p.id, p])
  );

  const hasVipItems = !inStore && [...products.values()].some((p) => p.vip);
  const vipClient = hasVipItems ? await findVipClient(req, env) : null;
  if (hasVipItems && !vipClient) return json({ error: 'vip required' }, 403);

  const vipQuantity = [...quantities].reduce((sum, [id, quantity]) => (products.get(id)?.vip ? sum + quantity : sum), 0);
  if (hasVipItems && vipQuantity < VIP_MIN_QUANTITY) return json({ error: 'vip minimum', minimum: VIP_MIN_QUANTITY }, 422);

  const unpriced = [...products.values()].filter((p) => parsePrice(p.price) <= 0).map((p) => p.name);
  if (unpriced.length > 0) return json({ error: 'missing price', unpriced }, 422);

  const unavailable: { productId: string; name: string; stock: number }[] = [];
  for (const [productId, quantity] of quantities) {
    const product = products.get(productId);
    const reserved = !inStore && !!product?.reserved_for;
    if (!product || reserved || product.stock < quantity) {
      unavailable.push({
        productId,
        name: product?.name ?? 'Producto',
        stock: product && !reserved ? product.stock : 0,
      });
    }
  }
  if (unavailable.length > 0) return json({ error: 'insufficient stock', unavailable }, 409);

  const orderId = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const paymentMethod = String(body.payment.method);
  const status = inStore ? 'delivered' : paymentMethod === 'cash' ? 'pending_payment' : 'pending_confirmation';

  let subtotal = 0;
  const orderItemStatements = items.map((item) => {
    const product = products.get(item.productId)!;
    const price = parsePrice(product.price);
    const itemSubtotal = price * item.quantity;
    subtotal += itemSubtotal;
    return env.DB.prepare(
      'INSERT INTO order_items (id, order_id, product_id, product_name, size, price, quantity, subtotal) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    ).bind(crypto.randomUUID(), orderId, item.productId, product.name, orderItemSize(product.sizes, item.size), price, item.quantity, itemSubtotal);
  });

  const stockChanges = [...quantities];
  const stockStatements = stockChanges.map(([productId, quantity]) =>
    env.DB.prepare('UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?')
      .bind(quantity, productId, quantity)
  );

  const orderStatement = env.DB.prepare(
    `INSERT INTO orders (id, customer_name, phone, dni, department, province, district, address, address_reference, delivery_method, payment_method, payment_proof_url, notes, subtotal, total, status, vip_client_id, vip_client_name, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(
    orderId,
    body.customer.name,
    body.customer.phone ?? '',
    body.customer.dni ?? '',
    body.delivery.department ?? '',
    body.delivery.province ?? '',
    body.delivery.district ?? '',
    body.delivery.address ?? '',
    body.delivery.addressReference ?? '',
    body.delivery.method,
    paymentMethod,
    body.payment.proofUrl ?? '',
    body.notes ?? '',
    subtotal,
    subtotal,
    status,
    vipClient?.id ?? '',
    vipClient?.name ?? '',
    createdAt
  );

  const batchResults = await env.DB.batch([orderStatement, ...orderItemStatements, ...stockStatements]);
  const stockResults = batchResults.slice(1 + orderItemStatements.length);
  const failedIndex = stockResults.findIndex((r) => (r.meta?.changes ?? 0) === 0);

  if (failedIndex !== -1) {
    const restoreStatements = stockChanges
      .filter((_, i) => (stockResults[i].meta?.changes ?? 0) > 0)
      .map(([productId, quantity]) =>
        env.DB.prepare('UPDATE products SET stock = stock + ? WHERE id = ?').bind(quantity, productId)
      );
    const cancelStatement = env.DB.prepare("UPDATE orders SET status = 'cancelled' WHERE id = ?").bind(orderId);
    await env.DB.batch([...restoreStatements, cancelStatement]);
    return json({ error: 'insufficient stock', unavailable: [{ productId: stockChanges[failedIndex][0], name: '', stock: 0 }] }, 409);
  }

  return json({ id: orderId, status, total: subtotal }, 201);
}

async function handleReceiveStock(req: Request, env: Env): Promise<Response> {
  const body = (await req.json()) as { items?: OrderItemInput[] };
  const items = (body.items || []).filter((i) => i && i.productId && Number.isInteger(i.quantity) && i.quantity > 0);
  if (items.length === 0) return json({ error: 'empty list' }, 400);
  await env.DB.batch(
    items.map((i) => env.DB.prepare('UPDATE products SET stock = stock + ? WHERE id = ?').bind(i.quantity, i.productId))
  );
  return json({ ok: true });
}

const CLAIM_FIELDS = [
  'nombre', 'documento', 'numero_documento', 'domicilio', 'telefono', 'email', 'apoderado',
  'tipo_bien', 'monto', 'descripcion_bien', 'tipo_reclamo', 'detalle', 'pedido',
];
const CLAIM_OPTIONAL = new Set(['apoderado', 'monto']);

function claimCode(id: number, createdAt: string): string {
  return `RC-${createdAt.slice(0, 4)}-${String(id).padStart(5, '0')}`;
}

async function handleCreateClaim(req: Request, env: Env): Promise<Response> {
  const body = (await req.json()) as Record<string, unknown>;
  const values = CLAIM_FIELDS.map((f) => String(body[f] ?? '').trim());
  if (CLAIM_FIELDS.some((f, i) => !values[i] && !CLAIM_OPTIONAL.has(f))) return json({ error: 'missing data' }, 400);
  if (values.some((v) => v.length > 3000)) return json({ error: 'too long' }, 400);
  const createdAt = new Date().toISOString();
  const result = await env.DB.prepare(
    `INSERT INTO claims (${CLAIM_FIELDS.join(', ')}, created_at) VALUES (${CLAIM_FIELDS.map(() => '?').join(', ')}, ?)`
  ).bind(...values, createdAt).run();
  return json({ code: claimCode(result.meta.last_row_id, createdAt), created_at: createdAt }, 201);
}

async function handleListClaims(env: Env): Promise<Response> {
  const { results } = await env.DB.prepare("SELECT * FROM claims ORDER BY answered_at != '', created_at").all();
  return json((results as { id: number; created_at: string }[]).map((c) => ({ ...c, code: claimCode(c.id, c.created_at) })));
}

async function handleAnswerClaim(req: Request, env: Env, id: string): Promise<Response> {
  const body = (await req.json()) as { respuesta?: string };
  const respuesta = String(body.respuesta ?? '').trim();
  if (!respuesta) return json({ error: 'missing answer' }, 400);
  await env.DB.prepare('UPDATE claims SET respuesta = ?, answered_at = ? WHERE id = ?')
    .bind(respuesta, new Date().toISOString(), id)
    .run();
  return json({ ok: true });
}

// El día de caja es el de Perú (UTC-5), no el del servidor.
function peruToday(): string {
  return new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

async function handleListOrders(env: Env): Promise<Response> {
  const { results: orders } = await env.DB.prepare('SELECT * FROM orders ORDER BY created_at DESC').all();
  const { results: items } = await env.DB.prepare('SELECT * FROM order_items').all();
  const itemsByOrder = new Map<string, unknown[]>();
  for (const item of items as { order_id: string }[]) {
    const list = itemsByOrder.get(item.order_id) ?? [];
    list.push(item);
    itemsByOrder.set(item.order_id, list);
  }
  const out = (orders as { id: string }[]).map((o) => ({ ...o, items: itemsByOrder.get(o.id) ?? [] }));
  return json(out);
}

async function handleUpdateOrderStatus(req: Request, env: Env, id: string): Promise<Response> {
  const body = (await req.json()) as { status?: string };
  if (body.status !== 'confirmed' && body.status !== 'cancelled' && body.status !== 'delivered') {
    return json({ error: 'invalid status' }, 400);
  }

  const order = await env.DB.prepare('SELECT status FROM orders WHERE id = ?').bind(id).first<{ status: string }>();
  if (!order) return json({ error: 'not found' }, 404);

  if (body.status === 'cancelled' && order.status !== 'cancelled') {
    const { results: items } = await env.DB.prepare('SELECT product_id, quantity FROM order_items WHERE order_id = ?').bind(id).all();
    const restoreStatements = (items as { product_id: string; quantity: number }[]).map((item) =>
      env.DB.prepare('UPDATE products SET stock = stock + ? WHERE id = ?').bind(item.quantity, item.product_id)
    );
    const statusStatement = env.DB.prepare('UPDATE orders SET status = ? WHERE id = ?').bind(body.status, id);
    await env.DB.batch([...restoreStatements, statusStatement]);
  } else {
    await env.DB.prepare('UPDATE orders SET status = ? WHERE id = ?').bind(body.status, id).run();
  }

  return json({ ok: true });
}

async function handleCreateCashClosing(req: Request, env: Env): Promise<Response> {
  const body = (await req.json().catch(() => ({}))) as { date?: string };
  const date = body.date || peruToday();

  const existing = await env.DB.prepare('SELECT * FROM cash_closings WHERE date = ?').bind(date).first();
  if (existing) return json(rowOut(existing as Record<string, unknown>), 200);

  const summary = await env.DB.prepare(
    "SELECT COUNT(*) as total_orders, COALESCE(SUM(total), 0) as total_amount FROM orders WHERE date(created_at, '-5 hours') = ? AND status != 'cancelled'"
  ).bind(date).first<{ total_orders: number; total_amount: number }>();

  const topPayment = await env.DB.prepare(
    "SELECT payment_method FROM orders WHERE date(created_at, '-5 hours') = ? AND status != 'cancelled' GROUP BY payment_method ORDER BY COUNT(*) DESC LIMIT 1"
  ).bind(date).first<{ payment_method: string }>();

  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const closing = {
    id,
    date,
    total_orders: summary?.total_orders ?? 0,
    total_amount: summary?.total_amount ?? 0,
    top_payment_method: topPayment?.payment_method ?? '',
    created_at: createdAt,
  };

  await env.DB.prepare(
    'INSERT INTO cash_closings (id, date, total_orders, total_amount, top_payment_method, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).bind(closing.id, closing.date, closing.total_orders, closing.total_amount, closing.top_payment_method, closing.created_at).run();

  return json(closing, 201);
}

async function handleListCashClosings(env: Env): Promise<Response> {
  const { results } = await env.DB.prepare('SELECT * FROM cash_closings ORDER BY date DESC').all();
  return json(results);
}

async function handleImageGet(env: Env, key: string): Promise<Response> {
  const obj = await env.IMAGES.get(key);
  if (!obj) return new Response('Not found', { status: 404 });
  return new Response(obj.body, {
    headers: {
      'Content-Type': obj.httpMetadata?.contentType || 'application/octet-stream',
      'Cache-Control': 'public, max-age=31536000, immutable',
      ...CORS_HEADERS,
    },
  });
}

async function handleTable(req: Request, env: Env, table: string, columns: string[], id: string | undefined, url: URL): Promise<Response | null> {
  if (req.method === 'GET' && !id) {
    const activeOnly = url.searchParams.get('all') !== '1';
    if (!activeOnly) {
      const authErr = requireAuth(req, env);
      if (authErr) return authErr;
    }
    return json(await listRows(env, table, activeOnly));
  }

  if (req.method === 'POST' && !id) {
    const authErr = requireAuth(req, env);
    if (authErr) return authErr;
    return json(await createRow(req, env, table, columns), 201);
  }

  if (req.method === 'PATCH' && id) {
    const authErr = requireAuth(req, env);
    if (authErr) return authErr;
    await updateRow(req, env, table, columns, id);
    return json({ ok: true });
  }

  if (req.method === 'DELETE' && id) {
    const authErr = requireAuth(req, env);
    if (authErr) return authErr;
    await deleteRow(env, table, id);
    return json({ ok: true });
  }

  return null;
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS_HEADERS });

    const url = new URL(req.url);
    const parts = url.pathname.split('/').filter(Boolean);

    try {
      if (parts[0] === 'images' && parts[1]) {
        return handleImageGet(env, parts[1]);
      }

      if (parts[0] === 'api' && parts[1] === 'upload' && req.method === 'POST') {
        const authErr = requireAuth(req, env);
        if (authErr) return authErr;
        return await handleUpload(req, env);
      }

      if (parts[0] === 'api' && parts[1] === 'upload-proof' && req.method === 'POST') {
        return await handleUploadProof(req, env);
      }

      if (parts[0] === 'api' && parts[1] === 'orders') {
        if (req.method === 'POST' && !parts[2]) {
          return await handleCreateOrder(req, env);
        }
        if (req.method === 'GET' && !parts[2]) {
          const authErr = requireAuth(req, env);
          if (authErr) return authErr;
          return await handleListOrders(env);
        }
        if (req.method === 'PATCH' && parts[2]) {
          const authErr = requireAuth(req, env);
          if (authErr) return authErr;
          return await handleUpdateOrderStatus(req, env, parts[2]);
        }
      }

      if (parts[0] === 'api' && parts[1] === 'claims') {
        if (req.method === 'POST' && !parts[2]) return await handleCreateClaim(req, env);
        const authErr = requireAuth(req, env);
        if (authErr) return authErr;
        if (req.method === 'GET' && !parts[2]) return await handleListClaims(env);
        if (req.method === 'PATCH' && parts[2]) return await handleAnswerClaim(req, env, parts[2]);
      }

      if (parts[0] === 'api' && parts[1] === 'store' && req.method === 'POST') {
        const authErr = requireAuth(req, env);
        if (authErr) return authErr;
        if (parts[2] === 'sale') return await handleCreateOrder(req, env, true);
        if (parts[2] === 'receive') return await handleReceiveStock(req, env);
      }

      if (parts[0] === 'api' && parts[1] === 'cash-closings') {
        const authErr = requireAuth(req, env);
        if (authErr) return authErr;
        if (req.method === 'POST') return await handleCreateCashClosing(req, env);
        if (req.method === 'GET') return await handleListCashClosings(env);
      }

      if (parts[0] === 'api' && parts[1] === 'vip' && parts[2] === 'catalog' && req.method === 'GET') {
        return await handleVipCatalog(req, env);
      }

      if (parts[0] === 'api' && parts[1] === 'vip-clients') {
        const authErr = requireAuth(req, env);
        if (authErr) return authErr;
        const res = await handleVipClients(req, env, parts[2]);
        if (res) return res;
      }

      if (parts[0] === 'api' && parts[1] === 'products') {
        // El listado público nunca incluye productos VIP.
        if (req.method === 'GET' && !parts[2] && url.searchParams.get('all') !== '1') {
          return json(await listActiveProducts(env, false));
        }
        const res = await handleTable(req, env, 'products', PRODUCT_COLUMNS, parts[2], url);
        if (res) return res;
      }

      if (parts[0] === 'api' && parts[1] === 'vendors') {
        const res = await handleTable(req, env, 'vendors', VENDOR_COLUMNS, parts[2], url);
        if (res) return res;
      }

      return json({ error: 'not found' }, 404);
    } catch (err) {
      return json({ error: String(err) }, 500);
    }
  },
};
