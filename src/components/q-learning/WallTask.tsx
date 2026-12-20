import { ProgramCanvas, RunButtons, RunFeedback, useEditor } from './ProgramPanel';
import QLearningGrid, { useSelectedField } from '@/components/QLearningGrid';
import { type State, createRun, initialState, locked } from './program-run';
import WorkspaceStage, {
  BoardMiniPreview,
  ProgramMiniPreview,
  WorkspaceBar,
  WorkspaceBoard,
  WorkspaceGrid,
  WorkspaceProgram,
  useWorkspaceView,
} from './WorkspaceStage';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { FieldSet } from '@/components/ui/field';
import { Text } from '@/components/ui/typography';

function statusMessage({ round, progress, phase }: State) {
  if (!progress.completed && round.outcome === 'goal') {
    return 'Du hast den Roboter selbst zum Schatz gesteuert. Baue den Weg jetzt im Programm nach und drücke „Start“.';
  }
  if (phase === 'end') {
    return 'Der Roboter ist stehen geblieben. Welche Schritte fehlen noch bis zum Schatz?';
  }
  return undefined;
}

function WallTask({ state, next }: { state: State; next: () => void }) {
  const { progress, phase } = state;
  const message = statusMessage(state);
  if (!message && !progress.completed) {
    return null;
  }
  return (
    <section aria-label="Status Mission 1" className="grid min-w-0 gap-2 wrap-anywhere">
      {message && (
        <Text className="text-pretty text-sm" aria-live="polite">
          {message}
        </Text>
      )}
      {progress.completed && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-muted/60 px-3 py-2 text-sm">
          <output className="font-medium">Mission geschafft!</output>
          <Button disabled={locked(phase)} focusableWhenDisabled onClick={next}>
            Nächste Mission
          </Button>
        </div>
      )}
      {progress.completed && (
        <div className="grid gap-2" aria-live="polite" aria-atomic="true">
          <ol className="flex flex-wrap gap-x-8 gap-y-2 text-sm tabular-nums">
            {progress.results.map(({ steps, points }, index) => {
              const label = index === progress.results.length - 1 ? 'Letzter' : 'Vorletzter';
              return (
                <li key={label}>
                  <strong>{label} Erfolg</strong>
                  {' · '}
                  {steps} Schritte · {points} {Math.abs(points) === 1 ? 'Punkt' : 'Punkte'}
                </li>
              );
            })}
          </ol>
          {progress.results.length === 2 && (
            <Text>Welcher Weg brauchte weniger Schritte? Wie hat das die Punkte verändert?</Text>
          )}
        </div>
      )}
    </section>
  );
}

export default function WallLesson({
  complete,
  next,
  done,
}: {
  complete: () => void;
  next: () => void;
  done: boolean;
}) {
  const [state, update] = useState(initialState);
  const [run] = useState(() => createRun(update));
  const program = useEditor(true, run, false);
  const view = useWorkspaceView({ qTableAvailable: false });
  const { index, choose } = useSelectedField(state);
  const finished = state.progress.completed;
  useEffect(() => {
    if (finished && !done) {
      complete();
    }
  }, [finished, done, complete]);
  const showBoard = view.mode === 'board' || view.mode === 'split';

  return (
    <>
      <div id="mission" tabIndex={-1} className="control-focus scroll-mt-24">
        <WallTask state={state} next={next} />
      </div>
      <WorkspaceStage>
        <WorkspaceBar view={view} qTableAvailable={false}>
          <RunButtons
            {...program}
            {...state}
            run={run}
            onStart={view.onStart}
            onStep={view.onStep}
          />
        </WorkspaceBar>
        <RunFeedback {...program} {...state} compactResult={view.mode === 'program'} />
        <WorkspaceGrid mode={view.mode} showTable={false}>
          <WorkspaceProgram hidden={view.mode === 'board'}>
            <FieldSet aria-label="Blockeditor" className="min-w-0 flex-1 gap-2">
              <ProgramCanvas
                program={program}
                phase={state.phase}
                hidden={false}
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
              onChange={run.reset}
              clear={run.clear}
              locked={locked(state.phase)}
              automatic={state.phase === 'running'}
              hideLink
              hideTable
              showQValuesToggle={false}
              selectedField={index}
              onSelectField={choose}
            />
          </WorkspaceBoard>
        </WorkspaceGrid>
        {view.mode === 'board' && (
          <ProgramMiniPreview onExpand={view.openProgram} blockCount={program.snapshot?.count} />
        )}
      </WorkspaceStage>
    </>
  );
}
