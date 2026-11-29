# WatchFace Studio para Android y Wear OS

Dos APK que completan el estudio web:

| APK | Qué hace | Dónde se instala |
|---|---|---|
| `phone-debug.apk` (app **WatchFace Studio**) | Abre un diseño exportado (.json), un código `WFS1:` o un archivo compartido desde la web. Muestra la vista previa y lo envía al reloj. | Teléfono Android 8.0 o superior |
| `watch-debug.apk` (esfera **WatchFace Studio**) | Esfera para Wear OS que recibe el diseño del teléfono y lo dibuja con la hora real. | Reloj Wear OS 3 o superior |

## Estructura

```
android/
├── shared/   Lógica pura (JVM): validación del diseño, código WFS1, horas en palabras, ángulos,
│             fechas en español, fases lunares y el contrato Protocolo con el reloj.
├── render/   Renderizador en Canvas de Android (puerto de js/reloj.js, elementos.js y widgets.js).
│             Lo usan la esfera y la vista previa del teléfono.
├── watch/    App de Wear OS: WatchFaceService, receptor del Data Layer y pantalla de estado.
├── phone/    App del teléfono: importar, vista previa y envío al reloj.
└── tools/    generar-referencia.mjs: genera los datos de comparación a partir del motor web.
```

## Compilar

Requisitos: JDK 17 o superior (probado con 21), Android SDK con `platforms;android-35` y `build-tools;35.0.0`. El wrapper de Gradle 8.14.3 viene incluido.

```bash
cd WATCHFACE-STUDIO/android
echo "sdk.dir=/ruta/a/tu/Android/Sdk" > local.properties
./gradlew :phone:assembleDebug :watch:assembleDebug
```

Los APK quedan en:

- `phone/build/outputs/apk/debug/phone-debug.apk`
- `watch/build/outputs/apk/debug/watch-debug.apk`

## Pruebas

```bash
./gradlew test
```

- **shared** (21 pruebas): compara con el motor web real. Cubre las 1440 horas en palabras y en 24/12 h, los ángulos de las manecillas, la fase lunar, las fechas y el calendario en español, la segunda zona, la lectura de un código WFS1 generado por la web y las reglas de validación (versión, medidas, forma, tipos y límite de elementos).
- **render** (3 pruebas con Robolectric en gráficos nativos): dibuja los 25 tipos de elemento, comprueba la pantalla redonda y que el modo ambiente oculta el segundero. Los PNG se guardan en `render/build/salida-pruebas/` para revisarlos.

Para regenerar los datos de comparación después de cambiar la lógica web:

```bash
cd WATCHFACE-STUDIO
node android/tools/generar-referencia.mjs
```

## Instalar en el reloj

Android no permite que una app del teléfono instale otra app en el reloj por sí sola. La esfera se instala una vez, de una de estas formas:

1. **Google Play (recomendado para uso normal):** publicar `watch` como app de Wear OS, en la sección de pruebas internas, y elegir el reloj desde la tienda del teléfono. Requiere una cuenta de desarrollador de Google Play y firmar con una clave de publicación.
2. **ADB por Wi-Fi (sin tienda):** en el reloj, activar *Opciones de desarrollador → Depuración ADB* y *Depuración por Wi-Fi*, y emparejar desde un ordenador:

   ```bash
   adb pair IP:PUERTO
   adb connect IP:PUERTO
   adb install watch/build/outputs/apk/debug/watch-debug.apk
   ```

Después, abrir **WatchFace Studio** en el reloj una vez y elegir la esfera desde el selector (mantener pulsada la esfera actual).

## Usar

1. En la web, exporta el diseño como **JSON** o **código WFS1** (o usa *Compartir archivo*).
2. En el teléfono, abre **WatchFace Studio**:
   - *Abrir archivo .json*, o
   - pega el código WFS1 y pulsa *Usar código*, o
   - comparte el archivo desde otra app y elige WatchFace Studio.
3. Revisa la vista previa y pulsa **Enviar al reloj**. La app indica si el reloj está conectado y si tiene la esfera instalada.
4. La esfera se actualiza en unos segundos.

## Protocolo teléfono ↔ reloj

Definido en `shared/.../Protocolo.kt`:

- **Ruta del DataItem:** `/watchfacestudio/diseno`.
- **Contenido:** un `Asset` con el JSON del diseño en UTF-8, más un campo `enviado` con la hora del envío.
- **Capacidad del reloj:** `watchfacestudio_reloj` (declarada en `watch/src/main/res/values/wear.xml`). El teléfono la busca para saber si el reloj tiene la esfera.
- El reloj valida el diseño antes de guardarlo. Si no es válido, conserva el anterior.

## Qué se dibuja igual que en la web

- Las 25 clases de elemento: manecillas, horas digital, en palabras, binaria y de otra zona, fecha, calendario, mensajes, batería, GPS, reloj de arena, progreso, marcadores, imágenes y todos los widgets.
- Posiciones, rotaciones, escalas y opacidad; fondos sólidos y degradados; forma de la pantalla (círculo, cuadrado, rectángulo redondeado).
- Textos en español (fechas, «Son las diez y diez»), sombras, tipografías personales incrustadas y calendario con el día actual resaltado.
- El diseño se ajusta a la pantalla manteniendo proporción y centrado.

## Diferencias respecto a la web

- **Sensores y datos externos:** en el reloj, la batería muestra el nivel real. Los demás valores (pasos, pulso, altitud, presión, clima, GPS) son los que tiene el diseño; la app no lee sensores ni consulta el clima.
- **Desenfoque de imágenes:** no se aplica en el reloj.
- **Tipografías:** Arial, Georgia y Courier New se aproximan con las fuentes del sistema; Verdana se dibuja como sans-serif. Las tipografías personales sí se usan.
- **Modo ambiente:** se oculta el segundero para ahorrar batería.

## Limitaciones de esta versión

- No se probó en un reloj o teléfono físico: este entorno no tiene emulador (sin KVM). La compilación, las pruebas de lógica y de dibujo con Robolectric sí se ejecutaron.
- Los APK están firmados con la clave de depuración. Para publicarlos en Google Play hace falta una clave de publicación propia.
- Wear OS 3 o superior (API 30 o más) para la esfera; el teléfono necesita Android 8.0 o superior y la app de Wear OS instalada.
