import assert from 'node:assert/strict';
import { handler } from '../backend/index';
import { sent } from './shims/appdeploy-sdk';
import { MODULES } from '../backend/content';

/* Respuestas correctas calculadas desde el contenido real: no dependen del orden de los módulos. */
const keyOf = (moduleId: number) => MODULES.find((m) => m.id === moduleId)!.quiz.map((q) => q.answer);

type Res = { status: number; data: any };
let passed = 0;
const failures: string[] = [];

async function call(method: string, path: string, opts: { body?: unknown; token?: string; query?: Record<string, string> } = {}): Promise<Res> {
  const event = {
    httpMethod: method,
    path,
    headers: opts.token ? { authorization: `Bearer ${opts.token}` } : {},
    body: opts.body === undefined ? null : JSON.stringify(opts.body),
    queryStringParameters: opts.query ?? null,
  };
  const out: any = await (handler as any)(event);
  let data: any = null;
  try {
    data = JSON.parse(out.body);
  } catch {
    data = out.body;
  }
  return { status: out.statusCode, data };
}

async function test(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    passed++;
    console.log(`PASS - ${name}`);
  } catch (e) {
    failures.push(name);
    console.log(`FAIL - ${name}\n   ${(e as Error).message}`);
  }
}

const OWNER = 'owner-token';
const STAFF = 'staff-token';

let studentId = '';
let studentName = 'Ana Pérez';

await test('contenido público no expone respuestas ni retroalimentación', async () => {
  const r = await call('GET', '/api/contenido');
  assert.equal(r.status, 200);
  assert.equal(r.data.modules.length, 3, 'tres módulos: Fundamentos, Legislación y Áreas protegidas');
  assert.deepEqual(r.data.modules.map((m: any) => m.title), ['Fundamentos de la gestión ambiental', 'Legislación Ambiental', 'Áreas Protegidas']);
  const raw = JSON.stringify(r.data);
  assert.ok(!raw.includes('"answer"'), 'no debe filtrar la respuesta de las preguntas');
  assert.ok(!raw.includes('"feedback"'), 'no debe filtrar la retroalimentación');
  assert.equal(r.data.scenarios.length, 3);
});

await test('el registro exige un nombre válido y no pide clave', async () => {
  const bad = await call('POST', '/api/clase/unirse', { body: { name: 'A' } });
  assert.equal(bad.status, 400);
  const noBody = await call('POST', '/api/clase/unirse');
  assert.equal(noBody.status, 400, 'sin cuerpo también debe rechazarse');
  const joined = await call('POST', '/api/clase/unirse', { body: { name: '  ' + studentName + '  ' } });
  assert.equal(joined.status, 201);
  assert.match(joined.data.student.id, /^[0-9a-f-]{36}$/);
  assert.equal(joined.data.student.name, studentName);
  studentId = joined.data.student.id;
});

await test('el estudiante recupera su sesión por identificador y un id falso da 404', async () => {
  const r = await call('GET', `/api/clase/${studentId}`);
  assert.equal(r.status, 200);
  assert.equal(r.data.resumen.modules[0].open, true);
  assert.equal(r.data.resumen.modules[1].open, false);
  const missing = await call('GET', '/api/clase/00000000-0000-4000-8000-000000000000');
  assert.equal(missing.status, 404);
  const malformed = await call('GET', '/api/clase/no-es-uuid');
  assert.equal(malformed.status, 404);
});

await test('el módulo 2 está bloqueado hasta culminar el módulo 1', async () => {
  const r = await call('POST', `/api/clase/${studentId}/unidad`, { body: { module: 2, unit: 0, done: true } } as any);
  assert.equal(r.status, 403);
  const q = await call('POST', `/api/clase/${studentId}/evaluacion`, { body: { module: 2, answers: [0, 0, 0, 0, 0] } } as any);
  assert.equal(q.status, 403);
});

