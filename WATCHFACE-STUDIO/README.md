# WatchFace Studio

Estudio web para diseñar, guardar y preparar para la venta esferas digitales de reloj.
No requiere cuenta, licencia ni clave de activación para usar el diseñador.

## Estado por etapas

| Etapa | Contenido | Estado |
|-------|-----------|--------|
| 1 | Estructura de carpetas, datos base, servidor local y pruebas de estructura | Completa |
| 2 | Página principal, selección del tipo de reloj, resolución y plantilla inicial | Completa |
| 3 | Editor visual: lienzo en tiempo real, selección, arrastre, capas, zoom y vista previa | Completa |
| 4 | Personalización: colores, degradados, tipografías propias, manecillas, marcadores, fecha, hora digital y batería | Completa |
| 5 | Guardado en el navegador (IndexedDB), biblioteca, exportación PNG/JSON e importación JSON | Completa |
| 6 | Catálogo y tienda: publicación, precios, ficha de producto | Preparada. Cobro, descargas y administración requieren backend |

## Requisitos

- Node.js 18 o superior. El proyecto no tiene dependencias de npm para ejecutarse.
- Un navegador moderno (Chrome, Edge, Firefox o Safari recientes), con IndexedDB y `CanvasRenderingContext2D.roundRect`.
- Para las pruebas de navegador: Playwright con Chromium instalado.

## Instalación y uso

```bash
cd WATCHFACE-STUDIO
npm start
```

Abre http://localhost:8080 en el navegador. Para usar otro puerto:

```bash
PORT=3000 npm start
```

> Abrir `index.html` con doble clic (`file://`) no funciona: los módulos ES y los datos JSON necesitan un servidor HTTP. `npm start` usa el servidor incluido, sin dependencias.

## Pruebas

```bash
npm test          # estructura, datos y lógica pura (Node, sin navegador)
npm run test:e2e  # flujos completos en Chromium con Playwright
```

`npm run test:e2e` levanta un servidor temporal y ejecuta, en orden:

- `01-inicio`: selección de reloj, validación de medidas y paso al diseñador.
- `02-editor`: carga de plantillas, agregar y deshacer, arrastre, flechas, bloqueo, zoom, fondos, imágenes y tipografías (válidas e inválidas), diseño en móvil.
- `03-biblioteca`: guardar, recargar, exportar JSON y PNG, duplicar, importar (válido e inválido), abrir, eliminar.
- `04-tienda`: validación de publicaciones, publicar y retirar, catálogo con filtro, ficha de producto, editar y eliminar.
- `07-otros-modelos`: marca escrita a mano, adaptar un diseño a otro modelo sin cambiar el original, y compatibilidad de las marcas nuevas.
- `06-marca-y-horas`: opción por marca y modelo, compatibilidad, horas y fechas nuevas, mensaje de ejemplo y persistencia.
- `05-funciones-profesionales`: GPS, reloj de arena, track, edición de texto y color desde la barra, doble clic para editar, ajustes de imagen, imagen de presentación, ayuda con `?` y persistencia de los elementos nuevos.

## Estructura del proyecto

```
WATCHFACE-STUDIO/
├── index.html                 Página principal: selección de reloj y configuración
├── pages/
│   ├── editor.html            Diseñador visual
│   ├── mis-disenos.html       Biblioteca de diseños guardados
│   ├── catalogo.html          Catálogo de esferas publicadas
│   ├── producto.html          Ficha de producto
│   └── tienda.html            Publicación y gestión de precios
├── assets/
│   ├── images/                Ilustraciones de cada tipo de reloj (SVG)
│   ├── icons/                 Icono del sitio
│   ├── backgrounds/           Fondos de la interfaz (reservado)
│   └── fonts/                 Tipografías de la interfaz (reservado)
├── css/
│   ├── main.css               Tema oscuro y componentes base
│   ├── editor.css             Diseño de tres columnas del diseñador
│   ├── store.css              Biblioteca, catálogo, ficha y tienda
│   └── responsive.css         Tabletas y teléfonos
├── js/
│   ├── app.js                 Página principal y utilidades compartidas
│   ├── reloj.js               Forma de la pantalla, render completo y exportación PNG
│   ├── elementos.js           Modelo de elementos: campos, medidas, selección y dibujo
│   ├── editor.js              Controlador del diseñador (estado, historial, paneles)
│   ├── imagenes.js            Validación y optimización de imágenes y tipografías
│   ├── almacenamiento.js      IndexedDB, validación y formato JSON
│   ├── mis-disenos.js         Biblioteca
│   ├── ventas.js              Tienda: publicaciones locales
│   └── catalogo.js            Catálogo y ficha de producto
├── data/
│   ├── tipos-reloj.json       Tipos de reloj, formas y resoluciones
│   ├── plantillas.json        Plantillas iniciales (minimalista, clásico, digital)
│   └── productos.json         Catálogo publicado por el estudio (vacío por ahora)
├── tests/
│   ├── estructura.test.mjs    Comprueba que existen los archivos de la arquitectura
│   ├── unit.test.mjs          Pruebas de la lógica pura
│   ├── elementos-nuevos.test.mjs  Pruebas de GPS, reloj de arena, track e imagen
│   ├── e2e.mjs                Ejecutor de las pruebas de navegador
│   └── e2e/                   Flujos completos con Playwright
├── servidor.mjs               Servidor estático sin dependencias
└── package.json
```

