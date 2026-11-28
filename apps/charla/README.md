# Charla

Chat sencillo para charlar en salas con un apodo, sin cuentas ni contraseñas. Cada mensaje puede enviarse **normal** o **cifrado con una contraseña** que eliges en ese momento.

## Estado

- Código completo y compilado (TypeScript sin errores, con tipos del SDK simulados).
- **Sin desplegar:** la cuenta de AppDeploy sigue en plan gratuito y no permite publicar apps nuevas (`deploy_app_allowed: false`). Hace falta un plan Lite o Plus.
- **Sin probar en navegador:** las pruebas E2E de `tests/tests.json` no se han ejecutado.

## Qué hace

- Pantalla de bienvenida con un apodo (2-20 caracteres). Se recuerda en este dispositivo.
- Salas por nombre (`general` por defecto). Las cinco últimas quedan como acceso rápido.
- Mensajes en tiempo real: lo que escribe alguien aparece al instante en las demás pantallas de la sala.
- Botón **🔓 Normal / 🔒 Cifrado** para cambiar el modo de envío.
- Mensajes cifrados: se ven como «🔒 Mensaje cifrado» hasta que alguien escribe la contraseña. Quien lo envió también necesita escribirla para abrirlo, salvo que lo acabe de enviar en esa misma sesión.

## Cómo funciona el cifrado

- La contraseña pasa por PBKDF2-SHA256 (310 000 iteraciones) con una sal aleatoria por mensaje, y la clave resultante cifra con AES-256-GCM.
- El nombre de la sala va como dato autenticado: un mensaje cifrado copiado a otra sala no se puede abrir.
- El servidor solo guarda la sal, el IV y el texto cifrado. Nunca ve la contraseña ni el texto.
- Si la contraseña es incorrecta, el mensaje no se abre. No hay forma de recuperarlo sin ella.
- Los mensajes normales **no** están cifrados: el servidor los guarda en claro.

## Archivos

| Ruta | Qué hace |
| --- | --- |
| `backend/chat-routes.ts` | Rutas: listar mensajes de una sala y enviar mensajes normales o cifrados |
| `src/lib/crypto.ts` | Cifrado y descifrado de mensajes con contraseña |
| `src/lib/realtime.ts` | Conexión WebSocket y suscripción a salas |
| `src/lib/errors.ts` | Mensajes de error legibles |
| `src/App.tsx` | Bienvenida con apodo y cabecera |
| `src/components/Room.tsx` | Selector de sala, lista de mensajes y redactor |
| `src/components/MessageBubble.tsx` | Burbuja de mensaje, normal o cifrada |
| `tests/tests.json` | 3 pruebas E2E (una marcada como `sanity`) |

## Cambios sobre la plantilla

Para desplegar como app nueva (`frontend+backend`, `react-vite`):

- `backend/index.ts`: igual que en DuoKey. Importar `chatRoutes` desde `./chat-routes` y añadir `...chatRoutes,` después de `...realtimeSubscriptionRoutes,`.
- `src/App.tsx`: reemplazar la función `App` de la plantilla por el contenido de `src/App.tsx` (incluye su `import` de `Room`).
- `index.html`: `<title>APP_TITLE</title>` → `<title>Charla</title>`.
- `src/index.css`: sustituir `/* STYLES */` por `body { margin: 0; background: #fff8f1; color: #44403c; font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; }`.

No hacen falta dependencias nuevas.

## Limitaciones conocidas

- **Sin cuentas:** cualquiera puede usar cualquier apodo, también uno ya usado.
- **Salas abiertas:** quien conozca el nombre de una sala puede entrar y leer sus mensajes normales.
- **Historial limitado:** se cargan hasta 200 mensajes por sala, sin paginar. En salas muy activas hay que añadir paginación.
- **Sin borrado ni edición** de mensajes.
- **Sin reconexión automática:** si se corta el WebSocket hay que recargar para volver a recibir mensajes en directo.
- **Contraseña fuera de banda:** la contraseña del mensaje hay que darla por otro canal. Si se olvida, el mensaje queda perdido.
- **Primera carga de una sala nueva:** el listado asume que la tabla de la sala ya existe o que la plataforma la crea vacía. Hay que comprobarlo en la primera prueba de despliegue.

## APK para Android

Carpeta `android/`: contenedor WebView que muestra Charla a pantalla completa. La lógica está en la web, así que la APK necesita la dirección pública donde esté desplegada la app.

Compilar (requiere JDK 17+ y Android SDK con la plataforma 34):

```bash
cd apps/charla/android
./gradlew assembleDebug -PappUrl=https://tu-app.example/
```

La APK queda en `android/app/build/outputs/apk/debug/app-debug.apk`. Sin `-PappUrl` la app muestra una pantalla que indica cómo configurarla.

Limitaciones de la APK:
- Es una APK de depuración, firmada con la clave de depuración. Para publicarla en Google Play hace falta una clave de firma propia y una compilación `release`.
- Usa el icono por defecto de Android.
- Requiere conexión: no funciona sin internet.

### Descargar la APK

La APK de depuración sin dirección configurada está en `apps/charla/dist/charla-debug.apk`. Para descargarla desde el móvil o el ordenador, abre el enlace raw de la rama:

https://github.com/Candelilla17/find-skills/raw/claude/gracious-lamport-0zixho/apps/charla/dist/charla-debug.apk

Como es de depuración, Android pedirá permitir la instalación desde fuentes desconocidas. Hasta que Charla esté desplegada, la APK solo muestra el aviso de configuración.
