/* Doble local del SDK de AppDeploy: router, base de datos en memoria, tiempo real, roles e invitaciones.
 * Solo para pruebas locales. En AppDeploy se usa el SDK real con la misma interfaz. */

export type AuthUser = { userId: string; email?: string; name?: string; scope: string; role?: string };
export type RoleAssignment = { role: string; scopes: string[]; source: string };
export type RouterContext = {
  body: unknown;
  query: Record<string, string>;
  params: Record<string, string>;
  event: any;
  user?: AuthUser;
  role?: RoleAssignment;
};
export type RouterMiddleware = (ctx: RouterContext) => any;
export type RouterRoutes = Record<string, RouterMiddleware[]>;
type Response = { statusCode: number; headers: Record<string, string>; body: string };

export function json(data: unknown, status = 200): Response {
  return { statusCode: status, headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) };
}

export function error(message: string, status = 400): Response {
  return { statusCode: status, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ error: message }) };
}

/* Estado compartido en globalThis: el mismo doble puede cargarse por rutas distintas. */
const G = globalThis as any;

/* ---------- Usuarios de prueba ---------- */
const USERS: Record<string, AuthUser> = {
  'owner-token': { userId: 'owner-1', email: 'owner@example.com', name: 'Propietaria', scope: 'openid email profile' },
  'staff-token': { userId: 'staff-1', email: 'staff@example.com', name: 'Personal', scope: 'openid email profile' },
  'colega-token': { userId: 'colega-1', email: 'colega@example.com', name: 'Colega Docente', scope: 'openid email profile' },
};
G.__roles ??= { 'owner-1': 'owner' } as Record<string, string>;
G.__invites ??= new Map<string, { email: string; role: string; expiresAt: string }>();
const ROLES: Record<string, string> = G.__roles;
const INVITES: Map<string, { email: string; role: string; expiresAt: string }> = G.__invites;
const LADDER = ['owner', 'admin', 'staff'];

export function requireAuth(): RouterMiddleware {
  return (ctx) => {
    const header: string = ctx.event.headers?.authorization ?? ctx.event.headers?.Authorization ?? '';
    const token = header.replace(/^Bearer\s+/i, '');
    const user = USERS[token];
    if (!user) return error('No autenticado', 401);
    ctx.user = user;
    G.__currentUser = user;
    return undefined;
  };
}

export function requireRole(role: string): RouterMiddleware {
  return (ctx) => {
    const mine = ctx.user ? ROLES[ctx.user.userId] : undefined;
    if (!mine || LADDER.indexOf(mine) > LADDER.indexOf(role)) return error('Se requiere el rol ' + role, 403);
    ctx.role = { role: mine, scopes: [], source: 'manual' };
    return undefined;
  };
}

/* ---------- Roles e invitaciones ---------- */
export class RoleError extends Error {
  name = 'RoleError';
  code: string;
  constructor(code: string) {
    super(code);
    this.code = code;
  }
}

export function isRoleError(e: unknown): e is RoleError {
  return !!e && (e as any).name === 'RoleError';
}

function callerRole(): string | undefined {
  const u = G.__currentUser as AuthUser | undefined;
  return u ? ROLES[u.userId] : undefined;
}

