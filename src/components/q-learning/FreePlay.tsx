import { Card, CardTitle } from '@/components/ui/card';
import { ProgramCanvas, RunControls, useEditor } from './ProgramPanel';
import { createRun, initialState, locked } from './program-run';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import MapBuilder from './MapBuilder';
import QLearningGrid from '@/components/QLearningGrid';
import WorkspaceHeading from './WorkspaceHeading';
import { customStart } from '@/lib/q-learning-layout';

const starter = ['.....', '...G.', '.....', '.S...', '.....'];
type Mode = 'moves' | 'learn';
type Layout = readonly string[];

function Playground({
  active,
  layout,
  mode,
  back,
  complete,
}: {
  active: boolean;
  layout: Layout;
  mode: Mode;
  back: () => void;
  complete: () => void;
}) {
  const [state, setState] = useState(initialState);
  const [run] = useState(() => createRun(setState));
  const learn = mode === 'learn';
  const program = useEditor(active, run, learn);
  const { phase } = state;
  const busy = locked(phase);
  useEffect(() => {
    if (active && state.round.layout?.join('') !== layout.join('')) {
      run.reset(customStart(layout), {});
    } else if (!active && busy) {
      run.stop();
    }
  }, [active, layout, state.round.layout, run, busy]);
  useEffect(() => {
    if (active && phase === 'goal' && state.round.layout) {
      complete();
    }
  }, [active, phase, state.round.layout, complete]);
  if (!active && program.status === 'loading') {
    return null;
  }
  return (
    <>
      {active && (
        <Card
          id="spielfeld"
          tabIndex={-1}
          className="control-focus min-w-0 scroll-mt-24 gap-2 p-3 sm:p-4"
        >
          <Button variant="outline" className="min-h-11" disabled={busy} onClick={back}>
            Zurück zum Bauen
          </Button>
          <QLearningGrid
            machine={state}
            clear={run.clear}
            locked={busy}
            automatic={phase === 'running'}
          />
        </Card>
      )}
      <Card
        hidden={!active}
        id={active ? 'programm' : undefined}
        tabIndex={-1}
        className="control-focus min-w-0 scroll-mt-24 gap-3 p-3 wrap-anywhere sm:p-5"
      >
        <WorkspaceHeading program={learn ? 'Dein Lernprogramm' : 'Dein Weg'} />
        <p className="text-sm">
          {learn
            ? 'Drücke „Start“. Der Roboter probiert Wege aus und speichert für jeden Schritt einen Q-Wert. Starte mehrmals. Findet er den Schatz schneller?'
            : 'Füge Bewegungsblöcke bis zum Schatz hinzu. Der erste Block zeigt schon nach oben. Mit „Einzelschritt“ kannst du jeden Block einzeln testen.'}
        </p>
        {learn && (
          <details className="text-sm">
            <summary className="control-focus cursor-pointer py-3 font-medium">
              Was machen die Blöcke?
            </summary>
            <ol className="grid list-decimal gap-2 ps-5">
              <li>Die ersten beiden Blöcke wählen eine Richtung und bewegen den Roboter.</li>
              <li>
                Danach zählen die Punkte für diesen Schritt und ein Teil der Punkte, die später
                möglich sind.
              </li>
              <li>
                Die Lernrate bestimmt, wie stark sich der Q-Wert ändert. Der Roboter speichert ihn
                und wiederholt alles.
              </li>
            </ol>
            <p className="mt-2">
              Ändere die Prozentzahl im ersten Block. Wie oft soll der Roboter eine zufällige
              Richtung ausprobieren?
            </p>
          </details>
        )}
        <RunControls {...program} {...state} run={run} />
        <ProgramCanvas program={program} phase={phase} hidden={!active} retryLoad={program.retry} />
      </Card>
    </>
  );
}

export default function FreePlay({ active, complete }: { active: boolean; complete: () => void }) {
  const [layout, save] = useState<Layout>(starter);
  const [draft, change] = useState<Layout>(starter);
  const [mode, choose] = useState<Mode>();
  const heading = useRef<HTMLDivElement>(null);
  const changed = layout.join('') !== draft.join('');
  const play = useCallback(
    (selected: Mode) => {
      if (changed) {
        save(draft);
      }
      choose(selected);
    },
    [changed, draft],
  );
  const moves = useCallback(() => play('moves'), [play]);
  const learn = useCallback(() => play('learn'), [play]);
  const back = useCallback(() => choose(undefined), []);
  const cancel = useCallback(() => change(layout), [layout]);
  const previous = useRef(mode);
  useEffect(() => {
    if (mode !== previous.current) {
      previous.current = mode;
      const target = mode ? document.getElementById('programm') : heading.current;
      target?.focus();
      target?.scrollIntoView({ block: 'start' });
    }
  }, [mode]);
  return (
    <>
      {active && !mode && (
        <div ref={heading} tabIndex={-1} className="control-focus col-span-full scroll-mt-24">
          <Card className="mx-auto grid max-w-4xl grid-cols-1 items-start gap-4 p-4 md:grid-cols-2 md:gap-8">
            <div className="grid gap-3">
              <CardTitle className="text-xl">1 · Baue dein Spielfeld</CardTitle>
              <MapBuilder layout={draft} change={change} />
              {changed && (
                <Button variant="outline" onClick={cancel}>
                  Änderungen verwerfen
                </Button>
              )}
            </div>
            <div className="grid gap-3">
              <CardTitle className="text-xl">2 · Wie soll der Roboter fahren?</CardTitle>
              {changed && (
                <p className="text-sm">
                  Auf dem neuen Feld starten die Q-Werte bei 0. Deine Blöcke bleiben erhalten.
                </p>
              )}
              <p>Neu hier? Wähle für jeden Schritt eine Richtung. Schaffst du es bis zum Schatz?</p>
              <Button className="min-h-11" onClick={moves}>
                Weg programmieren
              </Button>
              <p className="border-t pt-3">
                Oder lass ihn selbst üben. Du kannst alle Blöcke des Lernprogramms verändern.
              </p>
              <Button variant="outline" className="min-h-11" onClick={learn}>
                Lernprogramm öffnen
              </Button>
            </div>
          </Card>
        </div>
      )}
      <Playground
        complete={complete}
        active={active && mode === 'moves'}
        layout={layout}
        mode="moves"
        back={back}
      />
      <Playground
        complete={complete}
        active={active && mode === 'learn'}
        layout={layout}
        mode="learn"
        back={back}
      />
    </>
  );
}
