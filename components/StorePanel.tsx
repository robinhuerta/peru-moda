'use client';

import { useRef, useState } from 'react';
import { api, type DBProduct, type PaymentMethod } from '@/lib/api';
import { formatPrice, parsePrice } from '@/lib/utils';

type Mode = 'sale' | 'receive';
type Line = { productId: string; quantity: number };

const PAYMENTS: [PaymentMethod, string][] = [
  ['cash', 'Efectivo'],
  ['yape', 'Yape'],
  ['plin', 'Plin'],
  ['transfer', 'Transferencia'],
];

type StorePanelProps = { products: DBProduct[]; password: string; onChanged: () => Promise<void> };

export default function StorePanel({ products, password, onChanged }: StorePanelProps) {
  const [mode, setMode] = useState<Mode>('sale');
  const [lines, setLines] = useState<Record<Mode, Line[]>>({ sale: [], receive: [] });
  const [query, setQuery] = useState('');
  const [payment, setPayment] = useState<PaymentMethod>('cash');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const byId = new Map(products.map((p) => [p.id, p]));
  const current = lines[mode].flatMap((l) => {
    const product = byId.get(l.productId);
    return product ? [{ ...l, product }] : [];
  });
  const units = current.reduce((sum, l) => sum + l.quantity, 0);
  const total = current.reduce((sum, l) => sum + parsePrice(l.product.price) * l.quantity, 0);
  const overStock = mode === 'sale' && current.some((l) => l.quantity > l.product.stock);
  const withoutPrice = mode === 'sale' && current.some((l) => parsePrice(l.product.price) <= 0);

  const search = query.trim().toLowerCase();
  const matches = search ? products.filter((p) => p.name.toLowerCase().includes(search)).slice(0, 6) : [];

  const updateLines = (change: (current: Line[]) => Line[]) => setLines((all) => ({ ...all, [mode]: change(all[mode]) }));

  const add = (product: DBProduct) => {
    updateLines((list) =>
      list.some((l) => l.productId === product.id)
        ? list.map((l) => (l.productId === product.id ? { ...l, quantity: l.quantity + 1 } : l))
        : [{ productId: product.id, quantity: 1 }, ...list]
    );
    setQuery('');
    setMessage(null);
    inputRef.current?.focus();
  };

  const setQuantity = (productId: string, quantity: number) =>
    updateLines((list) =>
      quantity > 0 ? list.map((l) => (l.productId === productId ? { ...l, quantity } : l)) : list.filter((l) => l.productId !== productId)
    );

  // La lectora escribe el código y presiona Enter.
  const submitCode = (e: React.FormEvent) => {
    e.preventDefault();
    const code = query.trim();
    if (!code) return;
    const product = products.find((p) => p.barcode === code) ?? (matches.length === 1 ? matches[0] : undefined);
    if (product) {
      add(product);
    } else if (matches.length === 0) {
      setMessage({ ok: false, text: `No hay ninguna gorra con el código "${code}".` });
      setQuery('');
    }
  };

  const finish = async () => {
    const items = current.map((l) => ({ productId: l.product.id, quantity: l.quantity }));
    setBusy(true);
    setMessage(null);
    try {
      if (mode === 'sale') {
        const result = await api.storeSale(items, payment, password);
        if (!result.ok) {
          setMessage({
            ok: false,
            text: `No alcanza el stock de: ${result.unavailable.map((u) => `${u.name || 'una gorra'} (quedan ${u.stock})`).join(', ')}.`,
          });
          await onChanged();
          return;
        }
        setMessage({ ok: true, text: `Venta registrada: ${formatPrice(result.total)}.` });
      } else {
        await api.receiveStock(items, password);
        setMessage({ ok: true, text: `Se sumaron ${units} ${units === 1 ? 'gorra' : 'gorras'} al stock.` });
      }
      updateLines(() => []);
      await onChanged();
    } catch {
      setMessage({ ok: false, text: 'No hubo respuesta del servidor. Antes de repetir, revisa en Pedidos o en el stock si ya se registró.' });
    } finally {
      setBusy(false);
      inputRef.current?.focus();
    }
  };

  const changeMode = (next: Mode) => {
    setMode(next);
    setMessage(null);
    inputRef.current?.focus();
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-6 py-10">
      <div className="flex flex-wrap gap-3">
        {([['sale', 'Vender'], ['receive', 'Recibir mercadería']] as [Mode, string][]).map(([value, label]) => (
          <button
            key={value}
            onClick={() => changeMode(value)}
            aria-pressed={mode === value}
            className={`rounded-full border px-5 py-2.5 text-sm font-semibold transition ${
              mode === value ? 'border-[#d12a18] bg-[#d12a18] text-white' : 'border-white/20 text-slate-300 hover:border-white/40'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <form onSubmit={submitCode} className="relative">
        <label htmlFor="scan" className="admin-label">Escanea la gorra o busca por nombre</label>
        <input
          id="scan"
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoFocus
          autoComplete="off"
          className="admin-input text-lg"
          placeholder="Código de barras o nombre"
        />
        {matches.length > 0 && (
          <div className="absolute inset-x-0 top-full z-10 mt-2 overflow-hidden rounded-2xl border border-white/15 bg-brand-800">
            {matches.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => add(p)}
                className="flex w-full justify-between gap-4 px-4 py-3 text-left text-sm text-white transition hover:bg-white/10"
              >
                <span>{p.name}</span>
                <span className="flex-shrink-0 text-slate-400">Stock: {p.stock}</span>
              </button>
            ))}
          </div>
        )}
      </form>

      {message && (
        <p role="status" className={`rounded-2xl p-4 text-sm font-semibold ${message.ok ? 'bg-green-500/15 text-green-400' : 'bg-red-500/15 text-red-400'}`}>
          {message.text}
        </p>
      )}

      {current.length === 0 ? (
        <p className="py-8 text-center text-slate-400">
          {mode === 'sale' ? 'Escanea la primera gorra para empezar la venta.' : 'Escanea las gorras que llegaron para sumarlas al stock.'}
        </p>
      ) : (
        <>
          <div className="space-y-2">
            {current.map(({ product, quantity }) => (
              <div key={product.id} className="flex flex-wrap items-center gap-4 rounded-2xl border border-white/10 bg-brand-900 px-4 py-3">
                <div className="min-w-[10rem] flex-1">
                  <p className="font-semibold text-white">{product.name}</p>
                  <p className="text-xs text-slate-400">
                    {product.price || 'Sin precio'} ·{' '}
                    <span className={mode === 'sale' && quantity > product.stock ? 'font-semibold text-red-400' : ''}>Stock: {product.stock}</span>
                    {product.reservedFor && <span className="text-[#d4af37]"> · Separado para {product.reservedFor}</span>}
                  </p>
                </div>
                <input
                  key={quantity}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  defaultValue={quantity}
                  onFocus={(e) => e.target.select()}
                  onKeyDown={(e) => e.key === 'Enter' && inputRef.current?.focus()}
                  onBlur={(e) => {
                    const value = parseInt(e.target.value, 10);
                    // Más de 5 dígitos es un código escaneado por error en esta casilla.
                    if (value > 0 && value < 100000) setQuantity(product.id, value);
                    else e.target.value = String(quantity);
                  }}
                  aria-label={`Cantidad de ${product.name}`}
                  className="w-20 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-center text-white"
                />
                {mode === 'sale' && <p className="w-24 text-right font-semibold text-white">{formatPrice(parsePrice(product.price) * quantity)}</p>}
                <button onClick={() => setQuantity(product.id, 0)} className="text-sm text-slate-400 transition hover:text-red-400">
                  Quitar
                </button>
              </div>
            ))}
          </div>

          <div className="space-y-5 rounded-2xl border border-white/10 bg-brand-900 p-5">
            {mode === 'sale' && (
              <div className="flex flex-wrap gap-2">
                {PAYMENTS.map(([value, label]) => (
                  <button
                    key={value}
                    onClick={() => setPayment(value)}
                    aria-pressed={payment === value}
                    className={`rounded-full border px-4 py-2 text-sm transition ${
                      payment === value ? 'border-white bg-white text-black' : 'border-white/20 text-slate-300 hover:border-white/40'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="text-3xl font-black text-white">
                {mode === 'sale' ? formatPrice(total) : `${units} ${units === 1 ? 'gorra' : 'gorras'}`}
                {mode === 'sale' && <span className="ml-3 text-sm font-normal text-slate-400">{units} {units === 1 ? 'gorra' : 'gorras'}</span>}
              </p>
              <button
                onClick={finish}
                disabled={busy || overStock || withoutPrice}
                className="rounded-full bg-[#d12a18] px-8 py-3 font-semibold text-white transition hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy ? 'Guardando...' : mode === 'sale' ? 'Cobrar' : 'Sumar al stock'}
              </button>
            </div>
            {overStock && <p className="text-sm text-red-400">Hay gorras con más cantidad que el stock. Corrige la cantidad o recibe la mercadería primero.</p>}
            {withoutPrice && <p className="text-sm text-red-400">Hay gorras sin precio. Ponles precio en Productos para poder cobrarlas.</p>}
          </div>
        </>
      )}
    </div>
  );
}
