'use client';

import { type ChangeEvent, useCallback, useEffect, useRef, useState } from 'react';
import { type Drafts, courseSeed } from './course-draft';
import { ProgramCanvas, RunControls, useEditor } from './ProgramPanel';
import WorkspaceHeading, { CoursePicker } from './WorkspaceHeading';
import { accepts, choiceLength, recipes } from '@/lib/q-learning-course';
import { createRun, initialState, locked } from './program-run';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import type { Command } from '@/lib/q-learning-command';
import CourseTraining from './CourseTraining';
import { FieldSet } from '@/components/ui/field';
import QLearningGrid from '@/components/QLearningGrid';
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

function Lesson({ mission, drafts, complete, next, done }: Props) {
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
      drafts.set(mission, { steps, valid: !!valid });
    }
  }, [steps, valid, drafts, mission]);
  useEffect(() => {
    if (!final && valid && executed && !done) {
      complete();
    }
  }, [final, valid, executed, done, complete]);
  const phase = busy ? 'running' : state.phase;
  return (
    <>
      {final ? (
        <CourseTraining
          commands={valid ? commands : undefined}
          complete={complete}
          busy={setBusy}
        />
      ) : (
        <Card
          id="spielfeld"
          tabIndex={-1}
          className="control-focus min-w-0 scroll-mt-24 gap-2 p-3 sm:p-4"
        >
          <QLearningGrid
            machine={state}
            locked={locked(phase)}
            automatic={phase === 'running'}
            clear={run.clear}
          />
        </Card>
      )}
      <Card
        id="programm"
        tabIndex={-1}
        className="control-focus min-w-0 scroll-mt-24 gap-3 p-3 wrap-anywhere sm:p-5 max-lg:row-start-2"
      >
        <WorkspaceHeading program="Dein Algorithmus" />
        <FieldSet aria-label="Blockeditor" className="min-w-0 flex-1 gap-2">
          {!final && <RunControls {...program} {...state} run={run} />}
          {feedback && <output className="text-sm">{feedback}</output>}
          {final && valid && (
            <output className="text-sm">
              Dein Programm ist bereit. Starte das Training am Spielfeld.
            </output>
          )}
          {done && valid && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <output>Mission geschafft!</output>
              {!final && <Button onClick={next}>Nächste Mission</Button>}
            </div>
          )}
          <ProgramCanvas program={program} phase={phase} hidden={false} retryLoad={program.retry} />
        </FieldSet>
      </Card>
    </>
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
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">{extras ? 'Weitere Übungen' : 'Programmiere Q-Learning'}</h2>
        <Button variant="outline" onClick={switchMode}>
          {extras ? 'Zurück zu den Missionen' : 'Weitere Übungen'}
        </Button>
      </div>
      {extras ? (
        <RobotWorkspace />
      ) : (
        <div className="grid grid-cols-1 gap-2 sm:gap-4 lg:grid-cols-[clamp(21rem,33vw,28rem)_minmax(0,1fr)]">
          <div className="col-span-full grid min-w-0 grid-cols-1 items-center gap-3 border-y py-3 lg:grid-cols-[21rem_minmax(0,1fr)] lg:gap-x-8">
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
                <summary className="control-focus w-fit cursor-pointer py-2 font-medium text-primary">
                  Tipp
                </summary>
                {hints[mission]}
                {mission === 0 && (
                  <p className="mt-2">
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
          </div>
          <Lesson
            key={mission}
            mission={mission}
            drafts={drafts}
            done={completed[mission]}
            next={next}
            complete={complete}
          />
        </div>
      )}
    </>
  );
}
