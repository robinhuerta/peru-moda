'use client';

import { useCallback, useEffect, useState } from 'react';
import { api, type VipClient } from '@/lib/api';

function whatsappUrl(client: VipClient): string {
  const digits = client.phone.replace(/\D/g, '');
  const phone = digits.length === 9 ? `51${digits}` : digits;
  const text = `Hola ${client.name}, ya tienes acceso a la zona VIP de Perú & Moda.\n\nTu código personal: ${client.code}\nEntra aquí: ${window.location.origin}/vip\n\nEs solo para ti, por favor no lo compartas.`;
  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}

export default function VipClientsPanel({ password }: { password: string }) {
  const [clients, setClients] = useState<VipClient[] | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const run = useCallback(
    async (action?: () => Promise<unknown>) => {
      setBusy(true);
      setError('');
      try {
        await action?.();
        setClients(await api.listVipClients(password));
        return true;
      } catch {
        setError('No se pudo completar la acción. Intenta de nuevo.');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [password]
  );

  useEffect(() => {
    run();
  }, [run]);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (await run(() => api.createVipClient({ name, phone }, password))) {
      setName('');
      setPhone('');
    }
  };

  const remove = (client: VipClient) => {
    if (window.confirm(`¿Eliminar a ${client.name}? Su código dejará de funcionar para siempre.`)) {
      run(() => api.deleteVipClient(client.id, password));
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-6 py-10">
      <form
        onSubmit={create}
        className="mb-8 grid gap-4 rounded-2xl border border-[#d4af37]/30 bg-brand-900 p-5 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
      >
        <div>
          <label htmlFor="vip-name" className="admin-label">Nombre del cliente *</label>
          <input id="vip-name" value={name} onChange={(e) => setName(e.target.value)} className="admin-input" placeholder="Ej: María Torres" />
        </div>
        <div>
          <label htmlFor="vip-phone" className="admin-label">WhatsApp</label>
          <input id="vip-phone" value={phone} onChange={(e) => setPhone(e.target.value)} className="admin-input" placeholder="987 654 321" inputMode="tel" />
        </div>
        <button
          type="submit"
          disabled={busy || !name.trim()}
          className="rounded-full bg-[#d4af37] px-5 py-3 text-xs font-semibold uppercase tracking-widest text-black transition hover:bg-[#e3c255] disabled:opacity-50"
        >
          Crear código
        </button>
      </form>

      {error && <p role="alert" className="mb-4 text-sm text-red-400">{error}</p>}

      {!clients ? (
        !error && <p className="text-center text-slate-400">Cargando...</p>
      ) : clients.length === 0 ? (
        <p className="text-center text-slate-400">Aún no hay clientes VIP. Crea el primero arriba.</p>
      ) : (
        <div className="space-y-3">
          {clients.map((c) => (
            <div key={c.id} className="flex flex-wrap items-center gap-4 rounded-2xl border border-white/10 bg-brand-900 p-4">
              <div className="min-w-[10rem] flex-1">
                <p className="font-semibold text-white">{c.name}</p>
                <p className="text-xs text-slate-400">{c.phone || 'Sin WhatsApp'}</p>
              </div>
              <p className={`font-mono ${c.activo ? 'text-[#d4af37]' : 'text-slate-500 line-through'}`}>{c.code}</p>
              <div className="flex flex-wrap items-center gap-2">
                {c.activo && (
                  <a
                    href={whatsappUrl(c)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-full bg-green-500/15 px-3 py-1.5 text-xs font-medium text-green-400 transition hover:bg-green-500/25"
                  >
                    Enviar por WhatsApp
                  </a>
                )}
                <button
                  onClick={() => run(() => api.setVipClientActive(c.id, !c.activo, password))}
                  disabled={busy}
                  className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-white/20 disabled:opacity-50"
                >
                  {c.activo ? 'Quitar acceso' : 'Dar acceso'}
                </button>
                <button
                  onClick={() => remove(c)}
                  disabled={busy}
                  className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-red-500/20 hover:text-red-400 disabled:opacity-50"
                >
                  Eliminar
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
