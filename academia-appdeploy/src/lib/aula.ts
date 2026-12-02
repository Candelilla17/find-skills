/* Lógica compartida del aula y del panel: cambios en vivo, orden y etiquetas. Funciones puras. */

import type { CalendarEvent, EventType, ModuleTarget, Post } from './types';

export const EVENT_LABEL: Record<EventType, string> = {
  sesion: 'Sesión',
  evaluacion: 'Evaluación',
  actividad: 'Actividad',
};

export const MODULE_LABEL: Record<ModuleTarget, string> = {
  0: 'General',
  1: 'Módulo 1',
  2: 'Módulo 2',
  3: 'Módulo 3',
};

/** Fecha de hoy en la zona local, AAAA-MM-DD. */
export function todayKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function byDate(a: CalendarEvent, b: CalendarEvent): number {
  return `${a.date} ${a.time ?? ''}`.localeCompare(`${b.date} ${b.time ?? ''}`);
}

export function upsertById<T extends { id: string }>(list: T[], item: T): T[] {
  return list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];
}

export function removeById<T extends { id: string }>(list: T[], id: string): T[] {
  return list.filter((x) => x.id !== id);
}

/** Aplica un mensaje en vivo del calendario sobre la lista actual. */
export function applyCalendarChange(list: CalendarEvent[], data: unknown): CalendarEvent[] {
  const ev = data as { type?: string; evento?: CalendarEvent; id?: string };
  if (ev?.type === 'calendario.evento' && ev.evento) return upsertById(list, ev.evento);
  if (ev?.type === 'calendario.borrado' && ev.id) return removeById(list, ev.id);
  return list;
}

/** Aplica un mensaje en vivo del foro sobre la lista actual. */
export function applyForumChange(list: Post[], data: unknown): Post[] {
  const ev = data as { type?: string; post?: Post; id?: string };
  if (ev?.type === 'foro.publicacion' && ev.post) return upsertById(list, ev.post);
  if (ev?.type === 'foro.borrado' && ev.id) return removeById(list, ev.id);
  return list;
}

/** Texto de fecha legible en español, p. ej. "Jueves 10 de diciembre de 2026". */
export function longDate(iso: string): string {
  const d = new Date(`${iso}T12:00:00`);
  return d.toLocaleDateString('es-PA', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

export function dayBlock(iso: string): { day: string; month: string } {
  const d = new Date(`${iso}T12:00:00`);
  return {
    day: String(d.getDate()),
    month: d.toLocaleDateString('es-PA', { month: 'short' }).replace('.', ''),
  };
}
