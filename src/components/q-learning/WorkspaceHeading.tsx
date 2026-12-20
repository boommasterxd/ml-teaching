import { Blocks, Map as MapIcon } from 'lucide-react';
import type { ChangeEventHandler, ReactNode, Ref } from 'react';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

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

export const comparisonInstructions = [
  'Trainiere Roboter A und starte dann die Testfahrt. Welchen Schatz findet er, wenn er bei jedem Schritt die Richtung mit dem höchsten Q-Wert wählt?',
  'Stelle mit dem Regler ein, wie oft Roboter B eine zufällige Richtung wählt. Trainiere ihn und teste, ob er den größeren Schatz findet.',
  'Starte das Rennen. Beide Roboter wählen jetzt bei jedem Schritt die Richtung mit dem höchsten Q-Wert. Wer sammelt mehr Punkte?',
];

export function CoursePicker({
  missions,
  label,
  picker,
  selected,
  toggle,
  completed,
  prepare,
}: {
  missions: readonly (readonly [string, string])[];
  label: string;
  picker: Ref<HTMLSelectElement>;
  selected: string;
  toggle: ChangeEventHandler<HTMLSelectElement>;
  completed: readonly boolean[];
  prepare?: () => void;
}) {
  const count = completed.filter(Boolean).length;
  return (
    <div className="grid gap-2">
      <NativeSelect
        aria-label={label + ' auswählen'}
        onFocus={prepare}
        onPointerDown={prepare}
        onPointerEnter={prepare}
        className="w-full"
        ref={picker}
        value={selected}
        onChange={toggle}
      >
        {missions.map(([key, title], index) => (
          <NativeSelectOption key={key} value={key}>
            {label} {index + 1} · {title}
            {completed[index] && ' ✓'}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      <div className="flex items-center gap-3">
        <div className="flex flex-1 gap-1" aria-hidden="true">
          {missions.map(([key], index) => (
            <span
              key={key}
              className={cn(
                'h-2 flex-1 rounded-full bg-muted-foreground/30',
                completed[index] && 'bg-primary',
                key === selected && 'outline outline-offset-1 outline-foreground',
              )}
            />
          ))}
        </div>
        <output className="text-xs font-medium">
          {count === missions.length
            ? 'Alles geschafft!'
            : count + ' von ' + missions.length + ' geschafft'}
        </output>
      </div>
    </div>
  );
}
