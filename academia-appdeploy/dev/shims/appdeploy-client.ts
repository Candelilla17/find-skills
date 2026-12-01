/* Doble local de @appdeploy/client para pruebas en el navegador. Solo local; en AppDeploy se usa el cliente real. */

export interface ApiResponse {
  data: any;
}

const TOKEN_KEY = 'harness-admin';

function authHeaders(): Record<string, string> {
  try {
    return localStorage.getItem(TOKEN_KEY) === '1' ? { authorization: 'Bearer owner-token' } : {};
  } catch {
    return {};
  }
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
    return localStorage.getItem(TOKEN_KEY) === '1'
      ? { userId: 'owner-1', email: 'owner@example.com', name: 'Propietaria', scope: 'openid email profile', role: 'owner' }
      : null;
  },
  async signInWithRedirect(): Promise<void> {
    localStorage.setItem(TOKEN_KEY, '1');
    window.location.reload();
  },
  async signOut(): Promise<void> {
    localStorage.removeItem(TOKEN_KEY);
  },
  isSignedIn(): boolean {
    return localStorage.getItem(TOKEN_KEY) === '1';
  },
  async getAccessToken(): Promise<string | null> {
    return localStorage.getItem(TOKEN_KEY) === '1' ? 'owner-token' : null;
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
