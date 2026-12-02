import { router, json, error, requireAuth, requireRole, type RouterRoutes } from '@appdeploy/sdk';

import { MODULES, SCENARIOS, SIM_PASS, WELCOME } from './content';
import { extraRoutes } from './extra-routes';
import { addSubscription, notifySubscribers, removeSubscriptions } from './realtime-subscribers';
import {
  applyQuiz,
  MAX_QUIZ_ATTEMPTS,
  quizAttemptsUsed,
  applyReflection,
  applySimStep,
  applyUnit,
  buildRow,
  cleanName,
  cleanText,
  emptyProgress,
  isInt,
  moduleOpen,
  type ProgressRecord,
} from './logic';
import {
  createStudent,
  getConfig,
  getProgress,
  getStudent,
  listMessages,
  listStudents,
  postMessage,
  progressFor,
  saveConfig,
  saveProgress,
  touchStudent,
  type CourseConfig,
  type StudentRecord,
} from './store';

/* Entidades en tiempo real. El canal de administración nunca es público. */
const CHAT_KEY = 'chat:general';
const ADMIN_KEY = 'admin:dashboard';
const FORO_KEY = 'foro:general';
const CALENDARIO_KEY = 'calendario:general';
/* Estudiantes: solo canales de la clase, siempre con su identificador validado. */
const STUDENT_CHANNELS = new Set([CHAT_KEY, FORO_KEY, CALENDARIO_KEY]);
/* Administración: canales de la clase más el panel de control. */
const ADMIN_CHANNELS = new Set([CHAT_KEY, FORO_KEY, CALENDARIO_KEY, ADMIN_KEY]);
const PING_THROTTLE_MS = 20_000;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function bodyOf(body: unknown): Record<string, unknown> {
  return body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
}

async function findStudent(id: string | undefined): Promise<StudentRecord | null> {
  if (!id || !UUID.test(id)) return null;
  return getStudent(id);
}

function publicContent(config: CourseConfig) {
  return {
    course: { name: config.courseName, duration: config.duration, passMark: config.passMark, simPass: SIM_PASS, maxAttempts: MAX_QUIZ_ATTEMPTS },
    welcome: WELCOME,
    modules: MODULES.map((m) => ({
      id: m.id,
      title: m.title,
      subtitle: m.subtitle,
      goal: m.goal,
      units: m.units,
      quiz: m.quiz.map((q) => ({ q: q.q, options: q.options })),
    })),
    scenarios: SCENARIOS.map((s) => ({
      id: s.id,
      title: s.title,
      level: s.level,
      role: s.role,
      setting: s.setting,
      relatedModule: s.relatedModule,
      steps: s.steps.map((st) => ({ title: st.title, context: st.context, question: st.question, options: st.options })),
    })),
  };
}

function studentView(student: StudentRecord, progress: ProgressRecord, now: number) {
  return {
    student: { id: student.id, name: student.name, joinedAt: student.joinedAt, tag: student.tag },
    progress,
    resumen: buildRow(student, progress, MODULES, SCENARIOS, now),
  };
}

async function publishRow(student: StudentRecord, progress: ProgressRecord, text: string) {
  const now = Date.now();
  const row = buildRow(student, progress, MODULES, SCENARIOS, now);
  await notifySubscribers('admin', 'dashboard', { type: 'row', row, activity: { at: now, text } });
}

function parseSubscription(body: unknown) {
  const b = bodyOf(body);
  const entity_type = typeof b.entity_type === 'string' ? b.entity_type : '';
  const entity_id = typeof b.entity_id === 'string' ? b.entity_id : '';
  const connection_id = typeof b.connection_id === 'string' ? b.connection_id : '';
  return entity_type && entity_id && connection_id ? { entity_type, entity_id, connection_id } : null;
}

const ADMIN_GUARD = [requireAuth(), requireRole('admin')];

