import { Alert, AlertDescription } from '@/components/ui/alert';
import { Card, CardTitle } from '@/components/ui/card';
import { type Contestant, contestant, useComparison, useDrive } from './strategy-run';
import { comparisonGoals, comparisonStart, goalPoints } from '@/lib/q-learning-grid';
import { maxRounds, movesPerRound } from '@/lib/q-learning-training';
import { useCallback, useMemo, useState } from 'react';
import { Board } from '@/components/QLearningGrid';
import { Button } from '@/components/ui/button';
import { FieldSet } from '@/components/ui/field';
import type { Progress as Lesson } from './TaskProgress';
import { Progress } from '@/components/ui/progress';
import { Slider } from '@/components/ui/slider';
import type { TrainingState } from './training-run';
import { directions } from '@/lib/q-learning-command';
import { useBoardReveal } from './use-board-reveal';
import { useShouldReduceMotion } from '@animate-ui/react/utils/motion';

function TrainingFeedback({ training }: { training: TrainingState }) {
  const { completed, round, visits } = training;
  const progress = completed + ' von ' + maxRounds + ' Trainingsrunden';
  const low = visits?.[comparisonGoals.L] ?? 0;
  const high = visits?.[comparisonGoals.H] ?? 0;
  return (
    <>
      <p>
        Training: {completed} von {maxRounds} Runden · {low}× Ziel +{goalPoints.L} · {high}× Ziel +
        {goalPoints.H}
      </p>
      {training.phase !== 'ready' && (
        <Progress
          aria-label="Trainingsfortschritt"
          value={completed}
          max={maxRounds}
          aria-valuetext={progress}
        />
      )}
      {training.phase === 'running' && (
        <p className="font-semibold">
          {completed > 0 ? 'Zeitraffer · ' : ''}Runde {completed + 1} ·{' '}
          {round.steps ? 'Schritt ' + round.steps : 'Start'}
          {!completed && round.direction && ' · Nach ' + directions[round.direction]}
        </p>
      )}
    </>
  );
}

function score(round: typeof comparisonStart) {
  const goal = round.outcome === 'goal' ? 'Schatz +' + round.reward : 'Kein Schatz';
  return `${goal} · ${round.steps} Schritte · ${String(round.points).replace('-', '−')} Punkte`;
}

function feedback(round: typeof comparisonStart, rate: number) {
  if (!rate) {
    return 'A biegt am Ende des Gangs immer rechts zum Schatz mit 20 Punkten ab. Den Weg nach unten zum Schatz mit 40 Punkten hat er nie ausprobiert.';
  }
  if (round.outcome !== 'goal') {
    return 'Nach 50 Schritten ist Schluss. Lass B seltener zufällige Schritte machen. Dann kann B den Weg, den er schon kennt, häufiger üben.';
  }
  return round.reward === goalPoints.H
    ? 'B hat beim Ausprobieren den größeren Schatz entdeckt. Jetzt findet er ihn mithilfe seiner Q-Werte.'
    : 'B nimmt den kleinen Schatz. Stelle am Regler ein, wie oft B zufällige Schritte macht, und trainiere ihn erneut.';
}

function useExperiment(
  saved: Contestant | undefined,
  rate: number,
  save: (robot: Contestant) => void,
) {
  const run = useComparison(saved);
  const { training, trainer } = run;
  const robot = useMemo(
    () => (training.phase === 'complete' ? contestant(rate, training) : undefined),
    [rate, training],
  );
  const finish = useCallback(() => {
    if (robot) {
      save(robot);
    }
  }, [robot, save]);
  const drive = useDrive((robot?.path.length ?? 1) - 1, finish, (saved?.path.length ?? 1) - 1);
  const { reset } = drive;
  const train = useCallback(() => {
    reset();
    trainer.compare(rate);
  }, [rate, trainer, reset]);
  const reduce = useShouldReduceMotion();
  const running = training.phase === 'running';
  const round = robot?.path[drive.step] ?? comparisonStart;
  const position = running && !reduce ? (run.spot ?? training.round) : round;
  return { ...run, drive, train, running, round, position };
}

type ExerciseProps = {
  saved?: Contestant;
  save: (robot: Contestant) => void;
  progress: Lesson;
};

