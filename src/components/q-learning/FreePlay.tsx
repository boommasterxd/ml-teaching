import { Card, CardTitle } from '@/components/ui/card';
import { ProgramCanvas, RunButtons, RunFeedback, useEditor } from './ProgramPanel';
import QLearningGrid, { useSelectedField, useValueFlash } from '@/components/QLearningGrid';
import WorkspaceStage, {
  BoardMiniPreview,
  ProgramMiniPreview,
  WorkspaceBar,
  WorkspaceBoard,
  WorkspaceGrid,
  WorkspaceProgram,
  WorkspaceQTable,
  useWorkspaceView,
} from './WorkspaceStage';
import { createRun, initialState, locked } from './program-run';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { FieldSet } from '@/components/ui/field';
import MapBuilder from './MapBuilder';
import { QTableCard } from './LearningTable';
import { customStart } from '@/lib/q-learning-layout';

const starter = ['.....', '...G.', '.....', '.S...', '.....'];
type Mode = 'moves' | 'learn';
type Layout = readonly string[];

function PlaygroundHint({ learn }: { learn: boolean }) {
  return (
    <div className="grid min-w-0 gap-2 text-sm">
      <p>
        {learn
          ? 'Drücke „Start“. Der Roboter probiert Wege aus und speichert für jeden Schritt einen Q-Wert. Starte mehrmals. Findet er den Schatz schneller?'
          : 'Füge Bewegungsblöcke bis zum Schatz hinzu. Der erste Block zeigt schon nach oben. Mit „Einzelschritt“ kannst du jeden Block einzeln testen.'}
      </p>
      {learn && (
        <details>
          <summary className="control-focus w-fit cursor-pointer py-1.5 font-medium">
            Was machen die Blöcke?
          </summary>
          <ol className="grid list-decimal gap-2 ps-5">
            <li>Die ersten beiden Blöcke wählen eine Richtung und bewegen den Roboter.</li>
            <li>
              Danach zählen die Punkte für diesen Schritt und ein Teil der Punkte, die später
              möglich sind.
            </li>
            <li>
              Die Lernrate bestimmt, wie stark sich der Q-Wert ändert. Der Roboter speichert ihn und
              wiederholt alles.
            </li>
          </ol>
          <p className="mt-2">
            Ändere die Prozentzahl im ersten Block. Wie oft soll der Roboter eine zufällige Richtung
            ausprobieren?
          </p>
        </details>
      )}
    </div>
  );
}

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
  const view = useWorkspaceView({ qTableAvailable: true });
  const { index, choose } = useSelectedField(state);
  const { phase } = state;
  const busy = locked(phase);
  const flash = useValueFlash(state.learning, phase === 'running');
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

  const showBoard = view.mode === 'board' || view.mode === 'split';
  const showTable = showBoard && view.tableOpen;

  return (
    <WorkspaceStage hidden={!active}>
      <WorkspaceBar view={view} qTableAvailable>
        <div className="flex flex-wrap items-center gap-2">
          <RunButtons
            {...program}
            {...state}
            run={run}
            onStart={view.onStart}
            onStep={view.onStep}
          />
          <Button variant="outline" size="sm" className="min-h-10" disabled={busy} onClick={back}>
            Zurück zum Bauen
          </Button>
        </div>
      </WorkspaceBar>
      <PlaygroundHint learn={learn} />
      <RunFeedback {...program} {...state} compactResult={view.mode === 'program'} />
      <WorkspaceGrid mode={view.mode} showTable={showTable}>
        <WorkspaceProgram hidden={view.mode === 'board'}>
          <FieldSet aria-label="Blockeditor" className="min-w-0 flex-1 gap-2">
            <ProgramCanvas
              program={program}
              phase={phase}
              hidden={!active}
              retryLoad={program.retry}
            />
          </FieldSet>
          {view.mode === 'program' && (
            <BoardMiniPreview round={state.round} onExpand={view.openBoard} />
          )}
        </WorkspaceProgram>
        <WorkspaceBoard show={showBoard}>
          <QLearningGrid
            machine={state}
            clear={run.clear}
            locked={busy}
            automatic={phase === 'running'}
            hideLink
            hideTable
            selectedField={index}
            onSelectField={choose}
          />
        </WorkspaceBoard>
        <WorkspaceQTable show={showTable} mode={view.mode}>
          <QTableCard
            machine={state}
            index={index}
            select={choose}
            clear={run.clear}
            disabled={busy}
            flash={flash}
          />
        </WorkspaceQTable>
      </WorkspaceGrid>
      {view.mode === 'board' && (
        <ProgramMiniPreview onExpand={view.openProgram} blockCount={program.snapshot?.count} />
      )}
    </WorkspaceStage>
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
