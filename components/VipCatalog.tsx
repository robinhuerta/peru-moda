'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useVipCatalog } from '@/lib/vip';
import VipGate from '@/components/VipGate';
import VipMinimum from '@/components/VipMinimum';

export default function VipCatalog() {
  const { state, enter, exit } = useVipCatalog();

  if (state.status === 'loading') return <main className="dark min-h-screen bg-brand-950" />;
  if (state.status === 'locked') return <VipGate error={state.error} onEnter={enter} />;

  return (
    <main className="dark min-h-screen bg-brand-950 px-6 py-16 text-ink sm:px-10 lg:px-16">
      <div className="mx-auto max-w-6xl">
        <div className="mb-12 flex flex-wrap items-end justify-between gap-4 border-b border-[#d4af37]/30 pb-8">
          <div>
            <h1 className="text-4xl font-black tracking-tight text-[#d4af37] sm:text-5xl">Zona VIP</h1>
            <p className="mt-3 text-lg text-ink/70">Hola, {state.clientName}. Esta selección es solo para clientes VIP.</p>
          </div>
          <button onClick={exit} className="text-sm text-ink/60 transition hover:text-ink">
            Salir de la zona VIP
          </button>
        </div>

        {state.products.length === 0 ? (
          <p className="text-ink/60">Estamos preparando la próxima colección. Vuelve pronto.</p>
        ) : (
          <>
          <div className="mb-8">
            <VipMinimum />
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {state.products.map((product) => {
              const label = product.reserved ? 'Separado' : product.stock <= 0 ? 'Agotado' : null;
              return (
                <Link
                  key={product.id}
                  href={`/vip/${product.slug}`}
                  className="group overflow-hidden rounded-[32px] border border-[#d4af37]/25 bg-brand-900 transition hover:border-[#d4af37]"
                >
                  <div className="relative aspect-square overflow-hidden bg-brand-800">
                    {product.image && (
                      <Image
                        src={product.image}
                        alt={product.name}
                        fill
                        className={`object-cover transition duration-500 group-hover:scale-105 ${label ? 'opacity-50' : ''}`}
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                      />
                    )}
                    {label && (
                      <span className="absolute left-4 top-4 rounded-full bg-black/80 px-4 py-2 text-sm font-semibold text-[#d4af37]">
                        {label}
                      </span>
                    )}
                  </div>
                  <div className="p-5">
                    <h2 className="text-lg font-semibold text-ink">{product.name}</h2>
                    <p className="mt-2 text-lg font-bold text-[#d4af37]">{product.price}</p>
                  </div>
                </Link>
              );
            })}
          </div>
          </>
        )}
      </div>
    </main>
  );
}
