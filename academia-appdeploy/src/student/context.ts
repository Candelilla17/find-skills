import { createContext, useContext } from 'react';
import type { Contenido, StudentView } from '../lib/types';
import type { StudentSession } from '../lib/session';

export type StudentCtx = {
  session: StudentSession;
  content: Contenido;
  view: StudentView;
  setView: (view: StudentView) => void;
  notify: (message: string, kind?: 'ok' | 'error') => void;
};

export const StudentContext = createContext<StudentCtx | null>(null);

export function useStudent(): StudentCtx {
  const ctx = useContext(StudentContext);
  if (!ctx) throw new Error('useStudent debe usarse dentro de StudentApp');
  return ctx;
}
