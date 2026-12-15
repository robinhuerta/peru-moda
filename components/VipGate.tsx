'use client';

import { useState } from 'react';
import { company } from '@/lib/company';

const REQUEST_URL = `https://wa.me/51${company.whatsapp}?text=${encodeURIComponent('Hola, quiero acceso a la zona VIP de Perú & Moda.')}`;

export default function VipGate({ error, onEnter }: { error?: string; onEnter: (code: string) => Promise<void> }) {
  const [code, setCode] = useState('');
  const [checking, setChecking] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    setChecking(true);
    await onEnter(code.trim());
    setChecking(false);
  };

  return (
    <main className="dark flex min-h-[80vh] items-center justify-center bg-brand-950 px-6 py-16 text-ink">
      <div className="w-full max-w-md text-center">
        <h1 className="text-5xl font-black tracking-tight text-[#d4af37]">Zona VIP</h1>
        <p className="mt-4 text-lg text-ink/70">
          Gorras exclusivas que no están en la tienda. Ingresa con tu código personal.
        </p>

        <form onSubmit={submit} className="mt-10 space-y-4">
          <label htmlFor="vip-code" className="sr-only">Código VIP</label>
          <input
            id="vip-code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="VIP-XXXX-XXXX"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            className="w-full rounded-xl border border-[#d4af37]/40 bg-brand-900 px-4 py-4 text-center text-lg uppercase tracking-widest text-ink placeholder:text-ink/30 focus:border-[#d4af37] focus:outline-none"
          />
          {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
          <button
            type="submit"
            disabled={checking || !code.trim()}
            className="w-full rounded-full bg-[#d4af37] px-8 py-4 text-lg font-semibold text-black transition hover:bg-[#e3c255] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {checking ? 'Verificando...' : 'Entrar'}
          </button>
        </form>

        <p className="mt-8 text-sm text-ink/60">
          ¿Aún no tienes código?{' '}
          <a href={REQUEST_URL} target="_blank" rel="noopener noreferrer" className="text-[#d4af37] underline underline-offset-4">
            Pídelo por WhatsApp
          </a>
        </p>
      </div>
    </main>
  );
}
