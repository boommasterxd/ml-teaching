import { Blocks, Map as MapIcon } from 'lucide-react';
import type { ChangeEventHandler, ReactNode, Ref } from 'react';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { CardTitle } from '@/components/ui/card';
import type { Progress } from './TaskProgress';

export default function WorkspaceHeading({
  program,
  children,
  hideLink,
}: {
  program?: string;
  children?: ReactNode;
  hideLink?: boolean;
}) {
  const Icon = program ? Blocks : MapIcon;
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-2">
      <CardTitle className="flex items-center gap-2 border-0 pb-0 [&_svg]:w-5 [&_svg]:text-primary text-xl">
        <Icon aria-hidden="true" />
        {program ?? 'Spielfeld'}
      </CardTitle>
      {children}
      {!hideLink && (
        <a
          href={program ? '#spielfeld' : '#programm'}
          className="control-focus inline-flex min-h-11 items-center text-sm font-medium text-primary underline lg:hidden"
        >
          <span className="sr-only">Zum </span>
          {program ? 'Spielfeld' : 'Programm'}
        </a>
      )}
    </div>
  );
}

export function MissionPicker({
  picker,
  selected,
  toggle,
  discover,
  completed,
  children,
  learned,
  strategy,
  prepare,
}: {
  picker: Ref<HTMLSelectElement>;
  selected: string;
  toggle: ChangeEventHandler<HTMLSelectElement>;
  discover: boolean;
  completed: boolean;
  children: ReactNode;
  learned: boolean;
  strategy: Progress;
  prepare?: () => void;
}) {
  return (
    <>
      <NativeSelect
        aria-label="Mission auswählen"
        onFocus={prepare}
        onPointerDown={prepare}
        onPointerEnter={prepare}
        className="w-full"
        ref={picker}
        value={selected}
        onChange={toggle}
      >
        <NativeSelectOption value="wall">
          Mission 1 · Grundlagen mit Blöcken{completed && ' ✓'}
        </NativeSelectOption>
        <NativeSelectOption value="loop">
          Mission 2 · Q-Learning{learned && ' ✓'}
        </NativeSelectOption>
        <NativeSelectOption value="compare">
          Mission 3 · Strategien vergleichen{strategy.completed === 3 && ' ✓'}
        </NativeSelectOption>
        <NativeSelectOption value="experiment">Mission 4 · Wege verändern</NativeSelectOption>
        <NativeSelectOption value="free">Freies Spiel</NativeSelectOption>
      </NativeSelect>
      <p className="text-sm font-medium text-muted-foreground">{descriptions[selected]}</p>
      {selected !== 'experiment' && selected !== 'free' && children}
      {selected === 'compare' && (
        <p className="text-sm text-pretty">
          <strong>Aufgabe {strategy.step} · </strong>
          {instructions[strategy.step - 1]}
        </p>
      )}
      {selected === 'loop' && (
        <p className="text-sm">
          {discover ? (
            'Für jedes Feld merkt sich der Roboter, wie sehr sich jede Richtung lohnt. Das sind seine Q-Werte.'
          ) : (
            <>
              <strong>Aufgabe 3 · Baue die Lernregel.</strong> Teste zuerst die Punkte allein.
              Ergänze dann mit Blöcken, was der Roboter am nächsten Feld erreichen kann.
            </>
          )}
        </p>
      )}
    </>
  );
}

const instructions = [
  'Trainiere Roboter A und starte dann die Testfahrt. Welchen Schatz findet er, wenn er bei jedem Schritt die Richtung mit dem höchsten Q-Wert wählt?',
  'Stelle mit dem Regler ein, wie oft Roboter B eine zufällige Richtung wählt. Trainiere ihn und teste, ob er den größeren Schatz findet.',
  'Starte das Rennen. Beide Roboter wählen jetzt bei jedem Schritt die Richtung mit dem höchsten Q-Wert. Wer sammelt mehr Punkte?',
];

const descriptions: Record<string, string> = {
  wall: 'Du gibst jeden Schritt mit Blöcken vor.',
  loop: 'Der Roboter lernt aus Punkten.',
  compare: 'Wann lohnt es sich, neue Wege auszuprobieren?',
  experiment: 'Was passiert, wenn sich der Weg nach dem Training ändert?',
  free: 'Gestalte dein Feld und programmiere deinen Roboter.',
};
