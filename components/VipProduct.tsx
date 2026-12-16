'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useVipCatalog } from '@/lib/vip';
import VipGate from '@/components/VipGate';
import VipMinimum from '@/components/VipMinimum';
import ProductGallery from '@/components/ProductGallery';
import ProductActions from '@/components/ProductActions';
import type { DBProduct } from '@/lib/api';
import { slugify } from '@/lib/utils';

const MAX_SIMILAR = 6;
const FILLER_WORDS = new Set(['con', 'de', 'del', 'la', 'el', 'y', 'en', 'color', 'gorra', 'vip']);

function keywords(product: DBProduct): string[] {
  return slugify(`${product.name} ${product.tag}`).split('-').filter((w) => w && !FILLER_WORDS.has(w));
}

// Solo gorras disponibles, primero las que comparten más palabras en nombre y tag.
function similarProducts(product: DBProduct, all: DBProduct[]): DBProduct[] {
  const own = new Set(keywords(product));
  const score = (p: DBProduct) => new Set(keywords(p).filter((w) => own.has(w))).size;
  return all
    .filter((p) => p.id !== product.id && !p.reserved && p.stock > 0)
    .sort((a, b) => score(b) - score(a))
    .slice(0, MAX_SIMILAR);
}

export default function VipProduct({ slug }: { slug: string }) {
  const { state, enter } = useVipCatalog();

  if (state.status === 'loading') return <main className="dark min-h-screen bg-brand-950" />;
  if (state.status === 'locked') return <VipGate error={state.error} onEnter={enter} />;

  const product = state.products.find((p) => p.slug === slug);
  const similar = product ? similarProducts(product, state.products) : [];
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
            {images.length > 0 ? <ProductGallery key={product.id} images={images} productName={product.name} /> : <div />}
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
              <ProductActions key={product.id} product={product} />
              <VipMinimum />
              {similar.length > 0 && (
                <section className="border-t border-[#d4af37]/30 pt-8">
                  <h2 className="text-xl font-semibold text-ink">También te pueden gustar</h2>
                  <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
                    {similar.map((p) => (
                      <Link
                        key={p.id}
                        href={`/vip/${p.slug}`}
                        className="group overflow-hidden rounded-2xl border border-[#d4af37]/25 bg-brand-900 transition hover:border-[#d4af37]"
                      >
                        <div className="relative aspect-square overflow-hidden bg-brand-800">
                          {p.image && (
                            <Image
                              src={p.image}
                              alt=""
                              fill
                              className="object-cover transition duration-500 group-hover:scale-105"
                              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 17vw"
                            />
                          )}
                        </div>
                        <div className="p-3">
                          <h3 className="line-clamp-2 text-sm font-semibold text-ink">{p.name}</h3>
                          <p className="mt-1 text-sm font-bold text-[#d4af37]">{p.price}</p>
                        </div>
                      </Link>
                    ))}
                  </div>
                </section>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
