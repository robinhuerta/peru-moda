'use client';

import { useEffect, useState } from 'react';
import { useCartStore } from '@/lib/cartStore';
import { VIP_MIN_QUANTITY, vipQuantity } from '@/lib/vip';

// Aviso del pedido mínimo VIP con lo que ya lleva el cliente en el carrito.
export default function VipMinimum() {
  const items = useCartStore((state) => state.items);
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  const quantity = mounted ? vipQuantity(items) : 0;
  const missing = VIP_MIN_QUANTITY - quantity;

  return (
    <div className="rounded-2xl border border-[#d4af37]/40 bg-brand-900 p-5">
      <p className="font-semibold text-ink">Por lanzamiento, pedido mínimo VIP: {VIP_MIN_QUANTITY} gorras. Puedes combinar modelos.</p>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-ink/10">
        <div
          className="h-full rounded-full bg-[#d4af37] transition-all"
          style={{ width: `${Math.min(100, (quantity / VIP_MIN_QUANTITY) * 100)}%` }}
        />
      </div>
      <p className="mt-2 text-sm text-ink/70" aria-live="polite">
        {missing > 0
          ? `Llevas ${quantity} en el carrito. Te ${missing === 1 ? 'falta 1' : `faltan ${missing}`}.`
          : `Llevas ${quantity} en el carrito. Ya puedes hacer tu pedido.`}
      </p>
    </div>
  );
}
