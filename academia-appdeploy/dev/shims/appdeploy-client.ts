/* Doble local de @appdeploy/client para pruebas en el navegador. Solo local; en AppDeploy se usa el cliente real. */

export interface ApiResponse {
  data: any;
}

const ADMIN_FLAG = 'harness-admin';
const TOKEN_KEY = 'harness-token';
const INVITE_KEY = 'harness-invite';

const USERS: Record<string, { userId: string; email: string; name: string; scope: string; role?: string }> = {
  'owner-token': { userId: 'owner-1', email: 'owner@example.com', name: 'Propietaria', scope: 'openid email profile', role: 'owner' },
  'colega-token': { userId: 'colega-1', email: 'colega@example.com', name: 'Colega Docente', scope: 'openid email profile' },
  'staff-token': { userId: 'staff-1', email: 'staff@example.com', name: 'Personal', scope: 'openid email profile' },
};

function currentToken(): string | null {
  try {
    const explicit = localStorage.getItem(TOKEN_KEY);
    if (explicit) return explicit;
    return localStorage.getItem(ADMIN_FLAG) === '1' ? 'owner-token' : null;
  } catch {
    return null;
  }
}

function authHeaders(): Record<string, string> {
  const token = currentToken();
  return token ? { authorization: `Bearer ${token}` } : {};
}

async function request(method: string, url: string, body?: unknown, config?: { params?: Record<string, any> }): Promise<ApiResponse> {
  const query = config?.params ? '?' + new URLSearchParams(config.params as Record<string, string>).toString() : '';
  const res = await fetch(url + query, {
    method,
    headers: { 'content-type': 'application/json', ...authHeaders() },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    const err: any = new Error(data?.error ?? res.statusText);
    err.response = { status: res.status, data };
    throw err;
  }
  return { data };
}

export const api = {
  get: (url: string, config?: { params?: Record<string, any>; [k: string]: any }) => request('GET', url, undefined, config),
  post: (url: string, data?: any) => request('POST', url, data ?? {}),
  put: (url: string, data?: any) => request('PUT', url, data ?? {}),
  delete: (url: string, config?: { params?: Record<string, any>; [k: string]: any }) => request('DELETE', url, undefined, config),
};

export interface AuthUser {
  userId: string;
  email?: string;
  name?: string;
  scope: string;
  role?: string;
}

export const auth = {
  async getUser(): Promise<AuthUser | null> {
    const token = currentToken();
    return token && USERS[token] ? USERS[token] : null;
  },
  async signInWithRedirect(): Promise<void> {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.setItem(ADMIN_FLAG, '1');
    window.location.reload();
  },
  async signOut(): Promise<void> {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(ADMIN_FLAG);
  },
  isSignedIn(): boolean {
    return currentToken() !== null;
  },
  async getAccessToken(): Promise<string | null> {
    return currentToken();
  },
};

/* Invitaciones: lee appdeploy_invite de la URL y lo guarda para la sesión, como el SDK real. */
export const invitesClient = {
  getPendingCode(): string | null {
    try {
      const fromHash = new URLSearchParams((window.location.hash.split('?')[1] ?? '')).get('appdeploy_invite');
      const fromSearch = new URLSearchParams(window.location.search).get('appdeploy_invite');
      const fromUrl = fromHash ?? fromSearch;
      if (fromUrl) sessionStorage.setItem(INVITE_KEY, fromUrl);
      return sessionStorage.getItem(INVITE_KEY);
    } catch {
      return null;
    }
  },
  clearPendingCode(): void {
    try {
      sessionStorage.removeItem(INVITE_KEY);
    } catch {
      /* nada que limpiar */
    }
  },
  buildJoinUrl(code: string, options?: { path?: string }): string {
    const path = options?.path ?? '#/join';
    return `${window.location.origin}/${path}${path.includes('?') ? '&' : '?'}appdeploy_invite=${code}`;
  },
};

export interface WsConnection {
  connectionId: string | null;
  ready: Promise<void>;
  onMessage(fn: (message: any) => void): void;
  onOpen(fn: () => void): void;
  onClose(fn: () => void): void;
  onError(fn: (err: any) => void): void;
  disconnect(): void;
}

/* Tiempo real: una conexión EventSource por pestaña. El servidor de pruebas entrega cada envío a su conexión. */
export const ws = {
  connect(): WsConnection {
    const id = 'conn-' + Math.random().toString(36).slice(2, 12);
    const es = new EventSource('/__ws?conn=' + id);
    let onMsg: (m: any) => void = () => undefined;
    const ready = new Promise<void>((resolve, reject) => {
      es.onopen = () => resolve();
      es.onerror = () => {
        if (es.readyState === EventSource.CLOSED) reject(new Error('ws closed'));
      };
    });
    es.onmessage = (ev) => {
      try {
        onMsg(JSON.parse(ev.data));
      } catch {
        /* mensaje no JSON */
      }
    };
    return {
      connectionId: id,
      ready,
      onMessage(fn) {
        onMsg = fn;
      },
      onOpen() {},
      onClose() {},
      onError() {},
      disconnect() {
        es.close();
      },
    };
  },
};
