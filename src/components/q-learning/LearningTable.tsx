import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { type ChangeEvent, useCallback, useState } from 'react';
import { FlowPanel, usePanelChange } from '@/components/ui/flow-panel';
import {
  type Learning,
  type Machine,
  alpha,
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
import { ArrowRight } from '@/components/icons/arrow-right';
import { Button } from '@/components/ui/button';
import { Collapsible } from '@/components/ui/collapsible';
import type { Direction } from '@/lib/q-learning-grid';
import { TableProperties } from '@/components/icons/table-properties';
import { grid } from '@/lib/q-learning-grid';
import { number } from '@/lib/q-learning-example';
import { position } from './FieldChoice';

function openFields(layout: readonly string[]) {
  return Array.from(layout.join(''), (tile, index) => ({ tile, index }))
    .filter(({ tile }) => tile !== '#')
    .map(({ index }) => index);
}

function label(key: Direction) {
  const name = directions[key];
  return name[0].toUpperCase() + name.slice(1);
}

function Values({
  fields,
  learning,
  index,
  flash,
}: {
  fields: number[];
  learning: Learning;
  index?: number;
  flash: boolean;
}) {
  const { last } = learning;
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
                const current = last?.from === field && last.direction === key;
                const marked = flash && current;
                return (
                  <TableCell
                    key={key}
                    data-changed={marked}
                    data-pending={current && !learning.update}
                    className="data-[pending=true]:rounded-lg data-[pending=true]:ring-2 data-[pending=true]:ring-primary data-[pending=true]:ring-inset data-[changed=true]:rounded-lg data-[changed=true]:bg-primary data-[changed=true]:font-bold data-[changed=true]:text-primary-foreground"
                  >
                    {marked && (
                      <>
                        <span className="sr-only">
                          Aktualisiert von {displayValue(last.old)} auf{' '}
                        </span>
                        <ArrowRight aria-hidden="true" className="me-1 inline size-3" animate />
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
        <Collapsible label="Wie hat der Roboter gerechnet?">
          <ol className="grid list-decimal gap-2 ps-5">
            <li>
              Für diesen Schritt gab es {number(round.reward)}{' '}
              {Math.abs(round.reward) === 1 ? 'Punkt' : 'Punkte'}.
            </li>
            <li>
              {round.outcome === 'goal' ? (
                'Am Schatz endet die Runde. Die Zukunft zählt jetzt 0.'
              ) : (
                <>Der beste Q-Wert am nächsten Feld ist {number(last.best)}.</>
              )}
            </li>
            <li>
              {update.formula ? (
                <>Zielwert = {update.formula}</>
              ) : (
                <>
                  Zum Schritt zählt hier noch die Hälfte des besten nächsten Werts.
                  <br />
                  {number(round.reward)} + {number(discount)} × {number(last.best)}
                </>
              )}{' '}
              = <strong>{number(update.target)}</strong>
            </li>
            <li>
              Der Roboter nimmt die Mitte zwischen alter Schätzung und Zielwert.
              <br />({number(last.old)} + {number(update.target)}) × {number(alpha)}={' '}
              <strong>{number(update.value)}</strong>
            </li>
          </ol>
        </Collapsible>
      )}
    </div>
  );
}

type TableProps = {
  machine: Machine;
  index: number;
  select: (index: number) => void;
  clear?: () => void;
  disabled: boolean;
  flash: boolean;
};

export function QTableCard({ machine, index, select, clear, disabled, flash }: TableProps) {
  const fields = openFields(machine.round.layout ?? grid);
  const { learning } = machine;
  const { last } = learning;
  const [scope, setScope] = useState<'field' | 'all'>('field');
  const choose = useCallback(
    (event: ChangeEvent<HTMLSelectElement>) => select(Number(event.currentTarget.value)),
    [select],
  );
  const change = usePanelChange('table');
  const showField = useCallback(() => change(true, () => setScope('field')), [change]);
  const showAll = useCallback(() => change(false, () => setScope('all')), [change]);

  return (
    <Card
      id="q-werte"
      tabIndex={-1}
      className="control-focus min-w-0 scroll-mt-24 gap-3 p-3 text-sm wrap-anywhere sm:p-5"
    >
      <CardHeader className="flex flex-wrap items-center justify-between gap-2 px-0">
        <CardTitle
          as="h3"
          className="flex items-center gap-2 border-0 pb-0 text-lg [&_svg]:w-5 [&_svg]:text-primary"
        >
          <TableProperties aria-hidden="true" />
          Q-Tabelle
        </CardTitle>
        <div className="flex items-center gap-1 rounded-lg bg-muted/70 p-0.5">
          <Button
            size="sm"
            variant={scope === 'field' ? 'default' : 'ghost'}
            aria-pressed={scope === 'field'}
            className="min-h-8 rounded-md px-2.5 text-xs"
            onClick={showField}
          >
            Aktuelles Feld
          </Button>
          <Button
            size="sm"
            variant={scope === 'all' ? 'default' : 'ghost'}
            aria-pressed={scope === 'all'}
            className="min-h-8 rounded-md px-2.5 text-xs"
            onClick={showAll}
          >
            Alle Felder
          </Button>
        </div>
      </CardHeader>
      <FlowPanel scope="table" step={scope}>
        <CardContent className="grid min-w-0 grid-cols-1 gap-3 px-0">
          {scope === 'field' ? (
            <>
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
              <Values fields={fields} flash={flash} learning={learning} index={index} />
              {last?.from === index && <Calculation {...machine} />}
            </>
          ) : (
            <div className="max-h-96 overflow-y-auto">
              <Values fields={fields} flash={flash} learning={learning} />
            </div>
          )}
          <CardDescription>
            Der Q-Wert schätzt, wie sehr sich eine Richtung auf diesem Feld lohnt.
          </CardDescription>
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
      </FlowPanel>
    </Card>
  );
}

export default function LearningTable({
  machine,
  index,
  select,
  clear,
  disabled,
  flash,
}: TableProps) {
  const fields = openFields(machine.round.layout ?? grid);
  const { learning } = machine;
  const { last } = learning;
  const choose = useCallback(
    (event: ChangeEvent<HTMLSelectElement>) => select(Number(event.currentTarget.value)),
    [select],
  );
  return (
    <section
      id="q-werte"
      tabIndex={-1}
      className="control-focus grid min-w-0 scroll-mt-24 gap-1 border-t pt-2 text-sm wrap-anywhere"
    >
      <CardHeader className="flex flex-wrap items-center justify-between gap-2 px-0">
        <CardTitle
          as="h3"
          className="flex items-center gap-2 border-0 pb-0 [&_svg]:w-5 [&_svg]:text-primary text-lg"
        >
          <TableProperties aria-hidden="true" />
          Q-Werte
        </CardTitle>
        <NativeSelect
          className="min-w-0 flex-1 basis-36"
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
      </CardHeader>
      <CardContent className="grid min-w-0 grid-cols-1 gap-2 px-0">
        <Values fields={fields} flash={flash} learning={learning} index={index} />
        {last?.from === index && <Calculation {...machine} />}
        <CardDescription>
          Der Q-Wert schätzt, wie sehr sich eine Richtung auf diesem Feld lohnt.
        </CardDescription>
        <Collapsible
          className="border-t [&_[data-slot=table-container]]:max-h-64"
          lazy
          label="Ganze Q-Tabelle anzeigen"
        >
          <Values fields={fields} flash={flash} learning={learning} />
        </Collapsible>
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
    </section>
  );
}
