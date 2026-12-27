'use client';

import './editor.css';
import { Bubble, BubbleContent } from '@/components/ui/bubble';
import { CoursePicker, comparisonInstructions } from './WorkspaceHeading';
import { type Drafts, courseSeed } from './course-draft';
import { FlowPanel, usePanelChange } from '@/components/ui/flow-panel';
import { Message, MessageAvatar, MessageContent } from '@/components/ui/message';
import { MissionExtras, missions } from './MissionExtras';
import { type PointerEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ProgramCanvas, RunButtons, RunFeedback, useEditor } from './ProgramPanel';
import QLearningGrid, { useSelectedField, useValueFlash } from '@/components/QLearningGrid';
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
import { accepts, choiceLength, courseBody, recipes } from '@/lib/q-learning-course';
import { createRun, initialState, locked } from './program-run';
import { Bot } from '@/components/icons/bot';
import { Button } from '@/components/ui/button';
import { Collapsible } from '@/components/ui/collapsible';
import ComparisonTask from './ComparisonTask';
import CourseTraining from './CourseTraining';
import { FieldSet } from '@/components/ui/field';
import MissionSuccessDialog from './MissionSuccessDialog';
import { QTableCard } from './LearningTable';
import type { Step } from '@/lib/q-learning-command';
import WallLesson from './WallTask';
import { choiceIssue } from '@/lib/q-learning-choice';
import { maxMoves } from '@/lib/q-learning-command';

const tasks = [
  [
    'Wohin soll ich gehen?',
    'Lass mich eine Richtung auslosen und genau einen Schritt dorthin gehen.',
  ],
  [
    'Ein Schritt reicht mir nicht!',
    'Lass mich vor jedem Schritt neu losen und weitergehen, bis ich den Schatz finde.',
  ],
  [
    'Was hat mein Zug gebracht?',
    'Speichere die Punkte meines Zugs als Q-Wert. So merke ich mir, wie gut diese Richtung auf diesem Feld war.',
  ],
  [
    'Was kommt nach meinem Zug?',
    'Nimm den besten Q-Wert auf meinem neuen Feld. Addiere 90 % davon zu den Punkten meines Zugs.',
  ],
  [
    'Hilf mir, aus Erfahrung zu lernen!',
    'Ändere meinen alten Q-Wert nur um die Hälfte des Unterschieds zum neuen Ergebnis.',
  ],
  [
    'Wie nutze ich mein Wissen?',
    'Lass mich auf jedem Feld die Richtung mit dem höchsten Q-Wert wählen. Bei Gleichstand entscheidet der Zufall.',
  ],
  [
    'Gibt es einen besseren Weg?',
    'Lass mich in 20 % der Fälle eine Richtung auslosen. Sonst soll ich die beste bekannte Richtung wählen.',
  ],
  [
    'Teste mich auf deiner Karte!',
    'Verändere die Karte. Setze das Training vor die Richtungswahl und starte es. Schaffe ich danach die Testfahrt ohne Zufall?',
  ],
];
const hints = [
  'Zuerst die Richtung wählen, dann losgehen.',
  'Was muss der Roboter wiederholen, solange er noch nicht am Ziel ist?',
  'Wann stehen die Punkte eines Zugs fest? Eine Mauer bringt −2, ein freies Feld −1, der Schatz +10.',
  'Folgewert bedeutet der beste Q-Wert am nächsten Feld. Am Schatz ist er 0, denn dort endet die Runde.',
  'Bestimme zuerst den Unterschied zum alten Q-Wert und nutze dann einen Teil davon. Aus 2 wird bei einem Zielwert von 6 also 4.',
  'Welcher Block ersetzt die zufällige Auswahl? Starte mehrere Versuche. Die Q-Werte bleiben erhalten.',
  'Ersetze die Richtungswahl durch eine Mischung aus Wissen und Zufall. 20 % bedeutet im Schnitt einmal bei fünf Entscheidungen.',
  'Pro Runde sind höchstens 40 Schritte möglich. Die Q-Werte bleiben über alle 100 Runden erhalten.',
];
const missionInsights = [
  'Du hast jeden Schritt von Hand vorgegeben. Für eine neue Karte müsstest du das Programm neu schreiben. Ab der nächsten Mission baust du einen Lern-Algorithmus, mit dem der Roboter den Weg auf jeder Karte selbst trainieren kann.',
  'Ohne Wissen probiert der Roboter einfach eine Richtung aus.',
  'Durch die Wiederholung sucht der Roboter selbstständig weiter, bis er das Ziel erreicht.',
  'Jetzt merkt sich der Roboter sofortige Punkte und erkennt Mauern. Wohin ein freier Weg führt, weiß er noch nicht.',
  'Durch den Folgewert wandert die Belohnung des Schatzes Schritt für Schritt rückwärts durch die Q-Tabelle.',
  'Mit der Lernrate überschreibt ein einzelner Versuch nicht sofort die gesamte bisherige Erfahrung.',
  'Jetzt nutzt der Roboter seine Q-Tabelle gezielt. Ohne Zufall bleibt er aber beim ersten gefundenen Weg.',
  'Durch gelegentliche Zufallsschritte entdeckt der Roboter auch bessere Wege, ohne sein Wissen zu verlieren.',
  'Nur bekanntes Wissen zu nutzen reicht nicht immer. Durch gelegentliche Zufallsschritte beim Training entdeckt der Roboter auch größere Schätze.',
  'Derselbe Lern-Algorithmus findet auch auf deiner eigenen Karte den Weg zum Schatz.',
];

