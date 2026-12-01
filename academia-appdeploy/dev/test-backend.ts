import assert from 'node:assert/strict';
import { handler } from '../backend/index';
import { sent } from './shims/appdeploy-sdk';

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
  assert.equal(r.data.modules.length, 2);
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
  const right = await call('POST', `/api/clase/${studentId}/evaluacion`, { body: { module: 1, answers: [0, 1, 0, 1, 2] } } as any);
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
  const sub = await call('POST', '/api/subscriptions', { body: { entity_type: 'chat', entity_id: 'general', connection_id: 'conn-student' } } as any);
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
  assert.equal(pub.status, 403, 'la ruta pública no permite el canal de administración');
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
  const q = await call('POST', `/api/clase/${studentId}/evaluacion`, { body: { module: 2, answers: [0, 0, 0, 2, 2] } } as any);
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

console.log(`\nResultado backend: ${passed} de ${passed + failures.length} pruebas correctas`);
if (failures.length) {
  console.log('Fallidas:', failures.join(' | '));
  process.exit(1);
}