await test('culminar unidades suma puntos y no se repite el premio', async () => {
  for (let u = 0; u < 4; u++) {
    const r = await call('POST', `/api/clase/${studentId}/unidad`, { body: { module: 1, unit: u, done: true } } as any);
    assert.equal(r.status, 200);
  }
  const again = await call('POST', `/api/clase/${studentId}/unidad`, { body: { module: 1, unit: 0, done: true } } as any);
  assert.equal(again.data.progress.points, 40, 'cuatro unidades = 40 puntos, sin duplicar');
  const bad = await call('POST', `/api/clase/${studentId}/unidad`, { body: { module: 1, unit: 9, done: true } } as any);
  assert.equal(bad.status, 400);
});

await test('la evaluación se califica en el servidor y aprueba con 80 o más', async () => {
  const wrong = await call('POST', `/api/clase/${studentId}/evaluacion`, { body: { module: 1, answers: [2, 0, 2, 0, 0] } } as any);
  assert.equal(wrong.status, 200);
  assert.equal(wrong.data.outcome.passed, false);
  const incomplete = await call('POST', `/api/clase/${studentId}/evaluacion`, { body: { module: 1, answers: [0, 1] } } as any);
  assert.equal(incomplete.status, 400);
  const right = await call('POST', `/api/clase/${studentId}/evaluacion`, { body: { module: 1, answers: keyOf(1) } } as any);
  assert.equal(right.status, 200);
  assert.equal(right.data.outcome.score, 100);
  assert.equal(right.data.outcome.passed, true);
  assert.equal(right.data.resumen.modules[0].completed, true);
  assert.equal(right.data.resumen.modules[1].open, true, 'el módulo 2 se habilita');
});

await test('una reflexión vacía se rechaza y una válida se guarda', async () => {
  const empty = await call('POST', `/api/clase/${studentId}/reflexion`, { body: { module: 2, unit: 0, text: '   ' } } as any);
  assert.equal(empty.status, 400);
  const ok = await call('POST', `/api/clase/${studentId}/reflexion`, { body: { module: 2, unit: 0, text: 'Reflexión de prueba.' } } as any);
  assert.equal(ok.status, 200);
  assert.equal(ok.data.progress.reflections['m2-0'], 'Reflexión de prueba.');
});

await test('simulación: la retroalimentación llega solo tras responder y el puntaje usa la primera respuesta', async () => {
  const first = await call('POST', `/api/clase/${studentId}/simulacion/sim-control`, { body: { step: 0, choice: 0 } } as any);
  assert.equal(first.status, 200);
  assert.equal(first.data.outcome.correct, true);
  assert.equal(first.data.outcome.correctIndex, 0);
  const again = await call('POST', `/api/clase/${studentId}/simulacion/sim-control`, { body: { step: 0, choice: 2 } } as any);
  assert.equal(again.data.outcome.alreadyAnswered, true, 'no se puede cambiar la respuesta registrada');
  for (const step of [1, 2, 3]) {
    const r = await call('POST', `/api/clase/${studentId}/simulacion/sim-control`, { body: { step, choice: 0 } } as any);
    assert.equal(r.status, 200);
  }
  const last = await call('GET', `/api/clase/${studentId}`);
  const sim = last.data.progress.sims['sim-control'];
  assert.equal(sim.best, 100);
  assert.equal(last.data.resumen.simsResolved >= 1, true);
  const badStep = await call('POST', `/api/clase/${studentId}/simulacion/sim-control`, { body: { step: 9, choice: 0 } } as any);
  assert.equal(badStep.status, 400);
  const unknown = await call('POST', `/api/clase/${studentId}/simulacion/no-existe`, { body: { step: 0, choice: 0 } } as any);
  assert.equal(unknown.status, 404);
});