## Opción por marca y modelo

Además de elegir solo el tipo de reloj, puedes empezar por la marca y el modelo (`pages/marcas.html`):

1. Eliges la marca: Apple Watch, Samsung Galaxy Watch (Wear OS), Huawei Watch, Garmin o Multiplataforma.
2. Eliges el modelo. La forma y la resolución del diseño salen del modelo.
3. Revisas la compatibilidad: si la marca permite instalar esferas, en qué formato, y qué puedes exportar.
4. Diseñas en el editor. El diseño guarda la marca y el modelo, y el editor muestra el bloque de compatibilidad.

| Marca | Sistema | ¿Se puede instalar la esfera? |
|-------|---------|-------------------------------|
| Apple Watch | watchOS | No. Apple no permite instalar esferas de terceros desde un archivo; solo sirve como referencia de diseño. |
| Samsung Galaxy Watch | Wear OS | Pendiente. Requiere un generador para el formato de Wear OS. |
| Huawei Watch | HarmonyOS / LiteOS | Pendiente. Requiere las herramientas del fabricante. |
| Garmin | Connect IQ | Pendiente. Requiere traducir el diseño a código Connect IQ (Monkey C). |
| Google Pixel Watch | Wear OS | Pendiente. Requiere un generador para el formato de Wear OS. |
| Amazfit | ZeppOS | Pendiente. Requiere las herramientas del fabricante. |
| Xiaomi | Sistema del fabricante | No verificado. Confirma el formato con el fabricante. |
| Fitbit | Fitbit OS | No verificado. Confirma el formato con el fabricante. |
| Multiplataforma | Sin marca | No aplica. Diseño genérico con PNG y JSON. |

Las resoluciones de cada modelo son de referencia: se cargaron en el catálogo sin verificarlas contra la ficha técnica oficial. Confirma cada medida antes de fabricar una esfera para venta. Los datos están en `data/marcas.json`.

### Otra marca o modelo

Si tu reloj no está en la lista, usa el formulario "Otra marca o modelo" de la misma página. Escribes la marca, el modelo, la forma de la pantalla y la resolución. La esfera queda marcada como "no verificada": el proyecto no conoce su formato de instalación.

### Adaptar a otro modelo

Desde el editor, en la sección "Otros modelos", eliges cualquier modelo del catálogo y pulsas "Crear copia para este modelo". Se crea una copia guardada con la forma y resolución del modelo. Las posiciones se escalan por ejes y los tamaños con el factor menor, para que los elementos no se deformen. El diseño original no cambia.

## Widgets, plantillas, paletas y tienda

**Widgets de datos y de esfera** (se dibujan igual en todas las marcas):

| Widget | Qué muestra | De dónde sale el dato |
|--------|-------------|------------------------|
| Clima | Temperatura, condición y ciudad | Servicio Open-Meteo (sin clave), con tu ubicación. Sin conexión, el valor queda como lo configuraste. |
| Altímetro | Altitud en metros o pies | Altitud del GPS del navegador, si el dispositivo la entrega. Si no, escríbela a mano. |
| Barómetro | Presión en hPa y tendencia | Presión del mismo servicio de clima. |
| Gráfico | Barras o línea con tus valores | Valores que escribes separados por coma. |
| Brújula | Rumbo y escala N-E-S-O | Rumbo que configuras. |
| Métrica | Etiqueta, valor y unidad (pasos, pulso, calorías) | Valor que configuras. El navegador no lee los sensores del reloj. |
| Anillos | Tres anillos de progreso de actividad | Porcentajes que configuras. |
| Fase lunar | Luna con su fase actual | Calculada con la fecha de hoy. |
| Bisel | Escala de minutos alrededor de la esfera | Fijo. |
| Ventana de fecha | Día del mes en una ventana | Fecha de hoy. |

