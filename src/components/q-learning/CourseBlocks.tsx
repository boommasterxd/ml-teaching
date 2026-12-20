import { type CourseBlock, recipes } from '@/lib/q-learning-course';
import { type MouseEvent, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import type { Edit } from './editor';
import { FieldSet } from '@/components/ui/field';
import { operations } from '@/lib/q-learning-command';
import { palette } from './catalog';

const labels: Record<CourseBlock, string> = {
  ...operations,
  random: 'Wähle eine zufällige Richtung',
  greedy: 'Wähle beste Richtung',
  choose: 'Wähle Richtung mit Zufall',
  rate: 'Lernrate',
  discount: 'Zukunft',
};
const choices: CourseBlock[][] = [
  ['act', 'random'],
  ['repeat', 'act'],
  ['save', 'take'],
  ['reward', 'discount', 'best'],
  ['add', 'rate', 'subtract'],
  ['greedy', 'random'],
  ['random', 'choose', 'greedy'],
  ['repeat', 'rounds'],
];
export default function CourseBlocks({
  mission,
  edit,
  disabled,
}: {
  mission: number;
  edit: (action: Edit) => void;
  disabled: boolean;
}) {
  const insert = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      const type = event.currentTarget.value;
      const piece = palette.find((item) => item.type === type) ?? {
        type,
        label: event.currentTarget.textContent,
        category: 'learning' as const,
      };
      edit({ piece, target: 'root' });
    },
    [edit],
  );
  const buttons = (keys: readonly CourseBlock[]) =>
    keys.map((type) => (
      <Button
        key={type}
        variant="outline"
        className="h-auto min-h-11 whitespace-normal px-2 py-2 text-xs"
        disabled={disabled}
        onClick={insert}
        value={type}
      >
        {labels[type]}
      </Button>
    ));
  const earlier = recipes[mission].filter((type) => !choices[mission].includes(type));
  return (
    <FieldSet
      aria-label="Bausteine"
      className="grid grid-cols-2 content-start gap-2 border-b bg-background/80 p-2 lg:w-44 lg:grid-cols-1 lg:border-e lg:border-b-0"
    >
      {buttons(choices[mission])}
      {earlier.length > 0 && (
        <details className="col-span-full">
          <summary className="control-focus cursor-pointer py-3 text-xs font-medium">
            Bisherige Blöcke
          </summary>
          <div className="grid gap-1">{buttons(earlier)}</div>
        </details>
      )}
    </FieldSet>
  );
}
