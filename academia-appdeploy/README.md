# Academia Ambiental Virtual · Panamá

Aula virtual para la formación en **legislación ambiental** y **áreas protegidas**, pensada para AppDeploy (frontend React + backend con base de datos, tiempo real y roles).

## Qué incluye

| Para el estudiante | Para el administrador |
|---|---|
| Entrada por enlace: solo su nombre, **sin contraseña**. | Acceso con su cuenta de AppDeploy. El propietario recibe el rol de administrador automáticamente. |
| Inicio con progreso, puntos y ruta del curso. | **Centro de mando** con indicadores y tabla de estudiantes que se actualiza en tiempo real. |
| 2 módulos con 4 unidades cada uno, reflexión por unidad y evaluación de 5 preguntas. | **Actividad en vivo**: cada avance aparece sin recargar la página. |
| Sala de simulación: 3 escenarios de decisiones con retroalimentación y acta. | **Chat** con los estudiantes, con anuncios destacados. |
| **Chat de la clase** en tiempo real. | **Configuración**: nota mínima y datos del curso. |

El módulo 2 se habilita al aprobar el módulo 1 (calificación de 80 o más). Las respuestas correctas y las decisiones correctas de las simulaciones **solo existen en el servidor**: el navegador nunca las recibe.

Los dos temas son distintos a propósito: el aula del estudiante es luminosa y cálida; el centro de mando es oscuro, técnico y denso.

## Estructura

```
backend/          API de AppDeploy (router, base de datos, tiempo real)
  index.ts        rutas públicas, de estudiantes y de administración
  logic.ts        reglas del progreso (desbloqueo, calificación, puntos)
  store.ts        acceso a la base de datos con listas acotadas
  content.ts      módulos, evaluaciones y escenarios (con respuestas, solo servidor)
  realtime-subscribers.ts, realtime.ts   plantilla de AppDeploy (sin cambios)
src/
  App.tsx         enrutador por hash y conexión única de tiempo real
  views/Landing   entrada de estudiantes
  student/        aula del estudiante (inicio, módulos, simulación, chat)
  admin/          centro de mando (centro, chat, configuración)
  components/     panel de chat compartido
  lib/            API, tiempo real con reconexión, sesión, rutas, formato
public/resources/ imágenes institucionales
tests/tests.json  pruebas de AppDeploy (5 flujos, uno de sanidad)
dev/              pruebas locales (no se despliegan)
```

## Permisos y datos

- **Estudiante**: identificado por un código generado al entrar. Solo puede leer y escribir su propio avance. Puede leer el chat y escribir en él.
- **Administrador**: rutas `/api/admin/*` protegidas con `requireAuth()` y `requireRole('admin')`. El propietario de la app cumple el rol automáticamente.
- **Tiempo real**: el canal `admin:dashboard` solo se abre con sesión de administrador; el canal `chat:general` está abierto a participantes. Cualquier otro canal se rechaza.
- **Límites**: listas acotadas a 1 000 registros por consulta; mensajes de hasta 500 caracteres; reflexiones de hasta 2 000.

## Pruebas locales

Las pruebas usan un doble local del SDK de AppDeploy (`dev/shims/`), así que corren sin desplegar.

```bash
cd dev
npm install
npm run test:backend        # 14 pruebas de backend: permisos, calificación, tiempo real, chat
npm run check               # tipos estrictos del frontend
cd .. && npx vite build --config dev/vite.local.config.ts
cd dev && PORT=4180 npm run serve &
# Navegador (Playwright instalado en tu equipo):
node e2e-academia.cjs       # 29 comprobaciones: estudiante, administrador en vivo, chat, móvil
```

Estado actual: **14/14 backend, tipos estrictos sin errores, 29/29 en navegador.**

## Despliegue en AppDeploy

**Pendiente.** Al preparar esta versión, la cuenta indicó `deploy_app_allowed: false` (acceso de despliegue vencido). Cuando se renueve el acceso:

1. Crear la app con `frontend+backend` y plantilla `react-vite`, con estos archivos.
2. Subir las tres imágenes de `public/resources/` con el flujo de recursos de AppDeploy.
3. Ejecutar `tests/tests.json` en la plataforma.

## Limitaciones conocidas

- **Sin contraseña**: cualquiera con el enlace puede entrar con un nombre. Quien conozca el identificador de un estudiante puede actuar como él. Es aceptable para un curso abierto; para evaluaciones con valor académico conviene un inicio de sesión institucional.
- **Chat sin moderación**: solo hay límite de longitud. El administrador puede leer todo.
- **Historial del chat**: se muestran hasta 200 mensajes, leyendo como máximo 1 000.
- **Del prototipo original no se incluyeron** calendario, repositorio, clases grabadas, foro y gestión de usuarios y recursos. El chat reemplaza al foro. Pueden añadirse como siguiente paso.
- **Contenido jurídico**: viene del prototipo. Debe verificarse con la normativa vigente antes de usarlo en formación real.
