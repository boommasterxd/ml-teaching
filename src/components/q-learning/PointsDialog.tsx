import { DialogBody, DialogDescription, DialogFooter, DialogTitle } from '@/components/ui/dialog';
import { type RefObject, useCallback, useId, useMemo, useState } from 'react';
import { type Round, move, startRound } from '@/lib/q-learning-grid';
import { Board } from '@/components/QLearningGrid';
import { Bot } from '@/components/icons/bot';
import { Button } from '@/components/ui/button';
import Dialog from '@/components/Dialog';
import ModalContent from '@/components/ModalContent';
import { RotateCcw } from '@/components/icons/rotate-ccw';
import { directionIcons } from './direction-icons';
import { directions } from '@/lib/q-learning-command';
import { motion } from 'motion/react';
import { number } from '@/lib/q-learning-example';
import { useShouldReduceMotion } from '@animate-ui/react/utils/motion';

export const qValueTitle = 'Was ist ein Q-Wert?';
export const qValueExplanation =
  'Ein Q-Wert ist meine Schätzung, wie sehr sich eine Richtung auf einem bestimmten Feld lohnt. Je höher der Wert, desto besser schätze ich den Zug ein.';

const layout = ['.G.', 'S#.', '...'];
const moves = ['right', 'up', 'right'] as const;
const start: Round = { ...startRound(layout), layout };
const wall = [layout.join('').indexOf('#')];
const above = [0];
const below = [6];
const impact = { x: ['0%', '38%', '0%'] };
const travel = { duration: 0.32, ease: 'easeOut' } as const;

function ExampleBoard({ step }: { step: number }) {
  const reduce = useShouldReduceMotion();
  const id = useId();
  const round = moves.slice(0, step).reduce<Round>(move, start);
  const blocked = round.outcome === 'wall';
  const robot = useMemo(
    () => (
      <motion.span
        layoutId={reduce ? undefined : id}
        animate={!reduce && blocked ? impact : undefined}
        transition={travel}
        className="absolute inset-0 grid place-items-center rounded-[inherit] bg-primary text-primary-foreground"
      >
        <Bot aria-hidden="true" className="size-3/5" />
      </motion.span>
    ),
    [blocked, id, reduce],
  );
  return (
    <figure className="grid gap-3">
      <div className="mx-auto w-full max-w-48">
        <Board
          layout={layout}
          row={round.row}
          column={round.column}
          robot={robot}
          highlighted={blocked ? wall : undefined}
        />
      </div>
      <figcaption className="grid gap-2" aria-live="polite" aria-atomic="true">
        <p className="text-center font-semibold tabular-nums">
          Punktestand: {number(round.points)}
        </p>
        <p className="min-h-24">
          {step === 0 &&
            'Rechts von mir steht eine Mauer. Was passiert mit meinem Punktestand, wenn ich dagegenfahre?'}
          {step === 1 && (
            <>
              <strong>−2 Punkte.</strong> An der Mauer komme ich nicht weiter. Das kostet extra,
              genau wie am Spielfeldrand.
            </>
          )}
          {step === 2 && (
            <>
              <strong>−1 Punkt.</strong> Jeder Schritt auf ein freies Feld kostet einen Punkt. So
              lohnt sich ein kurzer Weg.
            </>
          )}
          {step === 3 && (
            <>
              Insgesamt habe ich {number(round.points)} Punkte. Der letzte Zug zum Schatz hat mir
              allein +{round.reward} Punkte gebracht. Für „nach rechts“ vom Feld oben links merke
              ich mir deshalb den <strong>Q-Wert +{round.reward}</strong>.
            </>
          )}
        </p>
      </figcaption>
    </figure>
  );
}

