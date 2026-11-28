# Charla APK v2 — Planificación

## 1. Problema

La APK anterior solo abría un WebView que mostraba un aviso de configuración. En el teléfono se veía una pantalla blanca. Además, el WebView arranca con fondo blanco mientras carga, así que el usuario no veía nada útil.

## 2. Objetivo

Una APK que funcione al instalarla, sin servidor ni configuración:

- Interfaz tecnológica (oscura, con cuadrícula y acentos neón) y botones grandes y claros.
- Chat por salas en el propio dispositivo.
- Mensajes normales o cifrados con contraseña por mensaje.
- Compartir una sala entre dos teléfonos con un código cifrado, sin servidor.
- Sin permisos de red: la app no sale a internet.

## 3. Alcance

Incluido:

| Función | Detalle |
| --- | --- |
| Alta sencilla | Apodo de 2-20 caracteres, guardado en el dispositivo |
| Salas | Crear, abrir, borrar. Nombre de 1-30 caracteres |
| Mensajes normales | Hasta 1000 caracteres |
| Mensajes cifrados | Contraseña propia por mensaje (PBKDF2 + AES-256-GCM). Se abren con la contraseña |
| Compartir sala | Exporta un código `CHARLA1:…` cifrado con contraseña, para copiarlo o compartirlo |
| Importar sala | Pega el código, escribe la contraseña y se fusionan los mensajes sin duplicarlos |
| Ajustes | Cambiar apodo, borrar todos los datos del dispositivo |
| Volver atrás | Cierra hojas, sale de una sala y finalmente cierra la app |

No incluido (límites declarados):

- Sincronización automática en tiempo real. Para compartir hay que copiar y pegar el código.
- Cuentas, recuperación de contraseñas o copias en la nube.
- Videollamadas. Eran la parte de DuoKey, que requiere servidor.

## 4. Arquitectura

```
APK (Android, minSdk 26)
└── MainActivity (WebView)
    ├── Sirve assets en https://appassets.androidplatform.net  → contexto seguro, WebCrypto disponible
    ├── Bloquea cualquier otro origen (sin red)
    ├── Puente CharlaNative: copiar al portapapeles y compartir por el selector del sistema
    └── Atrás: pregunta a la web (charlaBack) y, si no la gestiona, cierra la app

Web (assets/web)
├── crypto.js  → derivación PBKDF2, AES-256-GCM, sellado/apertura de cadenas
├── store.js   → estado, validación, persistencia en localStorage, fusión de salas
├── ui.js      → construcción de pantallas y hojas con DOM seguro (sin innerHTML de datos del usuario)
└── app.js     → estado de la vista, eventos y puente con Android
```

### Decisiones

- **Sin frameworks ni build**: JavaScript clásico y CSS plano. Menos piezas, menos errores.
- **DOM seguro**: los mensajes se escriben con `textContent`. Nunca se inserta HTML del usuario.
- **Sin red**: CSP `connect-src 'none'`, sin permiso INTERNET en el manifiesto.
- **Contraseña en memoria**: la contraseña de envío vive solo mientras la sala está abierta. El texto descifrado se guarda solo en memoria de sesión, nunca en disco.

## 5. Cifrado

| Caso | Clave | Datos autenticados (AAD) |
| --- | --- | --- |
| Mensaje cifrado | PBKDF2-SHA256(contraseña, sal aleatoria 16 B, 310 000) → AES-256-GCM | `msg:<idSala>` |
| Código de sala | Igual, con contraseña del código | `charla-export:<idSala>` |

Cada operación usa sal e IV aleatorios. Un mensaje no sirve si se copia a otra sala.

## 6. Pantallas

1. **Inicio (bienvenida)**: logo, apodo y botón "Entrar".
2. **Salas**: estado del dispositivo, contadores, botones "Nueva sala" e "Importar código" y lista de salas.
3. **Sala**: cabecera (volver, nombre, compartir, borrar), lista de mensajes y redactor con interruptor Normal/Cifrado.
4. **Hojas**: nueva sala, compartir, importar, confirmar borrado, ajustes.

## 7. Estructura de carpetas

```
apps/charla/
├── PLAN.md                       ← este documento
├── README.md
├── android/
│   ├── app/src/main/
│   │   ├── AndroidManifest.xml
│   │   ├── java/app/charla/webview/MainActivity.java
│   │   ├── assets/web/
│   │   │   ├── index.html
│   │   │   ├── css/app.css
│   │   │   └── js/{crypto,store,ui,app}.js
│   │   │   (xml) res/xml/{data_extraction_rules,backup_rules}.xml
│   │   └── res/
│   │       ├── drawable/ic_launcher_foreground.xml
│   │       ├── mipmap-anydpi-v26/ic_launcher.xml
│   │       └── values/{colors,strings,themes}.xml
│   └── build.gradle, settings.gradle, gradle wrapper
├── dist/charla-debug.apk         ← APK descargable
└── tests/web/smoke.cjs          ← pruebas de la interfaz en navegador
```

## 8. Calidad: criterios de salida

- [x] La APK compila (`assembleDebug`) sin errores.
- [x] `lintDebug` sin errores ni avisos.
- [x] Sin permisos de red en el manifiesto (0 permisos).
- [x] Fondo oscuro desde el arranque: tema, `windowBackground` y color del WebView. Se comprueba en configuración, no en un teléfono.
- [x] Flujo completo sin errores en consola: alta, sala, mensaje normal, mensaje cifrado, contraseña incorrecta, contraseña correcta.
- [x] Exportar en un perfil e importar en otro deja los mensajes sin duplicados.
- [x] Botón atrás: cierra hojas, sale de la sala y después indica que no lo gestiona.
- [x] Textos de usuario sin HTML: un mensaje con `<img onerror=…>` se muestra como texto.
- [x] Sin scroll horizontal a 360 px.
- [ ] Probar en un teléfono físico o emulador: pendiente, no hay dispositivo en este entorno.

## 9. Pruebas

- **Navegador (Chromium, móvil 412×915)**: `tests/web/smoke.mjs` ejecuta el flujo completo sobre los mismos archivos que la APK. Comprueba errores de consola y de página.
- **Compilación**: Gradle `assembleDebug` y revisión del APK con `aapt2`.
- **Límite conocido**: no hay emulador ni dispositivo en este entorno. El contenedor WebView no se ha probado en un teléfono real.

## 10. Riesgos

| Riesgo | Mitigación |
| --- | --- |
| PBKDF2 con 310 000 iteraciones es lento en móviles antiguos | Un segundo por operación en gama media; se hace una vez por acción |
| WebCrypto requiere contexto seguro | Se sirve desde `https://appassets.androidplatform.net`, que el WebView trata como seguro |
| Pérdida de datos al borrar el almacenamiento de la app | Avisar en ajustes; compartir las salas importantes como código |
| Código copiado por error a un tercero | El código va cifrado; sin la contraseña no se abre |