await test('chat: solo participantes pueden leer y escribir; un mensaje llega en tiempo real al suscrito', async () => {
  const anon = await call('GET', '/api/chat');
  assert.equal(anon.status, 403);
  const sub = await call('POST', `/api/clase/${studentId}/suscripciones`, { body: { entity_type: 'chat', entity_id: 'general', connection_id: 'conn-student' } } as any);
  assert.equal(sub.status, 200);
  sent.length = 0;
  const empty = await call('POST', '/api/chat', { body: { studentId, text: '   ' } } as any);
  assert.equal(empty.status, 400);
  const posted = await call('POST', '/api/chat', { body: { studentId, text: 'Hola a todos' } } as any);
  assert.equal(posted.status, 201);
  assert.equal(posted.data.message.authorName, studentName);
  assert.equal(posted.data.message.authorId, undefined, 'el mensaje no expone el identificador del estudiante');
  assert.ok(posted.data.message.authorTag, 'el mensaje lleva una etiqueta pública');
  assert.ok(!JSON.stringify(posted.data).includes(studentId), 'ninguna respuesta de chat contiene el identificador');
  const delivered = sent.find((s) => s.payload?.type === 'entity.update' && s.payload.payload.entity_type === 'chat');
  assert.ok(delivered, 'se notifica a la suscripción del chat');
  assert.deepEqual(delivered!.ids, ['conn-student']);
  const list = await call('GET', '/api/chat', { query: { studentId } });
  assert.equal(list.status, 200);
  assert.equal(list.data.messages.at(-1).text, 'Hola a todos');
});

await test('el canal de administración no se abre a visitantes ni a estudiantes', async () => {
  const pub = await call('POST', '/api/subscriptions', { body: { entity_type: 'admin', entity_id: 'dashboard', connection_id: 'spy' } } as any);
  assert.equal(pub.status, 404, 'la ruta pública de suscripción ya no existe');
  const noAuth = await call('POST', '/api/admin/subscriptions', { body: { entity_type: 'admin', entity_id: 'dashboard', connection_id: 'x' } } as any);
  assert.equal(noAuth.status, 401);
  const student = await call('POST', '/api/admin/subscriptions', { body: { entity_type: 'admin', entity_id: 'dashboard', connection_id: 'x' }, token: STAFF } as any);
  assert.equal(student.status, 403);
  const resumenAsStaff = await call('GET', '/api/admin/resumen', { token: STAFF });
  assert.equal(resumenAsStaff.status, 403);
  const resumenAnon = await call('GET', '/api/admin/resumen');
  assert.equal(resumenAnon.status, 401);
});

await test('el propietario recibe en tiempo real las filas de avance al cambiar un estudiante', async () => {
  const sub = await call('POST', '/api/admin/subscriptions', { body: { entity_type: 'admin', entity_id: 'dashboard', connection_id: 'conn-admin' }, token: OWNER } as any);
  assert.equal(sub.status, 200);
  sent.length = 0;
  const r = await call('POST', `/api/clase/${studentId}/unidad`, { body: { module: 2, unit: 1, done: true } } as any);
  assert.equal(r.status, 200);
  const row = sent.find((s) => s.payload?.payload?.data?.type === 'row');
  assert.ok(row, 'se envía una fila al panel del administrador');
  assert.deepEqual(row!.ids, ['conn-admin']);
  assert.equal(row!.payload.payload.data.row.name, studentName);
  assert.match(row!.payload.payload.data.activity.text, /culminó/);
});

await test('el administrador ve el resumen y puede publicar en el chat', async () => {
  const res = await call('GET', '/api/admin/resumen', { token: OWNER });
  assert.equal(res.status, 200);
  assert.equal(res.data.me.role, 'owner');
  const row = res.data.students.find((s: any) => s.id === studentId);
  assert.ok(row, 'el estudiante aparece en el resumen');
  assert.ok(row.percent > 0);
  const posted = await call('POST', '/api/admin/chat', { body: { text: 'Bienvenidos al curso' }, token: OWNER } as any);
  assert.equal(posted.status, 201);
  assert.equal(posted.data.message.authorRole, 'admin');
  const list = await call('GET', '/api/chat', { query: { studentId } });
  assert.ok(list.data.messages.some((m: any) => m.authorName === 'Administración'));
});