export const roles = {
  async get(userId?: string) {
    const id = userId ?? (G.__currentUser as AuthUser | undefined)?.userId;
    const role = id ? ROLES[id] : undefined;
    return role ? { role, scopes: [], source: 'manual' } : null;
  },
  async list() {
    const members = Object.entries(ROLES).map(([userId, role]) => {
      const u = Object.values(USERS).find((x) => x.userId === userId);
      return { userId, role, scopes: [], source: 'manual', name: u?.name ?? null, email: u?.email ?? null };
    });
    return { ladder: LADDER, members };
  },
  async invite(input: { email: string; role: string; joinPath?: string }) {
    const me = callerRole();
    if (!me) throw new RoleError('auth_required');
    if (!LADDER.includes(input.role)) throw new RoleError('unknown_role');
    if (LADDER.indexOf(me) >= LADDER.indexOf(input.role)) throw new RoleError('role_not_allowed');
    const code = Math.random().toString(36).slice(2, 12).toUpperCase();
    const expiresAt = new Date(Date.now() + 14 * 864e5).toISOString();
    INVITES.set(code, { email: input.email.toLowerCase(), role: input.role, expiresAt });
    const joinPath = input.joinPath ?? '#/join';
    return { code, expiresAt, joinUrl: `https://harness.local/${joinPath}?appdeploy_invite=${code}`, emailed: false };
  },
  async acceptInvite(input: { code: string }) {
    const u = G.__currentUser as AuthUser | undefined;
    if (!u) throw new RoleError('auth_required');
    const inv = INVITES.get(input.code);
    if (!inv) throw new RoleError('invite_not_found');
    if ((u.email ?? '').toLowerCase() !== inv.email) throw new RoleError('invite_not_allowed');
    if (Date.parse(inv.expiresAt) < Date.now()) throw new RoleError('invite_expired');
    ROLES[u.userId] = inv.role;
    INVITES.delete(input.code);
    return { role: inv.role, scopes: [], source: 'invite' };
  },
  async remove(input: { userId: string }) {
    if (!ROLES[input.userId]) throw new RoleError('user_not_found');
    const owners = Object.values(ROLES).filter((r) => r === 'owner').length;
    if (ROLES[input.userId] === 'owner' && owners === 1) throw new RoleError('last_owner');
    delete ROLES[input.userId];
    return null;
  },
};

/* ---------- Base de datos en memoria ---------- */
type Table = Map<string, any>;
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
    add(name: string, records: any[]): Promise<(string | null)[]> {
      return Promise.resolve().then(() =>
        records.map((rec: any) => {
          const id = rec.id ?? newId();
          const t = table(name);
          if (t.has(id)) return null;
          t.set(id, clone({ ...rec, id }));
          return id;
        }),
      );
    },
    update(name: string, items: { id: string; record: any }[], options?: { patch?: boolean }): Promise<boolean[]> {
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
  async add(name: string, records: any[]): Promise<(string | null)[]> {
    return records.map((rec: any) => {
      const id = newId();
      table(name).set(id, clone({ ...rec, id }));
      return id;
    });
  },
  async update(name: string, items: { id: string; record: any }[]): Promise<boolean[]> {
    return items.map((it) => {
      const t = table(name);
      if (!t.has(it.id)) return false;
      t.set(it.id, clone({ ...it.record, id: it.id }));
      return true;
    });
  },
  async get<T = any>(name: string, ids: string[], _options?: { consistent?: boolean }): Promise<(T | null)[]> {
    const t = table(name);
    return ids.map((id) => (t.has(id) ? (clone(t.get(id)) as T) : null));
  },
  async list<T = any>(name: string, opts: { limit?: number; nextToken?: string } = {}): Promise<{ items: (T & { id: string })[]; nextToken?: string }> {
    const all = [...table(name).values()];
    const start = opts.nextToken ? Number(opts.nextToken) : 0;
    const limit = opts.limit ?? 100;
    const slice = all.slice(start, start + limit).map((rec) => clone(rec));
    const next = start + limit < all.length ? String(start + limit) : undefined;
    return { items: slice, nextToken: next };
  },
  async delete(name: string, ids: string[]): Promise<boolean[]> {
    const t = table(name);
    return ids.map((id) => {
      t.delete(id);
      return true;
    });
  },
};

/* ---------- Tiempo real: registramos cada envío y lo entregamos a las conexiones registradas ---------- */
G.__sent ??= [];
export const sent: { ids: string[]; payload: any }[] = G.__sent;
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
export function router(routes: RouterRoutes) {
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
      const ctx: RouterContext = { body, query: event.queryStringParameters ?? {}, params, event };
      for (const mw of r.chain) {
        const out = await mw(ctx);
        if (out) return out;
      }
      return error('Sin respuesta', 500);
    }
    return error('No encontrado', 404);
  };
}
