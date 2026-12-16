'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useCartStore } from '@/lib/cartStore';
import { parsePrice } from '@/lib/utils';
import type { Product } from '@/components/ProductCard';

export default function ProductActions({ product }: { product: Product }) {
  const router = useRouter();
  const addItem = useCartStore((state) => state.addItem);
  const sizes = product.sizes ?? [];
  const [size, setSize] = useState(sizes.length === 1 ? sizes[0] : '');
  const [quantity, setQuantity] = useState('1');
  const [message, setMessage] = useState('');
  const [added, setAdded] = useState(false);
  const unpriced = parsePrice(product.price) <= 0;
  const outOfStock = product.stock <= 0 || !!product.reserved || unpriced;

  const add = () => {
    if (sizes.length > 0 && !size) {
      setMessage('Elige tu talla para continuar.');
      return false;
    }
    const amount = product.vip ? parseInt(quantity, 10) || 0 : 1;
    if (amount < 1) {
      setMessage('Escribe cuántas gorras quieres.');
      return false;
    }
    if (!addItem(product, size, amount)) {
      setMessage(
        product.vip
          ? `Solo hay ${product.stock} disponibles de este modelo, contando las que ya tienes en el carrito.`
          : 'Ya tienes en el carrito todo el stock de esta gorra.'
      );
      return false;
    }
    setMessage('');
    return true;
  };

  const handleAddToCart = () => {
    if (!add()) return;
    setAdded(true);
    setTimeout(() => setAdded(false), 1500);
  };

  const handleBuyNow = () => {
    if (!add()) return;
    router.push('/carrito');
  };

  return (
    <>
      <div className="space-y-4">
        <h2 className="text-xl font-semibold text-ink">Talla</h2>
        {sizes.length === 0 && <p className="text-ink/70">Talla única</p>}
        <div className="flex flex-wrap gap-3">
          {sizes.map((s) => (
            <button
              key={s}
              onClick={() => {
                setSize(s);
                setMessage('');
              }}
              aria-pressed={size === s}
              className={`rounded-full border px-4 py-2 text-sm transition ${
                size === s
                  ? 'border-[#d12a18] bg-[#d12a18]/15 text-[#d12a18]'
                  : 'border-ink/20 text-ink hover:border-[#d12a18]'
              }`}
            >
              Talla {s}
            </button>
          ))}
        </div>
        {product.vip && !outOfStock && (
          <div>
            <label htmlFor="quantity" className="text-xl font-semibold text-ink">Cantidad</label>
            <div className="mt-3 flex items-center gap-4">
              <input
                id="quantity"
                type="number"
                inputMode="numeric"
                min={1}
                max={product.stock}
                value={quantity}
                onChange={(e) => {
                  setQuantity(e.target.value);
                  setMessage('');
                }}
                onFocus={(e) => e.target.select()}
                className="w-28 rounded-xl border border-ink/20 bg-brand-900 px-4 py-3 text-center text-lg text-ink focus:border-[#d4af37] focus:outline-none"
              />
              <span className="text-sm text-ink/70">{product.stock} disponibles</span>
            </div>
          </div>
        )}
        {message && <p role="alert" className="text-sm text-red-500">{message}</p>}
      </div>

      <div className="flex flex-col gap-4 pt-4 sm:flex-row">
        <button
          onClick={handleAddToCart}
          disabled={outOfStock}
          className="flex-1 rounded-full bg-white px-6 py-3 text-lg font-semibold text-black transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {product.reserved ? 'Separado' : product.stock <= 0 ? 'Agotado' : unpriced ? 'Precio por confirmar' : added ? '✓ Añadido' : 'Añadir al carrito'}
        </button>
        <button
          onClick={handleBuyNow}
          disabled={outOfStock}
          className="flex-1 rounded-full border border-[#d12a18] bg-[#d12a18] px-6 py-3 text-lg font-semibold text-white transition hover:border-red-600 hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Comprar ahora
        </button>
      </div>
    </>
  );
}
