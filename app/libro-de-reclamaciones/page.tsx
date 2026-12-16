'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { company } from '@/lib/company';
import { api } from '@/lib/api';

type ClaimRecord = {
  code: string;
  fecha: string;
  nombre: string;
  documento: string;
  numeroDocumento: string;
  domicilio: string;
  telefono: string;
  email: string;
  esMenor: boolean;
  apoderado: string;
  tipoBien: string;
  monto: string;
  descripcionBien: string;
  tipoReclamo: string;
  detalle: string;
  pedido: string;
};

export default function ComplaintBookPage() {
  const [submitted, setSubmitted] = useState<ClaimRecord | null>(null);
  const [esMenor, setEsMenor] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);

    const text = (name: string) => String(data.get(name) ?? '');
    const claim = {
      nombre: text('nombre'),
      documento: text('documento'),
      numeroDocumento: text('numeroDocumento'),
      domicilio: text('domicilio'),
      telefono: text('telefono'),
      email: text('email'),
      apoderado: text('apoderado'),
      tipoBien: text('tipoBien'),
      monto: text('monto'),
      descripcionBien: text('descripcionBien'),
      tipoReclamo: text('tipoReclamo'),
      detalle: text('detalle'),
      pedido: text('pedido'),
    };

    setSending(true);
    setError('');
    try {
      const { numeroDocumento, tipoBien, descripcionBien, tipoReclamo, ...rest } = claim;
      const saved = await api.createClaim({
        ...rest,
        numero_documento: numeroDocumento,
        tipo_bien: tipoBien,
        descripcion_bien: descripcionBien,
        tipo_reclamo: tipoReclamo,
      });
      setSubmitted({
        ...claim,
        esMenor,
        code: saved.code,
        fecha: new Date(saved.created_at).toLocaleDateString('es-PE', { timeZone: 'America/Lima' }),
      });
      window.scrollTo(0, 0);
    } catch {
      setError('No se pudo registrar tu reclamo. Tus datos siguen aquí: intenta de nuevo o escríbenos por WhatsApp.');
    } finally {
      setSending(false);
    }
  };

  if (submitted) {
    return (
      <main className="min-h-screen bg-brand-950 px-6 py-16 text-ink sm:px-10 lg:px-16">
        <div className="mx-auto max-w-3xl space-y-8 rounded-[32px] border border-ink/10 bg-brand-900 p-10 shadow-soft print:border-0 print:bg-white print:text-black">
          <div>
            <span className="inline-flex rounded-full bg-[#d12a18]/15 px-4 py-2 text-sm uppercase tracking-[0.3em] text-[#d12a18]">
              Reclamo registrado
            </span>
            <h1 className="mt-4 text-3xl font-black tracking-tight">Código: {submitted.code}</h1>
            <p className="mt-2 text-ink/70 print:text-black">
              Fecha de registro: {submitted.fecha}
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2">
            <div>
              <h2 className="text-sm uppercase tracking-[0.2em] text-ink/50 print:text-black">Proveedor</h2>
              <p className="mt-2 text-ink/80 print:text-black">{company.razonSocial}</p>
              <p className="text-ink/80 print:text-black">RUC: {company.ruc}</p>
              <p className="text-ink/80 print:text-black">{company.direccion}</p>
            </div>
            <div>
              <h2 className="text-sm uppercase tracking-[0.2em] text-ink/50 print:text-black">Consumidor</h2>
              <p className="mt-2 text-ink/80 print:text-black">{submitted.nombre}</p>
              <p className="text-ink/80 print:text-black">{submitted.documento} {submitted.numeroDocumento}</p>
              <p className="text-ink/80 print:text-black">{submitted.domicilio}</p>
              <p className="text-ink/80 print:text-black">{submitted.telefono} · {submitted.email}</p>
              {submitted.esMenor && (
                <p className="text-ink/80 print:text-black">Apoderado: {submitted.apoderado}</p>
              )}
            </div>
          </div>

          <div>
            <h2 className="text-sm uppercase tracking-[0.2em] text-ink/50 print:text-black">Bien contratado</h2>
            <p className="mt-2 text-ink/80 print:text-black">Tipo: {submitted.tipoBien} · Monto reclamado: S/ {submitted.monto || '0'}</p>
            <p className="text-ink/80 print:text-black">{submitted.descripcionBien}</p>
          </div>

          <div>
            <h2 className="text-sm uppercase tracking-[0.2em] text-ink/50 print:text-black">Detalle del {submitted.tipoReclamo}</h2>
            <p className="mt-2 whitespace-pre-wrap text-ink/80 print:text-black">{submitted.detalle}</p>
          </div>

          <div>
            <h2 className="text-sm uppercase tracking-[0.2em] text-ink/50 print:text-black">Pedido del consumidor</h2>
            <p className="mt-2 whitespace-pre-wrap text-ink/80 print:text-black">{submitted.pedido}</p>
          </div>

          <p className="text-sm text-ink/50 print:text-black">
            De acuerdo con el Código de Protección y Defensa del Consumidor, el proveedor deberá dar respuesta
            en un plazo no mayor a 15 días hábiles. Guarda este código para hacer seguimiento a tu reclamo.
          </p>

          <div className="flex flex-wrap gap-4 print:hidden">
            <button
              onClick={() => window.print()}
              className="rounded-full bg-white px-6 py-3 text-sm font-semibold text-black transition hover:bg-slate-100"
            >
              Imprimir / Guardar PDF
            </button>
            <Link
              href="/"
              className="rounded-full border border-ink/20 px-6 py-3 text-sm text-ink transition hover:border-[#d12a18]"
            >
              Volver al inicio
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-brand-950 px-6 py-16 text-ink sm:px-10 lg:px-16">
      <div className="mx-auto max-w-3xl">
        <div className="mb-10 rounded-[32px] border border-ink/10 bg-brand-900 p-10 shadow-soft">
          <span className="inline-flex rounded-full bg-[#d12a18]/15 px-4 py-2 text-sm uppercase tracking-[0.3em] text-[#d12a18]">
            Libro de Reclamaciones
          </span>
          <h1 className="mt-6 text-4xl font-black tracking-tight sm:text-5xl">Libro de Reclamaciones Virtual</h1>
          <p className="mt-4 max-w-2xl text-lg text-ink/70">
            Conforme al Código de Protección y Defensa del Consumidor (Ley N.º 29571). La presentación de un reclamo
            no impide acudir a otras vías de solución de controversias ni es requisito previo para interponer una denuncia ante INDECOPI.
          </p>
          <div className="mt-6 grid gap-1 text-sm text-ink/70">
            <p><strong className="text-ink">Razón social:</strong> {company.razonSocial}</p>
            <p><strong className="text-ink">RUC:</strong> {company.ruc}</p>
            <p><strong className="text-ink">Dirección:</strong> {company.direccion}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-10">
          <fieldset className="space-y-4 rounded-[32px] border border-ink/10 bg-brand-900 p-8">
            <legend className="px-2 text-lg font-semibold text-ink">1. Datos del consumidor reclamante</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <input name="nombre" required placeholder="Nombres y apellidos" className="input" />
              <div className="flex gap-2">
                <select name="documento" required className="input w-32">
                  <option value="DNI">DNI</option>
                  <option value="CE">CE</option>
                  <option value="Pasaporte">Pasaporte</option>
                </select>
                <input name="numeroDocumento" required placeholder="Número de documento" className="input flex-1" />
              </div>
              <input name="domicilio" required placeholder="Domicilio" className="input sm:col-span-2" />
              <input name="telefono" required placeholder="Teléfono" className="input" />
              <input type="email" name="email" required placeholder="Correo electrónico" className="input" />
            </div>
            <label className="flex items-center gap-2 text-sm text-ink/70">
              <input type="checkbox" checked={esMenor} onChange={(e) => setEsMenor(e.target.checked)} />
              El reclamante es menor de edad
            </label>
            {esMenor && (
              <input name="apoderado" required placeholder="Nombre del padre, madre o apoderado" className="input" />
            )}
          </fieldset>

          <fieldset className="space-y-4 rounded-[32px] border border-ink/10 bg-brand-900 p-8">
            <legend className="px-2 text-lg font-semibold text-ink">2. Datos del bien contratado</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <select name="tipoBien" required className="input">
                <option value="Producto">Producto</option>
                <option value="Servicio">Servicio</option>
              </select>
              <input name="monto" type="number" min="0" step="0.01" placeholder="Monto reclamado (S/)" className="input" />
            </div>
            <textarea
              name="descripcionBien"
              required
              rows={2}
              placeholder="Describe el producto o servicio (ej. Snapback Lima Edition, pedido #123)"
              className="input"
            />
          </fieldset>

          <fieldset className="space-y-4 rounded-[32px] border border-ink/10 bg-brand-900 p-8">
            <legend className="px-2 text-lg font-semibold text-ink">3. Detalle de la reclamación</legend>
            <div className="flex gap-6 text-sm text-ink/70">
              <label className="flex items-center gap-2">
                <input type="radio" name="tipoReclamo" value="Reclamo" defaultChecked required />
                Reclamo (disconformidad con el producto o servicio)
              </label>
              <label className="flex items-center gap-2">
                <input type="radio" name="tipoReclamo" value="Queja" required />
                Queja (disconformidad con la atención)
              </label>
            </div>
            <textarea
              name="detalle"
              required
              rows={4}
              placeholder="Describe con detalle lo ocurrido"
              className="input"
            />
          </fieldset>

          <fieldset className="space-y-4 rounded-[32px] border border-ink/10 bg-brand-900 p-8">
            <legend className="px-2 text-lg font-semibold text-ink">4. Pedido del consumidor</legend>
            <textarea
              name="pedido"
              required
              rows={3}
              placeholder="¿Qué solución esperas? (ej. reembolso, cambio de producto, etc.)"
              className="input"
            />
          </fieldset>

          <label className="flex items-start gap-3 text-sm text-ink/70">
            <input type="checkbox" required className="mt-1" />
            Declaro que la información consignada es veraz y autorizo su tratamiento para la atención de este reclamo.
          </label>

          {error && <p role="alert" className="text-sm text-red-500">{error}</p>}

          <button
            type="submit"
            disabled={sending}
            className="w-full rounded-full bg-[#d12a18] px-8 py-4 text-lg font-semibold text-white transition hover:bg-red-600 disabled:opacity-50 sm:w-auto"
          >
            {sending ? 'Enviando...' : 'Enviar reclamo'}
          </button>
        </form>
      </div>

      <style jsx global>{`
        .input {
          width: 100%;
          border-radius: 16px;
          border: 1px solid rgb(var(--ink) / 0.15);
          background: rgb(var(--ink) / 0.03);
          padding: 0.75rem 1rem;
          color: rgb(var(--ink));
        }
        .input::placeholder {
          color: rgb(var(--ink) / 0.4);
        }
        .input:focus {
          outline: none;
          border-color: #d12a18;
        }
      `}</style>
    </main>
  );
}