const coreRoutes: RouterRoutes = {
  'GET /api/_healthcheck': [async () => json({ message: 'Success' })],

  /* ---------- Contenido público (sin respuestas) ---------- */
  'GET /api/contenido': [async () => json(publicContent(await getConfig()))],

  /* ---------- Acceso de estudiantes por enlace, sin clave ---------- */
  'POST /api/clase/unirse': [
    async ({ body }) => {
      const name = cleanName(bodyOf(body).name);
      if (!name) return error('Escriba su nombre (de 2 a 60 caracteres).', 400);
      const now = Date.now();
      const student: StudentRecord = { id: crypto.randomUUID(), name, joinedAt: now, lastSeenAt: now, tag: crypto.randomUUID().slice(0, 8) };
      await createStudent(student);
      const progress = await getProgress(student.id);
      await publishRow(student, progress, `${name} se unió a la clase`);
      return json(studentView(student, progress, now), 201);
    },
  ],

  'GET /api/clase/:id': [
    async ({ params }) => {
      const student = await findStudent(params.id);
      if (!student) return error('Participante no encontrado. Ingrese de nuevo con su nombre.', 404);
      const progress = await getProgress(student.id);
      return json(studentView(student, progress, Date.now()));
    },
  ],

  'POST /api/clase/:id/ping': [
    async ({ params }) => {
      const student = await findStudent(params.id);
      if (!student) return error('Participante no encontrado.', 404);
      const now = Date.now();
      if (now - student.lastSeenAt < PING_THROTTLE_MS) return json({ ok: true, throttled: true });
      await touchStudent(student, now);
      await notifySubscribers('admin', 'dashboard', { type: 'presence', id: student.id, lastSeenAt: now });
      return json({ ok: true, throttled: false });
    },
  ],

  'POST /api/clase/:id/unidad': [
    async ({ params, body }) => {
      const student = await findStudent(params.id);
      if (!student) return error('Participante no encontrado.', 404);
      const b = bodyOf(body);
      const mod = MODULES.find((m) => m.id === b.module);
      if (!mod) return error('Módulo no válido.', 400);
      const index = MODULES.indexOf(mod);
      const progress = await getProgress(student.id);
      if (!moduleOpen(progress, MODULES, index)) return error('Este módulo aún está bloqueado.', 403);
      if (!isInt(b.unit, 0, mod.units.length - 1)) return error('Unidad no válida.', 400);
      if (typeof b.done !== 'boolean') return error('Indique si la unidad está culminada.', 400);

      const { progress: next } = applyUnit(progress, mod, b.unit, b.done, Date.now());
      await saveProgress(student.id, next);
      if (b.done) {
        await publishRow(student, next, `${student.name} culminó «${mod.units[b.unit].title}»`);
      }
      return json(studentView(student, next, Date.now()));
    },
  ],

  'POST /api/clase/:id/reflexion': [
    async ({ params, body }) => {
      const student = await findStudent(params.id);
      if (!student) return error('Participante no encontrado.', 404);
      const b = bodyOf(body);
      const mod = MODULES.find((m) => m.id === b.module);
      if (!mod) return error('Módulo no válido.', 400);
      const index = MODULES.indexOf(mod);
      const progress = await getProgress(student.id);
      if (!moduleOpen(progress, MODULES, index)) return error('Este módulo aún está bloqueado.', 403);
      if (!isInt(b.unit, 0, mod.units.length - 1)) return error('Unidad no válida.', 400);
      const text = cleanText(b.text, 2000);
      if (!text) return error('Escriba una reflexión antes de guardar.', 400);

      const next = applyReflection(progress, mod, b.unit, text, Date.now());
      await saveProgress(student.id, next);
      await publishRow(student, next, `${student.name} envió una reflexión en «${mod.units[b.unit].title}»`);
      return json(studentView(student, next, Date.now()));
    },
  ],

  'POST /api/clase/:id/evaluacion': [
    async ({ params, body }) => {
      const student = await findStudent(params.id);
      if (!student) return error('Participante no encontrado.', 404);
      const b = bodyOf(body);
      const mod = MODULES.find((m) => m.id === b.module);
      if (!mod) return error('Módulo no válido.', 400);
      const index = MODULES.indexOf(mod);
      const progress = await getProgress(student.id);
      if (!moduleOpen(progress, MODULES, index)) return error('Este módulo aún está bloqueado.', 403);

      const answers = b.answers;
      const valid =
        Array.isArray(answers) &&
        answers.length === mod.quiz.length &&
        answers.every((a, i) => isInt(a, 0, mod.quiz[i].options.length - 1));
      if (!valid) return error('Responda todas las preguntas antes de enviar la evaluación.', 400);

      if (quizAttemptsUsed(progress, mod) >= MAX_QUIZ_ATTEMPTS) {
        return error('Ya no quedan intentos para esta evaluación.', 403);
      }

      const config = await getConfig();
      const { progress: next, outcome, pointsDelta } = applyQuiz(progress, mod, answers as number[], config.passMark, Date.now());
      await saveProgress(student.id, next);
      const verdict = outcome.passed
        ? 'aprobó'
        : outcome.unitsComplete
          ? 'no alcanzó la nota mínima en'
          : 'presentó (con unidades pendientes)';
      await publishRow(student, next, `${student.name} ${verdict} la evaluación del Módulo ${mod.id}: ${outcome.score}/100`);
      return json({ ...studentView(student, next, Date.now()), outcome, pointsDelta, passMark: config.passMark });
    },
  ],

  'POST /api/clase/:id/simulacion/:sim': [
    async ({ params, body }) => {
      const student = await findStudent(params.id);
      if (!student) return error('Participante no encontrado.', 404);
      const scenario = SCENARIOS.find((s) => s.id === params.sim);
      if (!scenario) return error('Simulación no encontrada.', 404);
      const b = bodyOf(body);
      if (!isInt(b.step, 0, scenario.steps.length - 1)) return error('Paso no válido.', 400);
      const step = scenario.steps[b.step];
      if (!isInt(b.choice, 0, step.options.length - 1)) return error('Opción no válida.', 400);

      const progress = await getProgress(student.id);
      const { progress: next, outcome } = applySimStep(progress, scenario, b.step, b.choice, Date.now());
      if (!outcome.alreadyAnswered) {
        await saveProgress(student.id, next);
        const text = outcome.done
          ? `${student.name} finalizó «${scenario.title}» con ${outcome.score}/100`
          : `${student.name} resolvió un paso de «${scenario.title}»`;
        await publishRow(student, next, text);
      }
      return json({ ...studentView(student, next, Date.now()), outcome });
    },
  ],

  /* ---------- Chat con estudiantes ---------- */
  'GET /api/chat': [
    async ({ query }) => {
      const student = await findStudent(query.studentId);
      if (!student) return error('Ingrese a la clase para ver el chat.', 403);
      return json({ messages: await listMessages(200) });
    },
  ],

  'POST /api/chat': [
    async ({ body }) => {
      const b = bodyOf(body);
      const student = await findStudent(typeof b.studentId === 'string' ? b.studentId : undefined);
      if (!student) return error('Ingrese a la clase para escribir en el chat.', 403);
      const text = cleanText(b.text, 500);
      if (!text) return error('Escriba un mensaje (máximo 500 caracteres).', 400);
      const message = await postMessage({
        authorTag: student.tag,
        authorName: student.name,
        authorRole: 'student',
        text,
        createdAt: Date.now(),
      });
      await notifySubscribers('chat', 'general', { type: 'chat.message', message });
      return json({ message }, 201);
    },
  ],

  /* ---------- Suscripciones en tiempo real ---------- */
  /* Un estudiante solo se suscribe con su identificador válido; la ruta pública ya no existe.
   * Así el contenido del chat y del foro no llega a visitantes ni a conexiones sin inscripción. */
  'POST /api/clase/:id/suscripciones': [
    async ({ params, body }) => {
      const student = await findStudent(params.id);
      if (!student) return error('Ingrese a la clase para recibir actualizaciones.', 403);
      const sub = parseSubscription(body);
      if (!sub) return error('Datos de suscripción incompletos.', 400);
      if (!STUDENT_CHANNELS.has(`${sub.entity_type}:${sub.entity_id}`)) return error('Canal no permitido.', 403);
      await addSubscription(sub.entity_type, sub.entity_id, sub.connection_id);
      return json({ ok: true });
    },
  ],

  'POST /api/clase/:id/suscripciones/quitar': [
    async ({ params, body }) => {
      const student = await findStudent(params.id);
      if (!student) return error('Ingrese a la clase para recibir actualizaciones.', 403);
      const sub = parseSubscription(body);
      if (!sub) return error('Datos de suscripción incompletos.', 400);
      if (!STUDENT_CHANNELS.has(`${sub.entity_type}:${sub.entity_id}`)) return error('Canal no permitido.', 403);
      await removeSubscriptions(sub.entity_type, sub.entity_id, sub.connection_id);
      return json({ ok: true });
    },
  ],

  'POST /api/admin/subscriptions': [
    ...ADMIN_GUARD,
    async ({ body }) => {
      const sub = parseSubscription(body);
      if (!sub) return error('Datos de suscripción incompletos.', 400);
      if (!ADMIN_CHANNELS.has(`${sub.entity_type}:${sub.entity_id}`)) return error('Canal no permitido.', 403);
      await addSubscription(sub.entity_type, sub.entity_id, sub.connection_id);
      return json({ ok: true });
    },
  ],

  'POST /api/admin/subscriptions/remove': [
    ...ADMIN_GUARD,
    async ({ body }) => {
      const sub = parseSubscription(body);
      if (!sub) return error('Datos de suscripción incompletos.', 400);
      if (!ADMIN_CHANNELS.has(`${sub.entity_type}:${sub.entity_id}`)) return error('Canal no permitido.', 403);
      await removeSubscriptions(sub.entity_type, sub.entity_id, sub.connection_id);
      return json({ ok: true });
    },
  ],

  /* ---------- Administración (solo rol admin o propietario) ---------- */
  'GET /api/admin/resumen': [
    ...ADMIN_GUARD,
    async ({ user, role }) => {
      const now = Date.now();
      const config = await getConfig();
      const students = await listStudents();
      const progress = await progressFor(students.map((s) => s.id));
      const rows = students
        .map((s) => buildRow(s, progress.get(s.id) ?? emptyProgress(s.joinedAt), MODULES, SCENARIOS, now))
        .sort((a, b) => b.updatedAt - a.updatedAt);
      return json({
        me: { name: user?.name ?? user?.email ?? 'Administrador', email: user?.email ?? null, role: role?.role ?? 'owner' },
        config,
        modules: MODULES.map((m) => ({ id: m.id, title: m.title })),
        students: rows,
        generatedAt: now,
      });
    },
  ],

  'POST /api/admin/config': [
    ...ADMIN_GUARD,
    async ({ body }) => {
      const b = bodyOf(body);
      if (!isInt(b.passMark, 1, 100)) return error('La nota mínima debe ser un número entre 1 y 100.', 400);
      const courseName = cleanText(b.courseName, 120);
      if (!courseName) return error('Indique el nombre del curso.', 400);
      const duration = cleanText(b.duration, 120) ?? 'Por definir por coordinación';
      const config: CourseConfig = { passMark: b.passMark, courseName, duration };
      await saveConfig(config);
      await notifySubscribers('admin', 'dashboard', { type: 'config', config });
      return json({ config });
    },
  ],

  'GET /api/admin/chat': [
    ...ADMIN_GUARD,
    async () => json({ messages: await listMessages(200) }),
  ],

  'POST /api/admin/chat': [
    ...ADMIN_GUARD,
    async ({ body }) => {
      const text = cleanText(bodyOf(body).text, 500);
      if (!text) return error('Escriba un mensaje (máximo 500 caracteres).', 400);
      const message = await postMessage({
        authorTag: 'admin',
        authorName: 'Administración',
        authorRole: 'admin',
        text,
        createdAt: Date.now(),
      });
      await notifySubscribers('chat', 'general', { type: 'chat.message', message });
      return json({ message }, 201);
    },
  ],
};

export const handler = router({ ...coreRoutes, ...extraRoutes });