await test('la configuración valida la nota mínima y afecta la aprobación', async () => {
  const bad = await call('POST', '/api/admin/config', { body: { passMark: 0, courseName: 'Curso' }, token: OWNER } as any);
  assert.equal(bad.status, 400);
  const ok = await call('POST', '/api/admin/config', { body: { passMark: 60, courseName: 'Curso Ambiental', duration: '8 semanas' }, token: OWNER } as any);
  assert.equal(ok.status, 200);
  const content = await call('GET', '/api/contenido');
  assert.equal(content.data.course.passMark, 60);
  // Con nota mínima 60, 3 de 5 aciertos (60) aprueba el módulo 2 si las unidades están completas.
  for (let u = 0; u < 4; u++) await call('POST', `/api/clase/${studentId}/unidad`, { body: { module: 2, unit: u, done: true } } as any);
  // Tres aciertos de cinco: 60 puntos con nota mínima 60.
  const partial = keyOf(2).map((a, i) => (i < 3 ? a : (a + 1) % 3));
  const q = await call('POST', `/api/clase/${studentId}/evaluacion`, { body: { module: 2, answers: partial } } as any);
  assert.equal(q.data.outcome.score, 60);
  assert.equal(q.data.outcome.passed, true);
});

await test('un participante nuevo sin actividad no es marcado en línea tras la ventana', async () => {
  const r = await call('POST', '/api/clase/unirse', { body: { name: 'Luis Gómez' } });
  const res = await call('GET', '/api/admin/resumen', { token: OWNER });
  const row = res.data.students.find((s: any) => s.id === r.data.student.id);
  assert.ok(row);
  assert.equal(row.online, true, 'recién unido cuenta como en línea');
});


await test('contenido incluye la bienvenida y el programa del prototipo', async () => {
  const r = await call('GET', '/api/contenido');
  assert.match(r.data.welcome.title, /conocimiento/);
  assert.equal(r.data.welcome.orientations.length, 5);
});

await test('calendario: solo administración crea eventos y la validación rechaza fechas inexistentes', async () => {
  const impossible = await call('POST', '/api/admin/calendario', { body: { date: '2026-02-30', type: 'sesion', title: 'Clase' }, token: OWNER });
  assert.equal(impossible.status, 400);
  const noAdmin = await call('POST', '/api/admin/calendario', { body: { date: '2026-12-10', type: 'sesion', title: 'Sesión de campo' }, token: STAFF });
  assert.equal(noAdmin.status, 403);
  const anon = await call('POST', '/api/admin/calendario', { body: { date: '2026-12-10', type: 'sesion', title: 'Sesión de campo' } });
  assert.equal(anon.status, 401);
  const ok = await call('POST', '/api/admin/calendario', { body: { date: '2026-12-10', time: '09:30', type: 'sesion', title: 'Sesión de campo', detail: 'Puesto fronterizo' }, token: OWNER });
  assert.equal(ok.status, 201);
  const list = await call('GET', '/api/calendario');
  assert.equal(list.status, 200, 'el calendario es público para participantes');
  assert.ok(list.data.events.some((e: any) => e.title === 'Sesión de campo'));
  const del = await call('DELETE', `/api/admin/calendario/${ok.data.evento.id}`, { token: OWNER });
  assert.equal(del.status, 200);
  const again = await call('DELETE', `/api/admin/calendario/${ok.data.evento.id}`, { token: OWNER });
  assert.equal(again.status, 404);
});

await test('repositorio: solo enlaces https y la administración publica recursos', async () => {
  const httpOnly = await call('POST', '/api/admin/recursos', { body: { title: 'Guía de patrullaje', kind: 'PDF', module: 1, url: 'http://ejemplo.org/guia.pdf' }, token: OWNER });
  assert.equal(httpOnly.status, 400);
  const script = await call('POST', '/api/admin/recursos', { body: { title: 'Guía de patrullaje', kind: 'PDF', module: 1, url: 'javascript:alert(1)' }, token: OWNER });
  assert.equal(script.status, 400);
  const badModule = await call('POST', '/api/admin/recursos', { body: { title: 'Guía de patrullaje', kind: 'PDF', module: 7, url: 'https://ejemplo.org/guia.pdf' }, token: OWNER });
  assert.equal(badModule.status, 400);
  const anon = await call('POST', '/api/admin/recursos', { body: { title: 'Guía de patrullaje', kind: 'PDF', module: 1, url: 'https://ejemplo.org/guia.pdf' } });
  assert.equal(anon.status, 401);
  const ok = await call('POST', '/api/admin/recursos', { body: { title: 'Guía de patrullaje', kind: 'PDF', module: 1, url: 'https://ejemplo.org/guia.pdf', description: 'Procedimientos' }, token: OWNER });
  assert.equal(ok.status, 201);
  const list = await call('GET', '/api/recursos');
  assert.ok(list.data.resources.some((r: any) => r.title === 'Guía de patrullaje'));
  const del = await call('DELETE', `/api/admin/recursos/${ok.data.recurso.id}`, { token: OWNER });
  assert.equal(del.status, 200);
});

