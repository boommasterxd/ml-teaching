import { DialogBody, DialogDescription, DialogFooter, DialogTitle } from '@/components/ui/dialog';
import { useCallback, useState } from 'react';
import { Bot } from '@/components/icons/bot';
import { Button } from '@/components/ui/button';
import Dialog from '@/components/Dialog';
import ModalContent from '@/components/ModalContent';
import type { State } from './program-run';
import { useAfterRobotStep } from './use-after-robot-step';
import { useRobotReturn } from './MissionIntro';

const questions = {
  replayEnd: [
    'Oh nein! Jetzt funktioniert mein Weg nicht mehr.',
    'Muss ich bei jeder neuen Karte ein neues Programm bekommen?',
  ],
  replayGoal: [
    'Das hat auch hier geklappt!',
    'Aber wie finde ich den Schatz, wenn mein Programm auf einer anderen Karte nicht mehr passt?',
  ],
  replayInterrupted: [
    'Die Wiederholung ist vorbei.',
    'Auf der ersten Karte habe ich den Schatz gefunden. Wie könnte ich auf einer neuen Karte selbst nach dem Weg suchen?',
  ],
};
const idea = [
  'Was wäre, wenn ich selbst herausfinden könnte, wie ich zum Schatz komme?',
  'Lass uns ausprobieren, wie ich das lernen kann!',
];

export default function WallStory({
  phase,
  next,
  restart,
}: {
  phase: State['phase'];
  next: () => void;
  restart: () => void;
}) {
  const [step, setStep] = useState(0);
  const finished = phase === 'replayEnd' || phase === 'replayGoal' || phase === 'replayInterrupted';
  useAfterRobotStep(finished, () => setStep(1));
  const advance = useCallback(() => setStep(2), []);
  const close = useRobotReturn(restart);
  const startNext = useRobotReturn(next);
  const [title, description] = step === 1 && finished ? questions[phase] : idea;
  return (
    <Dialog
      isOpen={finished && step > 0}
      onClose={close}
      labelledBy="wall-story-title"
      describedBy="wall-story-description"
    >
      <ModalContent maxWidth="sm" className="text-center">
        <DialogBody
          className="grid justify-items-center gap-2"
          aria-live="polite"
          aria-atomic="true"
        >
          <Bot
            data-dialog-robot=""
            aria-hidden="true"
            className="mb-2 size-16 -rotate-6 text-primary"
            animateOnView="default"
          />
          <DialogTitle id="wall-story-title">{title}</DialogTitle>
          <DialogDescription id="wall-story-description" className="text-base">
            {description}
          </DialogDescription>
        </DialogBody>
        <DialogFooter layout="auto-fit">
          <Button className="min-h-11" onClick={step === 1 ? advance : startNext}>
            {step === 1 ? 'Weiter' : 'Mission 2 starten'}
          </Button>
        </DialogFooter>
      </ModalContent>
    </Dialog>
  );
}
