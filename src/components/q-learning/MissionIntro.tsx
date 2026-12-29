import './mission-intro.css';
import { DialogBody, DialogDescription, DialogFooter, DialogTitle } from '@/components/ui/dialog';
import {
  ViewTransition,
  addTransitionType,
  startTransition,
  useCallback,
  useEffect,
  useState,
} from 'react';
import { Bot } from '@/components/icons/bot';
import { Button } from '@/components/ui/button';
import Dialog from '@/components/Dialog';
import ModalContent from '@/components/ModalContent';
import { flushSync } from 'react-dom';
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

const robotShare = { default: 'none', 'mission-start': 'mission-robot' };
const introExit = { default: 'none', 'mission-start': 'page-fade' };

export function MissionRobot({ replay, wink }: { replay?: string; wink?: boolean }) {
  return (
    <ViewTransition name="mission-robot" default="none" share={robotShare}>
      <span data-mission-robot="" className="block size-full scroll-mt-24 text-primary">
        <Bot
          key={replay}
          aria-hidden="true"
          className="size-full"
          animateOnView={wink ? 'wink' : 'default'}
        />
      </span>
    </ViewTransition>
  );
}

export default function MissionIntro({ onStart }: { onStart: () => void }) {
  return (
    <ViewTransition default="none" exit={introExit}>
      <Dialog
        initialContent
        isOpen
        onClose={onStart}
        labelledBy="intro-title"
        describedBy="intro-description"
      >
        <ModalContent maxWidth="sm" className="text-center">
          <DialogBody className="grid justify-items-center gap-2">
            <div className="mb-2 size-[min(6rem,20dvh)] -rotate-6">
              <MissionRobot wink />
            </div>
            <DialogTitle id="intro-title">Ich möchte zum Schatz!</DialogTitle>
            <DialogDescription id="intro-description" className="text-pretty text-base">
              Kannst du mir zeigen, welchen Weg ich nehmen muss?
            </DialogDescription>
          </DialogBody>
          <DialogFooter layout="auto-fit">
            <Button className="min-h-11" onClick={onStart}>
              Mission 1 starten
            </Button>
          </DialogFooter>
        </ModalContent>
      </Dialog>
    </ViewTransition>
  );
}
