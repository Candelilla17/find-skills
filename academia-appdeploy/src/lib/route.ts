/* Rutas por hash (#/...). Funcionan en cualquier hosting estático y dentro de AppDeploy. */

export type StudentSection = 'inicio' | 'modulo' | 'simulacion' | 'chat';
export type AdminSection = 'centro' | 'chat' | 'config';

export type Route =
  | { root: 'inicio' }
  | { root: 'clase'; section: StudentSection; moduleId?: number; simId?: string }
  | { root: 'admin'; section: AdminSection };

export function parseRoute(hash: string): Route {
  const parts = hash
    .replace(/^#\/?/, '')
    .split('?')[0]
    .split('/')
    .filter(Boolean);
  const [head, a, b] = parts;

  if (head === 'clase') {
    if (a === 'modulo') {
      const id = Number(b);
      return { root: 'clase', section: 'modulo', moduleId: Number.isInteger(id) ? id : 1 };
    }
    if (a === 'simulacion') return { root: 'clase', section: 'simulacion', simId: b };
    if (a === 'chat') return { root: 'clase', section: 'chat' };
    return { root: 'clase', section: 'inicio' };
  }

  if (head === 'admin') {
    if (a === 'chat') return { root: 'admin', section: 'chat' };
    if (a === 'config') return { root: 'admin', section: 'config' };
    return { root: 'admin', section: 'centro' };
  }

  return { root: 'inicio' };
}
