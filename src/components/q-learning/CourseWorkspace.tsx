'use client';

import './editor.css';
import { Bubble, BubbleContent } from '@/components/ui/bubble';
import { CoursePicker, comparisonInstructions } from './WorkspaceHeading';
import { type Drafts, courseSeed } from './course-draft';
import { FlowPanel, usePanelChange } from '@/components/ui/flow-panel';
import { Message, MessageAvatar, MessageContent } from '@/components/ui/message';
import { MissionExtras, missions } from './MissionExtras';
import {
  type PointerEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import PointsDialog, { qValueExplanation, qValueTitle } from './PointsDialog';
import { ProgramCanvas, ProgramHint, RunButtons, RunFeedback, useEditor } from './ProgramPanel';
import QLearningGrid, { useSelectedField, useValueFlash } from '@/components/QLearningGrid';
import { type Step, maxMoves } from '@/lib/q-learning-command';
import { TaskProgress, useLessonProgress } from './TaskProgress';
import WorkspaceStage, {
  BoardMiniPreview,
  WorkspaceBar,
  WorkspaceBoard,
  WorkspaceGrid,
  WorkspaceProgram,
  WorkspaceQTable,
  useWorkspaceView,
} from './WorkspaceStage';
import {
  accepts,
  choiceLength,
  courseBody,
  firstPolicyCourse,
  recipes,
  trainingCourse,
} from '@/lib/q-learning-course';
import { createRun, initialState, locked } from './program-run';
import { hints, missionInsights, tasks } from './mission-copy';
import { Bot } from '@/components/icons/bot';
import { Button } from '@/components/ui/button';
import { Collapsible } from '@/components/ui/collapsible';
import ComparisonTask from './ComparisonTask';
import CourseTraining from './CourseTraining';
import { FieldSet } from '@/components/ui/field';
import MissionSuccessDialog from './MissionSuccessDialog';
import { QTableCard } from './LearningTable';
import WallLesson from './WallTask';
import { choiceIssue } from '@/lib/q-learning-choice';

function courseIndex(mission: number) {
  if (missions[mission][0] === 'train') {
    return trainingCourse;
  }
  return mission >= 1 && mission <= trainingCourse ? mission - 1 : undefined;
}
function noop() {}

type Props = {
  mission: number;
  drafts: Drafts;
  complete: () => void;
  onGoal: (feedback?: string) => void;
  next: () => void;
  done: boolean;
};

function issue(mission: number, commands: Step[]) {
  const steps = courseBody(mission, commands);
  if (!steps) {
    return mission === trainingCourse
      ? 'Setze „Trainiere 100 Runden“ vor die Schleife „wiederhole bis“ mit „Ziel erreicht?“.'
      : 'Setze die Schritte in eine Schleife „wiederhole bis“ mit „Ziel erreicht?“.';
  }
  if (mission < firstPolicyCourse && steps[0]?.type === 'set') {
    return (
      choiceIssue(steps.slice(0, choiceLength(steps))) ??
      (mission === 0
        ? 'Lass nach den Falls-Blöcken keine weitere Bewegung folgen.'
        : hints[mission])
    );
  }
  if (!mission) {
    return 'Jede Richtung soll möglich sein. Wähle sie bei jedem Start neu aus.';
  }
  const pattern = recipes[mission];
  const index = steps.findIndex((command, i) => command.type !== pattern[i]);
  if (steps.length < pattern.length) {
    return 'Ergänze die fehlenden Blöcke.';
  }
  if (index !== -1) {
    return 'Prüfe Block ' + (index + 1) + ' in der Schleife. ' + hints[mission];
  }

  if (mission >= 2 && mission <= 5) {
    return hints[mission];
  }
  return 'Prüfe die Rechnung im Block „Schreibe Q-Wert“ und die Richtungswahl. ' + hints[mission];
}

function demonstrated(mission: number, state: typeof initialState) {
  if (mission === 0) {
    return state.phase === 'end';
  }
  return state.phase === 'goal' && (mission === 1 || Object.keys(state.learning.table).length > 0);
}

function courseFeedback(mission: number, commands: Step[] | null | undefined, phase: string) {
  if (!commands?.length) {
    return undefined;
  }
  if (mission === trainingCourse || phase !== 'ready') {
    return issue(mission, commands);
  }
  return undefined;
}

function MissionBanner({
  feedback,
  final,
  valid,
  done,
  next,
}: {
  feedback?: string;
  final: boolean;
  valid?: boolean;
  done: boolean;
  next: () => void;
}) {
  return (
    <div className="grid min-w-0 gap-2 empty:hidden">
      {feedback && <output className="text-sm">{feedback}</output>}
      {final && valid && !done && (
        <output className="text-sm">
          Dein Programm ist bereit. Starte das Training oder bearbeite deine Karte.
        </output>
      )}
      {done && valid && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-muted/60 px-3 py-2 text-sm">
          <output className="font-medium">Mission geschafft!</output>
          {!final && <Button onClick={next}>Nächste Mission</Button>}
        </div>
      )}
    </div>
  );
}

