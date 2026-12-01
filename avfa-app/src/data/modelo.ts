/* Cierre del curso: modelo de enseñanza para estudiantes guardafronteras. */

export type Stage = { title: string; text: string; evidence: string };

export const TEACHING_MODEL: Stage[] = [
  {
    title: 'Diagnóstico inicial',
    text: 'Se identifica la experiencia previa del estudiante y su conocimiento del territorio fronterizo y de las áreas protegidas que vigila.',
    evidence: 'Lectura de contenidos y aporte reflexivo de cada módulo.',
  },
  {
    title: 'Formación teórica',
    text: 'Los módulos de Legislación ambiental y Áreas protegidas establecen el marco normativo, las competencias institucionales y los criterios de conservación.',
    evidence: 'Revisión de contenidos y prueba escrita de cada módulo.',
  },
  {
    title: 'Práctica situada',
    text: 'Las simulaciones reproducen decisiones reales en el puesto de control y en el patrullaje, con retroalimentación inmediata en cada paso.',
    evidence: 'Puntaje de cada simulación y acta de decisiones.',
  },
  {
    title: 'Participación activa',
    text: 'La participación se registra en cada módulo: revisión de contenidos, aporte reflexivo y desempeño en la simulación asociada.',
    evidence: 'Puntaje de participación por módulo (40 % de la calificación final).',
  },
  {
    title: 'Prueba escrita',
    text: 'Cada módulo culmina con una prueba escrita que se combina con la participación. La calificación final se calcula con 60 % de prueba y 40 % de participación.',
    evidence: 'Calificación final de cada módulo (mínimo 80 puntos para culminar).',
  },
  {
    title: 'Exposición final',
    text: 'Cada estudiante presenta ante el grupo un caso resuelto, con el marco normativo, las evidencias y la coordinación institucional que propone.',
    evidence: 'Exposición registrada por el docente en el cierre del curso.',
  },
];

export const EXPOSITION_RUBRIC: { criterion: string; description: string; weight: number }[] = [
  {
    criterion: 'Dominio normativo',
    description: 'Identifica la norma aplicable y la autoridad competente para el caso.',
    weight: 25,
  },
  {
    criterion: 'Evidencia y cadena de custodia',
    description: 'Describe cómo se registró, resguardó y transfirió la evidencia.',
    weight: 25,
  },
  {
    criterion: 'Coordinación institucional',
    description: 'Explica qué instituciones intervienen y cómo se comunica el hallazgo.',
    weight: 25,
  },
  {
    criterion: 'Claridad técnica',
    description: 'Usa lenguaje técnico preciso, separa hechos de conclusiones y responde preguntas.',
    weight: 25,
  },
];