function ExperimentResult({ run, rate }: { run: ReturnType<typeof useExperiment>; rate: number }) {
  const { training, running, drive, round } = run;
  const trained = training.phase === 'complete';
  return (
    <>
      {' '}
      <TrainingFeedback training={training} />
      <output className="font-semibold" aria-atomic="true">
        {running && 'Training läuft'}
        {training.phase === 'stopped' && 'Training gestoppt'}
        {trained &&
          !drive.moving &&
          !drive.finished &&
          'Training geschafft! Starte die Testfahrt. Jetzt zählen nur die Q-Werte.'}
        {drive.moving && 'Testfahrt läuft'}
        {drive.finished && score(round)}
      </output>
      {drive.finished && <p>{feedback(round, rate)}</p>}
      {(training.phase === 'limit' || training.phase === 'error') && (
        <Alert variant="destructive">
          <AlertDescription>Training fehlgeschlagen. Starte es erneut.</AlertDescription>
        </Alert>
      )}
    </>
  );
}

function Experiment({ saved, save, progress }: ExerciseProps) {
  const first = progress.step === 1;
  const [rate, setRate] = useState(saved?.rate ?? (first ? 0 : 30));
  const run = useExperiment(saved, rate, save);
  const { training, trainer, train, running, drive, position, hits } = run;
  const { reset } = drive;
  const change = useCallback(
    (value: number) => {
      if (value !== rate) {
        reset();
        trainer.reset();
        setRate(value);
      }
    },
    [trainer, reset, rate],
  );
  const trained = training.phase === 'complete';
  const busy = running || drive.moving;
  return (
    <Card className="mx-auto grid w-full max-w-5xl min-w-0 grid-cols-1 items-center gap-5 p-4 sm:p-6 md:grid-cols-[2fr_3fr] md:gap-8">
      <div className="mx-auto w-full max-w-60 sm:max-w-80">
        <Board
          comparison
          row={position.row}
          column={position.column}
          visits={training.visits}
          highlighted={hits}
        />
      </div>
      <div className="grid min-w-0 gap-3 text-sm">
        <CardTitle className="text-xl">
          {first ? 'Roboter A · Bekannte Wege' : 'Roboter B · Neue Wege'}
        </CardTitle>
        {first ? (
          <p>
            A macht keine zufälligen Schritte. Sind mehrere Richtungen gleich gut, prüft er zuerst
            oben, dann rechts, dann unten und zuletzt links.
          </p>
        ) : (
          <div>
            <p className="font-semibold">Zufällige Schritte beim Training · {rate} %</p>
            <Slider
              className="h-11"
              aria-label="Zufällige Schritte beim Training"
              aria-valuetext={rate + ' Prozent'}
              min={10}
              max={100}
              step={10}
              value={rate}
              onValueChange={change}
              disabled={busy}
            />
            <p>
              Bei jedem Schritt wählt B mit einer Wahrscheinlichkeit von {rate} % eine zufällige
              Richtung. Sonst wählt er die Richtung mit dem höchsten Q-Wert.
            </p>
          </div>
        )}
        <p className="text-muted-foreground">
          Schatz +20 oder +40 · Schritt −1 · Mauer oder Rand −2
        </p>
        <div className="flex flex-wrap gap-2">
          {busy ? (
            <Button
              variant="outline"
              className="min-h-11"
              onClick={running ? trainer.stop : drive.reset}
            >
              Stopp
            </Button>
          ) : (
            <Button
              className="min-h-11"
              variant={drive.finished ? 'outline' : 'default'}
              onClick={trained ? drive.start : train}
            >
              {trained ? 'Testfahrt starten' : 'Training starten'}
            </Button>
          )}
          {drive.finished && (
            <Button className="min-h-11" onClick={progress.advance}>
              Nächste Aufgabe
            </Button>
          )}
        </div>
        <ExperimentResult run={run} rate={rate} />
      </div>
    </Card>
  );
}

function Racer({ robot, name, step }: { robot: Contestant; name: string; step: number }) {
  const { path, rate, training } = robot;
  const index = Math.min(step, path.length - 1);
  const round = path[index];
  return (
    <Card className="grid min-w-0 grid-cols-1 content-start gap-2 p-2.5 sm:gap-3 sm:p-5">
      <CardTitle as="h2" className="text-sm sm:text-lg">
        Roboter {name} · {rate} % zufällige Schritte im Training
      </CardTitle>
      <p className="grid text-sm tabular-nums sm:flex sm:gap-3">
        <strong>{round.points} Punkte</strong>
        <span>{index} Schritte</span>
        <span>{round.outcome === 'goal' ? 'Schatz +' + round.reward : 'Kein Schatz'}</span>
      </p>
      <div className="mx-auto w-full max-w-72 max-sm:[&>div]:gap-0.5 max-sm:[&_span]:text-[9px] max-sm:[&>div>div]:rounded-sm">
        <Board comparison row={round.row} column={round.column} />
      </div>
      <p className="text-xs tabular-nums sm:text-sm">
        Im Training gefunden
        <br />
        +20: {training.visits?.[comparisonGoals.L] ?? 0} Mal · +40:{' '}
        {training.visits?.[comparisonGoals.H] ?? 0} Mal
      </p>
    </Card>
  );
}

