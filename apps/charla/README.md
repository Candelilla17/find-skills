# Charla

Chat por salas con mensajes normales o cifrados con contraseña. Hay dos ediciones:

| Edición | Dónde corre | Estado |
| --- | --- | --- |
| **APK Android** (`android/`) | En el propio teléfono. Sin servidor ni internet | Lista para instalar: `dist/charla-debug.apk` |
| **Web AppDeploy** (`backend/`, `src/`) | Navegador, con backend en AppDeploy | Código listo; sin desplegar (la cuenta está en plan gratuito) |

La APK es la edición principal. Los mensajes se guardan en el teléfono y se comparten entre dos teléfonos con un código cifrado.

Planificación completa: [PLAN.md](PLAN.md).

## APK: qué hace

- **Bienvenida** con apodo. Se guarda en el teléfono.
- **Salas**: crear, abrir y borrar. Las salas recientes quedan a mano.
- **Mensajes normales** (hasta 1000 caracteres).
- **Mensajes cifrados**: interruptor «Normal / Cifrado» y una contraseña por mensaje. Quien los recibe los abre con esa contraseña. Un mensaje cifrado no se puede leer sin ella.
- **Compartir sala**: genera un código `CHARLA1:…` cifrado con una contraseña. Se copia o se envía por cualquier app. El otro teléfono lo pega en **Importar código** y escribe la contraseña. Los mensajes se fusionan sin duplicarse.
- **Ajustes**: cambiar apodo y borrar todos los datos del dispositivo.
- **Botón atrás**: cierra hojas, sale de la sala y después cierra la app.

### Privacidad

- La APK **no pide permisos de red**: no envía nada a internet.
- Las copias de seguridad de Android excluyen los datos de Charla.
- Cifrado: PBKDF2-SHA256 (310 000 iteraciones) y AES-256-GCM. Los datos autenticados van ligados a la sala, así que un mensaje no sirve en otra sala.
- Limitación: sin contraseña no hay recuperación. Un código compartido con contraseña débil se puede atacar sin conexión.

## Compilar la APK

Requisitos: JDK 17 o superior y Android SDK con la plataforma 34 y build-tools 34.0.0.

```bash
cd apps/charla/android
./gradlew assembleDebug
```

La APK queda en `android/app/build/outputs/apk/debug/app-debug.apk`. Es de depuración: Android pedirá permitir la instalación desde fuentes desconocidas.

Comprobaciones realizadas:
- `assembleDebug` sin errores; `lintDebug` sin errores ni avisos.
- Pruebas de interfaz en Chromium con viewport de móvil (`tests/web/smoke.cjs`): 21 pasos, sin errores de consola ni de página. Cubren alta, salas, cifrado, exportar, importar, atrás, ajustes, borrado y desbordamiento a 360 px.
- No se ha probado en un teléfono físico ni en emulador: este entorno no tiene dispositivo.

## Estructura

```
apps/charla/
├── PLAN.md                      planificación de la APK v2
├── README.md
├── dist/charla-debug.apk        APK descargable
├── tests/web/smoke.cjs          pruebas de la interfaz (Playwright)
├── android/                     edición APK
│   ├── app/src/main/
│   │   ├── AndroidManifest.xml  sin permisos de red
│   │   ├── java/app/charla/webview/MainActivity.java   WebView, origen local, puente nativo
│   │   ├── assets/web/          interfaz: index.html, css/app.css, js/{crypto,store,ui,app}.js
│   │   └── res/                 icono adaptativo, tema oscuro, reglas de copia de seguridad
│   └── build.gradle, gradle wrapper
├── backend/                     edición web: rutas de AppDeploy
└── src/                         edición web: React + Vite
```

## Edición web (AppDeploy)

Para la versión web hace falta publicar la app en AppDeploy, que requiere un plan Lite o Plus. Los cambios sobre la plantilla, las pruebas E2E de AppDeploy y las limitaciones de esa edición están en `tests/tests.json` y en el historial del repositorio.

## Limitaciones

- **APK sin sincronización automática**: compartir una sala es copiar y pegar un código.
- **Sin cuentas**: el apodo no se verifica.
- **Sin borrado de mensajes sueltos**: se borra la sala entera.
- **Sin videollamadas** en la APK. Eran parte de DuoKey, que requiere servidor.
- **Icono y firma de depuración**: para Google Play hace falta una firma propia y compilación `release`.
