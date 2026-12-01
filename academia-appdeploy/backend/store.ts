/* Acceso a la base de datos de AppDeploy. Todas las lecturas de listas están acotadas. */

import { db } from '@appdeploy/sdk';
import { DEFAULT_CONFIG } from './content';
import { emptyProgress, type ProgressRecord } from './logic';

export type StudentRecord = { id: string; name: string; joinedAt: number; lastSeenAt: number; tag: string };
export type ChatMessage = {
  id: string;
  /** Etiqueta pública y aleatoria del autor. Nunca es el identificador de estudiante (que sirve como credencial). */
  authorTag: string;
  authorName: string;
  authorRole: 'student' | 'admin';
  text: string;
  createdAt: number;
};
export type CourseConfig = { passMark: number; courseName: string; duration: string };

const STUDENTS = 'students';
const PROGRESS = 'progress';
const CONFIG = 'config';
const CHAT = 'chat_general';
const CONFIG_ID = 'main';

const LIST_PAGE = 100;
const MAX_PAGES = 10;

export async function getStudent(id: string): Promise<StudentRecord | null> {
  const [rec] = await db.get<StudentRecord>(STUDENTS, [id], { consistent: true });
  if (!rec) return null;
  return { id, name: rec.name, joinedAt: rec.joinedAt, lastSeenAt: rec.lastSeenAt, tag: rec.tag };
}

/** Crea el participante y su registro de avance con el mismo identificador. */
export async function createStudent(student: StudentRecord): Promise<void> {
  const [s] = await db.tx.add(STUDENTS, [student]);
  if (!s) throw new Error('El participante ya existe.');
  const [p] = await db.tx.add(PROGRESS, [{ id: student.id, ...emptyProgress(student.joinedAt) }]);
  if (!p) throw new Error('No se pudo crear el registro de avance.');
}

export async function touchStudent(student: StudentRecord, lastSeenAt: number): Promise<void> {
  const [ok] = await db.update(STUDENTS, [{ id: student.id, record: { ...student, lastSeenAt } }]);
  if (!ok) throw new Error('No se pudo actualizar el participante.');
}

export async function getProgress(id: string): Promise<ProgressRecord> {
  const [rec] = await db.get<ProgressRecord>(PROGRESS, [id], { consistent: true });
  return rec ?? emptyProgress(Date.now());
}

export async function saveProgress(id: string, progress: ProgressRecord): Promise<void> {
  const [ok] = await db.update(PROGRESS, [{ id, record: { id, ...progress } }]);
  if (!ok) throw new Error('No se pudo guardar el avance.');
}

export async function listStudents(): Promise<StudentRecord[]> {
  const out: StudentRecord[] = [];
  let nextToken: string | undefined;
  for (let page = 0; page < MAX_PAGES; page++) {
    const res = await db.list<StudentRecord>(STUDENTS, { limit: LIST_PAGE, nextToken });
    for (const item of res.items) {
      out.push({ id: String(item.id), name: item.name, joinedAt: item.joinedAt, lastSeenAt: item.lastSeenAt, tag: item.tag });
    }
    if (!res.nextToken) break;
    nextToken = res.nextToken;
  }
  return out;
}

export async function progressFor(ids: string[]): Promise<Map<string, ProgressRecord>> {
  const map = new Map<string, ProgressRecord>();
  for (let i = 0; i < ids.length; i += LIST_PAGE) {
    const chunk = ids.slice(i, i + LIST_PAGE);
    const recs = await db.get<ProgressRecord>(PROGRESS, chunk);
    chunk.forEach((id, j) => {
      const rec = recs[j];
      if (rec) map.set(id, rec);
    });
  }
  return map;
}

export async function getConfig(): Promise<CourseConfig> {
  const [rec] = await db.get<Partial<CourseConfig>>(CONFIG, [CONFIG_ID], { consistent: true });
  return {
    passMark: rec?.passMark ?? DEFAULT_CONFIG.passMark,
    courseName: rec?.courseName ?? DEFAULT_CONFIG.courseName,
    duration: rec?.duration ?? DEFAULT_CONFIG.duration,
  };
}

export async function saveConfig(next: CourseConfig): Promise<void> {
  await db.tx.add(CONFIG, [{ id: CONFIG_ID, ...DEFAULT_CONFIG }]);
  const [ok] = await db.update(CONFIG, [{ id: CONFIG_ID, record: { id: CONFIG_ID, ...next } }]);
  if (!ok) throw new Error('No se pudo guardar la configuración.');
}

export async function postMessage(msg: Omit<ChatMessage, 'id'>): Promise<ChatMessage> {
  const full: ChatMessage = { id: crypto.randomUUID(), ...msg };
  const [ok] = await db.tx.add(CHAT, [full]);
  if (!ok) throw new Error('No se pudo guardar el mensaje.');
  return full;
}

/** Últimos mensajes en orden cronológico. Lee como máximo MAX_PAGES páginas. */
export async function listMessages(limit: number): Promise<ChatMessage[]> {
  const out: ChatMessage[] = [];
  let nextToken: string | undefined;
  for (let page = 0; page < MAX_PAGES; page++) {
    const res = await db.list<ChatMessage>(CHAT, { limit: LIST_PAGE, nextToken });
    for (const item of res.items) {
      out.push({
        id: String(item.id),
        authorTag: item.authorTag,
        authorName: item.authorName,
        authorRole: item.authorRole,
        text: item.text,
        createdAt: item.createdAt,
      });
    }
    if (!res.nextToken) break;
    nextToken = res.nextToken;
  }
  return out.sort((a, b) => a.createdAt - b.createdAt).slice(-limit);
}
