import { DisclosureTriggerLabel, disclosureTriggerStyle } from '@/components/ui/disclosure-trigger';
import { DropdownMenu, DropdownMenuTrigger } from '@/components/ui/dropdown-menu-trigger';
import {
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from '@/components/ui/dropdown-menu';
import type { ReactNode, Ref } from 'react';
import { useCallback, useState } from 'react';
import { Button } from '@/components/ui/button';
import { CardTitle } from '@/components/ui/card';
import { Check } from '@/components/icons/check';
import { Map as MapIcon } from '@/components/icons/map';
import { Maximize2 } from '@/components/icons/maximize-2';
import { cn } from '@/lib/utils';

export function WorkspaceToolbar({ children }: { children: ReactNode }) {
  return (
    <div className="@container/toolbar flex min-h-11 flex-wrap items-center gap-1 border-b border-border/60 bg-background/60 px-2 py-0.5 max-sm:gap-0 max-sm:px-1">
      {children}
    </div>
  );
}

export default function WorkspaceHeading({
  children,
  onExpand,
}: {
  children?: ReactNode;
  onExpand?: () => void;
}) {
  return (
    <WorkspaceToolbar>
      <CardTitle className="ms-2 me-auto flex items-center gap-2 text-sm">
        <MapIcon className="size-4 text-primary @max-[18rem]/toolbar:hidden" aria-hidden="true" />
        Spielfeld
      </CardTitle>
      {children}
      {onExpand && (
        <Button
          variant="ghost"
          size="icon-lg"
          className="size-10 max-sm:size-8"
          aria-label="Spielfeld vergrößern"
          title="Spielfeld vergrößern"
          onClick={onExpand}
        >
          <Maximize2 aria-hidden="true" />
        </Button>
      )}
    </WorkspaceToolbar>
  );
}

export const comparisonInstructions = [
  'Auf dieser Karte gibt es zwei Schätze. Trainiere Roboter A ohne Zufall und starte die Testfahrt. Findet er den größeren Schatz?',
  'Kann Roboter B durch Ausprobieren mehr entdecken als A? Stelle ein, wie oft er beim Training eine Richtung auslost. Trainiere ihn und starte die Testfahrt.',
  'Jetzt zählt nur, was die beiden gelernt haben. Starte das Rennen ohne Zufall und vergleiche, wer mehr Punkte sammelt.',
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
      <div className="robot-course-progress flex items-center gap-3">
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