function courseIndex(mission: number) {
  if (mission === 9) {
    return 7;
  }
  return mission >= 1 && mission <= 7 ? mission - 1 : undefined;
}
function noop() {}

type Props = {
  mission: number;
  drafts: Drafts;
  complete: () => void;
  onGoal: () => void;
  next: () => void;
  done: boolean;
};

function issue(mission: number, commands: Step[]) {
  const steps = courseBody(mission, commands);
  if (!steps) {
    return mission === 7
      ? 'Setze „Trainiere 100 Runden“ vor die Schleife „wiederhole bis“ mit „Ziel erreicht?“.'
      : 'Setze die Schritte in eine Schleife „wiederhole bis“ mit „Ziel erreicht?“.';
  }
  if (mission < 5 && steps[0]?.type === 'set') {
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

  return 'Prüfe die Prozentwerte. Wähle für Lernrate und Zufall einen Wert zwischen 10 und 90 % und für die Zukunft mindestens 10 %. Beachte die Aufgabe oben.';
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
  const steps = courseBody(mission, commands);
  if (
    mission === 7 ||
    phase !== 'ready' ||
    (steps && steps[0]?.type !== 'set' && steps.length >= recipes[mission].length)
  ) {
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
  const final = mission === 7;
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
      onGoal();
    }
  }, [final, solved, state.phase, complete, onGoal]);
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
        banner={banner}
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
      <RunFeedback {...program} {...state} compactResult={view.mode === 'program'} />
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
            <BubbleContent>
              <div aria-live="polite" aria-atomic="true" className="grid gap-1">
                <h2 className="text-base font-semibold">{title}</h2>
                <p className="text-base text-pretty">{task}</p>
              </div>
              {!strategy && (
                <Collapsible variant="hint" label="Tipp" onOpenChange={onHintChange}>
                  <MissionHint course={course} />
                </Collapsible>
              )}
            </BubbleContent>
          </Bubble>
        </MessageContent>
      </Message>
    </div>
  );
}

export default function CourseWorkspace() {
  const [mission, setMission] = useState(0);
  const [celebrated, setCelebrated] = useState<number | 'goal' | null>(null);
  const [drafts] = useState<Drafts>(() => new Map());
  const [completed, setCompleted] = useState(() => missions.map(() => false));
  const picker = useRef<HTMLButtonElement>(null);
  const focusPicker = useCallback(() => picker.current?.focus(), []);
  const strategy = useLessonProgress(noop, focusPicker, true);
  const change = usePanelChange('mission');
  const toggle = useCallback(
    (index: number) => {
      setCelebrated(null);
      change(index < mission, () => setMission(index));
    },
    [change, mission],
  );
  const complete = useCallback(() => {
    setCompleted((previous) =>
      previous[mission] ? previous : previous.map((done, index) => done || index === mission),
    );
    setCelebrated(mission);
  }, [mission]);
  const onGoal = useCallback(() => setCelebrated('goal'), []);
  const closeDialog = useCallback(() => setCelebrated(null), []);
  const next = useCallback(() => {
    toggle(Math.min(mission + 1, missions.length - 1));
    picker.current?.focus();
  }, [mission, toggle]);
  const course = courseIndex(mission);

  return (
    <FlowPanel scope="mission" step={missions[mission][0] + strategy.step}>
      <div className="grid min-w-0 grid-cols-1 gap-3">
        <div className="grid min-w-0 grid-cols-1 items-start gap-3 border-y py-3 lg:grid-cols-[20rem_minmax(0,1fr)] lg:items-center lg:gap-x-6">
          <CoursePicker
            missions={missions}
            picker={picker}
            selected={mission}
            toggle={toggle}
            completed={completed}
          />
          <MissionPrompt
            key={mission}
            course={course}
            strategy={mission === 8 ? strategy : undefined}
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
          active={mission === 8}
          progress={strategy}
          next={next}
          onComplete={complete}
        />
        <MissionSuccessDialog
          open={celebrated !== null}
          goalOnly={celebrated === 'goal'}
          insight={typeof celebrated === 'number' ? missionInsights[celebrated] : ''}
          final={celebrated === missions.length - 1}
          onClose={closeDialog}
          onNext={next}
        />
        <MissionExtras mission={missions[mission][0]} />
      </div>
    </FlowPanel>
  );
}
