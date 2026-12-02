/* Rutas por hash (#/...). Funcionan en cualquier hosting estático y dentro de AppDeploy. */

export type StudentSection =
  | 'inicio'
  | 'programa'
  | 'modulo'
  | 'simulacion'
  | 'calendario'
  | 'recursos'
  | 'clases'
  | 'foro'
  | 'chat'
  | 'docentes';
export type AdminSection = 'centro' | 'chat' | 'config' | 'calendario' | 'recursos' | 'clases' | 'foro' | 'equipo' | 'portafolio';

export type Route =
  | { root: 'inicio' }
  | { root: 'clase'; section: StudentSection; moduleId?: number; simId?: string }
  | { root: 'admin'; section: AdminSection }
  | { root: 'unirse' };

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
    const simple: StudentSection[] = ['programa', 'calendario', 'recursos', 'clases', 'foro', 'chat', 'docentes'];
    if (simple.includes(a as StudentSection)) return { root: 'clase', section: a as StudentSection };
    return { root: 'clase', section: 'inicio' };
  }

  if (head === 'admin') {
    const sections: AdminSection[] = ['chat', 'config', 'calendario', 'recursos', 'clases', 'foro', 'equipo', 'portafolio'];
    if (sections.includes(a as AdminSection)) return { root: 'admin', section: a as AdminSection };
    return { root: 'admin', section: 'centro' };
  }

  if (head === 'unirse') return { root: 'unirse' };

  return { root: 'inicio' };
}
