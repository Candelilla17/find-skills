import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Send } from 'lucide-react';
import type { ChatMessage } from '../lib/types';
import { shortTime } from '../lib/format';

type Props = {
  variant: 'student' | 'admin';
  messages: ChatMessage[];
  loaded: boolean;
  error: string;
  /** Etiqueta pública del autor actual (la del estudiante o "admin"). */
  selfTag: string;
  onSend: (text: string) => Promise<ChatMessage>;
  onSent: (message: ChatMessage) => void;
  onError: (message: string) => void;
};

const MAX = 500;

export default function ChatPanel({ variant, messages, loaded, error, selfTag, onSend, onSent, onError }: Props) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  async function submit(e?: FormEvent) {
    e?.preventDefault();
    const clean = text.trim();
    if (!clean || sending) return;
    setSending(true);
    try {
      const message = await onSend(clean);
      onSent(message);
      setText('');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'No se pudo enviar el mensaje.');
    } finally {
      setSending(false);
    }
  }

  function onKey(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void submit();
    }
  }

  const isMine = (m: ChatMessage) => (variant === 'admin' ? m.authorRole === 'admin' : m.authorTag === selfTag);

  return (
    <div className={`chat-panel chat-${variant}`}>
      <div className="chat-list" ref={listRef} aria-live="polite">
        {!loaded && !error && <p className="chat-empty">Cargando mensajes…</p>}
        {error && <p className="chat-empty chat-error">{error}</p>}
        {loaded && messages.length === 0 && (
          <p className="chat-empty">Aún no hay mensajes. Inicie la conversación con sus compañeros.</p>
        )}
        {messages.map((m) => {
          const mine = isMine(m);
          const official = m.authorRole === 'admin';
          return (
            <div key={m.id} className={`bubble-row ${mine ? 'mine' : ''}`}>
              <div className={`bubble ${official ? 'official' : ''} ${mine ? 'mine' : ''}`}>
                <div className="bubble-meta">
                  <span className="bubble-name">{official ? 'Administración' : m.authorName}</span>
                  <span className="bubble-time">{shortTime(m.createdAt)}</span>
                </div>
                <p>{m.text}</p>
              </div>
            </div>
          );
        })}
      </div>

      <form className="chat-form" onSubmit={submit}>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value.slice(0, MAX))}
          onKeyDown={onKey}
          rows={2}
          placeholder={variant === 'admin' ? 'Escriba un anuncio para el grupo…' : 'Escriba su mensaje…'}
          aria-label="Mensaje"
        />
        <div className="chat-form-foot">
          <span className="muted small">
            {text.length}/{MAX}
          </span>
          <button type="submit" className="btn-neon" disabled={sending || !text.trim()}>
            <Send size={16} aria-hidden="true" /> {sending ? 'Enviando…' : 'Enviar'}
          </button>
        </div>
      </form>
    </div>
  );
}
