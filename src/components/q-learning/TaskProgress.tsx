import { Check, LockKeyhole } from 'lucide-react';
import { type MouseEvent, useCallback, useState } from 'react';
import { type State, locked } from './program-run';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export function useLessonProgress(pause: () => void, focus: () => void) {
  const [step, setStep] = useState(1);
  const [completed, setCompleted] = useState(0);
  const complete = useCallback((task: number) => {
    setCompleted((previous) => Math.max(previous, task));
  }, []);
  const select = useCallback(
    (target: number) => {
      if (target < 1 || target > 3 || target > completed + 1 || target === step) {
        return;
      }
      pause();
      setStep(target);
    },
    [completed, pause, step],
  );
  const advance = useCallback(() => {
    select(step + 1);
    focus();
  }, [select, step, focus]);
  return { step, completed, complete, select, advance };
}

export type Progress = ReturnType<typeof useLessonProgress>;

export function TaskProgress({
  wall,
  lesson,
  switchMap,
}: {
  wall?: State;
  lesson: Progress;
  switchMap: () => void;
}) {
  const current = wall ? Number(!!wall.round.returning) + 1 : lesson.step;
  const completed = wall
    ? Number(wall.progress.completed) + Number(wall.otherCompleted)
    : lesson.completed;
  const count = wall ? 2 : 3;
  const { select } = lesson;
  const choose = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      const target = Number(event.currentTarget.value);
      if (target !== current) {
        if (wall) {
          switchMap();
        } else {
          select(target);
        }
      }
    },
    [current, select, wall, switchMap],
  );
  return (
    <nav
      aria-label="Aufgaben"
      className={cn(
        'w-full items-center gap-1',
        wall ? 'grid grid-cols-[1fr_14%_1fr]' : 'flex max-w-[21rem]',
      )}
    >
      {Array.from({ length: count }, (_, index) => {
        const step = index + 1;
        const active = step === current;
        const done = step <= completed;
        const unavailable = step > completed + 1;
        return (
          <div
            className={wall ? 'contents' : 'flex min-w-0 items-center gap-1 not-first:flex-1'}
            key={step}
          >
            {index > 0 && (
              <span
                aria-hidden="true"
                className={cn('h-0.5 flex-1 bg-border', !unavailable && 'bg-primary')}
              />
            )}
            <Button
              value={step}
              variant={active ? 'default' : 'outline'}
              className={cn(
                'min-h-11 gap-1 px-2 transition-none disabled:opacity-100 has-[>svg]:px-2',
                !wall && 'text-xs max-[360px]:flex-col max-[360px]:gap-0 max-[360px]:px-1',
              )}
              onClick={choose}
              aria-current={active ? 'step' : undefined}
              focusableWhenDisabled={!unavailable}
              disabled={unavailable || (wall && locked(wall.phase))}
            >
              {done && <Check aria-hidden="true" />}
              {unavailable && <LockKeyhole aria-hidden="true" />}
              Aufgabe {step}
              {done && <span className="sr-only"> erledigt</span>}
            </Button>
          </div>
        );
      })}
    </nav>
  );
}
