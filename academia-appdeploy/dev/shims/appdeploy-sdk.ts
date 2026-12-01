/* Doble local del SDK de AppDeploy: router, base de datos en memoria, tiempo real y roles.
 * Solo para pruebas locales. En AppDeploy se usa el SDK real. */

type AuthUser = { userId: string; email?: string; name?: string; scope: string; role?: string };
type RoleAssignment = { role: string; scopes: string[]; source: string };
type Ctx = {
  body: unknown;
  query: Record<string, string>;
  params: Record<string, string>;
  event: any;
  user?: AuthUser;
  role?: RoleAssignment;
};
type Middleware = (ctx: Ctx) => any;
type Response = { statusCode: number; headers: Record<string, string>; body: string };

export function json(data: unknown, status = 200): Response {
  return { statusCode: status, headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) };
}

export function error(message: string, status = 400): Response {
  return { statusCode: status, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ error: message }) };
}

/* ---------- Usuarios de prueba ---------- */
const TOKENS: Record<string, AuthUser> = {
  'owner-token': { userId: 'owner-1', email: 'owner@example.com', name: 'Propietaria', scope: 'openid email profile' },
  'staff-token': { userId: 'staff-1', email: 'staff@example.com', name: 'Personal', scope: 'openid email profile' },
};
const ROLES: Record<string, string> = { 'owner-1': 'owner' };
const LADDER = ['owner', 'admin', 'staff'];

export function requireAuth(): Middleware {
  return (ctx) => {
    const header: string = ctx.event.headers?.authorization ?? ctx.event.headers?.Authorization ?? '';
    const token = header.replace(/^Bearer\s+/i, '');
    const user = TOKENS[token];
    if (!user) return error('No autenticado', 401);
    ctx.user = user;
    return undefined;
  };
}

export function requireRole(role: string): Middleware {
  return (ctx) => {
    const mine = ctx.user ? ROLES[ctx.user.userId] : undefined;
    if (!mine || LADDER.indexOf(mine) > LADDER.indexOf(role)) return error('Se requiere el rol ' + role, 403);
    ctx.role = { role: mine, scopes: [], source: 'manual' };
    return undefined;
  };
}

export const roles = {
  async get(userId: string) {
    const role = ROLES[userId];
    return role ? { role, scopes: [], source: 'manual' } : null;
  },
};

/* ---------- Base de datos en memoria ---------- */
type Table = Map<string, any>;
// Estado compartido en globalThis: el mismo doble puede cargarse por rutas distintas.
const G = globalThis as any;
G.__shimTables ??= new Map<string, Table>();
const tables: Map<string, Table> = G.__shimTables;
const table = (name: string): Table => {
  let t = tables.get(name);
  if (!t) {
    t = new Map();
    tables.set(name, t);
  }
  return t;
};
const clone = <T>(v: T): T => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
const newId = () => crypto.randomUUID();

export const db = {
  tx: {
    add(name: string, records: any[]) {
      return Promise.resolve().then(() =>
        records.map((rec) => {
          const id = rec.id ?? newId();
          const t = table(name);
          if (t.has(id)) return null;
          t.set(id, clone({ ...rec, id }));
          return id;
        }),
      );
    },
    update(name: string, items: { id: string; record: any }[], options?: { patch?: boolean }) {
      return Promise.resolve().then(() =>
        items.map((it) => {
          const t = table(name);
          if (!t.has(it.id)) return false;
          const base = options?.patch ? t.get(it.id) : {};
          t.set(it.id, clone({ ...base, ...it.record, id: it.id }));
          return true;
        }),
      );
    },
  },
  async transact(ops: PromiseLike<unknown>[]) {
    return Promise.all(ops);
  },
  async add(name: string, records: any[]) {
    return records.map((rec) => {
      const id = newId();
      table(name).set(id, clone({ ...rec, id }));
      return id;
    });
  },
  async update(name: string, items: { id: string; record: any }[]) {
    return items.map((it) => {
      const t = table(name);
      if (!t.has(it.id)) return false;
      t.set(it.id, clone({ ...it.record, id: it.id }));
      return true;
    });
  },
  async get(name: string, ids: string[]) {
    const t = table(name);
    return ids.map((id) => (t.has(id) ? clone(t.get(id)) : null));
  },
  async list(name: string, opts: { limit?: number; nextToken?: string } = {}) {
    const all = [...table(name).values()];
    const start = opts.nextToken ? Number(opts.nextToken) : 0;
    const limit = opts.limit ?? 100;
    const slice = all.slice(start, start + limit).map((rec) => clone(rec));
    const next = start + limit < all.length ? String(start + limit) : undefined;
    return { items: slice, nextToken: next };
  },
  async delete(name: string, ids: string[]) {
    const t = table(name);
    return ids.map((id) => {
      t.delete(id);
      return true;
    });
  },
};

/* ---------- Tiempo real: registramos cada envío ---------- */
G.__shimSent ??= [];
export const sent: { ids: string[]; payload: any }[] = G.__shimSent;
export const ws = {
  async send(ids: string | string[], payload: unknown) {
    const list = Array.isArray(ids) ? ids : [ids];
    sent.push({ ids: list, payload });
    const sinks: Map<string, (p: unknown) => void> | undefined = G.__wsSinks;
    for (const id of list) sinks?.get(id)?.(payload);
    return { ok: true, accepted: true };
  },
};

/* ---------- Router ---------- */
export function router(routes: Record<string, Middleware[]>) {
  const compiled = Object.entries(routes).map(([key, chain]) => {
    const [method, path] = key.split(' ');
    const pattern = path.replace(/:([a-zA-Z]+)/g, '(?<$1>[^/]+)');
    return { method, re: new RegExp('^' + pattern + '$'), chain };
  });
  return async (event: any): Promise<Response> => {
    const method = event.httpMethod;
    const path = String(event.path).split('?')[0];
    for (const r of compiled) {
      if (r.method !== method) continue;
      const m = r.re.exec(path);
      if (!m) continue;
      const params = { ...(m.groups ?? {}) };
      let body: unknown = undefined;
      if (event.body) {
        try {
          body = JSON.parse(event.body);
        } catch {
          body = undefined;
        }
      }
      const ctx: Ctx = { body, query: event.queryStringParameters ?? {}, params, event };
      for (const mw of r.chain) {
        const out = await mw(ctx);
        if (out) return out;
      }
      return error('Sin respuesta', 500);
    }
    return error('No encontrado', 404);
  };
}
