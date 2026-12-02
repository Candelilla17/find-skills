/* Sala de simulación: dos simulaciones profesionales de múltiples decisiones.
 * Cada decisión se evalúa al primer intento; el puntaje final se calcula con esos aciertos. */

export type SimStep = {
  title: string;
  context: string;
  question: string;
  options: string[];
  answer: number;
  /** Retroalimentación por cada opción, en el mismo orden que `options`. */
  feedback: string[];
};

export type Simulation = {
  id: string;
  title: string;
  level: string;
  role: string;
  setting: string;
  objective: string;
  /** Módulo del Aula virtual que se aplica en esta simulación. */
  relatedModuleId: string;
  steps: SimStep[];
};

export const SIMULATIONS: Simulation[] = [
  {
    id: 'sim-control',
    title: 'Control de legalidad en el puesto fronterizo',
    level: 'Simulación operacional · Legislación ambiental',
    role: 'Guardafronteras de turno en el puesto de control',
    setting:
      'Puesto de control terrestre ubicado a pocos kilómetros de un área protegida. El turno inicia a las 06:00 y el registro de novedades es obligatorio.',
    objective:
      'Aplicar el procedimiento de control: asegurar la evidencia, identificar la norma y la competencia, mantener la cadena de custodia y documentar la intervención.',
    relatedModuleId: 'legislacion',
    steps: [
      {
        title: 'Detección y primera actuación',
        context:
          'Durante una revisión rutinaria se detecta un camión con madera aserrada sin documentación completa y, en un compartimento lateral, restos de fauna silvestre. El conductor afirma que “el manifiesto está en la oficina”.',
        question: '¿Cuál es tu primera actuación?',
        options: [
          'Asegurar la carga sin alterarla, registrar hora, lugar y personas, y solicitar la documentación de respaldo.',
          'Liberar el vehículo, porque el conductor afirma tener el manifiesto en otro lugar.',
          'Confiscar todo de inmediato y difundir el caso en redes sociales.',
        ],
        answer: 0,
        feedback: [
          'Correcto. Asegurar y registrar la intervención preserva la evidencia y el derecho de las personas involucradas.',
          'Liberar la carga sin verificar omite el control y puede facilitar una infracción. Solo procede tras verificación.',
          'Difundir el caso y confiscar sin procedimiento vulnera el debido proceso y compromete la cadena de custodia.',
        ],
      },
      {
        title: 'Marco normativo y competencia',
        context:
          'Antes de calificar la posible infracción, el equipo debe establecer qué norma se aplica y qué institución es competente para conocer el caso.',
        question: '¿Qué debes identificar antes de calificar la infracción?',
        options: [
          'La norma aplicable y la autoridad competente para la materia y el lugar.',
          'La versión del conductor, que es la más directa.',
          'El valor comercial de la carga únicamente.',
        ],
        answer: 0,
        feedback: [
          'Correcto. Sin norma aplicable y competencia definidas, la actuación no tiene sustento jurídico.',
          'La versión del conductor es una fuente más, pero no define la infracción ni la competencia.',
          'El valor comercial no determina por sí solo la infracción ni la autoridad que debe intervenir.',
        ],
      },
      {
        title: 'Cadena de custodia',
        context:
          'La evidencia debe trasladarse al lugar de resguardo. Cada persona que la maneje debe quedar registrada.',
        question: '¿Cómo debe custodiarse la evidencia?',
        options: [
          'Fotografiar, describir, etiquetar, firmar y registrar cada transferencia.',
          'Guardarla en un vehículo particular del equipo para trasladarla más rápido.',
          'Almacenarla sin registro hasta el cierre del turno.',
        ],
        answer: 0,
        feedback: [
          'Correcto. La trazabilidad de cada transferencia garantiza la integridad de la evidencia.',
          'Trasladar evidencia en vehículos particulares rompe la trazabilidad y expone su validez.',
          'Un almacenamiento sin registro impide demostrar qué ocurrió con la evidencia.',
        ],
      },
      {
        title: 'Informe técnico',
        context:
          'El jefe de turno solicita el informe de la intervención para remitirlo a la autoridad competente.',
        question: '¿Qué debe contener el informe?',
        options: [
          'Hechos verificados, fundamento normativo, evidencias, personas intervenidas y competencia institucional.',
          'Una conclusión sobre la culpabilidad de la persona.',
          'Únicamente la fotografía de la carga.',
        ],
        answer: 0,
        feedback: [
          'Correcto. Un informe técnico separa hechos, fundamento y conclusión, y deja trazabilidad de la competencia.',
          'La culpabilidad la determina la autoridad competente en el procedimiento; el informe describe hechos y evidencias.',
          'Una fotografía sola no acredita el procedimiento ni la competencia institucional.',
        ],
      },
    ],
  },
  {
    id: 'sim-patrullaje',
    title: 'Patrullaje preventivo en el corredor biológico fronterizo',
    level: 'Simulación de campo · Áreas protegidas',
    role: 'Guardafronteras en patrullaje de vigilancia preventiva',
    setting:
      'Patrullaje de un día en la zona de amortiguamiento de un área protegida fronteriza. La ruta atraviesa un corredor biológico y un tramo de río de acceso restringido.',
    objective:
      'Planificar y ejecutar un patrullaje preventivo: identificar indicios de presión, actuar con seguridad frente a personas en el terreno y comunicar los hallazgos con rigor técnico.',
    relatedModuleId: 'areas',
    steps: [
      {
        title: 'Planificación del patrullaje',
        context:
          'La jefatura solicita el plan de patrullaje antes de la salida. La zona tiene antecedentes de extracción no autorizada y el acceso por el río es complejo.',
        question: '¿Qué debe definirse antes de salir?',
        options: [
          'Objetivos, ruta, riesgos, coordinación con la autoridad del área y protocolo de registro.',
          'Únicamente el horario de salida y la cantidad de personal.',
          'Nada: la experiencia del equipo basta para improvisar.',
        ],
        answer: 0,
        feedback: [
          'Correcto. Una planificación completa protege al equipo y da sentido a cada hallazgo.',
          'El horario y el personal son necesarios, pero no bastan sin objetivos, riesgos y coordinación.',
          'Improvisar en zonas de riesgo expone al equipo y debilita la evidencia que se recoja.',
        ],
      },
      {
        title: 'Detección de indicios',
        context:
          'En la zona de amortiguamiento se observan cortes recientes de árboles de especies maderables y huellas de vehículos que no corresponden a la vía pública.',
        question: '¿Qué indicios debes registrar?',
        options: [
          'Ubicación GPS, fecha y hora, fotografías con escala, descripción del área afectada y vías de acceso.',
          'Solo una estimación del volumen de madera cortada.',
          'Nada, porque el sitio está fuera del límite oficial del área.',
        ],
        answer: 0,
        feedback: [
          'Correcto. Un registro georreferenciado y con escala permite verificar el hecho y su extensión.',
          'Una estimación sin ubicación ni fecha no puede verificarse ni usarse en el procedimiento.',
          'La zona de amortiguamiento forma parte de la gestión del área protegida; ignorar indicios omite la prevención.',
        ],
      },
      {
        title: 'Interacción con personas en el terreno',
        context:
          'Un grupo de personas trabaja en el sitio y afirma contar con un permiso verbal de un tercero. Hay herramientas de corte y un vehículo sin identificar.',
        question: '¿Cuál es la actuación adecuada?',
        options: [
          'Mantener distancia segura, identificar a las personas, solicitar documentos, comunicar a la autoridad competente y no confrontar.',
          'Retirar sus herramientas por la fuerza para evitar que continúen.',
          'Retirarse sin registrar ni comunicar lo observado.',
        ],
        answer: 0,
        feedback: [
          'Correcto. La seguridad del equipo y la coordinación con la autoridad son prioritarias; el registro sostiene la actuación posterior.',
          'El uso de la fuerza sin base legal ni protocolo pone en riesgo al equipo y puede anular la actuación.',
          'Retirarse sin registro impide documentar la presencia de personas y la posible infracción.',
        ],
      },
      {
        title: 'Registro y comunicación del hallazgo',
        context:
          'Al final del patrullaje debe remitirse el reporte de novedad. El hallazgo puede requerir una intervención de otra institución.',
        question: '¿Cómo se comunica el hallazgo?',
        options: [
          'Registro en bitácora, parte de novedad con hora, coordenadas y evidencias, y remisión formal a la autoridad competente.',
          'Un mensaje informal a un compañero de patrulla.',
          'Una publicación en redes sociales para alertar a la comunidad.',
        ],
        answer: 0,
        feedback: [
          'Correcto. El parte formal deja trazabilidad y permite que la autoridad competente actúe.',
          'Un mensaje informal no forma parte del registro institucional y no garantiza su seguimiento.',
          'Publicar el hallazgo puede alertar a los responsables, dañar la investigación y afectar a terceros.',
        ],
      },
    ],
  },
];

/** Puntaje mínimo (sobre 100) para considerar resuelta una simulación. */
export const SIM_PASS = 75;
