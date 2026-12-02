import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  loadProgress,
  recordSim,
  recordTest,
  saveProgress,
  setExposition,
  setReflection,
  setReviewed,
  type Progress,
} from '../lib/progress.ts';

type ProgressApi = {
  progress: Progress;
  setModuleReviewed: (moduleId: string, reviewed: boolean) => void;
  setModuleReflection: (moduleId: string, text: string) => void;
  saveTestScore: (moduleId: string, score: number) => void;
  saveSimScore: (simId: string, score: number) => void;
  setExpositionDone: (done: boolean) => void;
};

const ProgressContext = createContext<ProgressApi | null>(null);

/** Estado único de progreso: lo comparten el Aula virtual, la Sala de simulación y el cierre. */
export function ProgressProvider({ children }: { children: ReactNode }) {
  const [progress, setProgress] = useState<Progress>(() => loadProgress());

  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  const setModuleReviewed = useCallback((moduleId: string, reviewed: boolean) => {
    setProgress((p) => setReviewed(p, moduleId, reviewed));
  }, []);

  const setModuleReflection = useCallback((moduleId: string, text: string) => {
    setProgress((p) => setReflection(p, moduleId, text));
  }, []);

  const saveTestScore = useCallback((moduleId: string, score: number) => {
    setProgress((p) => recordTest(p, moduleId, score));
  }, []);

  const saveSimScore = useCallback((simId: string, score: number) => {
    setProgress((p) => recordSim(p, simId, score));
  }, []);

  const setExpositionDone = useCallback((done: boolean) => {
    setProgress((p) => setExposition(p, done));
  }, []);

  const value = useMemo(
    () => ({ progress, setModuleReviewed, setModuleReflection, saveTestScore, saveSimScore, setExpositionDone }),
    [progress, setModuleReviewed, setModuleReflection, saveTestScore, saveSimScore, setExpositionDone],
  );

  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}

export function useProgress(): ProgressApi {
  const ctx = useContext(ProgressContext);
  if (!ctx) throw new Error('useProgress debe usarse dentro de ProgressProvider');
  return ctx;
}