function useLessonState({ mission, drafts, complete, onGoal }: Omit<Props, 'next' | 'done'>) {
  const [seed] = useState(() => courseSeed(mission, drafts));
  const [state, update] = useState(initialState);
  const [run] = useState(() => createRun(update, true));
  const program = useEditor(true, run, seed);
  const [busy, setBusy] = useState(false);
  const commands = program.snapshot?.commands;
  const valid = commands && accepts(mission, commands);
  const final = mission === trainingCourse;
  const feedback = valid ? undefined : courseFeedback(mission, commands, state.phase);
  const executed = demonstrated(mission, state);
  const solved = !final && Boolean(valid) && executed;
  const steps = program.snapshot?.steps;
  useEffect(() => {
    if (steps && (program.edited || solved)) {
      drafts.set(mission, {
        steps,
        valid: Boolean(valid),
        solution: solved ? steps : drafts.get(mission)?.solution,
      });
    }
  }, [steps, valid, drafts, mission, program.edited, solved]);
  useEffect(() => {
    if (solved) {
      complete();
    } else if (!final && state.phase === 'goal') {
      onGoal(feedback);
    }
  }, [final, solved, state.phase, complete, onGoal, feedback]);
  const phase = busy ? 'running' : state.phase;
  return { state, run, program, setBusy, commands, valid: Boolean(valid), final, feedback, phase };
}

function Lesson({ mission, drafts, complete, onGoal, next, done }: Props) {
  const { state, run, program, setBusy, commands, valid, final, feedback, phase } = useLessonState({
    mission,
    drafts,
    complete,
    onGoal,
  });
  const qTableAvailable = mission >= 2;
  const view = useWorkspaceView({ qTableAvailable });
  const { index, choose } = useSelectedField(state);
  const flash = useValueFlash(state.learning, phase === 'running');
  const banner = useMemo(
    () => <MissionBanner feedback={feedback} final={final} valid={valid} done={done} next={next} />,
    [feedback, final, valid, done, next],
  );

  if (final) {
    return (
      <CourseTraining
        commands={valid && commands ? commands : undefined}
        blockCount={program.snapshot?.count}
        complete={complete}
        busy={setBusy}
        banner={
          <>
            {banner}
            <ProgramHint />
          </>
        }
      >
        <FieldSet aria-label="Blockeditor" className="min-w-0 flex-1 gap-2">
          <ProgramCanvas program={program} phase={phase} hidden={false} retryLoad={program.retry} />
        </FieldSet>
      </CourseTraining>
    );
  }

  const showBoard = view.mode === 'board' || view.mode === 'split';
  const showTable = qTableAvailable && view.tableOpen && showBoard;

  return (
    <WorkspaceStage>
      <WorkspaceBar view={view} qTableAvailable={qTableAvailable}>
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
      {banner}
      {valid && !done && state.round.steps >= maxMoves && phase !== 'goal' && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span>Die Mission bleibt offen.</span>
          <Button variant="outline" onClick={next}>
            Nächste Mission
          </Button>
        </div>
      )}
      <WorkspaceGrid view={view} blockCount={program.snapshot?.count} showTable={showTable}>
        <WorkspaceProgram hidden={view.mode === 'board'}>
          <FieldSet aria-label="Blockeditor" className="min-w-0 flex-1 gap-2">
            <ProgramCanvas
              program={program}
              phase={phase}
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
            locked={locked(phase)}
            automatic={phase === 'running'}
            clear={run.clear}
            onExpand={view.expandBoard}
            tableMode={showTable ? 'external' : 'hidden'}
            showQValuesToggle={qTableAvailable}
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
            disabled={locked(phase)}
            flash={flash}
          />
        </WorkspaceQTable>
      </WorkspaceGrid>
    </WorkspaceStage>
  );
}

