# AVFA · Aula y simulación

Aplicación integrada, basada en la AVFA (Academia Virtual de Formación Ambiental), para la formación de estudiantes guardafronteras.
Integra dos módulos del aula virtual con la sala de simulación y cierra con el modelo de enseñanza y la exposición final.

## Contenido

| Bloque | Qué incluye |
|---|---|
| **Aula virtual · Módulo 1** | Legislación ambiental: contenidos, aporte reflexivo, prueba escrita de 5 preguntas. |
| **Aula virtual · Módulo 2** | Áreas protegidas: contenidos, aporte reflexivo, prueba escrita de 5 preguntas. Se habilita al culminar el módulo 1. |
| **Sala de simulación** | Dos simulaciones profesionales de 4 decisiones cada una: control de legalidad en el puesto fronterizo (vinculada al módulo 1) y patrullaje preventivo en el corredor biológico (vinculada al módulo 2). Cada una emite un acta de decisiones. |
| **Cierre** | Modelo de enseñanza en seis etapas, rúbrica de la exposición final y registro de su realización. |

### Cómo se califica

- **Participación (0–100)** por módulo: revisar contenidos 20 + aporte reflexivo de al menos 40 caracteres 30 + simulación asociada hasta 50 (proporcional a su puntaje).
- **Prueba escrita (0–100)**: se habilita al revisar contenidos y escribir el aporte reflexivo.
- **Calificación final del módulo** = 40 % participación + 60 % prueba escrita. Se culmina con 80 o más.
- **Simulación resuelta** con 75 o más. Se conserva el mejor puntaje.
- **Curso completado**: ambos módulos culminados, ambas simulaciones resueltas y exposición final registrada.

Los pesos, los mínimos y los umbrales son constantes exportadas en `src/lib/progress.ts` (y `SIM_PASS` en `src/data/simulations.ts`) y pueden ajustarse ahí.

## Ejecutar

```bash
cd avfa-app
npm install
npm run dev        # desarrollo
npm test           # pruebas de la lógica de progreso y de rutas
npm run build      # verificación de tipos y build de producción en dist/
npm run preview    # sirve dist/ localmente
```

El build usa rutas relativas (`base: './'`) y navegación por hash (`#/modulos`, `#/simulaciones/sim-control`, `#/cierre`), por lo que funciona en cualquier hosting estático.

## Estructura

```
src/
  data/         contenido: módulos y pruebas, simulaciones, modelo de enseñanza
  lib/          lógica pura: progreso, calificaciones, rutas (con pruebas unitarias)
  state/        proveedor de progreso compartido entre aula, simulación y cierre
  components/   componentes de interfaz reutilizables
  views/        Inicio, Módulos, Simulaciones, Cierre
```

## Notas de diseño

- **Progreso en el navegador.** No hay servidor ni cuentas: el progreso se guarda en `localStorage`. Si se abre en otro equipo o en una ventana privada, comienza desde cero.
- **Respuestas en el cliente.** Las respuestas de las pruebas y las decisiones correctas están en el código que se descarga. Es adecuado para práctica formativa, pero no para evaluaciones con valor académico: para eso las respuestas deben vivir en un servidor, como en la AVFA original.
- **Pruebas escritas.** Son de opción múltiple y se califican automáticamente. Las respuestas abiertas (el aporte reflexivo) cuentan como participación, no como calificación; su corrección queda para el docente.
- **Contenido jurídico.** El texto describe principios y procedimientos generales. Debe verificarse contra la normativa nacional vigente y las competencias institucionales antes de usarse en formación real.
- **Origen del contenido.** Los contenidos y pruebas de los módulos provienen de los módulos 2 y 4 de la AVFA original; las simulaciones, el modelo de enseñanza y la rúbrica son nuevos.
