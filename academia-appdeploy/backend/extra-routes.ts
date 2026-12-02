import { error, json, requireAuth, requireRole, roles, isRoleError, type RouterRoutes } from '@appdeploy/sdk';

import { notifySubscribers } from './realtime-subscribers';
import {
  validateEvent,
  validatePortfolio,
  validatePost,
  validateRecording,
  validateResource,
  type EventRecord,
  type PortfolioRecord,
  type PostRecord,
  type RecordingRecord,
  type ResourceRecord,
} from './collections';
import { PORTFOLIO_DEFAULT } from './content';
import { deleteRecord, getPortfolio, getStudent, insertRecord, listRecords, savePortfolio, type StudentRecord } from './store';

/* Colecciones del aula: calendario, repositorio, clases grabadas, foro, portafolio y equipo.
 * Lecturas públicas para participantes; escrituras solo para administración. */

const TABLE = {
  events: 'eventos',
  resources: 'recursos',
  recordings: 'clases',
  posts: 'foro',
} as const;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ADMIN_GUARD = [requireAuth(), requireRole('admin')];

const ROLE_MESSAGES: Record<string, string> = {
  auth_required: 'Debe iniciar sesión para realizar esta acción.',
  role_required: 'No tiene el rol necesario para esta acción.',
  role_not_allowed: 'Su rol no le permite asignar ese rol.',
  unknown_role: 'El rol indicado no existe.',
  last_owner: 'Debe quedar al menos un propietario en la plataforma.',
  user_not_found: 'No se encontró ese usuario.',
  invite_not_found: 'La invitación no existe o ya fue usada.',
  invite_not_allowed: 'Esta invitación corresponde a otra cuenta de correo.',
  invite_expired: 'La invitación venció. Solicite una nueva.',
  invite_revoked: 'La invitación fue revocada.',
};

function bodyOf(body: unknown): Record<string, unknown> {
  return body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
}

async function studentOf(id: unknown): Promise<StudentRecord | null> {
  if (typeof id !== 'string' || !UUID.test(id)) return null;
  return getStudent(id);
}

/** Convierte errores de roles en respuestas HTTP; cualquier otro error sigue su curso. */
function roleFailure(err: unknown) {
  if (isRoleError(err)) {
    const status = err.code === 'role_not_allowed' || err.code === 'role_required' ? 403 : 400;
    return error(ROLE_MESSAGES[err.code] ?? 'No fue posible completar la operación.', status);
  }
  throw err;
}