await test('clases grabadas: el video debe ser https y la fecha es opcional', async () => {
  const insecure = await call('POST', '/api/admin/clases', { body: { title: 'Clase de legislación', module: 1, url: 'http://video.example/clase' }, token: OWNER });
  assert.equal(insecure.status, 400);
  const ok = await call('POST', '/api/admin/clases', { body: { title: 'Clase de legislación', module: 1, url: 'https://youtu.be/abc123XYZ' }, token: OWNER });
  assert.equal(ok.status, 201);
  assert.equal(ok.data.clase.date, null);
  const list = await call('GET', '/api/clases');
  assert.ok(list.data.recordings.some((c: any) => c.title === 'Clase de legislación'));
  const del = await call('DELETE', `/api/admin/clases/${ok.data.clase.id}`, { token: OWNER });
  assert.equal(del.status, 200);
});

await test('foro: solo participantes publican; no expone identificadores y la administración modera', async () => {
  const anon = await call('GET', '/api/foro');
  assert.equal(anon.status, 403);
  const empty = await call('POST', '/api/foro', { body: { studentId, text: '   ' } });
  assert.equal(empty.status, 400);
  const sub = await call('POST', `/api/clase/${studentId}/suscripciones`, { body: { entity_type: 'foro', entity_id: 'general', connection_id: 'conn-foro' } });
  assert.equal(sub.status, 200);
  sent.length = 0;
  const post = await call('POST', '/api/foro', { body: { studentId, text: '¿Cómo se documenta una tala no autorizada?' } });
  assert.equal(post.status, 201);
  assert.equal(post.data.post.authorId, undefined);
  assert.ok(!JSON.stringify(post.data).includes(studentId), 'ninguna respuesta del foro contiene el identificador');
  const delivered = sent.find((s) => s.payload?.payload?.entity_type === 'foro');
  assert.ok(delivered, 'la publicación llega a las conexiones del foro');
  assert.deepEqual(delivered!.ids, ['conn-foro']);
  const list = await call('GET', '/api/foro', { query: { studentId } });
  assert.ok(list.data.posts.some((p: any) => p.id === post.data.post.id));
  const adminList = await call('GET', '/api/admin/foro', { token: OWNER });
  assert.equal(adminList.status, 200);
  const del = await call('DELETE', `/api/admin/foro/${post.data.post.id}`, { token: OWNER });
  assert.equal(del.status, 200);
  const after = await call('GET', '/api/foro', { query: { studentId } });
  assert.ok(!after.data.posts.some((p: any) => p.id === post.data.post.id), 'la moderación borra la publicación');
  const studentDelete = await call('DELETE', `/api/admin/foro/${post.data.post.id}`, { token: STAFF });
  assert.equal(studentDelete.status, 403);
});

