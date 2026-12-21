import { Blocks, Check, Map as MapIcon } from 'lucide-react';
import { DisclosureTriggerLabel, disclosureTriggerStyle } from '@/components/ui/disclosure-trigger';
import { DropdownMenu, DropdownMenuTrigger } from '@/components/ui/dropdown-menu-trigger';
import {
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from '@/components/ui/dropdown-menu';
import type { ReactNode, Ref } from 'react';
import { useCallback, useState } from 'react';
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
  picker,
  selected,
  toggle,
  completed,
}: {
  missions: readonly (readonly [string, string])[];
  picker: Ref<HTMLButtonElement>;
  selected: number;
  toggle: (index: number) => void;
  completed: readonly boolean[];
}) {
  const [open, setOpen] = useState(false);
  const count = completed.filter(Boolean).length;
  const [value, title] = missions[selected];
  const choose = useCallback(
    (key: string) => {
      const index = missions.findIndex(([id]) => id === key);
      if (index >= 0) {
        toggle(index);
      }
    },
    [missions, toggle],
  );
  return (
    <div className="grid min-w-0 gap-2">
      <DropdownMenu onOpenChange={setOpen}>
        <DropdownMenuTrigger
          ref={picker}
          className={cn(
            disclosureTriggerStyle,
            'min-h-11 w-full justify-between gap-2 border border-input bg-background/60 px-4 text-left hover:bg-accent aria-expanded:bg-accent',
          )}
        >
          <DisclosureTriggerLabel open={open}>
            <span>
              <span className="sr-only">Mission auswählen, </span>
              <span className="font-semibold text-primary">Mission {selected + 1}</span> · {title}
            </span>
          </DisclosureTriggerLabel>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          selectedValue={value}
          aria-label="Mission auswählen"
          className="w-(--anchor-width) rounded-(--navigation-surface-radius)"
        >
          <DropdownMenuRadioGroup value={value} onValueChange={choose}>
            {missions.map(([key, name], index) => (
              <DropdownMenuRadioItem key={key} value={key} className="min-h-11 px-3">
                <span className="w-6 shrink-0 text-center tabular-nums">
                  <span className="sr-only">Mission </span>
                  {index + 1}
                </span>
                <span className="flex-1">{name}</span>
                {completed[index] && (
                  <>
                    <Check aria-hidden="true" />
                    <span className="sr-only">geschafft</span>
                  </>
                )}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <div className="flex items-center gap-3">
        <div className="flex flex-1 gap-1" aria-hidden="true">
          {missions.map(([key], index) => (
            <span
              key={key}
              className={cn(
                'h-2 flex-1 rounded-full bg-muted-foreground/30',
                completed[index] && 'bg-primary',
                index === selected && 'outline outline-offset-1 outline-foreground',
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
