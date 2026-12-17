import { type ChangeEvent, useCallback, useLayoutEffect, useState } from 'react';
import { Heading, Text } from '@/components/ui/typography';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { RotateCcw, StepForward } from 'lucide-react';
import {
  exampleMove,
  exampleStart,
  exampleStep,
  number,
  writeExample,
} from '@/lib/q-learning-example';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { Draft } from './example-blocks';
import type { Edit } from './editor';
import type { Editor } from './program-run';
import { FieldError } from '@/components/ui/field';
import { Label } from '@/components/ui/label';
import type { Machine } from '@/lib/q-learning-command';
import { RoundResult } from '@/components/QLearningGrid';

export function LearningTask({
  answer,
  choose,
}: {
  answer: string;
  choose: (value: string) => void;
}) {
  const select = useCallback(
    (event: ChangeEvent<HTMLSelectElement>) => choose(event.target.value),
    [choose],
  );
  return (
    <section
      aria-labelledby="learning-task"
      className="grid min-w-0 gap-3 border-s-4 border-primary ps-4 sm:ps-5"
    >
      <Heading
        id="learning-task"
        className="grid gap-2 border-0 pb-0 text-2xl leading-tight sm:text-3xl"
      >
        <Badge className="px-3 py-1 text-sm font-semibold tracking-normal">Aufgabe 2</Badge>
        Die Lernschleife bauen
      </Heading>
      <Text>Baue eine Regel, mit der der Roboter auch aus späteren Punkten lernt.</Text>
      <p>Der Roboter geht von Zeile 1, Spalte 2 nach rechts.</p>
      <Label htmlFor="prediction">Welchen Q-Wert ändert der Roboter?</Label>
      <NativeSelect id="prediction" value={answer} onChange={select} className="w-full sm:max-w-sm">
        <NativeSelectOption value="" disabled>
          Antwort wählen
        </NativeSelectOption>
        <NativeSelectOption value="arrival">Zeile 1, Spalte 3 · rechts</NativeSelectOption>
        <NativeSelectOption value="start">Zeile 1, Spalte 2 · rechts</NativeSelectOption>
        <NativeSelectOption value="left">Zeile 1, Spalte 2 · links</NativeSelectOption>
      </NativeSelect>
      <div aria-live="polite">
        {answer && (
          <p className="text-sm">
            <strong>
              {answer === 'start' ? 'Richtig!' : 'Es ist Zeile 1, Spalte 2 · rechts.'}
            </strong>{' '}
            Der Roboter bewertet die Richtung, die er am Ausgangsfeld gewählt hat. Das neue Feld
            zeigt, welche Punkte danach möglich sind.
          </p>
        )}
      </div>
    </section>
  );
}

function Hint({ edit }: { edit: (action: Edit) => void }) {
  const [shown, show] = useState(false);
  const reveal = useCallback(() => show((value) => !value), []);
  const insert = useCallback(() => edit('hint'), [edit]);
  return (
    <div className="flex flex-wrap items-center gap-3 text-sm">
      <Button variant="outline" className="min-h-11" aria-expanded={shown} onClick={reveal}>
        {shown ? 'Tipp ausblenden' : 'Tipp anzeigen'}
      </Button>
      {shown && (
        <>
          <strong>Erhaltene Punkte + 0,5 × [ … ]</strong>
          <Button variant="outline" className="min-h-11" onClick={insert}>
            Gerüst einsetzen
          </Button>
        </>
      )}
    </div>
  );
}

type Result = NonNullable<Machine['learning']['update']>;
function Results({ results }: { results: Result[] }) {
  if (!results.length) {
    return null;
  }
  return (
    <section className="grid gap-3">
      <h3 className="font-semibold">Zeile 1, Spalte 2 · rechts</h3>
      <ol className="grid gap-4 sm:grid-cols-2">
        {results.map(({ formula, target, value }) => (
          <li
            className="grid gap-1 border-s-2 border-primary ps-3 text-sm tabular-nums"
            key={formula}
          >
            <span>
              Zielwert · {formula}
              {formula !== number(target!) && ' = ' + number(target!)}
            </span>
            <strong>Q-Wert · 0 → {number(value)}</strong>
          </li>
        ))}
      </ol>
      {results.length === 2 && (
        <Text>Warum wird derselbe Schritt mit dem Wert des nächsten Felds besser bewertet?</Text>
      )}
    </section>
  );
}

