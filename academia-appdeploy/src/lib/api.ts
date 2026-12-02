import { api } from '@appdeploy/client';
import type {
  AdminSummary,
  CalendarEvent,
  ChatMessage,
  Contenido,
  CourseConfig,
  Portfolio,
  Post,
  QuizResponse,
  Recording,
  Resource,
  StepResponse,
  StudentView,
  Team,
} from './types';

async function get<T>(url: string, params?: Record<string, string>): Promise<T> {
  const res = await api.get(url, params ? { params } : undefined);
  return res.data as T;
}

async function post<T>(url: string, body?: unknown): Promise<T> {
  const res = await api.post(url, body ?? {});
  return res.data as T;
}

async function del<T>(url: string): Promise<T> {
  const res = await api.delete(url);
  return res.data as T;
}

/** Mensaje legible para mostrar al usuario a partir de un error del cliente HTTP. */
export function errorMessage(err: unknown, fallback = 'Ocurrió un error. Intente de nuevo.'): string {
  const e = err as { response?: { data?: { error?: string } }; message?: string };
  return e?.response?.data?.error ?? fallback;
}

export const Api = {
  contenido: () => get<Contenido>('/api/contenido'),

  unirse: (name: string) => post<StudentView>('/api/clase/unirse', { name }),
  clase: (id: string) => get<StudentView>(`/api/clase/${id}`),
  ping: (id: string) => post<{ ok: boolean; throttled: boolean }>(`/api/clase/${id}/ping`),

  unidad: (id: string, module: number, unit: number, done: boolean) =>
    post<StudentView>(`/api/clase/${id}/unidad`, { module, unit, done }),
  reflexion: (id: string, module: number, unit: number, text: string) =>
    post<StudentView>(`/api/clase/${id}/reflexion`, { module, unit, text }),
  evaluacion: (id: string, module: number, answers: number[]) =>
    post<QuizResponse>(`/api/clase/${id}/evaluacion`, { module, answers }),
  simulacion: (id: string, sim: string, step: number, choice: number) =>
    post<StepResponse>(`/api/clase/${id}/simulacion/${sim}`, { step, choice }),

  chat: (studentId: string) => get<{ messages: ChatMessage[] }>('/api/chat', { studentId }),
  enviarChat: (studentId: string, text: string) =>
    post<{ message: ChatMessage }>('/api/chat', { studentId, text }),

  adminResumen: () => get<AdminSummary>('/api/admin/resumen'),
  adminConfig: (config: CourseConfig) => post<{ config: CourseConfig }>('/api/admin/config', config),
  adminChat: () => get<{ messages: ChatMessage[] }>('/api/admin/chat'),
  enviarAdminChat: (text: string) => post<{ message: ChatMessage }>('/api/admin/chat', { text }),

  calendario: () => get<{ events: CalendarEvent[] }>('/api/calendario'),
  recursos: () => get<{ resources: Resource[] }>('/api/recursos'),
  clases: () => get<{ recordings: Recording[] }>('/api/clases'),
  foro: (studentId: string) => get<{ posts: Post[] }>('/api/foro', { studentId }),
  publicarForo: (studentId: string, text: string) => post<{ post: Post }>('/api/foro', { studentId, text }),
  portafolio: () => get<{ portafolio: Portfolio }>('/api/portafolio'),

  adminCrearEvento: (body: unknown) => post<{ evento: CalendarEvent }>('/api/admin/calendario', body),
  adminBorrarEvento: (id: string) => del<{ ok: boolean }>(`/api/admin/calendario/${id}`),
  adminCrearRecurso: (body: unknown) => post<{ recurso: Resource }>('/api/admin/recursos', body),
  adminBorrarRecurso: (id: string) => del<{ ok: boolean }>(`/api/admin/recursos/${id}`),
  adminCrearClase: (body: unknown) => post<{ clase: Recording }>('/api/admin/clases', body),
  adminBorrarClase: (id: string) => del<{ ok: boolean }>(`/api/admin/clases/${id}`),
  adminForo: () => get<{ posts: Post[] }>('/api/admin/foro'),
  adminBorrarPublicacion: (id: string) => del<{ ok: boolean }>(`/api/admin/foro/${id}`),
  adminPortafolio: (body: unknown) => post<{ portafolio: Portfolio }>('/api/admin/portafolio', body),
  equipo: () => get<Team>('/api/admin/equipo'),
  invitarEquipo: (email: string) =>
    post<{ joinUrl: string; emailed: boolean; expiresAt: string }>('/api/admin/equipo/invitar', { email, role: 'admin' }),
  quitarEquipo: (userId: string) => post<{ ok: boolean }>('/api/admin/equipo/quitar', { userId }),
  aceptarEquipo: (code: string) => post<{ role: string | null }>('/api/equipo/aceptar', { code }),
};

/* Canales en tiempo real. Cada usuario se suscribe por su propia ruta autorizada. */
export type Canal = { subPath: string; unsubPath: string };

/** Estudiante: suscripción validada con su identificador de participante. */
export const canalEstudiante = (studentId: string): Canal => ({
  subPath: `/api/clase/${studentId}/suscripciones`,
  unsubPath: `/api/clase/${studentId}/suscripciones/quitar`,
});

/** Administración: suscripción con sesión de administrador. */
export const canalAdmin: Canal = {
  subPath: '/api/admin/subscriptions',
  unsubPath: '/api/admin/subscriptions/remove',
};
