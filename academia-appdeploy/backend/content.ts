/* Contenido académico. Las respuestas correctas solo viven en el servidor. */

export type QuizQuestion = { q: string; options: string[]; answer: number };

export type UnitDef = {
  title: string;
  objective: string;
  topics: string[];
  reflection: string;
};

export type ModuleDef = {
  id: number;
  title: string;
  subtitle: string;
  goal: string;
  units: UnitDef[];
  quiz: QuizQuestion[];
};

export type SimStep = {
  title: string;
  context: string;
  question: string;
  options: string[];
  answer: number;
  feedback: string[];
};

export type Scenario = {
  id: string;
  title: string;
  level: string;
  role: string;
  setting: string;
  relatedModule: number;
  steps: SimStep[];
};

export const MODULES: ModuleDef[] = [
  {
    id: 1,
    title: 'Fundamentos de la gestión ambiental',
    subtitle: 'Ecosistemas, presiones humanas y desarrollo sostenible',
    goal: 'Explica los fundamentos de la gestión ambiental y relaciona las actividades humanas con el equilibrio de los ecosistemas.',
    units: [
      {
        title: 'Ecosistemas: componentes bióticos y abióticos',
        objective: 'Identificar los componentes de un ecosistema y sus interrelaciones.',
        topics: ['Componentes bióticos', 'Componentes abióticos', 'Interrelaciones entre componentes'],
        reflection: '¿Qué ocurre en un ecosistema cuando desaparece uno de sus componentes bióticos?',
      },
      {
        title: 'Servicios ecosistémicos y resiliencia ecológica',
        objective: 'Reconocer los servicios que brindan los ecosistemas y su capacidad de recuperación.',
        topics: ['Servicios de provisión, regulación y culturales', 'Resiliencia ecológica'],
        reflection: 'Mencione un servicio ecosistémico de su comunidad y explique qué pasaría si se perdiera.',
      },
      {
        title: 'Presiones humanas sobre los ecosistemas',
        objective: 'Identificar las actividades humanas que presionan los ecosistemas.',
        topics: ['Uso del suelo y extracción de recursos', 'Contaminación y cambio de cobertura vegetal'],
        reflection: '¿Qué actividad humana de su entorno presiona más a los ecosistemas? Explique por qué.',
      },
      {
        title: 'Desarrollo sostenible e instrumentos de gestión',
        objective: 'Relacionar el desarrollo sostenible con los instrumentos de gestión ambiental.',
        topics: ['Dimensiones ambiental, social y económica', 'Evaluación de impacto ambiental y otros instrumentos preventivos'],
        reflection: '¿Cómo equilibra un proyecto el crecimiento económico con la protección ambiental?',
      },
    ],
    quiz: [
      {
        q: '¿Cuál es el propósito central de la gestión ambiental?',
        options: [
          'Aumentar la explotación de recursos',
          'Prevenir, reducir y gestionar impactos para conservar el ambiente',
          'Limitar el acceso a información ambiental',
        ],
        answer: 1,
      },
      {
        q: '¿Qué concepto describe la capacidad de un ecosistema para mantener sus funciones?',
        options: ['Resiliencia ecológica', 'Fragmentación administrativa', 'Urbanización', 'Extracción intensiva'],
        answer: 0,
      },
      {
        q: '¿Cuál es un instrumento preventivo de gestión ambiental?',
        options: ['Remediación posterior', 'Evaluación de impacto ambiental', 'Sanción penal exclusivamente'],
        answer: 1,
      },
      {
        q: 'El enfoque de desarrollo sostenible busca:',
        options: [
          'Priorizar solo el crecimiento económico',
          'Equilibrar dimensiones ambientales, sociales y económicas',
          'Eliminar toda intervención humana',
        ],
        answer: 1,
      },
      {
        q: 'Un ecosistema está integrado por:',
        options: [
          'Solo especies de fauna',
          'Componentes bióticos y abióticos interrelacionados',
          'Únicamente recursos minerales',
        ],
        answer: 1,
      },
    ],
  },
  {
    id: 2,
    title: 'Legislación Ambiental',
    subtitle: 'Marco jurídico ambiental de la República de Panamá',
    goal: 'Comprender y aplicar los fundamentos de la legislación ambiental vigente en Panamá, identificando responsabilidades institucionales y mecanismos de protección.',
    units: [
      {
        title: 'Fundamentos del derecho ambiental',
        objective: 'Reconocer los principios y fundamentos constitucionales y jurídicos de la protección ambiental.',
        topics: [
          'Concepto y principios del derecho ambiental',
          'Prevención, precaución y desarrollo sostenible',
          'Protección constitucional del ambiente',
          'Responsabilidad ciudadana e institucional',
        ],
        reflection: '¿Por qué el principio de prevención es más eficaz que la reparación del daño?',
      },
      {
        title: 'Marco jurídico ambiental panameño',
        objective: 'Identificar las principales normas ambientales y su ámbito general de aplicación.',
        topics: [
          'Ley 41 de 1998, General de Ambiente y sus reformas',
          'Ley 8 de 2015, creación del Ministerio de Ambiente',
          'Normativa forestal y de vida silvestre',
          'Normas sobre cuencas hidrográficas y recursos naturales',
        ],
        reflection: 'Según su ámbito de trabajo, ¿qué norma ambiental revisaría primero y por qué?',
      },
      {
        title: 'Instituciones y competencias',
        objective: 'Distinguir las funciones generales de las autoridades vinculadas a la protección ambiental.',
        topics: [
          'Ministerio de Ambiente',
          'Ministerio Público y autoridades competentes',
          'Gobiernos locales e instituciones de seguridad',
          'Coordinación interinstitucional',
        ],
        reflection: 'Ante un hecho en la frontera, ¿qué institución debería recibir el reporte y por qué?',
      },
      {
        title: 'Infracciones y protección de recursos',
        objective: 'Analizar situaciones hipotéticas de afectación ambiental y sus vías de comunicación.',
        topics: [
          'Tala y aprovechamiento no autorizado',
          'Caza y tráfico de especies',
          'Contaminación y afectación hídrica',
          'Documentación y comunicación de posibles infracciones',
        ],
        reflection: 'Describa cómo documentaría objetivamente una posible tala no autorizada.',
      },
    ],
    quiz: [
      {
        q: '¿Cuál es la norma marco de ambiente de Panamá?',
        options: ['Ley 41 de 1998', 'Ley 24 de 1995', 'Ley 1 de 1994'],
        answer: 0,
      },
      {
        q: '¿Qué institución es la autoridad ambiental nacional?',
        options: ['Ministerio de Educación', 'Ministerio de Ambiente', 'Municipio'],
        answer: 1,
      },
      {
        q: '¿Qué principio procura evitar daños antes de que ocurran?',
        options: ['Prevención', 'Reparación únicamente', 'Compensación comercial'],
        answer: 0,
      },
      {
        q: 'Ante una posible afectación ambiental, la información debe ser:',
        options: [
          'Alterada para simplificar',
          'Documentada y comunicada por canales competentes',
          'Publicada sin verificar',
        ],
        answer: 1,
      },
      {
        q: 'La protección ambiental es responsabilidad de:',
        options: [
          'Solo una institución',
          'Solo los propietarios',
          'Instituciones y sociedad, conforme a la ley',
        ],
        answer: 2,
      },
    ],
  },
  {
    id: 3,
    title: 'Áreas Protegidas',
    subtitle: 'Conservación, gestión y protección del patrimonio natural panameño',
    goal: 'Analizar la organización, importancia y gestión de las áreas protegidas de Panamá, reconociendo amenazas y mecanismos de conservación.',
    units: [
      {
        title: 'Sistema Nacional de Áreas Protegidas',
        objective: 'Comprender la finalidad y organización general del sistema de áreas protegidas.',
        topics: [
          'Concepto y objetivos de conservación',
          'Funciones de MiAMBIENTE',
          'Biodiversidad y servicios ecosistémicos',
          'Importancia social, cultural y económica',
        ],
        reflection: '¿Qué servicios ecosistémicos de un área protegida beneficiarían a su comunidad?',
      },
      {
        title: 'Categorías de manejo',
        objective: 'Diferenciar categorías de manejo según sus objetivos y normas específicas.',
        topics: [
          'Parques nacionales',
          'Reservas y refugios de vida silvestre',
          'Monumentos y paisajes protegidos',
          'Planes de manejo y actividades permitidas',
        ],
        reflection: 'Explique qué diferencia hay entre un parque nacional y un refugio de vida silvestre.',
      },
      {
        title: 'Áreas protegidas representativas de Panamá',
        objective: 'Ubicar y describir áreas protegidas y sus valores de conservación.',
        topics: [
          'Parque Nacional Darién',
          'Parque Nacional Coiba',
          'Parque Internacional La Amistad',
          'Parque Nacional Soberanía y Volcán Barú',
        ],
        reflection: 'Elija un área protegida de Panamá y mencione un valor de conservación que la distinga.',
      },
      {
        title: 'Vigilancia y protección ambiental',
        objective: 'Aplicar criterios básicos de prevención, registro y comunicación de amenazas.',
        topics: [
          'Tala, cacería y extracción ilegal',
          'Incendios, invasiones y contaminación',
          'Registro de coordenadas y evidencias',
          'Patrullaje preventivo e informes ambientales',
        ],
        reflection: '¿Qué datos mínimos debe registrar un patrullaje cuando encuentra indicios de extracción ilegal?',
      },
    ],
    quiz: [
      {
        q: '¿Qué busca principalmente un área protegida?',
        options: ['Conservar valores naturales y culturales', 'Permitir cualquier extracción', 'Eliminar la biodiversidad'],
        answer: 0,
      },
      {
        q: '¿Quién ejerce funciones de autoridad ambiental nacional?',
        options: ['Ministerio de Ambiente', 'Ministerio de Comercio', 'Autoridad de Tránsito'],
        answer: 0,
      },
      {
        q: '¿Qué documento orienta la gestión de un área protegida?',
        options: ['Plan de manejo', 'Factura comercial', 'Registro de asistencia'],
        answer: 0,
      },
      {
        q: '¿Cuál es un ejemplo de área protegida panameña?',
        options: ['Parque Nacional Coiba', 'Canal de Suez', 'Parque Yellowstone'],
        answer: 0,
      },
      {
        q: 'En un patrullaje ambiental es importante:',
        options: [
          'Registrar ubicación y hechos objetivamente',
          'Modificar evidencias',
          'Ingresar sin atender protocolos',
        ],
        answer: 0,
      },
    ],
  },
];

