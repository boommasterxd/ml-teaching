'use client';

import './editor.css';
import { ProgramCanvas, type Run, RunButtons, RunFeedback, useEditor } from './ProgramPanel';
import { type Progress, TaskProgress, useLessonProgress } from './TaskProgress';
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
import { createTraining, initialTraining } from './training-run';
import { useCallback, useEffect, useRef, useState } from 'react';
import ComparisonTask from './ComparisonTask';
import Discovery from './Discovery';
import type { Draft } from './example-blocks';
import { ExampleControls } from './LearningTask';
import { FieldSet } from '@/components/ui/field';
import FreePlay from './FreePlay';
import MapExperiment from './MapExperiment';
import { MissionPicker } from './WorkspaceHeading';
import { QTableCard } from './LearningTable';
import TrainingControls from './TrainingControls';
import WallTask from './WallTask';
import { exampleStart } from '@/lib/q-learning-example';
import { useInView } from 'motion/react';

type TrainingDraft = Draft & { expression: NonNullable<Draft['expression']> };
const lessons = ['loop', 'predict', 'rule'];

function useMissionProgress(
  program: typeof initialState,
  lessonProgress: Progress,
  strategy: Progress,
) {
  const returning = !!program.round.returning;
  const [changedMap, finishMap] = useState(false);
  const [ownMap, finishGame] = useState(false);
  const completeMap = useCallback(() => finishMap(true), []);
  const completeGame = useCallback(() => finishGame(true), []);
  return {
    completed: [
      returning ? program.otherCompleted : program.progress.completed,
      returning ? program.progress.completed : program.otherCompleted,
      lessonProgress.completed.has(1),
      lessonProgress.completed.has(2),
      lessonProgress.completed.has(3),
      strategy.completed.has(3),
      changedMap,
      ownMap,
    ],
    completeMap,
    completeGame,
  };
}

function useTask(program: typeof initialState & { run: Run }, request: () => void) {
  const [draft, setDraft] = useState<TrainingDraft>();
  const [training, setTraining] = useState(initialTraining);
  const [trainer] = useState(() => createTraining(setTraining));
  useEffect(() => trainer.dispose, [trainer]);
  const [selected, select] = useState('wall');
  const learn = selected === 'loop';
  const comparing = selected === 'compare';
  const picker = useRef<HTMLSelectElement>(null);
  const openTask = useCallback((name: string) => {
    select(name);
    picker.current?.focus();
    picker.current?.scrollIntoView({ block: 'center' });
  }, []);
  const pause = useCallback(() => {
    if (training.phase === 'running' || training.phase === 'stepping') {
      trainer.pause();
    }
  }, [training.phase, trainer]);
  const compare = useCallback(() => {
    pause();
    openTask('compare');
  }, [openTask, pause]);
  const experiment = useCallback(() => openTask('experiment'), [openTask]);
  const free = useCallback(() => openTask('free'), [openTask]);
  const focusLesson = useCallback(() => openTask('loop'), [openTask]);
  const [example, setExample] = useState(exampleStart);
  const lessonProgress = useLessonProgress(pause, focusLesson);
  const strategy = useLessonProgress(pause, compare, true);
  const discover = learn && lessonProgress.step < 3;
  const restart = useCallback(() => {
    trainer.reset();
    setDraft(undefined);
    setExample(exampleStart);
  }, [trainer]);
  const { run, phase } = program;
  const returning = !!program.round.returning;
  const { select: selectStep } = lessonProgress;
  const next = useCallback(() => {
    selectStep(1);
    focusLesson();
  }, [selectStep, focusLesson]);
  const toggle = useCallback(
    (event: React.ChangeEvent<HTMLSelectElement>) => {
      if (locked(phase) || phase === 'stepped') {
        run.stop();
      }
      pause();
      request();
      const key = event.target.value;
      if (key === 'wall' || key === 'return') {
        if (returning !== (key === 'return')) {
          run.switchMap(false);
        }
        select('wall');
        return;
      }
      const step = lessons.indexOf(key) + 1;
      if (step) {
        selectStep(step);
      }
      select(step ? 'loop' : key);
    },
    [run, phase, request, pause, returning, selectStep],
  );
  const currentMap = selected === 'wall' && returning ? 'return' : selected;
  const progress = useMissionProgress(program, lessonProgress, strategy);
  const lesson = draft ? training : example;
  return {
    mission: learn ? lessons[lessonProgress.step - 1] : currentMap,
    ...progress,
    learn,
    comparing,
    experiment,
    free,
    separate: comparing || selected === 'experiment' || selected === 'free',
    board: !discover && (learn || selected === 'wall'),
    selected,
    compare,
    next,
    picker,
    draft,
    setDraft,
    training,
    trainer,
    restart,
    example,
    toggle,
    discover,
    lessonProgress,
    strategy,
    setExample,
    machine: learn ? lesson : program,
    lessonKey: draft ? 'training' : 'example',
  };
}

