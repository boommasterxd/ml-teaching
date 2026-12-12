import { TableProperties } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { grid } from '@/lib/q-learning-grid';
import {
  directions,
  displayValue,
  cellIndex,
  valuesAt,
  type Machine,
} from '@/lib/q-learning-command';

function position(index: number) {
  return `Zeile ${Math.floor(index / grid[0].length) + 1}, Spalte ${(index % grid[0].length) + 1}`;
}

export default function LearningTable({
  machine,
  clear,
  disabled,
}: {
  machine: Machine;
  clear: () => void;
  disabled: boolean;
}) {
  const { learning, round } = machine;
  const { last, table } = learning;
  const index = last?.from ?? cellIndex(round);
  const values = valuesAt(learning, index);
  return (
    <Card
      id="q-werte"
      tabIndex={-1}
      className="robot-panel control-focus scroll-mt-24 wrap-anywhere lg:col-start-2 lg:row-start-2"
    >
      <CardHeader>
        <CardTitle>
          <TableProperties aria-hidden="true" />
          Q-Learning-Tabelle
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3 text-sm">
        <p className="font-medium">
          {last ? 'Vor dem Zug' : 'Aktuelles Feld'} · {position(index)}
        </p>
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
          {Object.entries(values).map(([key, value]) => (
            <div
              key={key}
              data-chosen={last?.direction === key}
              className="grid gap-1 rounded-xl bg-muted p-2 text-center data-[chosen=true]:bg-primary data-[chosen=true]:text-primary-foreground"
            >
              <dt>{directions[key as keyof typeof directions]}</dt>
              <dd className="font-semibold tabular-nums">{displayValue(value)}</dd>
            </div>
          ))}
        </dl>
        {last && (
          <p>
            Nach {directions[last.direction]} · Alter Q-Wert: {displayValue(last.old)} · Bester
            Folgewert: {displayValue(last.best)}
          </p>
        )}
        {learning.variables && (
          <dl className="flex flex-wrap gap-3">
            {Object.entries(learning.variables).map(([name, value]) => (
              <div key={name} className="flex gap-2">
                <dt>{name}</dt>
                <dd className="font-semibold">{displayValue(value)}</dd>
              </div>
            ))}
          </dl>
        )}
        <p className="text-muted-foreground">
          Bei einem neuen Versuch behält der Roboter die Q-Werte.
        </p>
        {Object.keys(table).length > 0 && (
          <details>
            <summary className="control-focus cursor-pointer py-3 font-medium">
              Alle gelernten Felder
            </summary>
            <dl className="grid gap-2">
              {Object.entries(table).map(([key, row]) => (
                <div key={key}>
                  <dt className="font-semibold">{position(Number(key))}</dt>
                  <dd>
                    {Object.entries(row)
                      .map(
                        ([direction, value]) =>
                          `${directions[direction as keyof typeof directions]} ${displayValue(value)}`,
                      )
                      .join(' · ')}
                  </dd>
                </div>
              ))}
            </dl>
          </details>
        )}
        <Button
          variant="outline"
          className="h-auto min-h-11 justify-self-start whitespace-normal"
          disabled={disabled || !Object.keys(table).length}
          onClick={clear}
        >
          Versuch und Q-Werte zurücksetzen
        </Button>
      </CardContent>
    </Card>
  );
}
