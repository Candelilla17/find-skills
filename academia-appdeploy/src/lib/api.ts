import { api } from '@appdeploy/client';
import type {
  AdminSummary,
  ChatMessage,
  Contenido,
  CourseConfig,
  QuizResponse,
  StepResponse,
  StudentView,
} from './types';

async function get<T>(url: string, params?: Record<string, string>): Promise<T> {
  const res = await api.get(url, params ? { params } : undefined);
  return res.data as T;
}

async function post<T>(url: string, body?: unknown): Promise<T> {
  const res = await api.post(url, body ?? {});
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
};

export const SUBSCRIBE = {
  chat: { subPath: '/api/subscriptions', unsubPath: '/api/subscriptions/remove' },
  admin: { subPath: '/api/admin/subscriptions', unsubPath: '/api/admin/subscriptions/remove' },
};