const examples = {
  future: [
    {
      title: 'Warum vorausdenken?',
      description:
        'In Mission 3 konnte die Suche per Zufall lange dauern. In Mission 4 kostete jeder Schritt auf ein freies Feld einen Punkt. Dabei führt mich nur einer der beiden Wege direkt vor den Schatz.',
      highlighted: [0, 6],
      example:
        'Ich rechne jetzt mit ein, was ich danach erreichen kann. Dazu zähle ich den besten Q-Wert auf dem neuen Feld zu den Punkten meines Zugs. Dieser Folgewert zählt zu 100 %.',
      action: 'Nach oben',
    },
    {
      title: 'Nach oben zum Schatz',
      description:
        'Der Schritt nach oben kostet 1 Punkt. Vom markierten Feld aus geht es rechts zum Schatz. Für diesen Zug habe ich schon den Q-Wert +10 gespeichert.',
      highlighted: above,
      formula: '−1 + 10 = 9',
      example:
        'Für „nach oben“ merke ich mir jetzt 9. Was ergibt sich für „nach unten“, wenn ich dort noch keine Richtung ausprobiert habe?',
      action: 'Nach unten',
    },
    {
      title: 'Was bringt der Weg nach unten?',
      description:
        'Auch der Schritt nach unten kostet 1 Punkt. Auf dem markierten Feld stehen alle Q-Werte noch auf 0. Der beste Wert ist also 0.',
      highlighted: below,
      formula: '−1 + 0 = −1',
      example:
        'Für „nach oben“ ist mein Q-Wert also 9, für „nach unten“ erst −1. Wenn ich den unteren Weg erkunde, kann sich meine Schätzung noch ändern.',
      action: 'Noch einmal',
    },
  ],
  discount: [
    {
      title: 'Warum jetzt 90 %?',
      description:
        'In Mission 5 zählte der Folgewert ganz. Schon die Schrittkosten machten Umwege teuer. Jetzt soll eine Belohnung zusätzlich weniger zählen, je weiter sie noch entfernt ist.',
      highlighted: above,
      formula: '−1 + 10 = 9',
      example:
        'So war es bei 100 %. Was wird aus dem Schritt nach oben, wenn nur 90 % des Folgewerts von 10 zählen?',
      action: 'Mit 90 % rechnen',
    },
    {
      title: 'Der Folgewert wird kleiner',
      description:
        '90 % von 10 sind 9. Der Schritt nach oben kostet weiterhin 1 Punkt. Nur den Folgewert rechne ich mit 90 % ein.',
      highlighted: above,
      formula: '−1 + 9 = 8',
      example:
        'Warum gerade 90 %? So bleibt ein entfernter Schatz noch wichtig, aber mit jedem zusätzlichen Schritt zählt er etwas weniger. Im Experiment kannst du andere Werte ausprobieren.',
      action: 'Noch einmal',
    },
  ],
};
type Topic = 'points' | keyof typeof examples;

function lessonContent(step: number, topic: Topic) {
  if (topic !== 'points') {
    const lessons = examples[topic];
    const lesson = lessons[step];
    return {
      ...lesson,
      Icon: step === lessons.length - 1 ? RotateCcw : undefined,
      board: (
        <figure className="grid gap-3">
          <div className="mx-auto w-full max-w-40">
            <Board
              layout={layout}
              row={start.row}
              column={start.column}
              highlighted={lesson.highlighted}
            />
          </div>
          <figcaption className="grid gap-2" aria-live="polite" aria-atomic="true">
            {lesson.formula && <strong className="text-center text-xl">{lesson.formula}</strong>}
            {lesson.example}
          </figcaption>
        </figure>
      ),
    };
  }
  const direction = moves[step];
  return {
    title: direction ? 'Wie gut war mein Zug?' : qValueTitle,
    description: direction
      ? 'Bisher bin ich zufällig losgefahren. Jetzt bekomme ich nach jedem Zug Punkte oder verliere welche. So erkenne ich, welche Wege sich lohnen.'
      : qValueExplanation,
    Icon: direction ? directionIcons[direction] : RotateCcw,
    action: direction ? 'Nach ' + directions[direction] : 'Noch einmal',
    board: <ExampleBoard step={step} />,
  };
}

export default function PointsDialog({
  active,
  picker,
  topic = 'points',
}: {
  active: boolean;
  picker: RefObject<HTMLButtonElement | null>;
  topic?: Topic;
}) {
  const [dismissed, setDismissed] = useState(false);
  const [step, setStep] = useState(0);
  const close = useCallback(() => setDismissed(true), []);
  const returnFocus = useCallback(() => picker.current, [picker]);
  const count = topic === 'points' ? moves.length + 1 : examples[topic].length;
  const advance = useCallback(() => setStep((previous) => (previous + 1) % count), [count]);
  const { title, description, board, Icon, action } = lessonContent(step, topic);
  const finished = step === count - 1;
  return (
    <Dialog
      isOpen={active && !dismissed}
      onClose={close}
      resolveReturnFocus={returnFocus}
      labelledBy={topic + '-title'}
      describedBy={topic + '-description'}
    >
      <ModalContent maxWidth="md">
        <DialogTitle id={topic + '-title'}>{title}</DialogTitle>
        <DialogBody tabIndex={0} aria-labelledby={topic + '-title'} className="space-y-4">
          <DialogDescription id={topic + '-description'} className="text-base" aria-live="polite">
            {description}
          </DialogDescription>
          {board}
        </DialogBody>
        <DialogFooter layout="auto-fit">
          <Button className="min-h-11" variant={finished ? 'outline' : 'default'} onClick={advance}>
            {Icon && <Icon data-icon="inline-start" aria-hidden="true" />}
            {action}
          </Button>
          <Button className="min-h-11" variant={finished ? 'default' : 'outline'} onClick={close}>
            Zur Aufgabe
          </Button>
        </DialogFooter>
      </ModalContent>
    </Dialog>
  );
}