function useWorkspace() {
  const area = useRef<HTMLFieldSetElement>(null);
  const near = useInView(area, { amount: 0.15, once: true });
  const [intent, setIntent] = useState(false);
  const [state, setState] = useState(initialState);
  const [run] = useState(() => createRun(setState));
  const request = useCallback(() => setIntent(true), []);
  const task = useTask({ ...state, run }, request);
  const wall = useEditor(task.selected === 'wall' && (near || intent), run);
  const loop = useEditor(task.learn && !task.discover);
  const current = task.learn ? loop : wall;

  const prepare = near || intent ? undefined : request;
  const { retry } = current;
  const retryLoad = useCallback(() => {
    area.current?.focus({ preventScroll: true });
    retry();
  }, [retry]);
  return { area, state, run, task, wall, loop, current, prepare, retryLoad };
}

function LessonControls({
  task,
  loop,
  area,
  onStartTraining,
}: Pick<ReturnType<typeof useWorkspace>, 'task' | 'loop' | 'area'> & {
  onStartTraining: () => void;
}) {
  const { setDraft, restart } = task;
  const returnToExample = useCallback(() => {
    restart();
    area.current?.focus();
  }, [area, restart]);
  const train = useCallback(() => {
    const editor = loop.editor.current;
    editor?.sync();
    const draft = editor?.snapshot().draft;
    if (draft?.expression) {
      setDraft({ ...draft, expression: draft.expression });
      onStartTraining();
    }
  }, [loop.editor, setDraft, onStartTraining]);
  return (
    <>
      {loop.snapshot?.draft && loop.editor.current && (
        <div className={task.learn && !task.draft ? 'grid min-w-0 gap-4' : 'hidden'}>
          <ExampleControls
            editor={loop.editor.current}
            draft={loop.snapshot.draft}
            edit={loop.edit}
            machine={task.example}
            setMachine={task.setExample}
            train={train}
            compare={task.compare}
            complete={task.lessonProgress.complete}
          />
        </div>
      )}
      {task.learn && !task.discover && task.draft?.expression && loop.editor.current && (
        <TrainingControls
          editor={loop.editor.current}
          draft={task.draft}
          state={task.training}
          run={task.trainer}
          restart={returnToExample}
          next={task.lessonProgress.completed.has(3) ? task.compare : undefined}
        />
      )}
    </>
  );
}

