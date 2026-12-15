'use client';

import Link from 'next/link';
import { useVipCatalog } from '@/lib/vip';
import VipGate from '@/components/VipGate';
import ProductGallery from '@/components/ProductGallery';
import ProductActions from '@/components/ProductActions';

export default function VipProduct({ slug }: { slug: string }) {
  const { state, enter } = useVipCatalog();

  if (state.status === 'loading') return <main className="dark min-h-screen bg-brand-950" />;
  if (state.status === 'locked') return <VipGate error={state.error} onEnter={enter} />;

  const product = state.products.find((p) => p.slug === slug);
  const images = product ? Array.from(new Set([product.image, ...product.images])).filter(Boolean) : [];

  return (
    <main className="dark min-h-screen bg-brand-950 px-6 py-12 text-ink sm:px-10 lg:px-16">
      <div className="mx-auto max-w-6xl">
        <Link href="/vip" className="text-sm text-[#d4af37] hover:underline">
          ← Volver a la zona VIP
        </Link>

        {!product ? (
          <p className="mt-10 text-lg text-ink/70">Esta gorra ya no está disponible.</p>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-12 lg:grid-cols-2">
            {images.length > 0 ? <ProductGallery images={images} productName={product.name} /> : <div />}
            <div className="space-y-8">
              <div>
                <h1 className="text-4xl font-black tracking-tight text-ink sm:text-5xl">{product.name}</h1>
                <p className="mt-4 text-3xl font-bold text-[#d4af37]">{product.price}</p>
              </div>
              {product.description && <p className="text-lg text-ink/70">{product.description}</p>}
              {product.reserved && (
                <p className="rounded-2xl border border-[#d4af37]/30 p-4 text-ink/80">
                  Esta gorra ya está separada. Escríbenos por WhatsApp si quieres saber cuándo se libera.
                </p>
              )}
              <ProductActions product={product} />
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