function MissionHint({ course }: { course: number | undefined }) {
  if (course === undefined) {
    return (
      <p className="pb-1">
        Rechts steht eine Mauer. Welche Richtung ist frei? Verbinde die passenden Schritte unter
        „Wenn du startest“.
      </p>
    );
  }
  return (
    <>
      <p className="pb-1">{hints[course]}</p>
      {course === 0 && (
        <p className="mt-2 pb-1">
          Oder baue die Auswahl selbst: Speichere eine Zufallszahl mit vier möglichen Werten und
          ordne jeder Zahl mit Bedingungen eine andere Richtung zu.
        </p>
      )}
    </>
  );
}

function missionText(course: number | undefined, comparisonStep?: number) {
  if (comparisonStep !== undefined) {
    return ['Lass uns zwei Roboter vergleichen!', comparisonInstructions[comparisonStep - 1]];
  }
  return course === undefined
    ? [
        'Hilfst du mir?',
        'Die Mauer versperrt mir den Weg. Bau mir ein Programm, das mich zum Schatz bringt!',
      ]
    : tasks[course];
}

function MissionPrompt({
  course,
  strategy,
}: {
  course: number | undefined;
  strategy?: ReturnType<typeof useLessonProgress>;
}) {
  const [title, task] = missionText(course, strategy?.step);
  const [gesture, setGesture] = useState({ replay: 0, wink: false });
  const lookAround = useCallback((event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'touch') {
      setGesture(({ replay }) => ({ replay: replay + 1, wink: false }));
    }
  }, []);
  const onHintChange = useCallback((open: boolean) => {
    if (open) {
      setGesture(({ replay }) => ({ replay: replay + 1, wink: true }));
    }
  }, []);
  return (
    <div className="grid min-w-0 gap-2">
      {strategy && <TaskProgress lesson={strategy} />}
      <Message>
        <MessageAvatar className="-rotate-6" onPointerEnter={lookAround}>
          <Bot
            key={`${strategy?.step ?? 0}-${gesture.replay}`}
            aria-hidden="true"
            animateOnView={gesture.wink ? 'wink' : 'default'}
          />
        </MessageAvatar>
        <MessageContent>
          <Bubble>
            <BubbleContent className="py-2">
              <div aria-live="polite" aria-atomic="true" className="grid gap-0.5">
                <h2 className="text-base font-semibold">{title}</h2>
                <p className="text-sm text-pretty">{task}</p>
              </div>
              <div className="flex flex-col gap-x-4 sm:flex-row sm:has-[[aria-expanded=true]]:flex-col">
                {course === 2 && (
                  <Collapsible className="sm:min-w-44" variant="hint" label={qValueTitle}>
                    <p>{qValueExplanation}</p>
                    <p className="mt-2 pb-1">
                      Liegt rechts von mir der Schatz, bringt mir der Zug dorthin 10 Punkte. In
                      dieser Mission merke ich mir also für „rechts“ auf meinem Ausgangsfeld den
                      Q-Wert +10.
                    </p>
                  </Collapsible>
                )}
                {!strategy && (
                  <Collapsible
                    className="flex-1"
                    variant="hint"
                    label="Tipp"
                    onOpenChange={onHintChange}
                  >
                    <MissionHint course={course} />
                  </Collapsible>
                )}
              </div>
            </BubbleContent>
          </Bubble>
        </MessageContent>
      </Message>
    </div>
  );
}

