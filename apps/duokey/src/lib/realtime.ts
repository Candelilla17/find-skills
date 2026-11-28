import { api, ws } from '@appdeploy/client';

type Listener = (message: any) => void;

const listeners = new Set<Listener>();
let connecting: Promise<string> | null = null;

/** Abre (una sola vez) la conexión WebSocket y devuelve su connection_id. */
export function getConnectionId(): Promise<string> {
    if (connecting) return connecting;
    const conn = ws.connect();
    conn.onMessage(message => listeners.forEach(fn => fn(message)));
    conn.onClose(() => {
        connecting = null;
    });
    connecting = conn.ready
        .then(() => conn.connectionId as string)
        .catch(err => {
            connecting = null;
            throw err;
        });
    return connecting;
}

export function onRealtime(listener: Listener): () => void {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

export async function subscribe(entityType: string, entityId: string): Promise<void> {
    const connection_id = await getConnectionId();
    await api.post('/api/subscriptions', { entity_type: entityType, entity_id: entityId, connection_id });
}

export async function unsubscribe(entityType: string, entityId: string): Promise<void> {
    const connection_id = await getConnectionId();
    await api.post('/api/subscriptions/remove', { entity_type: entityType, entity_id: entityId, connection_id });
}
