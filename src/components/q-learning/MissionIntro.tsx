import './mission-intro.css';
import { Heading, Text } from '@/components/ui/typography';
import {
  ViewTransition,
  addTransitionType,
  startTransition,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { AnimateIcon } from '@animate-ui/react/icons';
import AnimatedLink from '@/components/AnimatedLink';
import { ArrowRight } from '@/components/icons/arrow-right';
import { Board } from '@/components/QLearningGrid';
import { Bot } from '@/components/icons/bot';
import { Button } from '@/components/ui/button';
import { flushSync } from 'react-dom';
import { initialRound } from '@/lib/q-learning-grid';
import { learningPaths } from '@/lib/learning-paths';
import { missions } from './MissionExtras';
import { useInView } from 'motion/react';
import { useMotionPreference } from '@/components/ui/use-motion-preference';

export function useRobotReturn(close: () => void) {
  const { reduce } = useMotionPreference();
  return useCallback(() => {
    if (
      reduce ||
      !document.startViewTransition ||
      !CSS.supports('selector(:active-view-transition-type(robot-return))')
    ) {
      close();
      return;
    }
    // React does not capture the portal when only the dialog changes.
    const transition = document.startViewTransition({
      types: ['robot-return'],
      update() {
        flushSync(close);
        document
          .querySelector('[data-mission-robot]')
          ?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      },
    });
    void transition.ready.catch(() => {});
  }, [close, reduce]);
}

export function useMissionIntro(focusMission: () => void) {
  const [open, setOpen] = useState(true);
  const { reduce } = useMotionPreference();
  const start = useCallback(() => {
    if (reduce) {
      setOpen(false);
      return;
    }
    startTransition(() => {
      addTransitionType('mission-start');
      setOpen(false);
    });
  }, [reduce]);
  useEffect(() => {
    if (!open) {
      focusMission();
    }
  }, [open, focusMission]);
  return { open, start };
}

const back = ['nav-back'];
const robotShare = { default: 'none', 'mission-start': 'mission-robot' };
const introExit = { default: 'none', 'mission-start': 'page-fade' };

export function MissionRobot({
  replay,
  animateOnView,
}: {
  replay?: string;
  animateOnView?: 'wink' | 'default';
}) {
  return (
    <ViewTransition name="mission-robot" default="none" share={robotShare}>
      <span data-mission-robot="" className="block size-full scroll-mt-24 text-primary">
        <Bot key={replay} aria-hidden="true" className="size-full" animateOnView={animateOnView} />
      </span>
    </ViewTransition>
  );
}

const previewRobot = (
  <div className="board-robot -rotate-6">
    <MissionRobot />
  </div>
);

function BoardPreview() {
  const board = useRef<HTMLDivElement>(null);
  const visible = useInView(board, { once: true });
  const [introduced, setIntroduced] = useState(false);
  useEffect(() => {
    if (!visible) {
      return undefined;
    }
    // Release the trigger after one frame. completeOnStop finishes the gesture
    // and leaves the first hover or tap free to replay it.
    const frame = requestAnimationFrame(() => setIntroduced(true));
    return () => cancelAnimationFrame(frame);
  }, [visible]);

  return (
    <AnimateIcon
      asChild
      animate={visible && !introduced}
      animateOnHover
      animateOnTap
      completeOnStop
    >
      <div
        ref={board}
        className="mx-auto w-full max-w-[min(68vw,32svh,max(8rem,100svh-27rem))] sm:max-w-[min(55vw,42svh,30rem)] sm:landscape:col-start-2 sm:landscape:row-span-2 sm:landscape:row-start-1 sm:landscape:max-w-[min(36vw,65svh,27rem)]"
      >
        <Board {...initialRound} preview outline="border-foreground/35" robot={previewRobot} />
      </div>
    </AnimateIcon>
  );
}

export default function MissionIntro({ onStart }: { onStart: () => void }) {
  return (
    <ViewTransition default="none" exit={introExit}>
      <section
        aria-labelledby="intro-title"
        className="mx-auto grid min-h-[calc(100svh-var(--header-height)-1rem)] max-w-6xl content-center items-center gap-[clamp(0.75rem,8svh-2rem,2rem)] py-3 sm:landscape:grid-cols-[1.25fr_1fr] sm:landscape:gap-x-8 lg:landscape:gap-x-12"
      >
        <div className="self-end text-center sm:landscape:text-left">
          <Text variant="small" className="font-semibold text-primary">
            Q-Learning · {missions.length} Missionen
          </Text>
          <Heading
            as="h1"
            id="intro-title"
            className="mt-3 text-[clamp(2.75rem,7vw,5.5rem)] leading-none font-semibold tracking-[-0.055em]"
          >
            Schatzsuche
          </Heading>
          <Text
            variant="lead"
            className="mx-auto mt-5 max-w-[38ch] text-base leading-relaxed text-pretty sm:landscape:mx-0 lg:text-xl"
          >
            Programmiere mit Blöcken einen Weg zum Schatz. Dann lernt der Roboter aus seinen
            Versuchen, selbst ans Ziel zu kommen.
          </Text>
        </div>
        <BoardPreview />
        <div className="flex flex-wrap items-center justify-center gap-x-3 sm:landscape:justify-start sm:landscape:self-start">
          <Button size="lg" className="min-h-12" onClick={onStart}>
            Mission 1 starten
            <ArrowRight data-icon="inline-end" aria-hidden="true" />
          </Button>
          <AnimatedLink
            href={learningPaths.qLearning}
            variant="link"
            className="min-h-11"
            transitionTypes={back}
          >
            Wie funktioniert Q-Learning?
          </AnimatedLink>
        </div>
      </section>
    </ViewTransition>
  );
}