export default function CourseWorkspace({ children }: { children: ReactNode }) {
  const [mission, setMission] = useState(0);
  const [result, setResult] = useState<number | string | null>(null);
  const [drafts] = useState<Drafts>(() => new Map());
  const [completed, setCompleted] = useState(() => missions.map(() => false));
  const picker = useRef<HTMLButtonElement>(null);
  const focusPicker = useCallback(() => picker.current?.focus(), []);
  const strategy = useLessonProgress(noop, focusPicker, true);
  const change = usePanelChange('mission');
  const toggle = useCallback(
    (index: number) => {
      setResult(null);
      change(index < mission, () => setMission(index));
    },
    [change, mission],
  );
  const complete = useCallback(() => {
    setCompleted((previous) =>
      previous[mission] ? previous : previous.map((done, index) => done || index === mission),
    );
    setResult(mission);
  }, [mission]);
  const onGoal = useCallback((feedback?: string) => {
    setResult(feedback ?? 'Prüfe dein Programm und starte einen neuen Versuch.');
  }, []);
  const closeDialog = useCallback(() => setResult(null), []);
  const next = useCallback(() => {
    toggle(Math.min(mission + 1, missions.length - 1));
    picker.current?.focus();
  }, [mission, toggle]);
  const course = courseIndex(mission);

  return (
    <FlowPanel scope="mission" step={missions[mission][0] + strategy.step}>
      <div className="grid min-w-0 grid-cols-1 gap-3">
        <div className="flex min-w-0 flex-col gap-2 md:min-h-[calc(100dvh-var(--header-height)-1.5rem)]">
          <div className="grid min-w-0 grid-cols-1 items-center gap-2 border-b pb-2 md:grid-cols-[minmax(17rem,30%)_minmax(0,1fr)] md:gap-4">
            <div className="grid min-w-0 gap-1">
              {children}
              <CoursePicker
                missions={missions}
                picker={picker}
                selected={mission}
                toggle={toggle}
                completed={completed}
              />
            </div>
            <MissionPrompt
              key={mission}
              course={course}
              strategy={missions[mission][0] === 'compare' ? strategy : undefined}
            />
          </div>
          {mission === 0 && <WallLesson complete={complete} next={next} onGoal={onGoal} />}
          {course !== undefined && (
            <Lesson
              key={course}
              mission={course}
              drafts={drafts}
              done={completed[mission]}
              next={next}
              complete={complete}
              onGoal={onGoal}
            />
          )}
          <ComparisonTask
            active={missions[mission][0] === 'compare'}
            progress={strategy}
            next={next}
            onComplete={complete}
          />
          <PointsDialog active={missions[mission][0] === 'points'} picker={picker} />
          <PointsDialog active={missions[mission][0] === 'future'} picker={picker} topic="future" />
          <PointsDialog
            active={missions[mission][0] === 'discount'}
            picker={picker}
            topic="discount"
          />
          <MissionSuccessDialog
            open={result !== null}
            goalOnly={typeof result === 'string'}
            insight={typeof result === 'number' ? missionInsights[result] : (result ?? '')}
            final={result === missions.length - 1}
            onClose={closeDialog}
            onNext={next}
          />
        </div>
        <MissionExtras mission={missions[mission][0]} />
      </div>
    </FlowPanel>
  );
}
