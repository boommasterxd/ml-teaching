import { type KeyboardEvent, useCallback } from 'react';
import { type Learning, directionKeys, directions } from '@/lib/q-learning-command';
import { Button } from '@/components/ui/button';
import DirectionValues from './DirectionValues';
import { cn } from '@/lib/utils';
import { directionIcons } from './direction-icons';
import { grid } from '@/lib/q-learning-grid';

const width = grid[0].length;

export function position(index: number) {
  return `Zeile ${Math.floor(index / width) + 1}, Spalte ${(index % width) + 1}`;
}

function preference(values?: Learning['table'][number]) {
  if (!values) {
    return undefined;
  }
  const best = Math.max(...Object.values(values));
  const options = directionKeys.filter((key) => values[key] === best);
  return options.length === 1 ? options[0] : undefined;
}

function BestDirection({ direction }: { direction: keyof typeof directionIcons }) {
  const Icon = directionIcons[direction];
  return <Icon aria-hidden="true" animate={false} className="size-[1em]" />;
}

function neighbor(index: number, key: string, layout: readonly string[]) {
  const horizontal = key === 'ArrowLeft' || key === 'ArrowRight';
  if (!horizontal && key !== 'ArrowUp' && key !== 'ArrowDown') {
    return undefined;
  }
  const sign = key === 'ArrowLeft' || key === 'ArrowUp' ? -1 : 1;
  const row = Math.floor(index / width);
  const column = index % width;
  for (let distance = 1; distance < width; distance++) {
    const y = horizontal ? row : row + sign * distance;
    const x = horizontal ? column + sign * distance : column;
    const tile = layout[y]?.[x];
    if (tile && tile !== '#') {
      return y * width + x;
    }
  }
  return undefined;
}

export type Inspection = {
  tableVisible: boolean;
  layout: readonly string[];
  learning: Learning;
  index: number;
  shown: boolean;
  flash: boolean;
  predict: boolean;
  choose: (index: number) => void;
};

export default function FieldChoice({
  inspection,
  field,
  occupied,
  tile,
}: {
  inspection: Inspection;
  field: number;
  occupied: boolean;
  tile: string;
}) {
  const { learning, index, shown, predict, choose } = inspection;
  const selected = index === field;
  const best = shown && !predict && tile !== 'G' && preference(learning.table[field]);
  const select = useCallback(() => choose(field), [choose, field]);
  const navigate = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>) => {
      const next = neighbor(field, event.key, inspection.layout);
      if (next === undefined) {
        return;
      }
      event.preventDefault();
      choose(next);
      event.currentTarget
        .closest('figure')
        ?.querySelector<HTMLButtonElement>(`button[value="${next}"]`)
        ?.focus();
    },
    [choose, field, inspection.layout],
  );
  const label = [
    position(field),
    occupied && 'Roboter',
    tile === 'S' && 'Start',
    tile === 'G' && 'Schatz',
    best && 'Höchster Q-Wert nach ' + directions[best],
  ]
    .filter(Boolean)
    .join(', ');
  return (
    <>
      <Button
        variant="ghost"
        className="absolute inset-0 size-full control-focus-media cursor-pointer rounded-lg p-0 hover:bg-primary/15 aria-pressed:ring-2 aria-pressed:ring-primary aria-pressed:ring-offset-1 aria-pressed:ring-offset-background"
        value={field}
        aria-label={label}
        aria-pressed={selected}
        aria-controls={inspection.tableVisible ? 'q-werte' : undefined}
        tabIndex={selected ? 0 : -1}
        onClick={select}
        onKeyDown={navigate}
      />
      {best && (
        <span
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute grid place-items-center font-bold leading-none',
            occupied || tile === 'S'
              ? 'bottom-0 left-0 size-4 rounded-full bg-foreground text-xs text-background'
              : 'text-2xl',
            selected && shown && 'text-base',
            tile === 'S' && 'top-0 bottom-auto',
          )}
        >
          <BestDirection direction={best} />
        </span>
      )}
      {selected && shown && tile !== 'G' && (
        <DirectionValues flash={inspection.flash} learning={learning} index={field} />
      )}
    </>
  );
}