function RobotStage({ workspace }: { workspace: ReturnType<typeof useWorkspace> }) {
  const { area, state, run, task, wall, loop, current, prepare, retryLoad } = workspace;
  const view = useWorkspaceView({ qTableAvailable: true });
  const { index, choose } = useSelectedField(task.machine);
  const automatic = state.phase === 'running' || task.training.phase === 'running';
  const flash = useValueFlash(task.machine.learning, automatic);
  const showStage = !task.separate && !task.discover;
  const showBoard = task.board && (view.mode === 'board' || view.mode === 'split');
  const showTable = showBoard && view.tableOpen;

  return (
    <WorkspaceStage hidden={!showStage}>
      <WorkspaceBar view={view} qTableAvailable>
        {!task.learn && (
          <RunButtons {...wall} {...state} run={run} onStart={view.onStart} onStep={view.onStep} />
        )}
      </WorkspaceBar>
      {!task.learn && <RunFeedback {...wall} {...state} compactResult={view.mode === 'program'} />}
      <WorkspaceGrid mode={view.mode} showTable={showTable}>
        <WorkspaceProgram hidden={view.mode === 'board'}>
          <FieldSet
            ref={area}
            aria-label="Blockeditor"
            tabIndex={current.status === 'loading' ? 0 : -1}
            onFocus={prepare}
            onPointerEnter={prepare}
            onPointerDown={prepare}
            className="control-focus min-w-0 flex-1 gap-2"
          >
            <LessonControls area={area} task={task} loop={loop} onStartTraining={view.onStart} />
            <ProgramCanvas
              program={wall}
              phase={state.phase}
              hidden={task.learn}
              retryLoad={retryLoad}
            />
            {((task.learn && !task.discover) || loop.status === 'ready') && (
              <ProgramCanvas
                program={loop}
                hidden={!task.learn || !!task.draft}
                retryLoad={retryLoad}
              />
            )}
          </FieldSet>
          {view.mode === 'program' && (
            <BoardMiniPreview round={task.machine.round} onExpand={view.openBoard} />
          )}
        </WorkspaceProgram>
        <WorkspaceBoard show={showBoard}>
          <QLearningGrid
            key={task.learn ? task.lessonKey : 'program'}
            machine={task.machine}
            onChange={task.learn ? undefined : run.reset}
            clear={task.learn ? undefined : run.clear}
            locked={locked(state.phase)}
            automatic={automatic}
            hideLink
            hideTable
            selectedField={index}
            onSelectField={choose}
          />
        </WorkspaceBoard>
        <WorkspaceQTable show={showTable} mode={view.mode}>
          <QTableCard
            machine={task.machine}
            index={index}
            select={choose}
            clear={task.learn ? undefined : run.clear}
            disabled={locked(state.phase)}
            flash={flash}
          />
        </WorkspaceQTable>
      </WorkspaceGrid>
      {view.mode === 'board' && (
        <ProgramMiniPreview onExpand={view.openProgram} blockCount={current.snapshot?.count} />
      )}
    </WorkspaceStage>
  );
}

export default function RobotWorkspace() {
  const workspace = useWorkspace();
  const { state, run, task, prepare } = workspace;

  return (
    <div className="grid min-w-0 grid-cols-1 gap-3">
      <div className="grid min-w-0 grid-cols-1 items-center gap-2.5 border-y py-3 lg:grid-cols-[20rem_minmax(0,1fr)] lg:gap-x-8 lg:gap-y-3 lg:py-4">
        <MissionPicker
          picker={task.picker}
          selected={task.mission}
          toggle={task.toggle}
          completed={task.completed}
          prepare={prepare}
          strategy={task.strategy}
        >
          <TaskProgress lesson={task.strategy} />
        </MissionPicker>
        <div
          id="mission"
          tabIndex={-1}
          className="control-focus scroll-mt-24"
          hidden={task.selected !== 'wall'}
        >
          <WallTask state={state} switchMap={run.switchMap} next={task.next} />
        </div>
      </div>
      {task.selected === 'experiment' && (
        <MapExperiment complete={task.completeMap} free={task.free} />
      )}
      <FreePlay complete={task.completeGame} active={task.selected === 'free'} />
      <ComparisonTask active={task.comparing} progress={task.strategy} next={task.experiment} />
      <Discovery
        active={task.discover}
        step={task.lessonProgress.step}
        complete={task.lessonProgress.complete}
        advance={task.lessonProgress.advance}
      />
      <RobotStage workspace={workspace} />
    </div>
  );
}
