'use client';

import { type ChangeEvent, useCallback, useEffect, useRef, useState } from 'react';
import { type Drafts, courseSeed } from './course-draft';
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
import { accepts, choiceLength, recipes } from '@/lib/q-learning-course';
import { createRun, initialState, locked } from './program-run';
import { Button } from '@/components/ui/button';
import type { Command } from '@/lib/q-learning-command';
import { CoursePicker } from './WorkspaceHeading';
import CourseTraining from './CourseTraining';
import { FieldSet } from '@/components/ui/field';
import { QTableCard } from './LearningTable';
import RobotWorkspace from './RobotWorkspace';
import { choiceIssue } from '@/lib/q-learning-choice';

const missions = [
  ['choice', 'Zufällig losgehen'],
  ['loop', 'Immer weiter'],
  ['points', 'Punkte merken'],
  ['future', 'Vorausdenken'],
  ['rate', 'In kleinen Schritten lernen'],
  ['best', 'Das Wissen nutzen'],
  ['explore', 'Neues ausprobieren'],
  ['train', 'Deine eigene Karte'],
] as const;
const tasks = [
  'Lass den Roboter einen Schritt in eine zufällige Richtung gehen.',
  'Ein Schritt reicht selten. Lass den Roboter immer wieder neu losen und gehen, bis er den Schatz findet.',
  'Was hat der Zug gebracht? Nimm seine Punkte und speichere sie als Q-Wert. So merkt sich der Roboter, wie gut diese Richtung auf diesem Feld war.',
  'Auch der nächste Zug zählt. Nimm den besten Q-Wert am neuen Feld, behalte 90 % davon und addiere die Punkte des Zugs.',
  'Ändere den alten Q-Wert nur um die Hälfte des Unterschieds zum neuen Ergebnis. So zählt auch die bisherige Erfahrung.',
  'Nutze die Q-Werte. Lass den Roboter auf jedem Feld die Richtung mit dem höchsten Wert wählen. Bei Gleichstand entscheidet der Zufall.',
  'Vielleicht gibt es einen besseren Weg. Lass den Roboter in 20 % der Fälle eine Richtung auslosen. Sonst soll er die beste bekannte Richtung wählen.',
  'Verändere die Karte. Setze das Training vor die Richtungswahl und starte es. Schafft der Roboter danach die Testfahrt ohne Zufall?',
];
const hints = [
  'Erst „Wähle eine zufällige Richtung“, dann „Gehe in diese Richtung“. Mit „Einzelschritt“ siehst du jede Entscheidung.',
  'Setze die Wiederholung ans Ende. Nach spätestens 40 Schritten endet der Versuch.',
  'Speichere die Punkte nach dem Gehen und vor der Wiederholung. Eine Mauer bringt −2, ein freies Feld −1, der Schatz +10.',
  'Folgewert bedeutet der beste Q-Wert am nächsten Feld. Am Schatz ist er 0, denn dort endet die Runde.',
  'Ziehe den alten Q-Wert ab, nimm mit der Lernrate 50 % und addiere den alten Q-Wert wieder. Aus 2 wird bei einem Zielwert von 6 also 4.',
  'Wähle die beste Richtung vor dem Gehen. Starte mehrere Versuche. Die Q-Werte bleiben erhalten.',
  'Nimm den Block mit einstellbarem Zufall. 20 % bedeutet im Schnitt einmal bei fünf Entscheidungen.',
  'In jeder der 100 Runden hat der Roboter höchstens 40 Schritte. Die Q-Werte bleiben von Runde zu Runde erhalten.',
];

type Props = {
  mission: number;
  drafts: Drafts;
  complete: () => void;
  next: () => void;
  done: boolean;
};

function issue(mission: number, commands: Command[]) {
  if (mission < 5 && commands[0]?.type === 'set') {
    return (
      choiceIssue(commands.slice(0, choiceLength(commands))) ??
      (mission === 0
        ? 'Lass nach den Falls-Blöcken keine weitere Bewegung folgen.'
        : hints[mission])
    );
  }
  if (!mission) {
    return 'Jede Richtung soll möglich sein. Wähle sie bei jedem Start neu aus.';
  }
  const pattern = recipes[mission];
  const index = commands.findIndex((command, i) => command.type !== pattern[i]);
  if (commands.length < pattern.length) {
    return 'Ergänze die fehlenden Blöcke.';
  }
  if (index !== -1) {
    return 'Prüfe Block ' + (index + 1) + ' nach dem Start. ' + hints[mission];
  }

  return 'Prüfe die Prozentwerte. Wähle für Lernrate und Zufall einen Wert zwischen 10 und 90 % und für die Zukunft mindestens 10 %. Beachte die Aufgabe oben.';
}

function demonstrated(mission: number, state: typeof initialState) {
  if (mission === 0) {
    return state.phase === 'end';
  }
  const repeated = state.round.steps >= 2 || state.phase === 'goal';
  return repeated && (mission === 1 || Object.keys(state.learning.table).length > 0);
}

