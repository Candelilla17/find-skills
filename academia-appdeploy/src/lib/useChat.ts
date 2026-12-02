import { useCallback, useEffect, useState } from 'react';
import type { Canal } from './api';
import { useLiveFeed } from './live';
import type { ChatMessage } from './types';

type ChatEvent = { type: 'chat.message'; message: ChatMessage };

/** Mensajes del chat general: carga inicial y actualizaciones en tiempo real sin duplicados. */
export function useChat(loader: () => Promise<{ messages: ChatMessage[] }>, enabled: boolean, canal: Canal) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    loader()
      .then((res) => {
        if (!cancelled) setMessages(res.messages);
      })
      .catch(() => {
        if (!cancelled) setError('No se pudo cargar el chat. Intente de nuevo.');
      })
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  useLiveFeed(
    enabled ? { entityType: 'chat', entityId: 'general', ...canal } : null,
    (data) => {
      const event = data as ChatEvent;
      if (event?.type !== 'chat.message' || !event.message) return;
      setMessages((prev) => (prev.some((m) => m.id === event.message.id) ? prev : [...prev, event.message]));
    },
  );

  const add = useCallback((message: ChatMessage) => {
    setMessages((prev) => (prev.some((m) => m.id === message.id) ? prev : [...prev, message]));
  }, []);

  return { messages, loaded, error, add };
}

