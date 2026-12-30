import { useCallback, useRef, useState } from 'react';
import type { Drafts } from './course-draft';
import { missions } from './MissionExtras';
import { useLessonProgress } from './TaskProgress';
import { useMissionIntro } from './MissionIntro';
import { usePanelChange } from '@/components/ui/flow-panel';

function noop() {}

export function useCourseProgress() {
  const [mission, setMission] = useState(0);
  const [result, setResult] = useState<number | string | null>(null);
  const [drafts] = useState<Drafts>(() => new Map());
  const [completed, setCompleted] = useState(() => missions.map(() => false));
  const picker = useRef<HTMLButtonElement>(null);
  const focusPicker = useCallback(() => picker.current?.focus(), []);
  const focusFirstMission = useCallback(() => {
    const editor = document.getElementById('programm');
    if (editor && window.matchMedia('(height < 35.5rem)').matches) {
      editor.focus({ preventScroll: true });
      editor.scrollIntoView({ block: 'start', behavior: 'instant' });
    } else {
      focusPicker();
    }
  }, [focusPicker]);
  const intro = useMissionIntro(focusFirstMission);
  const strategy = useLessonProgress(noop, focusPicker, true);
  const change = usePanelChange('mission');
  const toggle = useCallback(
    (index: number) => {
      setResult(null);
      change(index < mission, () => setMission(index));
    },
    [change, mission],
  );
  const markDone = useCallback(
    () =>
      setCompleted((previous) =>
        previous[mission] ? previous : previous.map((done, index) => done || index === mission),
      ),
    [mission],
  );
  const complete = useCallback(() => {
    markDone();
    setResult(mission);
  }, [markDone, mission]);
  const onGoal = useCallback((feedback?: string) => {
    setResult(feedback ?? 'Prüfe dein Programm und starte einen neuen Versuch.');
  }, []);
  const closeDialog = useCallback(() => setResult(null), []);
  const startSecondMission = useCallback(() => {
    setMission(1);
    focusPicker();
  }, [focusPicker]);
  const next = useCallback(() => {
    toggle(Math.min(mission + 1, missions.length - 1));
    picker.current?.focus();
  }, [mission, toggle]);
  return {
    mission,
    result,
    drafts,
    completed,
    picker,
    intro,
    strategy,
    toggle,
    markDone,
    complete,
    onGoal,
    closeDialog,
    next,
    startSecondMission,
  };
}
