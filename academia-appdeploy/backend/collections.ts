/* Validación y tipos de las colecciones del aula (calendario, repositorio, clases, foro, portafolio).
 * Funciones puras: no dependen del SDK. Toda entrada llega del navegador y se valida aquí. */

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };

const ok = <T>(value: T): Result<T> => ({ ok: true, value });
const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });

export const EVENT_TYPES = ['sesion', 'evaluacion', 'actividad'] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export const RESOURCE_KINDS = ['PDF', 'Video', 'Word', 'Excel', 'Audio', 'Enlace web'] as const;
export type ResourceKind = (typeof RESOURCE_KINDS)[number];

/** 0 = general del curso; 1, 2 y 3 = módulos. */
export type ModuleTarget = 0 | 1 | 2 | 3;

export type EventRecord = {
  id: string;
  date: string;
  time: string | null;
  type: EventType;
  title: string;
  detail: string;
  createdAt: number;
};

export type ResourceRecord = {
  id: string;
  title: string;
  kind: ResourceKind;
  module: ModuleTarget;
  url: string;
  description: string;
  createdAt: number;
};

export type RecordingRecord = {
  id: string;
  title: string;
  module: ModuleTarget;
  url: string;
  date: string | null;
  createdAt: number;
};

export type PostRecord = {
  id: string;
  authorTag: string;
  authorName: string;
  authorRole: 'student' | 'admin';
  text: string;
  createdAt: number;
};

export type PortfolioRecord = {
  name: string;
  title: string;
  specialty: string;
  education: string;
  experience: string;
  quote: string;
  updatedAt: number;
};

function text(raw: unknown, min: number, max: number, label: string): Result<string> {
  if (typeof raw !== 'string') return fail(`${label} es obligatorio.`);
  const value = raw.replace(/\s+/g, ' ').trim();
  if (value.length < min) return fail(`${label} debe tener al menos ${min} caracteres.`);
  if (value.length > max) return fail(`${label} no puede superar ${max} caracteres.`);
  return ok(value);
}

function optionalText(raw: unknown, max: number, label: string): Result<string> {
  if (raw === undefined || raw === null || raw === '') return ok('');
  return text(raw, 0, max, label);
}