function winner(a: Contestant, b: Contestant) {
  const first = a.path.at(-1)!;
  const second = b.path.at(-1)!;
  const difference = second.points - first.points;
  if (!difference) {
    return 'Gleichstand! Beide haben gleich viele Punkte gesammelt.';
  }
  const name = difference > 0 ? 'B' : 'A';
  return `Roboter ${name} gewinnt mit ${Math.abs(difference)} Punkten Vorsprung. ${feedback(second, b.rate)}`;
}

function Race({
  a,
  b,
  progress,
  next,
  onComplete,
}: {
  next: () => void;
  onComplete: () => void;
  a: Contestant;
  b: Contestant;
  progress: Lesson;
}) {
  const [guess, setGuess] = useState('');
  const predict = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => setGuess(event.currentTarget.value),
    [],
  );
  const { complete, select } = progress;
  const finish = useCallback(() => {
    complete(3);
    onComplete();
  }, [complete, onComplete]);
  const change = useCallback(() => select(2), [select]);
  const drive = useDrive(Math.max(a.path.length, b.path.length) - 1, finish);
  const board = useBoardReveal(drive.moving);
  return (
    <section className="mx-auto grid w-full max-w-5xl grid-cols-1 gap-3" aria-label="Rennen">
      <FieldSet aria-label="Dein Tipp" className="flex flex-row flex-wrap items-center gap-2">
        <strong>Wer sammelt mehr Punkte?</strong>
        {['A', 'B', 'Gleichstand'].map((option) => (
          <Button
            key={option}
            variant={guess === option ? 'default' : 'outline'}
            aria-pressed={guess === option}
            className="min-h-11"
            value={option}
            onClick={predict}
            disabled={drive.moving || drive.finished}
          >
            {option}
          </Button>
        ))}
      </FieldSet>
      <div className="flex flex-wrap items-center gap-3">
        <Button className="min-h-11" onClick={drive.moving ? drive.reset : drive.start}>
          {drive.moving ? 'Stopp' : 'Rennen starten'}
        </Button>
        <Button variant="outline" className="min-h-11" onClick={change}>
          Zufällige Schritte ändern
        </Button>
        {drive.finished && (
          <Button className="min-h-11" onClick={next}>
            Nächste Mission
          </Button>
        )}
        <p className="text-sm">
          Je {maxRounds} Trainingsrunden · Höchstens {movesPerRound} Schritte pro Testfahrt
        </p>
      </div>
      <output className="text-sm font-semibold sm:text-base">
        {drive.finished && guess && 'Dein Tipp war ' + guess + '. '}
        {drive.finished && 'Mission geschafft! ' + winner(a, b)}
        {drive.moving && 'Rennen läuft'}
      </output>
      <div ref={board} className="scroll-mt-24 grid min-w-0 grid-cols-2 gap-2 sm:gap-4">
        <Racer robot={a} name="A" step={drive.step} />
        <Racer robot={b} name="B" step={drive.step} />
      </div>
    </section>
  );
}

export default function ComparisonTask({
  active,
  next,
  onComplete,
  progress,
}: {
  next: () => void;
  onComplete: () => void;
  active: boolean;
  progress: Lesson;
}) {
  const [a, setA] = useState<Contestant>();
  const [b, setB] = useState<Contestant>();
  const { step, complete } = progress;
  const save = useCallback(
    (robot: Contestant) => {
      if (step === 1) {
        setA(robot);
      } else {
        setB(robot);
      }
      complete(step);
    },
    [step, complete],
  );
  if (!active) {
    return null;
  }
  return (
    <div className="col-span-full min-w-0">
      <p className="sr-only">
        7 Zeilen und 7 Spalten. Start in Zeile 7, Spalte 1. Mauern trennen den offenen Startbereich
        vom Gang in Spalte 6. Am Ende des Gangs liegt rechts das Ziel mit +20 Punkten in Zeile 6,
        Spalte 7 und unten das Ziel mit +40 Punkten in Zeile 7, Spalte 6.
      </p>
      {step === 3 && a && b ? (
        <Race next={next} onComplete={onComplete} a={a} b={b} progress={progress} />
      ) : (
        <Experiment key={step} saved={step === 1 ? a : b} save={save} progress={progress} />
      )}
    </div>
  );
}
