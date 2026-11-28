# DuoKey

Chat con mensajes cifrados de doble clave y videollamadas tipo Zoom (WebRTC en malla).
Pensado para usarse desde el móvil y el ordenador (diseño responsive, sin instalación).

## Estado

- Código completo en esta carpeta, listo para desplegar con AppDeploy (`frontend+backend`, plantilla `react-vite`).
- **Sin desplegar**: la ventana de despliegue gratuita de la cuenta expiró el 26-nov-2026 y AppDeploy no permite publicar apps nuevas. Para publicarla hace falta un plan Lite o Plus.

## Cómo funciona el cifrado (doble clave)

Cada mensaje se cifra con una clave AES-256-GCM derivada de dos secretos:

1. **Clave 1 (identidad):** ECDH P-256 entre la clave privada de cada usuario (no exportable, guardada en IndexedDB de su dispositivo) y la clave pública del otro, publicada en el servidor.
2. **Clave 2 (frase secreta):** una frase que acordáis fuera de la app. Se endurece con PBKDF2 (310 000 iteraciones).

HKDF-SHA256 combina ambas. Sin las dos no hay descifrado. Además, el remitente y la conversación se pasan como datos autenticados (AAD), así que un mensaje no puede moverse a otra conversación ni atribuirse a otro autor.

El servidor solo guarda claves públicas, texto cifrado, IV y marcas de tiempo. Nunca ve la frase secreta ni las claves privadas.

## Videollamadas

- Salas de 6 caracteres. Crear, unirse, silenciar, apagar cámara, compartir pantalla y salir.
- Malla WebRTC con negociación "perfect negotiation" (resuelve offers simultáneas).
- Señalización por el WebSocket de AppDeploy (`entity_type: 'call'`). El contenido del vídeo va directo entre navegadores (DTLS-SRTP).
- Recomendado hasta 4-6 participantes.

## Archivos

| Ruta | Qué hace |
| --- | --- |
| `backend/chat-routes.ts` | Rutas: usuarios, mensajes cifrados y señalización de llamadas |
| `src/lib/crypto.ts` | Identidades, derivación de la doble clave, cifrado/descifrado |
| `src/lib/realtime.ts` | Conexión WebSocket y suscripciones |
| `src/lib/call.ts` | Sesión de videollamada (malla WebRTC) |
| `src/lib/errors.ts` | Mensajes de error legibles |
| `src/components/Main.tsx` | Alta de identidad y pestañas Mensajes / Videollamada |
| `src/components/Chat.tsx` | Chat cifrado en tiempo real |
| `src/components/VideoCall.tsx` | Interfaz de sala de videollamada |
| `tests/tests.json` | 4 pruebas E2E (una marcada como `sanity`) |

## Cambios sobre los archivos de la plantilla

Al desplegar como app nueva, aplicar estos `diffs` sobre los archivos que genera la plantilla `react-vite` y `frontend+backend`:

- `backend/index.ts`: añadir `import { chatRoutes } from "./chat-routes";` después de la importación de `realtime-subscribers`, y `...chatRoutes,` después de `...realtimeSubscriptionRoutes,`.
- `src/App.tsx`: importar `Main` desde `./components/Main` y sustituir `<div className="app">APP_CONTENT</div>` por `<Main />`.
- `index.html`: `<title>APP_TITLE</title>` → `<title>DuoKey</title>`.
- `src/index.css`: sustituir `/* STYLES */` por estilos base del `body` (fondo `#0b1020`, texto `#e5e7eb`, `margin: 0`).

No hace falta añadir dependencias: todo usa APIs nativas del navegador (WebCrypto, WebRTC, IndexedDB).

## Limitaciones conocidas

- **Sin autenticación de cuenta:** cualquiera puede reclamar un nombre de usuario libre. Para cuentas reales conviene activar el SDK `auth` de AppDeploy.
- **Sin verificación de claves:** no hay "números de seguridad". Si el servidor sustituyera una clave pública, el atacante seguiría sin poder descifrar, porque no conoce la clave 2. Sí podría interrumpir la conversación.
- **Pérdida de dispositivo:** la clave privada vive solo en ese navegador. Si se borran los datos del sitio, esa identidad se pierde y no hay recuperación.
- **Sin TURN:** conexiones muy restrictivas (NAT simétrico, algunas redes corporativas) pueden no llegar a conectar sin un servidor TURN.
- **Lectura sin sesión:** `GET /api/messages` usa el parámetro `me` sin verificarlo. Solo devuelve texto cifrado, pero con auth real debería comprobarse.
- **Sin reconexión automática:** si se cae el WebSocket hay que recargar para volver a suscribirse.