export function cleanDate(raw: unknown, label = 'La fecha'): Result<string> {
  if (typeof raw !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return fail(`${label} debe tener formato AAAA-MM-DD.`);
  const d = new Date(`${raw}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== raw) return fail(`${label} no es válida.`);
  return ok(raw);
}

export function cleanTime(raw: unknown): Result<string | null> {
  if (raw === undefined || raw === null || raw === '') return ok(null);
  if (typeof raw !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(raw)) return fail('La hora debe tener formato HH:MM.');
  return ok(raw);
}

/** Solo enlaces https, de hasta 500 caracteres. Evita esquemas como javascript: o http sin cifrar. */
export function cleanHttps(raw: unknown, label = 'El enlace'): Result<string> {
  const value = typeof raw === 'string' ? raw.trim() : '';
  if (!value) return fail(`${label} es obligatorio.`);
  if (value.length > 500) return fail(`${label} no puede superar 500 caracteres.`);
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return fail(`${label} no es una dirección válida.`);
  }
  if (url.protocol !== 'https:') return fail(`${label} debe comenzar con https://.`);
  return ok(url.toString());
}

export function cleanModule(raw: unknown): Result<ModuleTarget> {
  if (raw === 0 || raw === 1 || raw === 2 || raw === 3) return ok(raw);
  return fail('Módulo no válido. Use 0 (general), 1, 2 o 3.');
}

function cleanEnum<const T extends readonly string[]>(raw: unknown, values: T, label: string): Result<T[number]> {
  if (typeof raw === 'string' && (values as readonly string[]).includes(raw)) return ok(raw as T[number]);
  return fail(`${label} no es válido.`);
}

export function validateEvent(b: Record<string, unknown>): Result<Omit<EventRecord, 'id' | 'createdAt'>> {
  const date = cleanDate(b.date);
  if (!date.ok) return date;
  const time = cleanTime(b.time);
  if (!time.ok) return time;
  const type = cleanEnum(b.type, EVENT_TYPES, 'El tipo de actividad');
  if (!type.ok) return type;
  const title = text(b.title, 3, 120, 'El título');
  if (!title.ok) return title;
  const detail = optionalText(b.detail, 500, 'La descripción');
  if (!detail.ok) return detail;
  return ok({ date: date.value, time: time.value, type: type.value, title: title.value, detail: detail.value });
}

export function validateResource(b: Record<string, unknown>): Result<Omit<ResourceRecord, 'id' | 'createdAt'>> {
  const title = text(b.title, 3, 120, 'El título');
  if (!title.ok) return title;
  const kind = cleanEnum(b.kind, RESOURCE_KINDS, 'El tipo de recurso');
  if (!kind.ok) return kind;
  const module = cleanModule(b.module);
  if (!module.ok) return module;
  const url = cleanHttps(b.url, 'El enlace del recurso');
  if (!url.ok) return url;
  const description = optionalText(b.description, 300, 'La descripción');
  if (!description.ok) return description;
  return ok({ title: title.value, kind: kind.value, module: module.value, url: url.value, description: description.value });
}

export function validateRecording(b: Record<string, unknown>): Result<Omit<RecordingRecord, 'id' | 'createdAt'>> {
  const title = text(b.title, 3, 120, 'El título');
  if (!title.ok) return title;
  const module = cleanModule(b.module);
  if (!module.ok) return module;
  const url = cleanHttps(b.url, 'El enlace del video');
  if (!url.ok) return url;
  let date: string | null = null;
  if (b.date !== undefined && b.date !== null && b.date !== '') {
    const d = cleanDate(b.date);
    if (!d.ok) return d;
    date = d.value;
  }
  return ok({ title: title.value, module: module.value, url: url.value, date });
}

export function validatePost(raw: unknown): Result<string> {
  return text(raw, 1, 1000, 'El mensaje');
}

export function validatePortfolio(b: Record<string, unknown>): Result<Omit<PortfolioRecord, 'updatedAt'>> {
  const name = text(b.name, 3, 120, 'El nombre');
  if (!name.ok) return name;
  const title = text(b.title, 3, 160, 'El cargo');
  if (!title.ok) return title;
  const specialty = optionalText(b.specialty, 160, 'La especialidad');
  if (!specialty.ok) return specialty;
  const education = optionalText(b.education, 600, 'La formación');
  if (!education.ok) return education;
  const experience = optionalText(b.experience, 800, 'La experiencia');
  if (!experience.ok) return experience;
  const quote = optionalText(b.quote, 300, 'La frase');
  if (!quote.ok) return quote;
  return ok({
    name: name.value,
    title: title.value,
    specialty: specialty.value,
    education: education.value,
    experience: experience.value,
    quote: quote.value,
  });
}

/** Convierte un enlace de YouTube o Vimeo en su versión incrustable. Devuelve null si no es reconocido. */
export function embedUrl(raw: string): string | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^www\./, '');
  if (host === 'youtu.be') {
    const id = url.pathname.slice(1).split('/')[0];
    return id ? `https://www.youtube.com/embed/${id}` : null;
  }
  if (host === 'youtube.com' || host === 'm.youtube.com') {
    const id = url.searchParams.get('v') ?? url.pathname.split('/').filter(Boolean).pop() ?? '';
    return /^[\w-]{6,}$/.test(id) ? `https://www.youtube.com/embed/${id}` : null;
  }
  if (host === 'vimeo.com') {
    const id = url.pathname.split('/').filter(Boolean)[0] ?? '';
    return /^\d+$/.test(id) ? `https://player.vimeo.com/video/${id}` : null;
  }
  return null;
}