function courseFeedback(mission: number, commands: Command[] | null | undefined, phase: string) {
  if (!commands?.length) {
    return undefined;
  }
  if (
    mission === 7 ||
    phase !== 'ready' ||
    (commands[0].type !== 'set' && commands.length >= recipes[mission].length)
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
      {final && valid && (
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

function useLessonState({ mission, drafts, complete, done }: Omit<Props, 'next'>) {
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
  const steps = program.snapshot?.steps;
  useEffect(() => {
    if (steps) {
      drafts.set(mission, { steps, valid: Boolean(valid) });
    }
  }, [steps, valid, drafts, mission]);
  useEffect(() => {
    if (!final && valid && executed && !done) {
      complete();
    }
  }, [final, valid, executed, done, complete]);
  const phase = busy ? 'running' : state.phase;
  return { state, run, program, setBusy, commands, valid: Boolean(valid), final, feedback, phase };
}

function Lesson({ mission, drafts, complete, next, done }: Props) {
  const { state, run, program, setBusy, commands, valid, final, feedback, phase } = useLessonState({
    mission,
    drafts,
    complete,
    done,
  });
  const qTableAvailable = mission >= 2;
  const view = useWorkspaceView({ qTableAvailable });
  const { index, choose } = useSelectedField(state);
  const flash = useValueFlash(state.learning, phase === 'running');

  if (final) {
    return (
      <CourseTraining
        commands={valid && commands ? commands : undefined}
        blockCount={program.snapshot?.count}
        complete={complete}
        busy={setBusy}
      >
        <MissionBanner feedback={feedback} final valid={valid} done={done} next={next} />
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
        <RunButtons {...program} {...state} run={run} onStart={view.onStart} onStep={view.onStep} />
      </WorkspaceBar>
      <RunFeedback {...program} {...state} compactResult={view.mode === 'program'} />
      <MissionBanner feedback={feedback} final={false} valid={valid} done={done} next={next} />
      <WorkspaceGrid mode={view.mode} showTable={showTable}>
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
            hideLink
            hideTable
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
      {view.mode === 'board' && (
        <ProgramMiniPreview onExpand={view.openProgram} blockCount={program.snapshot?.count} />
      )}
    </WorkspaceStage>
  );
}

export default function CourseWorkspace() {
  const [mission, setMission] = useState(0);
  const [extras, setExtras] = useState(false);
  const [drafts] = useState<Drafts>(() => new Map());
  const [completed, setCompleted] = useState(() => missions.map(() => false));
  const picker = useRef<HTMLSelectElement>(null);
  const toggle = useCallback(
    (event: ChangeEvent<HTMLSelectElement>) => setMission(event.currentTarget.selectedIndex),
    [],
  );
  const complete = useCallback(
    () => setCompleted((previous) => previous.map((done, index) => done || index === mission)),
    [mission],
  );
  const next = useCallback(() => {
    setMission(mission + 1);
    picker.current?.focus();
  }, [mission]);
  const switchMode = useCallback(() => setExtras((value) => !value), []);
  return (
    <div className="grid min-w-0 gap-3">
      {extras ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">Weitere Übungen</h2>
            <Button variant="outline" size="sm" onClick={switchMode}>
              Zurück zu den Missionen
            </Button>
          </div>
          <RobotWorkspace />
        </>
      ) : (
        <>
          <div className="grid min-w-0 grid-cols-1 items-start gap-3 border-y py-3 lg:grid-cols-[20rem_minmax(0,1fr)_auto] lg:items-center lg:gap-x-6">
            <CoursePicker
              label="Mission"
              missions={missions}
              picker={picker}
              selected={missions[mission][0]}
              toggle={toggle}
              completed={completed}
            />
            <div className="text-sm">
              <p>{tasks[mission]}</p>
              <details key={mission}>
                <summary className="control-focus w-fit cursor-pointer py-1.5 font-medium text-primary">
                  Tipp
                </summary>
                <p className="pb-1">{hints[mission]}</p>
                {mission === 0 && (
                  <p className="mt-2 pb-1">
                    Oder baue die Auswahl selbst. Wähle unter „Variablen“ den Block „Setze Variable
                    auf“. Füge aus „Rechnen“ den Block „Zufallszahl zwischen … und …“ ein. Wähle
                    vier ganze Zahlen, zum Beispiel 1 bis 4. Tippe im Programm auf den Namen, um ihn
                    zu ändern. Füge für jede Zahl unter „Kontrolle“ einen Falls-Block ein.
                    Vergleiche unter „Logik“ die Variable mit einer Zahl aus „Rechnen“. Zum Beispiel
                    geht der Roboter bei 1 nach rechts und bei 2 nach oben. Welche Richtungen fehlen
                    noch?
                  </p>
                )}
              </details>
            </div>
            <Button variant="outline" size="sm" className="w-fit" onClick={switchMode}>
              Weitere Übungen
            </Button>
          </div>
          <Lesson
            key={mission}
            mission={mission}
            drafts={drafts}
            done={completed[mission]}
            next={next}
            complete={complete}
          />
        </>
      )}
    </div>
  );
}
