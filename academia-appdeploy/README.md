# Academia Ambiental Virtual · Panamá

Aula virtual para la formación en **legislación ambiental** y **áreas protegidas**, pensada para AppDeploy (frontend React + backend con base de datos, tiempo real y roles).

## Funciones

**Estudiante**
- Entrada por enlace: solo su nombre, sin contraseña.
- Bienvenida y programa con las unidades de los tres módulos.
- Tres módulos, con 4 unidades cada uno, reflexión por unidad y evaluación de 5 preguntas: 1) Fundamentos de la gestión ambiental, 2) Legislación ambiental, 3) Áreas protegidas. Cada módulo se habilita al aprobar el anterior.
- Sala de simulación: 3 escenarios de decisiones con retroalimentación inmediata y acta final.
- Calendario académico, actualizado en vivo.
- Repositorio de enlaces, con filtro por módulo.
- Clases grabadas, con YouTube y Vimeo incrustados.
- Foro y chat de la clase, en tiempo real.
- Portafolio docente.

**Administración**
- Centro de mando: indicadores, tabla de estudiantes y actividad en vivo.
- Calendario, repositorio y clases grabadas: publicar y eliminar.
- Moderación del foro.
- Chat con los estudiantes; los anuncios se destacan.
- Portafolio docente.
- Equipo: invitar administradores por correo con roles de AppDeploy, y retirar miembros.
- Configuración: nota mínima, nombre del curso y duración.

Las respuestas correctas y las decisiones correctas de las simulaciones **solo existen en el servidor**: el navegador nunca las recibe. El foro y el chat no muestran identificadores de estudiante: cada mensaje lleva una etiqueta pública aleatoria.

Los dos temas son distintos a propósito: el aula del estudiante es luminosa y cálida; el centro de mando es oscuro, técnico y denso.

## Estructura

```
backend/
  index.ts          rutas principales: contenido, estudiantes, chat, suscripciones, administración
  extra-routes.ts   calendario, repositorio, clases, foro, portafolio y equipo
  collections.ts    validación de cada entrada (fechas, enlaces https, longitudes, rangos)
  logic.ts          reglas del progreso: desbloqueo, calificación, puntos y simulaciones
  store.ts          acceso a la base de datos con listas acotadas
  content.ts        módulos, evaluaciones, escenarios, bienvenida y programa (respuestas solo en servidor)
  realtime-subscribers.ts, realtime.ts   plantilla de AppDeploy (sin cambios)
src/
  App.tsx           enrutador por hash y conexión única de tiempo real
  views/            entrada de estudiantes, aceptación de invitación al equipo
  student/          aula: inicio, programa, módulos, simulación, calendario, repositorio,
                    clases, foro, chat, docentes
  admin/            panel: centro de mando, calendario, repositorio, clases, foro, chat,
                    portafolio, equipo, configuración
  components/       panel de chat compartido
  lib/              API, tiempo real con reconexión, sesión, rutas, aula (lógica compartida)
public/resources/   imágenes institucionales
tests/tests.json    pruebas de AppDeploy (5 flujos, uno de sanidad)
dev/                pruebas locales (no se despliegan)
```

## Permisos y datos

- **Estudiante**: se identifica con un código generado al entrar. Solo lee y escribe su propio avance. Lee y escribe en el chat y el foro.
- **Visitante**: ve la bienvenida, el calendario, el repositorio, las clases y el portafolio. No ve datos de estudiantes ni el chat.
- **Administración**: rutas `/api/admin/*` protegidas con `requireAuth()` y `requireRole('admin')`. El propietario cumple el rol automáticamente. Un administrador invita a otro administrador; el personal sin rol no entra.
- **Invitaciones**: se crean con `roles.invite` y se aceptan con `roles.acceptInvite` desde la cuenta del invitado. La invitación vence a los 14 días y se usa una sola vez.
- **Tiempo real**: no hay canales públicos. Un estudiante se suscribe a `chat:general`, `foro:general` y `calendario:general` solo con su identificador válido (`/api/clase/:id/suscripciones`). La administración se suscribe con sesión de administrador (`/api/admin/subscriptions`) a esos mismos canales y al panel `admin:dashboard`. Cualquier otro canal se rechaza.
- **Evaluaciones**: la respuesta solo informa la nota, si se aprobó y los intentos restantes. Nunca devuelve la clave de respuestas. Cada módulo admite tres intentos calificados.
- **Validación**: los enlaces deben ser https; las fechas deben existir; los módulos solo pueden ser 0, 1, 2 o 3; los textos tienen longitud máxima.
- **Límites**: 1 000 registros por consulta; mensajes de hasta 500 caracteres; publicaciones del foro de hasta 1 000; reflexiones de hasta 2 000.

## Pruebas locales

Las pruebas usan un doble local del SDK de AppDeploy (`dev/shims/`), así que corren sin desplegar.

```bash
cd dev
npm install
npm run test:backend        # 24 pruebas de backend: permisos, calificación, tiempo real, chat, foro, equipo
npx tsc -p tsconfig.check.json   # tipos estrictos del frontend
cd .. && npx vite build --config dev/vite.local.config.ts
cd dev && PORT=4180 npm run serve &
# Navegador (Playwright instalado en tu equipo):
node e2e-academia.cjs       # 30 comprobaciones: aula, administrador en vivo, chat, móvil
node e2e-features.cjs       # 23 comprobaciones: calendario, repositorio, clases, foro, portafolio, equipo
```

El backend se revisa con `npx tsc -p tsconfig.backend.json`. Ese chequeo muestra dos avisos de `realtime-subscribers.ts`, que es código de la plantilla de AppDeploy y no se usa en tiempo de ejecución.

Estado actual: **24/24 backend, tipos del frontend sin errores, 30/30 y 23/23 en navegador.**

## Despliegue en AppDeploy

**Pendiente.** La cuenta indicó `deploy_app_allowed: false` (acceso de despliegue vencido). Cuando se renueve el acceso:

1. Crear la app con `frontend+backend` y plantilla `react-vite`, con estos archivos.
2. Subir las tres imágenes de `public/resources/` con el flujo de recursos de AppDeploy.
3. Ejecutar `tests/tests.json` en la plataforma.

## Limitaciones conocidas

- **Sin contraseña para estudiantes**: quien tenga el enlace puede entrar con cualquier nombre. Quien conozca el identificador de un estudiante puede actuar como él, por eso ese identificador no aparece en ninguna respuesta pública. Para evaluaciones con valor académico conviene un inicio de sesión institucional.
- **Archivos**: el repositorio y las clases publican enlaces. Subir archivos requiere el almacenamiento de AppDeploy, que todavía no está integrado.
- **Moderación del chat**: solo hay límite de longitud. La administración lee todo el chat y el foro.
- **Historial**: el chat y el foro muestran los últimos mensajes (hasta 200 y 300), leyendo como máximo 1 000.
- **Sin límite de frecuencia**: no hay control de velocidad en publicaciones ni en inicios de sesión.
- **Contenido jurídico**: viene del prototipo. Debe verificarse con la normativa vigente antes de usarlo en formación real.
- **Gestión académica de estudiantes**: no hay alta ni baja de estudiantes desde el panel; cada participante entra por enlace.
