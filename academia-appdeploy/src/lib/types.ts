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
  modules: ModuleContent[];
  scenarios: Scenario[];
};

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
  students: StudentRow[];
  generatedAt: number;
};

export type Activity = { at: number; text: string };