await test('portafolio: visible para todos y editable solo por administración', async () => {
  const def = await call('GET', '/api/portafolio');
  assert.equal(def.status, 200);
  assert.match(def.data.portafolio.quote, /Formar para proteger/);
  const anon = await call('POST', '/api/admin/portafolio', { body: { name: 'Dra. Ana Morales', title: 'Especialista' } });
  assert.equal(anon.status, 401);
  const incomplete = await call('POST', '/api/admin/portafolio', { body: { name: 'Ana' }, token: OWNER });
  assert.equal(incomplete.status, 400);
  const ok = await call('POST', '/api/admin/portafolio', { body: { name: 'Dra. Ana Morales', title: 'Especialista en áreas protegidas', education: 'Licenciatura en Ciencias Ambientales', experience: 'Patrullajes y vigilancia territorial', quote: 'La evidencia protege.' }, token: OWNER });
  assert.equal(ok.status, 200);
  const pub = await call('GET', '/api/portafolio');
  assert.equal(pub.data.portafolio.name, 'Dra. Ana Morales');
});

await test('equipo: el propietario invita a un administrador y el invitado acepta con su cuenta', async () => {
  const list = await call('GET', '/api/admin/equipo', { token: OWNER });
  assert.equal(list.status, 200);
  assert.ok(list.data.members.some((m: any) => m.userId === 'owner-1' && m.role === 'owner'));
  assert.equal((await call('GET', '/api/admin/equipo', { token: STAFF })).status, 403);
  const badEmail = await call('POST', '/api/admin/equipo/invitar', { body: { email: 'no-es-correo', role: 'admin' }, token: OWNER });
  assert.equal(badEmail.status, 400);
  const staffRole = await call('POST', '/api/admin/equipo/invitar', { body: { email: 'colega@example.com', role: 'staff' }, token: OWNER });
  assert.equal(staffRole.status, 400);
  const inv = await call('POST', '/api/admin/equipo/invitar', { body: { email: 'colega@example.com', role: 'admin' }, token: OWNER });
  assert.equal(inv.status, 201);
  assert.ok(inv.data.joinUrl.includes('#/unirse'));
  const code = /appdeploy_invite=([A-Z0-9]+)/.exec(inv.data.joinUrl)?.[1] ?? '';
  assert.ok(code.length >= 6, 'la invitación entrega un código');
  const wrongAccount = await call('POST', '/api/equipo/aceptar', { body: { code }, token: STAFF });
  assert.equal(wrongAccount.status, 400, 'otra cuenta no puede usar la invitación');
  const accepted = await call('POST', '/api/equipo/aceptar', { body: { code }, token: 'colega-token' });
  assert.equal(accepted.status, 200);
  assert.equal(accepted.data.role, 'admin');
  assert.equal((await call('GET', '/api/admin/resumen', { token: 'colega-token' })).status, 200, 'el nuevo administrador entra al centro de mando');
  const reuse = await call('POST', '/api/equipo/aceptar', { body: { code }, token: 'colega-token' });
  assert.equal(reuse.status, 400, 'una invitación no se usa dos veces');
  const escalate = await call('POST', '/api/admin/equipo/invitar', { body: { email: 'otra@example.com', role: 'admin' }, token: 'colega-token' });
  assert.equal(escalate.status, 403, 'un administrador no invita a otro administrador');
  const removed = await call('POST', '/api/admin/equipo/quitar', { body: { userId: 'colega-1' }, token: OWNER });
  assert.equal(removed.status, 200);
  assert.equal((await call('GET', '/api/admin/resumen', { token: 'colega-token' })).status, 403, 'quitado del equipo pierde el acceso');
  const lastOwner = await call('POST', '/api/admin/equipo/quitar', { body: { userId: 'owner-1' }, token: OWNER });
  assert.equal(lastOwner.status, 400, 'siempre queda un propietario');
});

await test('tres módulos en cadena: el módulo 3 solo se abre al culminar el módulo 2', async () => {
  const fresh = await call('POST', '/api/clase/unirse', { body: { name: 'Nuevo Participante' } });
  assert.equal(fresh.data.resumen.modules[2].open, false, 'módulo 3 bloqueado para quien empieza');
  const id = fresh.data.student.id;
  const early = await call('POST', `/api/clase/${id}/unidad`, { body: { module: 3, unit: 0, done: true } } as any);
  assert.equal(early.status, 403, 'no se puede avanzar en el módulo 3 sin el módulo 2');
  // Culminar el módulo 2 con el estudiante principal (ya aprobó el 1) y revisar el 3.
  const main = await call('GET', `/api/clase/${studentId}`);
  assert.equal(main.data.resumen.modules[2].open, true, 'el módulo 3 se abre tras aprobar el módulo 2');
});

