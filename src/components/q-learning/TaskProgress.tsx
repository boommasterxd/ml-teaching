import { type MouseEvent, useCallback, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Check } from '@/components/icons/check';
import { LockKeyhole } from '@/components/icons/lock-keyhole';
import { cn } from '@/lib/utils';
import { usePanelChange } from '@/components/ui/flow-panel';

export function useLessonProgress(pause: () => void, focus: () => void, sequential = false) {
  const change = usePanelChange('mission');
  const [step, setStep] = useState(1);
  const [completed, setCompleted] = useState(() => new Set<number>());
  const complete = useCallback((task: number) => {
    setCompleted((previous) => new Set(previous).add(task));
  }, []);
  const select = useCallback(
    (target: number) => {
      if (
        target < 1 ||
        target > 3 ||
        (sequential && target > 1 && !completed.has(target - 1)) ||
        target === step
      ) {
        return;
      }
      pause();
      change(target < step, () => setStep(target));
    },
    [change, completed, pause, sequential, step],
  );
  const advance = useCallback(() => {
    select(step + 1);
    focus();
  }, [select, step, focus]);
  return { step, completed, complete, select, advance };
}

export type Progress = ReturnType<typeof useLessonProgress>;

export function TaskProgress({ lesson }: { lesson: Progress }) {
  const { step: current, completed, select } = lesson;
  const choose = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => select(Number(event.currentTarget.value)),
    [select],
  );
  return (
    <nav aria-label="Aufgaben" className="flex w-full max-w-[21rem] items-center gap-1">
      {Array.from({ length: 3 }, (_, index) => {
        const step = index + 1;
        const active = step === current;
        const done = completed.has(step);
        const unavailable = step > 1 && !completed.has(step - 1);
        return (
          <div className="flex min-w-0 items-center gap-1 not-first:flex-1" key={step}>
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
                'min-h-11 gap-1 px-2 disabled:opacity-100 has-[>svg]:px-2',
                'text-xs max-[360px]:flex-col max-[360px]:gap-0 max-[360px]:px-1',
              )}
              onClick={choose}
              aria-current={active ? 'step' : undefined}
              focusableWhenDisabled={!unavailable}
              disabled={unavailable}
            >
              {done && <Check aria-hidden="true" />}
              {unavailable && <LockKeyhole aria-hidden="true" />}
              {['Roboter A', 'Roboter B', 'Rennen'][index]}
              {done && <span className="sr-only"> erledigt</span>}
            </Button>
          </div>
        );
      })}
    </nav>
  );
}
