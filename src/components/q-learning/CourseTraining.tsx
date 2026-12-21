import QLearningGrid, { useSelectedField, useValueFlash } from '@/components/QLearningGrid';
import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import WorkspaceStage, {
  BoardMiniPreview,
  WorkspaceBar,
  WorkspaceBoard,
  WorkspaceGrid,
  WorkspaceProgram,
  WorkspaceQTable,
  useWorkspaceView,
} from './WorkspaceStage';
import { createTraining, initialTraining } from './training-run';
import { testPath, useDrive } from './strategy-run';
import { Button } from '@/components/ui/button';
import MapBuilder from './MapBuilder';
import { Progress } from '@/components/ui/progress';
import { QTableCard } from './LearningTable';
import type { Step } from '@/lib/q-learning-command';
import WorkspaceHeading from './WorkspaceHeading';
import { customStart } from '@/lib/q-learning-layout';
import { grid } from '@/lib/q-learning-grid';
import { usePanelChange } from '@/components/ui/flow-panel';

type TrainingProps = {
  commands?: Step[];
  blockCount?: number;
  complete: () => void;
  busy: (locked: boolean) => void;
  banner: ReactNode;
  children: ReactNode;
};

function TrainingProgressBar({
  completed,
  goals,
  failed,
  finished,
  driveFinished,
  success,
}: {
  completed: number;
  goals: number;
  failed: boolean;
  finished: boolean;
  driveFinished: boolean;
  success: boolean;
}) {
  return (
    <div className="grid gap-2 px-4 pb-4">
      <output className="text-sm">
        {completed} von 100 Runden · {goals} Mal am Schatz
      </output>
      <Progress aria-label="Trainingsrunden" max={100} value={completed} />
      {failed && (
        <p role="alert" className="text-sm">
          Das Training wurde unterbrochen. Versuche es erneut.
        </p>
      )}
      {finished && driveFinished && (
        <output className="text-sm font-medium">
          {success
            ? 'Deine Lernregel führt zum Schatz!'
            : 'Der Roboter steckt fest. Trainiere weitere 100 Runden.'}
        </output>
      )}
    </div>
  );
}

function TrainingActions({
  running,
  finished,
  started,
  completed,
  locked,
  hasCommands,
  onStop,
  onTrain,
  onDrive,
  onEdit,
}: {
  running: boolean;
  finished: boolean;
  started: boolean;
  completed: number;
  locked: boolean;
  hasCommands: boolean;
  onStop: () => void;
  onTrain: () => void;
  onDrive: () => void;
  onEdit: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {running ? (
        <Button onClick={onStop}>Training stoppen</Button>
      ) : (
        <Button
          variant={finished ? 'outline' : 'default'}
          disabled={!hasCommands || locked}
          onClick={onTrain}
        >
          {completed ? 'Weitere 100 Runden trainieren' : 'Training starten'}
        </Button>
      )}
      {finished && (
        <Button disabled={locked} onClick={onDrive}>
          Testfahrt ohne Zufall
        </Button>
      )}
      {started && (
        <Button disabled={locked} variant="outline" onClick={onEdit}>
          Karte bearbeiten und Q-Werte löschen
        </Button>
      )}
    </div>
  );
}

function useCourseTraining(
  commands: Step[] | undefined,
  complete: () => void,
  busy: (locked: boolean) => void,
  onStart: () => void,
) {
  const change = usePanelChange('workspace');
  const [layout, setLayout] = useState<readonly string[]>(grid);
  const [training, setTraining] = useState(initialTraining);
  const [trainer] = useState(() => createTraining(setTraining));
  const path = useMemo(
    () => testPath(customStart(layout), training.learning),
    [layout, training.learning],
  );
  const success = path.at(-1)?.outcome === 'goal';
  const drive = useDrive(path.length - 1, success ? complete : undefined);
  const running = training.phase === 'running';
  const locked = running || drive.moving;
  const finished = training.phase === 'complete';
  const { reset } = drive;
  useEffect(() => () => trainer.dispose(), [trainer]);
  useEffect(() => {
    busy(locked);
  }, [busy, locked]);
  const machine = useMemo(
    () => ({ round: finished ? path[drive.step] : training.round, learning: training.learning }),
    [finished, path, drive.step, training],
  );
  useEffect(() => {
    if (commands) {
      return () => {
        trainer.reset();
        reset();
      };
    }
    return undefined;
  }, [trainer, commands, reset]);
  const train = useCallback(() => {
    if (commands) {
      reset();
      onStart();
      trainer.course(layout, commands, training.learning.table);
    }
  }, [commands, layout, trainer, training.learning.table, reset, onStart]);
  const edit = useCallback(() => {
    reset();
    change(true, trainer.reset);
  }, [change, reset, trainer]);
  return {
    layout,
    setLayout,
    training,
    trainer,
    success,
    drive,
    running,
    locked,
    finished,
    machine,
    train,
    edit,
  };
}

export default function CourseTraining({
  commands,
  blockCount,
  complete,
  busy,
  banner,
  children,
}: TrainingProps) {
  const view = useWorkspaceView({ qTableAvailable: true, initialMode: 'program' });
  const {
    layout,
    setLayout,
    training,
    trainer,
    success,
    drive,
    running,
    locked,
    finished,
    machine,
    train,
    edit,
  } = useCourseTraining(commands, complete, busy, view.onStart);
  const { index, choose } = useSelectedField(machine);
  const flash = useValueFlash(machine.learning, locked);

  const started = training.phase !== 'ready';
  const showBoard = view.mode === 'board' || view.mode === 'split';
  const showTable = started && view.tableOpen && showBoard;

  return (
    <WorkspaceStage>
      <WorkspaceBar view={view} qTableAvailable={started}>
        <TrainingActions
          running={running}
          finished={finished}
          started={started}
          completed={training.completed}
          locked={locked}
          hasCommands={Boolean(commands)}
          onStop={trainer.stop}
          onTrain={train}
          onDrive={drive.start}
          onEdit={edit}
        />
      </WorkspaceBar>
      {view.mode !== 'board' && banner}
      <WorkspaceGrid view={view} blockCount={blockCount} showTable={showTable}>
        <WorkspaceProgram hidden={view.mode === 'board'}>
          {children}
          {view.mode === 'program' && (
            <BoardMiniPreview
              round={started ? machine.round : customStart(layout)}
              onExpand={view.openBoard}
              label="Eigene Karte"
            />
          )}
        </WorkspaceProgram>
        <WorkspaceBoard show={showBoard}>
          {started ? (
            <>
              <QLearningGrid
                locked={locked}
                automatic={locked}
                machine={machine}
                onExpand={view.expandBoard}
                tableMode={showTable ? 'external' : 'hidden'}
                selectedField={index}
                onSelectField={choose}
              />
              <TrainingProgressBar
                completed={training.completed}
                goals={training.goals}
                failed={training.phase === 'error' || training.phase === 'limit'}
                finished={finished}
                driveFinished={drive.finished}
                success={success}
              />
            </>
          ) : (
            <>
              <WorkspaceHeading onExpand={view.expandBoard} />
              <div className="p-4">
                <MapBuilder layout={layout} change={setLayout} />
              </div>
            </>
          )}
        </WorkspaceBoard>
        <WorkspaceQTable show={showTable} mode={view.mode}>
          <QTableCard
            machine={machine}
            index={index}
            select={choose}
            disabled={locked}
            flash={flash}
          />
        </WorkspaceQTable>
      </WorkspaceGrid>
    </WorkspaceStage>
  );
}