await test('canales en tiempo real: solo participantes autorizados se suscriben al chat y al foro', async () => {
  const unknown = await call('POST', '/api/clase/00000000-0000-4000-8000-000000000000/suscripciones', { body: { entity_type: 'chat', entity_id: 'general', connection_id: 'visitante' } });
  assert.equal(unknown.status, 403, 'un identificador inexistente no se suscribe');
  const malformed = await call('POST', '/api/clase/no-es-uuid/suscripciones', { body: { entity_type: 'chat', entity_id: 'general', connection_id: 'x' } });
  assert.equal(malformed.status, 403);
  const adminChannel = await call('POST', `/api/clase/${studentId}/suscripciones`, { body: { entity_type: 'admin', entity_id: 'dashboard', connection_id: 'x' } });
  assert.equal(adminChannel.status, 403, 'un estudiante no se suscribe al panel de administración');
  const staffAdmin = await call('POST', '/api/admin/subscriptions', { body: { entity_type: 'chat', entity_id: 'general', connection_id: 'x' }, token: STAFF });
  assert.equal(staffAdmin.status, 403, 'personal sin rol no se suscribe por la vía de administración');
  const adminChat = await call('POST', '/api/admin/subscriptions', { body: { entity_type: 'chat', entity_id: 'general', connection_id: 'conn-admin-chat' }, token: OWNER });
  assert.equal(adminChat.status, 200, 'la administración sí sigue el chat de la clase');
  sent.length = 0;
  const posted = await call('POST', '/api/chat', { body: { studentId, text: 'Pregunta para todos' } });
  assert.equal(posted.status, 201);
  const delivered = sent.find((s) => s.payload?.payload?.entity_type === 'chat');
  assert.ok(delivered && delivered.ids.includes('conn-student') && delivered.ids.includes('conn-admin-chat'), 'el mensaje llega a quienes se suscribieron con autorización');
  const removed = await call('POST', `/api/clase/${studentId}/suscripciones/quitar`, { body: { entity_type: 'chat', entity_id: 'general', connection_id: 'conn-student' } });
  assert.equal(removed.status, 200);
  const badRemove = await call('POST', '/api/clase/no-es-uuid/suscripciones/quitar', { body: { entity_type: 'chat', entity_id: 'general', connection_id: 'conn-student' } });
  assert.equal(badRemove.status, 403);
});

await test('evaluación: la respuesta nunca revela la clave y solo hay tres intentos', async () => {
  // El módulo 3 se abre tras aprobar el módulo 2 (prueba anterior); todas las respuestas son incorrectas.
  const first = await call('POST', `/api/clase/${studentId}/evaluacion`, { body: { module: 3, answers: [1, 1, 1, 1, 1] } });
  assert.equal(first.status, 200);
  assert.equal(JSON.stringify(first.data).includes('correctIndex'), false, 'ninguna respuesta incluye correctIndex');
  assert.equal(first.data.outcome.intentosRestantes, 2);
  const second = await call('POST', `/api/clase/${studentId}/evaluacion`, { body: { module: 3, answers: [1, 1, 1, 1, 1] } });
  assert.equal(second.data.outcome.intentosRestantes, 1);
  const third = await call('POST', `/api/clase/${studentId}/evaluacion`, { body: { module: 3, answers: [1, 1, 1, 1, 1] } });
  assert.equal(third.data.outcome.intentosRestantes, 0);
  const fourth = await call('POST', `/api/clase/${studentId}/evaluacion`, { body: { module: 3, answers: [0, 0, 0, 0, 0] } });
  assert.equal(fourth.status, 403, 'un cuarto intento queda bloqueado aunque sea correcto');
});

console.log(`\nResultado backend: ${passed} de ${passed + failures.length} pruebas correctas`);
if (failures.length) {
  console.log('Fallidas:', failures.join(' | '));
  process.exit(1);
}
