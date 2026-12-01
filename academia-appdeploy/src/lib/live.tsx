import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api, ws } from '@appdeploy/client';

/* Conexión única de tiempo real. Cada vista se suscribe a su entidad y recibe sus actualizaciones. */

export type LiveStatus = 'connecting' | 'live' | 'offline';

type Entry = {
  id: number;
  entityType: string;
  entityId: string;
  subPath: string;
  unsubPath: string;
  onData: (data: unknown) => void;
};

type LiveApi = {
  status: LiveStatus;
  subscribe: (entry: Omit<Entry, 'id'>) => () => void;
};

const LiveContext = createContext<LiveApi | null>(null);

const MAX_DELAY_MS = 15_000;

export function LiveProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<LiveStatus>('connecting');
  const entries = useRef(new Map<number, Entry>());
  const nextId = useRef(1);
  const connRef = useRef<ReturnType<typeof ws.connect> | null>(null);
  const connIdRef = useRef<string | null>(null);
  const attempts = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  const alive = useRef(true);

  const sendSubscribe = useCallback(async (entry: Entry, connectionId: string) => {
    try {
      await api.post(entry.subPath, {
        entity_type: entry.entityType,
        entity_id: entry.entityId,
        connection_id: connectionId,
      });
    } catch {
      /* sin permiso o sin conexión: la vista muestra su propio estado */
    }
  }, []);

  const connect = useCallback(() => {
    if (!alive.current) return;
    setStatus('connecting');

    let conn: ReturnType<typeof ws.connect>;
    try {
      conn = ws.connect();
    } catch {
      scheduleRetry();
      return;
    }
    connRef.current = conn;

    conn.onMessage((msg: unknown) => {
      const m = msg as { type?: string; payload?: { entity_type?: string; entity_id?: string; data?: unknown } };
      if (m?.type !== 'entity.update' || !m.payload) return;
      for (const entry of entries.current.values()) {
        if (entry.entityType === m.payload.entity_type && entry.entityId === m.payload.entity_id) {
          entry.onData(m.payload.data);
        }
      }
    });

    const fail = () => {
      if (connRef.current !== conn) return;
      connRef.current = null;
      connIdRef.current = null;
      scheduleRetry();
    };
    conn.onClose(fail);
    conn.onError(() => undefined);

    conn.ready
      .then(async () => {
        if (connRef.current !== conn || !alive.current) return;
        attempts.current = 0;
        const id = conn.connectionId as string;
        connIdRef.current = id;
        setStatus('live');
        await Promise.all([...entries.current.values()].map((entry) => sendSubscribe(entry, id)));
      })
      .catch(fail);
  }, [sendSubscribe]);

  function scheduleRetry() {
    if (!alive.current) return;
    setStatus('offline');
    const delay = Math.min(MAX_DELAY_MS, 1500 * 2 ** attempts.current);
    attempts.current += 1;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => connect(), delay);
  }

  useEffect(() => {
    alive.current = true;
    connect();
    return () => {
      alive.current = false;
      window.clearTimeout(timer.current);
      connRef.current?.disconnect();
      connRef.current = null;
      connIdRef.current = null;
    };
  }, [connect]);

  const subscribe = useCallback(
    (partial: Omit<Entry, 'id'>) => {
      const id = nextId.current++;
      const entry: Entry = { ...partial, id };
      entries.current.set(id, entry);
      if (connIdRef.current) void sendSubscribe(entry, connIdRef.current);
      return () => {
        entries.current.delete(id);
        const connectionId = connIdRef.current;
        if (connectionId) {
          void api
            .post(partial.unsubPath, {
              entity_type: partial.entityType,
              entity_id: partial.entityId,
              connection_id: connectionId,
            })
            .catch(() => undefined);
        }
      };
    },
    [sendSubscribe],
  );

  const value = useMemo(() => ({ status, subscribe }), [status, subscribe]);
  return <LiveContext.Provider value={value}>{children}</LiveContext.Provider>;
}

export function useLiveStatus(): LiveStatus {
  const ctx = useContext(LiveContext);
  if (!ctx) throw new Error('useLiveStatus requiere LiveProvider');
  return ctx.status;
}

/** Suscribe la vista a una entidad y entrega cada actualización a onData. */
export function useLiveFeed(
  target: { entityType: string; entityId: string; subPath: string; unsubPath: string } | null,
  onData: (data: unknown) => void,
) {
  const ctx = useContext(LiveContext);
  if (!ctx) throw new Error('useLiveFeed requiere LiveProvider');
  const { subscribe } = ctx;
  const handler = useRef(onData);
  handler.current = onData;

  const key = target ? `${target.entityType}:${target.entityId}:${target.subPath}` : '';
  useEffect(() => {
    if (!target) return undefined;
    return subscribe({
      entityType: target.entityType,
      entityId: target.entityId,
      subPath: target.subPath,
      unsubPath: target.unsubPath,
      onData: (data) => handler.current(data),
    });
  }, [key, subscribe]);
}
