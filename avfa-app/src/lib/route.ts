/* Rutas por hash (#/...) para funcionar en cualquier hosting estático. */

export type Route =
  | { view: 'inicio' }
  | { view: 'modulos' }
  | { view: 'modulo'; id: string }
  | { view: 'simulaciones' }
  | { view: 'simulacion'; id: string }
  | { view: 'cierre' };

export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#/, '').split('?')[0].replace(/^\/+|\/+$/g, '');
  const [head = '', id = ''] = path.split('/');
  switch (head) {
    case 'modulos':
      return id ? { view: 'modulo', id } : { view: 'modulos' };
    case 'simulaciones':
      return id ? { view: 'simulacion', id } : { view: 'simulaciones' };
    case 'cierre':
      return { view: 'cierre' };
    default:
      return { view: 'inicio' };
  }
}