**Plantillas:** además de minimalista, clásico y digital, hay Deportivo, Clima, Buceo, Analógico con luna y Actividad. Son diseños originales inspirados en estilos populares de esferas; no copian diseños de marcas ni tiendas.

**Paletas:** Negro y naranja, Azul marino, Verde bosque y Monocromo. "Aplicar paleta" cambia el fondo, los textos y los acentos de todo el diseño a la vez.

**Tienda:** cada publicación guarda una copia del diseño. Un diseño **gratuito** se puede descargar (JSON o imagen) y agregar a tu biblioteca. Los de **pago** muestran Comprar deshabilitado: el cobro requiere el backend, que aún no existe.

## Enviar y descargar para otra tienda

Hay tres caminos, y ninguno usa un servidor:

| Opción | Dónde | Qué recibe la otra persona |
|--------|-------|----------------------------|
| **Enviar a dispositivo cercano** | Editor → Proyecto | Un código de transferencia (texto corto y comprimido) para copiar y pegar en otro teléfono o computadora, en "Mis diseños → Recibir un diseño". Si el navegador lo permite, también la hoja para compartir del sistema (AirDrop, Quick Share y similares) con el archivo JSON. |
| **Paquete para otra tienda** | Editor, Mis diseños y Tienda | Un ZIP con `diseno.json`, `vista-previa.png`, `ficha.json` (título, descripción, precio, compatibilidad), `lista-de-verificacion.txt` y `LEEME.txt`. |
| **Recibir un diseño** | Mis diseños | Importa el código de transferencia en tu biblioteca. |

Notas importantes:

- Un **reloj no recibe** el código ni el archivo directamente. Se importan en un teléfono o computadora con WatchFace Studio.
- El código contiene el diseño completo. Compártelo solo con quien quieras.
- El paquete **no es un archivo instalable**. Cada tienda exige su propio formato; la lista de verificación del paquete indica los pasos.
- **En el visor de artefactos** (el enlace publicado), las descargas usan la capacidad `downloads`: el visor muestra una confirmación y guarda solo si la persona acepta. Si el visor no ofrece descargas, la app lo indica en lugar de fallar en silencio.
- No hay códigos QR en esta versión: la librería necesaria no se pudo verificar en el entorno de desarrollo. El código de texto cumple la misma función.

## Flujo de uso

1. **Inicio**: se elige el tipo de reloj (circular, cuadrado, rectangular o clásico), la resolución y una plantilla.
2. **Diseñador**: se agregan elementos, se arrastran, se personalizan y se previsualizan con la hora fija (10:10:30) o en vivo.
3. **Guardar**: el diseño queda en IndexedDB de este navegador. Se puede exportar a PNG (2×), a JSON o a una imagen de presentación (la esfera dentro de una carcasa, con nombre y medidas).
4. **Biblioteca**: abrir, duplicar, exportar, importar, publicar o eliminar.
5. **Tienda**: se crea una publicación con título, descripción, precio, moneda y categoría. Puede quedar como borrador o publicada.
6. **Catálogo**: muestra las publicaciones marcadas como publicadas, con filtro por categoría y ficha de producto.

### Atajos del diseñador

| Atajo | Acción |
|-------|--------|
| Flechas | Mover el elemento seleccionado 1 px |
| Mayús + flechas | Mover 10 px |
| Supr / Retroceso | Eliminar el elemento |
| Ctrl/⌘ + Z | Deshacer |
| Ctrl/⌘ + Y, o Ctrl/⌘ + Mayús + Z | Rehacer |
| Ctrl/⌘ + D | Duplicar |
| Ctrl/⌘ + S | Guardar |
| Esc | Quitar la selección |
| Doble clic sobre un texto | Editar su contenido en la barra superior |
| F2 | Ir a la edición rápida del elemento seleccionado |
| ? | Mostrar la ayuda de atajos |

## Formato de datos

**Diseño (JSON exportado):**

