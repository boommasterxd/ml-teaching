import { ProgramCanvas, RunButtons, RunFeedback, useEditor } from './ProgramPanel';
import QLearningGrid, { useSelectedField } from '@/components/QLearningGrid';
import { type State, createRun, initialState, locked } from './program-run';
import WorkspaceStage, {
  BoardMiniPreview,
  WorkspaceBar,
  WorkspaceBoard,
  WorkspaceGrid,
  WorkspaceProgram,
  useWorkspaceView,
} from './WorkspaceStage';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import type { Drafts } from './course-draft';
import { FieldSet } from '@/components/ui/field';
import { Text } from '@/components/ui/typography';
import WallStory from './WallStory';
import { useAfterRobotStep } from './use-after-robot-step';

function statusMessage({ round, progress, phase }: State) {
  if (!progress.completed && round.outcome === 'goal') {
    return 'Du hast den Roboter selbst zum Schatz gesteuert. Baue den Weg jetzt im Programm nach und drücke „Start“.';
  }
  if (phase === 'end') {
    return 'Der Roboter ist stehen geblieben. Welche Schritte fehlen noch bis zum Schatz?';
  }
  return undefined;
}

function WallTask({ state, next, done }: { state: State; next: () => void; done: boolean }) {
  if (state.replaying || state.phase === 'arrived') {
    return null;
  }
  const { progress, phase } = state;
  const message = statusMessage(state);
  if (!message && !done) {
    return null;
  }
  return (
    <section aria-label="Status Mission 1" className="grid min-w-0 gap-2 wrap-anywhere">
      {message && (
        <Text className="text-pretty text-sm" aria-live="polite">
          {message}
        </Text>
      )}
      {done && (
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

type WallProps = {
  startSecondMission: () => void;
  drafts: Drafts;
  done: boolean;
  markDone: () => void;
  complete: () => void;
  next: () => void;
};

function useWallProgram({ drafts, done, markDone, complete }: WallProps) {
  const [state, update] = useState(initialState);
  const [run] = useState(() => createRun(update, done ? 'practice' : 'wall'));
  const [seed] = useState(() => {
    const draft = drafts.get(-1);
    return draft ? { mission: -1, steps: draft.steps } : false;
  });
  const program = useEditor(true, run, seed);
  const steps = program.snapshot?.steps;
  useEffect(() => {
    if (steps) {
      drafts.set(-1, { steps, valid: state.progress.completed });
    }
  }, [drafts, steps, state.progress.completed]);
  useEffect(() => {
    if (state.phase === 'arrived') {
      markDone();
    }
  }, [state.phase, markDone]);
  useAfterRobotStep(state.phase === 'arrived', run.switchMap);
  useAfterRobotStep(state.phase === 'mapReady', () => run.execute('resume'), 4000);
  useAfterRobotStep(state.phase === 'goal' && state.progress.completed, complete);
  return { state, run, program };
}

export default function WallLesson(props: WallProps) {
  const { next, done } = props;
  const { state, run, program } = useWallProgram(props);
  const view = useWorkspaceView({ qTableAvailable: false });
  const { index, choose } = useSelectedField(state);
  const showBoard = view.mode === 'board' || view.mode === 'split';

  return (
    <>
      <div id="mission" tabIndex={-1} className="control-focus scroll-mt-24 empty:hidden">
        <WallTask state={state} next={next} done={done} />
      </div>
      <WallStory phase={state.phase} next={props.startSecondMission} restart={run.restart} />
      <WorkspaceStage>
        <WorkspaceBar view={view} qTableAvailable={false}>
          <RunButtons
            {...program}
            {...state}
            run={run}
            onStart={view.onStart}
            onStep={view.onStep}
            next={next}
          />
        </WorkspaceBar>
        <RunFeedback {...program} {...state} mode={view.mode} />
        <WorkspaceGrid view={view} blockCount={program.snapshot?.count} showTable={false}>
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
              treasureMoved={state.phase === 'mapReady'}
              onChange={state.replaying ? undefined : run.reset}
              clear={run.clear}
              locked={locked(state.phase)}
              automatic={state.phase === 'running'}
              onExpand={view.expandBoard}
              tableMode="hidden"
              showQValuesToggle={false}
              selectedField={index}
              onSelectField={choose}
            />
          </WorkspaceBoard>
        </WorkspaceGrid>
      </WorkspaceStage>
    </>
  );
}