type Props = {
  editor: Editor;
  draft: Draft;
  edit: (action: Edit) => void;
  machine: Machine;
  setMachine: (machine: Machine) => void;
  train: () => void;
  compare: () => void;
  answered: boolean;
};
export function ExampleControls({
  editor,
  draft,
  edit,
  machine,
  setMachine,
  answered,
  train,
  compare,
}: Props) {
  const [ready, setReady] = useState(false);
  const [results, setResults] = useState<Result[]>([]);
  const [failed, fail] = useState<Draft>();
  const moved = !!machine.learning.last;
  const written = !!machine.learning.update;
  const movement = moved ? exampleMove.blockId : null;
  const active = written ? draft.writer : movement;
  useLayoutEffect(() => editor.highlight(draft.problem ?? active ?? null), [draft, active, editor]);

  const reset = useCallback(() => {
    setMachine(exampleStart);
    fail(undefined);
  }, [setMachine]);
  const step = useCallback(() => {
    if (!moved) {
      return setMachine(exampleStep());
    }
    if (!draft.expression || written) {
      return;
    }
    const result = writeExample(machine, draft.expression);
    if (!result?.learning.update) {
      return fail(draft);
    }
    const { update } = result.learning;
    if (results.length) {
      setReady(true);
    }
    setResults((previous) => [
      ...previous.filter((item) => item.formula !== update.formula).slice(-1),
      update,
    ]);
    setMachine(result);
  }, [moved, written, draft, machine, setMachine, results.length]);
  return (
    <>
      <p className="text-sm">
        Der Roboter passt den Q-Wert um die Hälfte des Abstands zum Zielwert an (Lernrate 0,5).
      </p>
      <Hint edit={edit} />
      <span className="sr-only" aria-live="polite">
        {draft.description}
      </span>

      {failed === draft && (
        <FieldError>Der Zielwert ist zu groß. Verkleinere die Zahlen.</FieldError>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          className="min-h-11"
          onClick={step}
          disabled={!answered || written || !draft.expression}
          focusableWhenDisabled
        >
          <StepForward aria-hidden="true" />
          Einzelschritt
        </Button>
        <Button className="min-h-11" variant="outline" onClick={reset}>
          <RotateCcw aria-hidden="true" />
          Beispiel neu starten
        </Button>
      </div>
      <output className="text-sm font-medium">{status(machine, answered)}</output>
      <Results results={results} />
      {ready && (
        <Button className="min-h-11 justify-self-start" onClick={compare}>
          Weiter zu Aufgabe 3
        </Button>
      )}
      <Button
        variant={written ? 'default' : 'outline'}
        className="min-h-11 justify-self-start"
        onClick={train}
        disabled={!answered || !draft.expression}
        focusableWhenDisabled
      >
        Mit Lernschleife trainieren
      </Button>
      <div className="lg:hidden">
        <RoundResult round={machine.round} compact />
      </div>
    </>
  );
}
function status({ learning, round }: Machine, answered: boolean) {
  if (!answered) {
    return 'Wähle zuerst eine Antwort.';
  }
  if (learning.update) {
    return 'Q-Wert gespeichert. Starte das Beispiel für eine weitere Rechnung neu.';
  }
  if (learning.last) {
    return `Erhaltene Punkte: ${number(round.reward)} · Bester Q-Wert am neuen Feld: ${number(learning.last.best)} · Nächster Schritt: Q-Wert anpassen`;
  }
  return 'Nächster Schritt: Gehe nach rechts';
}