export const extraRoutes: RouterRoutes = {
  /* ---------- Calendario académico ---------- */
  'GET /api/calendario': [
    async () => {
      const events = await listRecords<EventRecord>(TABLE.events, 500);
      events.sort((a, b) => `${a.date} ${a.time ?? ''}`.localeCompare(`${b.date} ${b.time ?? ''}`));
      return json({ events });
    },
  ],

  'POST /api/admin/calendario': [
    ...ADMIN_GUARD,
    async ({ body }) => {
      const v = validateEvent(bodyOf(body));
      if (!v.ok) return error(v.error, 400);
      const evento: EventRecord = { id: crypto.randomUUID(), createdAt: Date.now(), ...v.value };
      await insertRecord(TABLE.events, evento);
      await notifySubscribers('calendario', 'general', { type: 'calendario.evento', evento });
      return json({ evento }, 201);
    },
  ],

  'DELETE /api/admin/calendario/:id': [
    ...ADMIN_GUARD,
    async ({ params }) => {
      const removed = await deleteRecord(TABLE.events, params.id);
      if (!removed) return error('El evento no existe.', 404);
      await notifySubscribers('calendario', 'general', { type: 'calendario.borrado', id: params.id });
      return json({ ok: true });
    },
  ],

  /* ---------- Repositorio de enlaces ---------- */
  'GET /api/recursos': [
    async () => {
      const resources = await listRecords<ResourceRecord>(TABLE.resources, 500);
      resources.sort((a, b) => b.createdAt - a.createdAt);
      return json({ resources });
    },
  ],

  'POST /api/admin/recursos': [
    ...ADMIN_GUARD,
    async ({ body }) => {
      const v = validateResource(bodyOf(body));
      if (!v.ok) return error(v.error, 400);
      const recurso: ResourceRecord = { id: crypto.randomUUID(), createdAt: Date.now(), ...v.value };
      await insertRecord(TABLE.resources, recurso);
      return json({ recurso }, 201);
    },
  ],

  'DELETE /api/admin/recursos/:id': [
    ...ADMIN_GUARD,
    async ({ params }) => {
      const removed = await deleteRecord(TABLE.resources, params.id);
      if (!removed) return error('El recurso no existe.', 404);
      return json({ ok: true });
    },
  ],

  /* ---------- Clases grabadas ---------- */
  'GET /api/clases': [
    async () => {
      const recordings = await listRecords<RecordingRecord>(TABLE.recordings, 300);
      recordings.sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || b.createdAt - a.createdAt);
      return json({ recordings });
    },
  ],

  'POST /api/admin/clases': [
    ...ADMIN_GUARD,
    async ({ body }) => {
      const v = validateRecording(bodyOf(body));
      if (!v.ok) return error(v.error, 400);
      const clase: RecordingRecord = { id: crypto.randomUUID(), createdAt: Date.now(), ...v.value };
      await insertRecord(TABLE.recordings, clase);
      return json({ clase }, 201);
    },
  ],

  'DELETE /api/admin/clases/:id': [
    ...ADMIN_GUARD,
    async ({ params }) => {
      const removed = await deleteRecord(TABLE.recordings, params.id);
      if (!removed) return error('La clase no existe.', 404);
      return json({ ok: true });
    },
  ],

  /* ---------- Foro ---------- */
  'GET /api/foro': [
    async ({ query }) => {
      const student = await studentOf(query.studentId);
      if (!student) return error('Ingrese a la clase para ver el foro.', 403);
      return json({ posts: await latestPosts() });
    },
  ],

  'POST /api/foro': [
    async ({ body }) => {
      const b = bodyOf(body);
      const student = await studentOf(b.studentId);
      if (!student) return error('Ingrese a la clase para participar en el foro.', 403);
      const v = validatePost(b.text);
      if (!v.ok) return error(v.error, 400);
      const post: PostRecord = {
        id: crypto.randomUUID(),
        authorTag: student.tag,
        authorName: student.name,
        authorRole: 'student',
        text: v.value,
        createdAt: Date.now(),
      };
      await insertRecord(TABLE.posts, post);
      await notifySubscribers('foro', 'general', { type: 'foro.publicacion', post });
      return json({ post }, 201);
    },
  ],

  'GET /api/admin/foro': [...ADMIN_GUARD, async () => json({ posts: await latestPosts() })],

  'DELETE /api/admin/foro/:id': [
    ...ADMIN_GUARD,
    async ({ params }) => {
      const removed = await deleteRecord(TABLE.posts, params.id);
      if (!removed) return error('La publicación no existe.', 404);
      await notifySubscribers('foro', 'general', { type: 'foro.borrado', id: params.id });
      return json({ ok: true });
    },
  ],

  /* ---------- Portafolio docente ---------- */
  'GET /api/portafolio': [
    async () => {
      const portafolio = (await getPortfolio()) ?? { ...PORTFOLIO_DEFAULT, updatedAt: 0 };
      return json({ portafolio });
    },
  ],

  'POST /api/admin/portafolio': [
    ...ADMIN_GUARD,
    async ({ body }) => {
      const v = validatePortfolio(bodyOf(body));
      if (!v.ok) return error(v.error, 400);
      const portafolio: PortfolioRecord = { ...v.value, updatedAt: Date.now() };
      await savePortfolio(portafolio);
      return json({ portafolio });
    },
  ],

  /* ---------- Equipo: invitaciones con roles de AppDeploy ---------- */
  'GET /api/admin/equipo': [
    ...ADMIN_GUARD,
    async () => {
      try {
        return json(await roles.list());
      } catch (err) {
        return roleFailure(err);
      }
    },
  ],

  'POST /api/admin/equipo/invitar': [
    ...ADMIN_GUARD,
    async ({ body }) => {
      const b = bodyOf(body);
      const email = typeof b.email === 'string' ? b.email.trim().toLowerCase() : '';
      if (!EMAIL.test(email) || email.length > 160) return error('Indique un correo electrónico válido.', 400);
      if (b.role !== 'admin') return error('Solo puede invitar con el rol de administrador.', 400);
      try {
        const inv = await roles.invite({ email, role: 'admin', joinPath: '#/unirse' });
        return json({ joinUrl: inv.joinUrl, emailed: inv.emailed, expiresAt: inv.expiresAt }, 201);
      } catch (err) {
        return roleFailure(err);
      }
    },
  ],

  'POST /api/admin/equipo/quitar': [
    ...ADMIN_GUARD,
    async ({ body }) => {
      const userId = typeof bodyOf(body).userId === 'string' ? (bodyOf(body).userId as string) : '';
      if (!userId) return error('Indique el usuario que se quitará del equipo.', 400);
      try {
        await roles.remove({ userId });
        return json({ ok: true });
      } catch (err) {
        return roleFailure(err);
      }
    },
  ],

  'POST /api/equipo/aceptar': [
    requireAuth(),
    async ({ body }) => {
      const code = typeof bodyOf(body).code === 'string' ? (bodyOf(body).code as string) : '';
      if (!code) return error('Falta el código de invitación.', 400);
      try {
        const assignment = await roles.acceptInvite({ code });
        return json({ role: assignment?.role ?? null });
      } catch (err) {
        return roleFailure(err);
      }
    },
  ],
};

async function latestPosts(): Promise<PostRecord[]> {
  const posts = await listRecords<PostRecord>(TABLE.posts, 1000);
  posts.sort((a, b) => a.createdAt - b.createdAt);
  return posts.slice(-300);
}