```json
{
  "formato": "watchface-studio",
  "version": 1,
  "nombre": "Mi esfera",
  "tipo": "circular",
  "forma": "circulo",
  "ancho": 466,
  "alto": 466,
  "fondo": { "tipo": "degradado", "color": "#0d0f14", "color2": "#1d2230", "angulo": 90 },
  "fuentes": [],
  "elementos": [
    { "id": "…", "tipo": "manecilla", "nombre": "Hora", "x": 233, "y": 233, "tipoManecilla": "hora", "largo": 112, "ancho": 10, "color": "#f5f6fa", "rot": 0, "escala": 1, "opacidad": 1, "visible": true, "bloqueado": false }
  ],
  "creadoEn": "2026-11-28T10:00:00.000Z",
  "actualizadoEn": "2026-11-28T10:05:00.000Z"
}
```

Tipos de elemento: `texto`, `hora_digital`, `hora_palabras`, `hora_binaria`, `hora_zona`, `fecha`, `calendario`, `mensajes`, `bateria`, `gps`, `arena`, `track`, `marcadores`, `manecilla`, `imagen`.

**Tipos de reloj (`data/tipos-reloj.json`):** `id`, `nombre`, `forma` (`circulo`, `cuadrado` o `rectangulo`), `descripcion`, `imagen`, `resoluciones` (lista de `{id, ancho, alto}`) y `predeterminada`.

**Plantillas (`data/plantillas.json`):** las posiciones `x` e `y` van de 0 a 1 (fracción del tamaño). Los tamaños se dan en píxeles para `tamanoBase` (450 px) y se escalan al diseño.

**Catálogo (`data/productos.json`):** lista de objetos con `id`, `titulo`, `descripcion`, `precio`, `moneda` (`USD`, `EUR` o `MXN`), `categoria` (id de tipo) e `imagen` (ruta relativa a la raíz). Está vacío porque aún no hay esferas publicadas por el estudio.

## Almacenamiento y límites

- Diseños y publicaciones se guardan en IndexedDB del navegador (base `watchface-studio`). Son locales a cada navegador y equipo; para moverlos, exporta el JSON.
- Imágenes: PNG, JPG o WEBP de hasta 8 MB. Se reducen a 1024 px en el lado mayor y se guardan dentro del diseño.
- Tipografías propias: TTF, OTF, WOFF o WOFF2 de hasta 2 MB; hasta 10 por diseño.
- Un diseño admite hasta 300 elementos y medidas de 100 a 1000 px.
- Importar JSON valida cada campo: medidas, forma, tipos de elemento, colores, opciones y orígenes de imagen y tipografía. Los valores fuera de rango se ajustan; los tipos desconocidos se rechazan.

## Decisión sobre el tipo de producto

Se adoptó la recomendación de desarrollar **ambas modalidades**:

- **Ahora:** esferas visuales. Se exportan como PNG de alta resolución y como JSON del diseño, que sirve de base para generar el formato de cada plataforma.
- **Después:** esferas instalables. Cada fabricante tiene su propio formato y SDK (Wear OS, Garmin Connect IQ, Huawei, Samsung), y un archivo de esfera no sirve en otra marca. Apple Watch no permite instalar esferas de terceros desde un archivo: sus complicaciones solo se ofrecen dentro de apps nativas. Por eso cada plataforma necesitará su propio generador.

Si prefieres otra combinación de marcas o de tipo de producto, el módulo de exportación es el punto de cambio.

## Pendiente: requiere backend

La tienda está preparada, pero estas funciones necesitan un servidor con base de datos y pasarela de pago. Ninguna clave ni dato de pago debe incluirse en el HTML ni en el JavaScript del navegador.

- Cobro de compras (pasarela de pago, con claves solo en el servidor).
- Descargas digitales protegidas tras la compra.
- Historial de compras, comisiones y perfil de vendedor.
- Panel administrativo y publicación pública del catálogo (hoy el catálogo es local a cada navegador).

## Limitaciones conocidas

- La batería, el GPS y el track muestran los valores que configuras; no leen datos del reloj ni del teléfono.
- El mensaje de texto es un diseño de ejemplo: muestra el remitente y el texto que escribes. El proyecto no envía ni recibe SMS. Enviar mensajes reales requiere una app en el teléfono y un proveedor de SMS con backend.
- La compatibilidad por marca indica si una esfera se puede instalar, pero el proyecto no genera todavía los archivos de instalación de ninguna marca.
- El reloj de arena se anima con los segundos de la hora de vista previa; en modo manual usa el llenado que indiques.
- La hora "en vivo" de la vista previa usa la hora del equipo que visualiza.
- Las medidas son píxeles del diseño; no hay perfiles de dispositivos concretos.
- Las tipografías propias se guardan dentro del diseño; un JSON grande puede tardar más en abrirse.