export const SCENARIOS: Scenario[] = [
  {
    id: 'sim-control',
    title: 'Control de legalidad en el puesto fronterizo',
    level: 'Simulación operacional · Legislación',
    role: 'Guardafronteras de turno en el puesto de control',
    setting:
      'Puesto de control terrestre a pocos kilómetros de un área protegida. El turno inicia a las 06:00 y el registro de novedades es obligatorio.',
    relatedModule: 2,
    steps: [
      {
        title: 'Detección y primera actuación',
        context:
          'Durante una revisión rutinaria se detecta un camión con madera aserrada sin documentación completa y, en un compartimento lateral, restos de fauna silvestre. El conductor afirma que “el manifiesto está en la oficina”.',
        question: '¿Cuál es su primera actuación?',
        options: [
          'Asegurar la carga sin alterarla, registrar hora, lugar y personas, y solicitar la documentación de respaldo.',
          'Liberar el vehículo, porque el conductor afirma tener el manifiesto en otro lugar.',
          'Confiscar todo de inmediato y difundir el caso en redes sociales.',
        ],
        answer: 0,
        feedback: [
          'Correcto. Asegurar y registrar la intervención preserva la evidencia y el derecho de las personas involucradas.',
          'Liberar la carga sin verificar omite el control y puede facilitar una infracción.',
          'Difundir el caso y confiscar sin procedimiento vulnera el debido proceso y compromete la cadena de custodia.',
        ],
      },
      {
        title: 'Marco normativo y competencia',
        context:
          'Antes de calificar la posible infracción, el equipo debe establecer qué norma se aplica y qué institución es competente para conocer el caso.',
        question: '¿Qué debe identificar antes de calificar la infracción?',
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
        context: 'La evidencia debe trasladarse al lugar de resguardo. Cada persona que la maneje debe quedar registrada.',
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
        context: 'El jefe de turno solicita el informe de la intervención para remitirlo a la autoridad competente.',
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
    title: 'Patrullaje preventivo en el corredor biológico',
    level: 'Simulación de campo · Áreas protegidas',
    role: 'Guardafronteras en patrullaje de vigilancia preventiva',
    setting:
      'Patrullaje de un día en la zona de amortiguamiento de un área protegida fronteriza. La ruta atraviesa un corredor biológico y un tramo de río de acceso restringido.',
    relatedModule: 3,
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
        question: '¿Qué indicios debe registrar?',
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
        context: 'Al final del patrullaje debe remitirse el reporte de novedad. El hallazgo puede requerir la intervención de otra institución.',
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
  {
    id: 'sim-sector',
    title: 'Patrullaje en un sector boscoso',
    level: 'Simulación de campo · Vigilancia',
    role: 'Patrulla de vigilancia ambiental',
    setting:
      'Durante un recorrido se observa un área con árboles cortados, huellas de maquinaria y sedimentos próximos a una quebrada.',
    relatedModule: 3,
    steps: [
      {
        title: 'Primera acción en el sector',
        context:
          'Se observa un área con árboles cortados, huellas de maquinaria y sedimentos próximos a una quebrada.',
        question: '¿Cuál es la primera acción académicamente adecuada?',
        options: [
          'Documentar objetivamente la situación, ubicación y condiciones, siguiendo protocolos y comunicando a la autoridad competente.',
          'Retirar o alterar los elementos encontrados.',
          'Difundir nombres y acusaciones sin verificación.',
        ],
        answer: 0,
        feedback: [
          'Correcto. La documentación objetiva y la comunicación por los canales establecidos favorecen una actuación responsable.',
          'Respuesta no recomendada. Alterar los elementos encontrados compromete la evidencia.',
          'Respuesta no recomendada. Revise los principios de documentación objetiva y actuación conforme a protocolos.',
        ],
      },
    ],
  },
];

export const DEFAULT_CONFIG = {
  passMark: 80,
  courseName: 'Formación Ambiental Panameña',
  duration: 'Por definir por coordinación',
};

export const SIM_PASS = 75;

/* Bienvenida y programa del prototipo original. */
export const WELCOME = {
  title: 'La conservación comienza con el conocimiento',
  body:
    'La Academia Ambiental Virtual es un espacio de formación para fortalecer capacidades en legislación, conservación y protección de los recursos naturales de Panamá.',
  orientations: [
    'Revise los objetivos y la programación analítica.',
    'Estudie los materiales de cada unidad.',
    'Complete las actividades y revise la retroalimentación.',
    'Desarrolle el ejercicio final y la evaluación del módulo.',
    'Apruebe cada módulo para acceder al siguiente.',
  ],
  note:
    'La duración total será establecida por la coordinación académica y podrá ajustarse desde la configuración del curso.',
};

export const PORTFOLIO_DEFAULT = {
  name: 'Por completar por la coordinación',
  title: 'Docente ambiental',
  specialty: '',
  education: '',
  experience: '',
  quote: 'Formar para proteger: cada decisión técnica bien fundamentada es una acción a favor de los ecosistemas.',
};
