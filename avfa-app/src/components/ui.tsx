import type { ReactNode } from 'react';
import { CheckCircle2, Lock, Radar } from 'lucide-react';

export function Bar({ value, label }: { value: number; label: string }) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className="bar" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={v}>
      <span style={{ width: `${v}%` }} />
    </div>
  );
}

export function Panel({
  eyebrow,
  title,
  children,
  className = '',
  id,
}: {
  eyebrow?: string;
  title: string;
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section className={`glass p-5 sm:p-7 ${className}`} aria-labelledby={id}>
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h2 id={id} className="mt-1 text-2xl font-bold text-white sm:text-3xl">
        {title}
      </h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function StatusChip({ state }: { state: 'approved' | 'open' | 'locked' | 'done' | 'pending' }) {
  if (state === 'approved' || state === 'done')
    return (
      <span className="chip chip-done">
        <CheckCircle2 size={12} aria-hidden="true" /> {state === 'approved' ? 'Culminado' : 'Resuelta'}
      </span>
    );
  if (state === 'locked')
    return (
      <span className="chip chip-lock">
        <Lock size={11} aria-hidden="true" /> Bloqueado
      </span>
    );
  if (state === 'open')
    return <span className="chip chip-open">● Disponible</span>;
  return <span className="chip chip-lock">Pendiente</span>;
}

export function SimChip() {
  return (
    <span className="chip chip-open">
      <Radar size={12} aria-hidden="true" /> Simulación
    </span>
  );
}

/** Tarjeta sellada: no revela el contenido de un módulo bloqueado. */
export function LockedCard({ num, previous }: { num: number; previous: number }) {
  return (
    <article className="glass-soft flex flex-col gap-3 border-dashed p-5" aria-label={`Módulo ${num} bloqueado`}>
      <div className="flex items-center justify-between">
        <span className="font-display text-3xl font-extrabold text-white/30">M{num}</span>
        <StatusChip state="locked" />
      </div>
      <p className="font-semibold text-white">Módulo bloqueado</p>
      <p className="text-sm text-emerald-100/70">
        Se habilita al culminar el Módulo {previous} con 80 puntos o más en su calificación final.
      </p>
    </article>
  );
}
