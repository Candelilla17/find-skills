/* Módulos del Aula virtual: Legislación ambiental y Áreas protegidas.
 * Contenidos adaptados de la app AVFA original (módulos 2 y 4). */

export type Question = { q: string; options: string[]; answer: number };

export type ModuleInfo = {
  id: string;
  num: number;
  title: string;
  subtitle: string;
  objective: string;
  contents: string[];
  product: string;
  /** Pregunta para el aporte reflexivo que cuenta como participación. */
  reflectionPrompt: string;
  /** Simulación de la Sala de simulación vinculada a este módulo. */
  relatedSimId: string;
  /** Prueba escrita del módulo. */
  test: Question[];
};

export const MODULES: ModuleInfo[] = [
  {
    id: 'legislacion',
    num: 1,
    title: 'Legislación ambiental',
    subtitle: 'Marco jurídico, competencias institucionales y debido proceso',
    objective:
      'Interpreta el marco normativo ambiental vigente, identifica la autoridad competente y reconoce los principios y procedimientos que sostienen una actuación de control.',
    contents: [
      'Fundamentos constitucionales y legislación ambiental',
      'Autoridades competentes y coordinación institucional',
      'Principios: prevención, precaución y responsabilidad',
      'Procedimientos administrativos y debido proceso',
    ],
    product: 'Análisis de caso jurídico',
    reflectionPrompt:
      'Explica cómo verificarías la competencia de la autoridad ante un hecho ocurrido en la frontera y qué normas revisarías primero.',
    relatedSimId: 'sim-control',
    test: [
      {
        q: '¿Qué debe verificarse primero al analizar una posible infracción ambiental?',
        options: [
          'La publicación en redes',
          'La norma aplicable y la autoridad competente',
          'La opinión de terceros',
          'La sanción más alta',
        ],
        answer: 1,
      },
      {
        q: '¿Qué principio orienta la prevención de daños ambientales?',
        options: ['Principio de improvisación', 'Principio preventivo y precautorio', 'Principio de reacción tardía'],
        answer: 1,
      },
      {
        q: '¿Por qué es importante identificar la autoridad competente?',
        options: [
          'Para encauzar correctamente la actuación y coordinación',
          'Para sustituir la evidencia',
          'Para omitir el procedimiento',
        ],
        answer: 0,
      },
      {
        q: 'Una actuación institucional debe sustentarse en:',
        options: [
          'Criterios informales únicamente',
          'Resúmenes no verificados',
          'Normas, evidencias y procedimientos',
          'Comentarios anónimos',
        ],
        answer: 2,
      },
      {
        q: 'La información utilizada en un informe ambiental debe ser:',
        options: ['Verificable y con fuente identificada', 'Anónima y sin contexto', 'Modificada para mayor claridad'],
        answer: 0,
      },
    ],
  },
  {
    id: 'areas',
    num: 2,
    title: 'Áreas protegidas',
    subtitle: 'Conservación, corredores biológicos y vigilancia territorial',
    objective:
      'Aplica criterios de conservación, vigilancia preventiva y protección de áreas naturales, con énfasis en las zonas de amortiguamiento y los corredores de las fronteras.',
    contents: [
      'Áreas protegidas y corredores biológicos',
      'Zonas de amortiguamiento y su gestión',
      'Especies amenazadas y hábitats críticos',
      'Vigilancia preventiva y análisis territorial',
      'Restauración ecológica e indicadores de conservación',
    ],
    product: 'Propuesta de conservación',
    reflectionPrompt:
      'Describe qué indicios de presión observarías en la zona de amortiguamiento de un área protegida fronteriza y por qué son importantes.',
    relatedSimId: 'sim-patrullaje',
    test: [
      {
        q: '¿Qué función cumplen las áreas protegidas?',
        options: [
          'Conservar biodiversidad y procesos ecológicos',
          'Permitir cualquier uso sin regulación',
          'Evitar investigación científica',
        ],
        answer: 0,
      },
      {
        q: 'Un corredor biológico facilita:',
        options: ['Aislamiento de poblaciones', 'Conectividad ecológica', 'Fragmentación adicional', 'Pérdida de hábitat'],
        answer: 1,
      },
      {
        q: 'La vigilancia preventiva requiere:',
        options: [
          'Información territorial y coordinación',
          'Acciones sin planificación',
          'Datos desactualizados únicamente',
        ],
        answer: 0,
      },
      {
        q: 'La restauración ecológica busca:',
        options: [
          'Recuperar estructura y funciones del ecosistema',
          'Aumentar la fragmentación',
          'Sustituir especies nativas sin evaluación',
        ],
        answer: 0,
      },
      {
        q: 'Un indicador útil de conservación es:',
        options: [
          'Cambio de cobertura y estado de hábitat',
          'Número de publicaciones',
          'Cantidad de reuniones únicamente',
          'Tamaño de archivos',
        ],
        answer: 0,
      },
    ],
  },
];
