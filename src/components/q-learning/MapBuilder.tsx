import { type MouseEvent, useCallback, useState } from 'react';
import { type Tool, customStart, paint, tools } from '@/lib/q-learning-layout';
import { Board } from '@/components/QLearningGrid';
import { BrickWall } from '@/components/icons/brick-wall';
import { Button } from '@/components/ui/button';
import { CircleDot } from '@/components/icons/circle-dot';
import { Eraser } from '@/components/icons/eraser';
import { FieldSet } from '@/components/ui/field';
import { Gem } from '@/components/icons/gem';
import { position } from './FieldChoice';

const icons = { '#': BrickWall, '.': Eraser, G: Gem, S: CircleDot };
const choices: Tool[] = ['#', 'G', '.', 'S'];
const hints = {
  '#': 'Tippe auf ein freies Feld, um eine Mauer zu bauen.',
  '.': 'Tippe auf eine Mauer, um sie zu entfernen.',
  G: 'Tippe auf das Feld, auf dem der Schatz liegen soll.',
  S: 'Tippe auf das Feld, auf dem der Roboter starten soll.',
};
type Props = {
  layout: readonly string[];
  change: (layout: readonly string[]) => void;
  route?: number[];
};
export default function MapBuilder({ layout, change, route }: Props) {
  const [tool, select] = useState<Tool>('#');
  const [message, report] = useState('');
  const choose = useCallback((event: MouseEvent<HTMLButtonElement>) => {
    const selected = choices.find((key) => key === event.currentTarget.value);
    if (selected) {
      select(selected);
    }
    report('');
  }, []);
  const place = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      const index = Number(event.currentTarget.value);
      const next = paint(layout, index, tool);
      if (typeof next === 'string') {
        report(next);
        return;
      }
      change(next);
      report(
        (tool === '.' ? 'Mauer entfernt' : tools[tool] + ' gesetzt') + ' · ' + position(index),
      );
    },
    [layout, change, tool],
  );
  const start = customStart(layout);
  return (
    <div className="grid gap-3">
      <FieldSet
        aria-label="Werkzeuge"
        className={
          route
            ? 'grid grid-cols-3 gap-1 [&_button]:flex-col [&_button]:h-auto [&_button]:gap-1 [&_button]:text-xs'
            : 'grid grid-cols-2 gap-2'
        }
      >
        {choices
          .filter((key) => !route || key !== 'S')
          .map((key) => {
            const Icon = icons[key];
            return (
              <Button
                key={key}
                className="min-h-11 px-2"
                value={key}
                onClick={choose}
                variant={tool === key ? 'default' : 'outline'}
                aria-pressed={tool === key}
              >
                <Icon data-icon="inline-start" aria-hidden="true" />
                {tools[key]}
              </Button>
            );
          })}
      </FieldSet>
      <p className="text-sm">{hints[tool]}</p>
      <div className="mx-auto w-full max-w-72">
        <Board
          layout={layout}
          row={start.row}
          column={start.column}
          highlighted={route}
          paint={place}
        />
      </div>
      <output className="text-sm font-medium empty:hidden">{message}</output>
    </div>
  );
}
