'use client';

import { useRef, useState } from 'react';
import type { DBProduct } from '@/lib/api';
import { labelsDocument } from '@/lib/labels';

export default function LabelsPanel({ products }: { products: DBProduct[] }) {
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [showPrice, setShowPrice] = useState(true);
  const [filter, setFilter] = useState('');
  const frameRef = useRef<HTMLIFrameElement>(null);

  const printable = products.filter((p) => p.barcode);
  const visible = printable.filter((p) => p.name.toLowerCase().includes(filter.trim().toLowerCase()));
  const selected = printable
    .map((product) => ({ product, quantity: quantities[product.id] ?? 0 }))
    .filter((l) => l.quantity > 0);
  const total = selected.reduce((sum, l) => sum + l.quantity, 0);
  const sample = selected[0]?.product ?? printable[0];

  const print = () => {
    const frame = frameRef.current;
    if (!frame) return;
    frame.onload = () => frame.contentWindow?.print();
    frame.srcdoc = labelsDocument(selected, showPrice);
  };

  if (!sample) return <p className="px-6 py-10 text-center text-slate-400">Aún no hay gorras para etiquetar.</p>;

  return (
    <div className="mx-auto max-w-4xl px-6 py-10">
      <div className="mb-8 grid gap-6 rounded-2xl border border-white/10 bg-brand-900 p-5 sm:grid-cols-[auto_1fr] sm:items-center">
        <iframe
          title="Vista previa de la etiqueta"
          srcDoc={labelsDocument([{ product: sample, quantity: 1 }], showPrice)}
          scrolling="no"
          className="rounded-lg bg-white"
          style={{ width: '50mm', height: '25mm' }}
        />
        <div className="space-y-3">
          <label className="flex items-center gap-2 text-sm text-slate-300">
            <input type="checkbox" checked={showPrice} onChange={(e) => setShowPrice(e.target.checked)} />
            Mostrar el precio en la etiqueta
          </label>
          <p className="text-xs text-slate-400">
            Etiquetas de 50 × 25 mm. Al imprimir, elige tu impresora de etiquetas, sin márgenes y con escala 100%.
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              onClick={print}
              disabled={total === 0}
              className="rounded-full bg-[#d12a18] px-5 py-2.5 text-xs font-semibold uppercase tracking-widest text-white transition hover:bg-red-600 disabled:opacity-50"
            >
              {total === 0 ? 'Elige cuántas imprimir' : `Imprimir ${total} ${total === 1 ? 'etiqueta' : 'etiquetas'}`}
            </button>
            {total > 0 && (
              <button onClick={() => setQuantities({})} className="text-xs text-slate-400 transition hover:text-white">
                Limpiar
              </button>
            )}
          </div>
        </div>
      </div>

      <label htmlFor="label-filter" className="admin-label">Buscar gorra</label>
      <input id="label-filter" value={filter} onChange={(e) => setFilter(e.target.value)} className="admin-input mb-4" placeholder="Ej: ny boca" />

      <div className="space-y-2">
        {visible.map((p) => (
          <div key={p.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/10 bg-brand-900 px-4 py-3">
            <div className="min-w-[10rem] flex-1">
              <p className="font-semibold text-white">{p.name}</p>
              <p className="text-xs text-slate-400">
                <span className="font-mono">{p.barcode}</span> · Stock: {p.stock}
              </p>
            </div>
            <button
              onClick={() => setQuantities((q) => ({ ...q, [p.id]: p.stock }))}
              disabled={p.stock <= 0}
              className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-white/20 disabled:opacity-40"
            >
              Una por gorra
            </button>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              value={quantities[p.id] || ''}
              onChange={(e) => setQuantities((q) => ({ ...q, [p.id]: Math.max(0, parseInt(e.target.value, 10) || 0) }))}
              aria-label={`Etiquetas de ${p.name}`}
              placeholder="0"
              className="w-20 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-center text-white"
            />
          </div>
        ))}
      </div>

      <iframe ref={frameRef} title="Impresión de etiquetas" aria-hidden tabIndex={-1} className="pointer-events-none fixed -left-[9999px] h-px w-px" />
    </div>
  );
}
