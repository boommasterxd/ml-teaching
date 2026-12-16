import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { type ChangeEvent, useCallback, useState } from 'react';
import {
  type Learning,
  type Machine,
  alpha,
  cellIndex,
  directionKeys,
  directions,
  discount,
  displayValue,
  valuesAt,
} from '@/lib/q-learning-command';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import type { Direction } from '@/lib/q-learning-grid';
import { TableProperties } from 'lucide-react';
import { grid } from '@/lib/q-learning-grid';
import { number } from '@/lib/q-learning-example';

const fields = Array.from(grid.join(''), (tile, index) => ({ tile, index }))
  .filter(({ tile }) => tile !== '#')
  .map(({ index }) => index);

function position(index: number) {
  return `Zeile ${Math.floor(index / grid[0].length) + 1}, Spalte ${(index % grid[0].length) + 1}`;
}

function label(key: Direction) {
  const name = directions[key];
  return name[0].toUpperCase() + name.slice(1);
}

function Values({ learning, index }: { learning: Learning; index?: number }) {
  const { last, update } = learning;
  return (
    <Table
      aria-label={index === undefined ? 'Q-Werte aller Felder' : position(index)}
      className="tabular-nums [&_th]:px-1 [&_th]:text-center [&_td]:px-1 [&_td]:text-center"
    >
      <TableHeader>
        <TableRow>
          {index === undefined && <TableHead scope="col">Feld</TableHead>}
          {directionKeys.map((key) => (
            <TableHead key={key} scope="col">
              {label(key)}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {(index === undefined ? fields : [index]).map((field) => {
          const values = valuesAt(learning, field);
          return (
            <TableRow key={field}>
              {index === undefined && (
                <TableHead scope="row" className="min-w-16 text-xs whitespace-normal">
                  {position(field)}
                </TableHead>
              )}
              {directionKeys.map((key) => {
                const marked = update && last?.from === field && last.direction === key;
                return (
                  <TableCell
                    key={key}
                    data-changed={marked}
                    className="data-[changed=true]:rounded-lg data-[changed=true]:bg-primary data-[changed=true]:font-bold data-[changed=true]:text-primary-foreground"
                  >
                    {marked && (
                      <>
                        <span className="sr-only">
                          Aktualisiert von {displayValue(last.old)} auf{' '}
                        </span>
                        <span aria-hidden="true">→ </span>
                      </>
                    )}
                    {displayValue(values[key])}
                  </TableCell>
                );
              })}
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

function Calculation({ learning, round }: Machine) {
  const { last, update } = learning;
  if (!last || !update) {
    return null;
  }
  const old = displayValue(last.old);
  const value = displayValue(update.value);

  return (
    <div className="grid gap-1 border-t pt-3 tabular-nums">
      <p className="font-semibold">
        {position(last.from)} · {label(last.direction)} · Q-Wert {old} → {value}
      </p>
      {update.target !== undefined && (
        <details>
          <summary className="control-focus cursor-pointer py-3 font-medium">
            Rechenschritte anzeigen
          </summary>
          <ol className="grid gap-2">
            <li>Bester Folgewert: {number(last.best)}</li>
            <li>
              {update.formula ? (
                <>Zielwert = {update.formula}</>
              ) : (
                <>
                  Zielwert = Punkte + Gewichtung × bester Folgewert
                  <br />
                  {number(round.reward)} + {number(discount)} × {number(last.best)}
                </>
              )}{' '}
              = <strong>{number(update.target)}</strong>
            </li>
            <li>
              Neuer Q-Wert = alter Q-Wert + Lernrate × (Zielwert − alter Q-Wert)
              <br />
              {number(last.old)} + {number(alpha)} × ({number(update.target)} − {number(last.old)})
              = <strong>{number(update.value)}</strong>
            </li>
          </ol>
        </details>
      )}
    </div>
  );
}

export default function LearningTable({
  machine,
  clear,
  disabled,
}: {
  machine: Machine;
  clear?: () => void;
  disabled: boolean;
}) {
  const { learning, round } = machine;
  const current = learning.last?.from ?? cellIndex(round);
  const [selection, select] = useState<{ learning: Learning; index: number }>();
  const index = selection?.learning === learning ? selection.index : current;
  const choose = useCallback(
    (event: ChangeEvent<HTMLSelectElement>) => {
      select({ learning, index: Number(event.currentTarget.value) });
    },
    [learning],
  );
  const [expanded, expand] = useState(false);
  const toggle = useCallback(
    (event: React.ToggleEvent<HTMLDetailsElement>) => expand(event.currentTarget.open),
    [],
  );
  return (
    <Card
      id="q-werte"
      tabIndex={-1}
      className="control-focus min-w-0 scroll-mt-24 gap-4 py-4 text-sm"
    >
      <CardHeader className="px-4">
        <CardTitle className="robot-heading text-xl">
          <TableProperties aria-hidden="true" />
          Q-Werte
        </CardTitle>
        <CardDescription>
          Ein Q-Wert zeigt, wie sehr sich eine Richtung auf diesem Feld voraussichtlich lohnt.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid min-w-0 grid-cols-1 gap-3 px-4">
        <NativeSelect
          className="w-full"
          aria-label="Feld auswählen"
          value={index}
          onChange={choose}
        >
          {fields.map((field) => (
            <NativeSelectOption value={field} key={field}>
              {position(field)}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <Values learning={learning} index={index} />
        <Calculation {...machine} />
        <details className="border-t" onToggle={toggle}>
          <summary className="control-focus cursor-pointer py-3 font-medium">
            Ganze Q-Tabelle anzeigen
          </summary>
          {expanded && <Values learning={learning} />}
        </details>
        {clear && (
          <Button
            variant="outline"
            className="h-auto min-h-11 whitespace-normal"
            disabled={disabled || !Object.keys(learning.table).length}
            onClick={clear}
          >
            Versuch und Q-Werte zurücksetzen
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
