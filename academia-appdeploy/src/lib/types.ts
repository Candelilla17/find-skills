/* Tipos que reflejan las respuestas del backend. */

export type Unit = { title: string; objective: string; topics: string[]; reflection: string };
export type QuizQuestion = { q: string; options: string[] };
export type ModuleContent = {
  id: number;
  title: string;
  subtitle: string;
  goal: string;
  units: Unit[];
  quiz: QuizQuestion[];
};
export type SimStep = { title: string; context: string; question: string; options: string[] };
export type Scenario = {
  id: string;
  title: string;
  level: string;
  role: string;
  setting: string;
  relatedModule: number;
  steps: SimStep[];
};
export type Contenido = {
  course: { name: string; duration: string; passMark: number; simPass: number };
  welcome: { title: string; body: string; orientations: string[]; note: string };
  modules: ModuleContent[];
  scenarios: Scenario[];
};

export type ModuleTarget = 0 | 1 | 2 | 3;

export type EventType = 'sesion' | 'evaluacion' | 'actividad';
export type CalendarEvent = {
  id: string;
  date: string;
  time: string | null;
  type: EventType;
  title: string;
  detail: string;
  createdAt: number;
};

export type ResourceKind = 'PDF' | 'Video' | 'Word' | 'Excel' | 'Audio' | 'Enlace web';
export type Resource = {
  id: string;
  title: string;
  kind: ResourceKind;
  module: ModuleTarget;
  url: string;
  description: string;
  createdAt: number;
};

export type Recording = {
  id: string;
  title: string;
  module: ModuleTarget;
  url: string;
  date: string | null;
  createdAt: number;
};

export type Post = {
  id: string;
  authorTag: string;
  authorName: string;
  authorRole: 'student' | 'admin';
  text: string;
  createdAt: number;
};

export type Portfolio = {
  name: string;
  title: string;
  specialty: string;
  education: string;
  experience: string;
  quote: string;
  updatedAt: number;
};

export type TeamMember = {
  userId: string;
  role: string;
  scopes: string[];
  source: string;
  name: string | null;
  email: string | null;
};
export type Team = { ladder: string[]; members: TeamMember[] };

export type ProgressRecord = {
  units: string[];
  reflections: Record<string, string>;
  quiz: Record<string, { best: number; attempts: number; passed: boolean }>;
  sims: Record<string, { answers: Record<string, { choice: number; correct: boolean }>; best: number | null }>;
  points: number;
  updatedAt: number;
};

export type ModuleRow = {
  id: number;
  unitsDone: number;
  unitsTotal: number;
  quizBest: number | null;
  quizPassed: boolean;
  completed: boolean;
  open: boolean;
};

export type StudentRow = {
  id: string;
  name: string;
  joinedAt: number;
  lastSeenAt: number;
  online: boolean;
  percent: number;
  points: number;
  updatedAt: number;
  modules: ModuleRow[];
  simsDone: number;
  simsResolved: number;
  simsTotal: number;
  courseCompleted: boolean;
};

export type StudentView = {
  student: { id: string; name: string; joinedAt: number; tag: string };
  progress: ProgressRecord;
  resumen: StudentRow;
};

export type QuizOutcome = {
  score: number;
  passed: boolean;
  unitsComplete: boolean;
  results: { correct: boolean; correctIndex: number }[];
};

export type StepOutcome = {
  stepIndex: number;
  correct: boolean;
  correctIndex: number;
  feedback: string;
  alreadyAnswered: boolean;
  done: boolean;
  score: number | null;
  bestScore: number | null;
};

export type QuizResponse = StudentView & { outcome: QuizOutcome; pointsDelta: number; passMark: number };
export type StepResponse = StudentView & { outcome: StepOutcome };

export type ChatMessage = {
  id: string;
  authorTag: string;
  authorName: string;
  authorRole: 'student' | 'admin';
  text: string;
  createdAt: number;
};

export type CourseConfig = { passMark: number; courseName: string; duration: string };

export type AdminSummary = {
  me: { name: string; email: string | null; role: string | null };
  config: CourseConfig;
  modules: { id: number; title: string }[];
  students: StudentRow[];
  generatedAt: number;
};

export type Activity = { at: number; text: string };
