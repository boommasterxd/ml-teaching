import { RotateCcw, StepForward } from 'lucide-react';
import {
  exampleMove,
  exampleStart,
  exampleStep,
  number,
  writeExample,
} from '@/lib/q-learning-example';
import { useCallback, useLayoutEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import type { Draft } from './example-blocks';
import type { Edit } from './editor';
import type { Editor } from './program-run';
import { FieldError } from '@/components/ui/field';
import type { Machine } from '@/lib/q-learning-command';
import { RoundResult } from '@/components/QLearningGrid';
import { Text } from '@/components/ui/typography';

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
            Regel durch Gerüst ersetzen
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
  revisit: () => void;
};
export function ExampleControls({
  editor,
  draft,
  edit,
  machine,
  setMachine,
  revisit,
  train,
  compare,
}: Props) {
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
    setResults((previous) => [
      ...previous.filter((item) => item.formula !== update.formula).slice(-1),
      update,
    ]);
    setMachine(result);
  }, [moved, written, draft, machine, setMachine]);
  return (
    <>
      <p className="text-sm">{guidance(results.length, written)}</p>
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
          disabled={written || !draft.expression}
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
      <output className="text-sm font-medium">{status(machine)}</output>
      <Results results={results} />
      {results.length === 2 && (
        <Button className="min-h-11 justify-self-start" onClick={compare}>
          Weiter zu Mission 3
        </Button>
      )}
      <Button
        variant={written ? 'default' : 'outline'}
        className="min-h-11 justify-self-start"
        onClick={train}
        disabled={!draft.expression}
        focusableWhenDisabled
      >
        Mit Lernschleife trainieren
      </Button>
      <Button className="min-h-11 justify-self-start" variant="ghost" onClick={revisit}>
        Zurück zu Aufgabe 2
      </Button>
      <div className="lg:hidden">
        <RoundResult round={machine.round} compact />
      </div>
    </>
  );
}
function status({ learning, round }: Machine) {
  if (learning.update) {
    return 'Q-Wert gespeichert. Der neue Q-Wert liegt genau zwischen dem alten Wert und dem Zielwert.';
  }
  if (learning.last) {
    return `Erhaltene Punkte: ${number(round.reward)} · Bester Q-Wert am neuen Feld: ${number(learning.last.best)} · Nächster Schritt: Q-Wert anpassen`;
  }
  return 'Nächster Schritt: Gehe nach rechts';
}

function guidance(count: number, written: boolean) {
  if (count === 2) {
    return 'Trainiere mit deiner Regel. Wie oft erreicht der Roboter den Schatz?';
  }
  if (!count) {
    return 'Der Roboter geht nach rechts. Drücke zweimal „Einzelschritt“. Wie bewertet er den Zug, wenn nur die Punkte für diesen Schritt zählen?';
  }
  if (written) {
    return 'Wähle „Beispiel neu starten“. Baue dann eine Regel, die auch spätere Punkte berücksichtigt.';
  }
  return 'Öffne den Tipp und setze das Gerüst ein. Wähle unter „Lernen“ den Block „Bester Q-Wert am neuen Feld“ für die Lücke. Teste wieder mit zwei Einzelschritten.';
}
