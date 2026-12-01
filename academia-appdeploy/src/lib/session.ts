/* Sesión del estudiante en este navegador. No contiene contraseñas: solo el identificador que entrega el servidor. */

const KEY = 'aav.estudiante.v1';

export type StudentSession = { id: string; name: string };

export function readSession(): StudentSession | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<StudentSession>;
    return typeof value.id === 'string' && typeof value.name === 'string' ? { id: value.id, name: value.name } : null;
  } catch {
    return null;
  }
}

export function writeSession(session: StudentSession): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(session));
  } catch {
    /* sin almacenamiento: la sesión dura mientras la pestaña esté abierta */
  }
}

export function clearSession(): void {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    /* nada que limpiar */
  }
}
