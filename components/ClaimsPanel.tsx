'use client';

import { useCallback, useEffect, useState } from 'react';
import { api, type Claim } from '@/lib/api';
import { peruDate } from '@/lib/utils';

const RESPONSE_BUSINESS_DAYS = 15;

// Cuenta de lunes a viernes. No descuenta feriados, así que la fecha nunca queda después del plazo legal.
function deadline(createdAt: string): string {
  const date = new Date(`${peruDate(createdAt)}T12:00:00Z`);
  for (let days = 0; days < RESPONSE_BUSINESS_DAYS; ) {
    date.setUTCDate(date.getUTCDate() + 1);
    if (date.getUTCDay() !== 0 && date.getUTCDay() !== 6) days++;
  }
  return date.toISOString().slice(0, 10);
}

const showDate = (isoDay: string) => isoDay.split('-').reverse().join('/');

type ClaimsPanelProps = { password: string; onPendingChange: (count: number) => void };

export default function ClaimsPanel({ password, onPendingChange }: ClaimsPanelProps) {
  const [claims, setClaims] = useState<Claim[] | null>(null);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const list = await api.listClaims(password);
      setClaims(list);
      onPendingChange(list.filter((c) => !c.answered_at).length);
    } catch {
      setError('No se pudieron cargar los reclamos. Recarga la página.');
    }
  }, [password, onPendingChange]);

  useEffect(() => {
    load();
  }, [load]);

  const answer = async (claim: Claim) => {
    setBusyId(claim.id);
    setError('');
    try {
      await api.answerClaim(claim.id, answers[claim.id].trim(), password);
      await load();
    } catch {
      setError('No se pudo guardar la respuesta. Intenta de nuevo.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4 px-6 py-10">
      {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
      {!claims ? (
        !error && <p className="text-center text-slate-400">Cargando...</p>
      ) : claims.length === 0 ? (
        <p className="text-center text-slate-400">No hay reclamos. Cuando un cliente llene el Libro de Reclamaciones, aparecerá aquí.</p>
      ) : (
        claims.map((c) => {
          const limit = deadline(c.created_at);
          const late = limit < peruDate();
          const text = (answers[c.id] ?? '').trim();
          const mail = `mailto:${c.email}?subject=${encodeURIComponent(`Respuesta a tu ${c.tipo_reclamo.toLowerCase()} ${c.code}`)}&body=${encodeURIComponent(`Hola ${c.nombre}:\n\n${text}\n\nPerú & Moda`)}`;
          return (
            <article key={c.id} className="space-y-4 rounded-2xl border border-white/10 bg-brand-900 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold text-white">{c.tipo_reclamo} {c.code}</h2>
                  <p className="text-sm text-slate-300">{c.nombre} · {c.documento} {c.numero_documento}</p>
                  <p className="text-xs text-slate-400">{c.telefono} · {c.email} · {c.domicilio}</p>
                  {c.apoderado && <p className="text-xs text-slate-400">Menor de edad. Apoderado: {c.apoderado}</p>}
                </div>
                <p className={`text-sm font-semibold ${c.answered_at ? 'text-green-400' : late ? 'text-red-400' : 'text-yellow-400'}`}>
                  {c.answered_at
                    ? `Respondido el ${showDate(peruDate(c.answered_at))}`
                    : `${late ? 'Plazo vencido el' : 'Responder hasta el'} ${showDate(limit)}`}
                </p>
              </div>
              <dl className="space-y-2 whitespace-pre-wrap break-words text-sm text-slate-300">
                <div><dt className="inline font-semibold text-white">{c.tipo_bien}: </dt><dd className="inline">{c.descripcion_bien}{c.monto && ` (S/ ${c.monto})`}</dd></div>
                <div><dt className="inline font-semibold text-white">Qué pasó: </dt><dd className="inline">{c.detalle}</dd></div>
                <div><dt className="inline font-semibold text-white">Qué pide: </dt><dd className="inline">{c.pedido}</dd></div>
                {c.respuesta && <div><dt className="inline font-semibold text-white">Tu respuesta: </dt><dd className="inline">{c.respuesta}</dd></div>}
              </dl>
              {!c.answered_at && (
                <div className="space-y-3 border-t border-white/10 pt-4">
                  <label htmlFor={`answer-${c.id}`} className="admin-label">Tu respuesta</label>
                  <textarea
                    id={`answer-${c.id}`}
                    rows={3}
                    maxLength={3000}
                    value={answers[c.id] ?? ''}
                    onChange={(e) => setAnswers((a) => ({ ...a, [c.id]: e.target.value }))}
                    className="admin-input"
                    placeholder="Explica la solución que le das al cliente"
                  />
                  {text && (
                    <div className="flex flex-wrap items-center gap-3">
                      <a href={mail} className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-black transition hover:bg-slate-200">
                        1. Abrir correo con la respuesta
                      </a>
                      <button
                        onClick={() => answer(c)}
                        disabled={busyId === c.id}
                        className="rounded-full bg-[#d12a18] px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-600 disabled:opacity-50"
                      >
                        2. Ya la envié, marcar como respondido
                      </button>
                    </div>
                  )}
                  <p className="text-xs text-slate-400">La tienda no envía el correo sola: ábrelo, envíalo y después márcalo como respondido.</p>
                </div>
              )}
            </article>
          );
        })
      )}
    </div>
  );
}
