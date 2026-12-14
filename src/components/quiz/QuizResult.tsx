'use client';

import {
  type PointerEvent,
  type ReactElement,
  useCallback,
  useMemo,
  useRef,
  useState,
} from 'react';
import { ReducedMotionConfig, useShouldReduceMotion } from '@animate-ui/react/utils/motion';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import Button from '@/components/Button';
import { CheckCircle2 } from '@/components/icons/check-circle2';
import { Effect } from '@animate-ui/react/primitives/effects/effect';
import type { QuizExample } from '@/lib/recognition-quiz';
import { X } from '@/components/icons/x';
import { useAnimateIconContext } from '@animate-ui/react/icons';
import { useIsPresent } from 'motion/react';
const effectTransition = { duration: 0 } as const;
const effectZoom = { initialScale: 0.65 } as const;

export default function QuizResult({ example }: { example: QuizExample }) {
  return (
    <TooltipProvider>
      <QuizResultContent example={example} />
    </TooltipProvider>
  );
}

function QuizResultContent({ example }: { example: QuizExample }) {
  const [open, setOpen] = useState(false);
  const pointerType = useRef('');
  const trackPointer = useCallback(
    (event: PointerEvent) => {
      pointerType.current = event.pointerType;
    },
    [pointerType],
  );
  const present = useIsPresent();
  const { active: cardActive } = useAnimateIconContext();
  const buttonOnClick = useCallback<NonNullable<React.ComponentProps<typeof Button>['onClick']>>(
    (event) => {
      event.preventDefault();
      setOpen(true);
    },
    [setOpen],
  );
  const tooltipTriggerRender = useMemo(
    () => (
      <Button
        variant="quiz-result"
        size="quiz-result"
        data-result={example.correct ? 'correct' : 'incorrect'}
        aria-label={
          (example.correct ? 'Richtig: ' : 'Hier nicht: ') + example.title + '. Erklärung anzeigen'
        }
        onClick={buttonOnClick}
      >
        <ReducedMotionConfig remount>
          <ResultMotion kind="icon">
            <span className="grid place-items-center">
              <ResultGlyph correct={example.correct} cardActive={Boolean(cardActive)} />
            </span>
          </ResultMotion>
        </ReducedMotionConfig>
      </Button>
    ),
    [example, buttonOnClick, cardActive],
  );
  return (
    <div className="contents" inert={!present || undefined} aria-hidden={!present || undefined}>
      <ReducedMotionConfig remount>
        <ResultMotion kind="dimmer">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-px z-10 rounded-(--glass-radius) bg-black/82"
          />
        </ResultMotion>
      </ReducedMotionConfig>
      <div className="pointer-events-none absolute inset-0 z-30 grid place-items-center">
        <Tooltip
          open={present && open}
          onOpenChange={useCallback(
            (next, { reason }) => {
              // A touch activation can emit a compatibility mouseleave after the click.
              if (!next && reason === 'trigger-hover' && pointerType.current === 'touch') {
                return;
              }
              setOpen(next);
            },
            [pointerType, setOpen],
          )}
        >
          <TooltipTrigger
            closeOnClick={false}
            onPointerEnter={trackPointer}
            onPointerDown={trackPointer}
            render={tooltipTriggerRender}
          />
          <TooltipContent sideOffset={8} collisionPadding={12}>
            {example.explanation}
          </TooltipContent>
        </Tooltip>
      </div>
    </div>
  );
}

function ResultGlyph({ correct, cardActive }: { correct: boolean; cardActive: boolean }) {
  const { active: controlActive } = useAnimateIconContext();
  const Icon = correct ? CheckCircle2 : X;
  return <Icon animate={cardActive || Boolean(controlActive)} aria-hidden="true" />;
}

function ResultMotion({ kind, children }: { kind: 'dimmer' | 'icon'; children: ReactElement }) {
  const reduce = useShouldReduceMotion();
  return (
    <Effect
      asChild
      fade={kind === 'dimmer'}
      zoom={kind === 'icon' ? effectZoom : false}
      initial={reduce || kind === 'dimmer' ? false : 'hidden'}
      transition={reduce ? effectTransition : undefined}
    >
      {children}
    </Effect>
  );
}
