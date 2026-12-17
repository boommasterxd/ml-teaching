import { Alert, AlertDescription } from '@/components/ui/alert';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Heading, Text } from '@/components/ui/typography';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { type TrainingState, createTraining, initialTraining } from './training-run';
import {
  comparisonGoals,
  comparisonPosition,
  comparisonStart,
  goalPoints,
} from '@/lib/q-learning-grid';
import { explorationRates, testMove } from '@/lib/q-learning-strategy';
import { maxRounds, movesPerRound } from '@/lib/q-learning-training';
import { useCallback, useEffect, useEffectEvent, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Board } from '@/components/QLearningGrid';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { directions } from '@/lib/q-learning-command';
import { useShouldReduceMotion } from '@animate-ui/react/utils/motion';

function testFinished(round: typeof comparisonStart) {
  return round.outcome === 'goal' || round.steps === movesPerRound;
}

function goalDelta(previous: TrainingState, next: TrainingState) {
  if (next.phase !== 'running') {
    return { hits: [] as number[], spot: undefined };
  }
  const hits: number[] = [];
  const nextLow = next.visits?.[comparisonGoals.L] ?? 0;
  const nextHigh = next.visits?.[comparisonGoals.H] ?? 0;
  const hitLow = nextLow > (previous.visits?.[comparisonGoals.L] ?? 0);
  const hitHigh = nextHigh > (previous.visits?.[comparisonGoals.H] ?? 0);
  if (hitLow) {
    hits.push(comparisonGoals.L);
  }
  if (hitHigh) {
    hits.push(comparisonGoals.H);
  }
  if (hitHigh && nextHigh <= 3) {
    return { hits, spot: comparisonPosition(comparisonGoals.H) };
  }
  if (hitLow && nextLow <= 3) {
    return { hits, spot: comparisonPosition(comparisonGoals.L) };
  }
  return { hits, spot: undefined };
}

function useComparison(active: boolean, exploration: number) {
  const [feedback, setFeedback] = useState<{
    training: TrainingState;
    hits: number[];
    spot?: { row: number; column: number };
  }>({ training: initialTraining, hits: [] });
  const update = useCallback((next: TrainingState) => {
    setFeedback((prev) => ({ training: next, ...goalDelta(prev.training, next) }));
  }, []);
  const [trainer] = useState(() => createTraining(update));
  const { training, hits, spot } = feedback;
  const [round, setRound] = useState(comparisonStart);
  const [testing, setTesting] = useState(false);
  const running = training.phase === 'running';
  const finished = testFinished(round);
  useEffect(() => trainer.dispose, [trainer]);
  const stop = useCallback(() => {
    if (running) {
      trainer.stop();
    }
    setTesting(false);
  }, [running, trainer]);
  const leave = useEffectEvent(stop);
  useEffect(() => {
    if (!active) {
      return undefined;
    }
    return () => leave();
  }, [active]);
  useEffect(() => {
    if (!active || !testing) {
      return undefined;
    }
    const timer = window.setTimeout(() => {
      const next = testMove({ round, learning: training.learning });
      setRound(next);
      if (testFinished(next)) {
        setTesting(false);
      }
    }, 200);
    return () => window.clearTimeout(timer);
  }, [active, testing, round, training.learning]);
  const reset = useCallback(() => {
    trainer.reset();
    setTesting(false);
    setRound(comparisonStart);
  }, [trainer]);
  const train = useCallback(() => {
    setRound(comparisonStart);
    trainer.compare(exploration);
  }, [trainer, exploration]);
  const test = useCallback(() => {
    setRound(comparisonStart);
    setTesting(true);
  }, []);
  return { training, hits, spot, round, testing, running, finished, stop, train, test, reset };
}

type Run = ReturnType<typeof useComparison>;

function TrainingFeedback({ training }: Pick<Run, 'training'>) {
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

function Result({ run }: { run: Run }) {
  const { training, round, testing, finished, running } = run;
  const outcome =
    round.outcome === 'goal' ? `Ziel +${round.reward} erreicht` : 'Schrittlimit erreicht';
  const status = testing ? 'Testfahrt läuft' : 'Testfahrt ausstehend';
  const points = String(round.points).replace('-', '−');
  return (
    <div className="grid content-start gap-1 text-sm tabular-nums max-lg:min-h-20">
      <TrainingFeedback training={training} />
      <output className={running ? 'sr-only' : 'font-semibold'} aria-atomic="true">
        {running && 'Training läuft · '}
        {training.phase === 'stopped' && 'Training gestoppt · '}
        {training.phase === 'complete' && !testing && !finished && 'Training abgeschlossen · '}
        {finished ? `Testfahrt: ${outcome}` : status}
        {finished && (
          <span>
            {' '}
            · {round.steps} Schritte · {points} Punkte
          </span>
        )}
      </output>
      {(training.phase === 'limit' || training.phase === 'error') && (
        <Alert variant="destructive">
          <AlertDescription>Training fehlgeschlagen. Starte es erneut.</AlertDescription>
        </Alert>
      )}
    </div>
  );
}

function StrategyCard({
  active,
  exploration,
  change,
}: {
  active: boolean;
  exploration: number;
  change?: React.ChangeEventHandler<HTMLSelectElement>;
}) {
  const name = change ? 'B' : 'A';
  const run = useComparison(active, exploration);
  const { running, testing, training, hits, spot, round, reset } = run;
  const reduce = useShouldReduceMotion();
  const position = running && !reduce ? (spot ?? training.round) : round;
  const select = useCallback(
    (event: React.ChangeEvent<HTMLSelectElement>) => {
      reset();
      change?.(event);
    },
    [change, reset],
  );
  return (
    <Card className="min-w-0 gap-4" as="fieldset" aria-label={'Strategie ' + name}>
      <CardHeader>
        <CardTitle as="h3" className="text-xl">
          Strategie {name}
        </CardTitle>
        <div className="flex min-h-16 md:max-lg:min-h-28 flex-wrap items-center gap-x-2 rounded-lg bg-muted px-3 py-2 font-medium">
          {change ? (
            <>
              Zufällig in
              <NativeSelect
                aria-label="Zufällige Entscheidungen von 100"
                value={exploration}
                onChange={select}
              >
                {explorationRates.map((rate) => (
                  <NativeSelectOption key={rate} value={rate}>
                    {rate}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
              von 100 Entscheidungen, sonst bester Zug
            </>
          ) : (
            'Immer zufällig'
          )}
        </div>
      </CardHeader>
      <CardContent className="grid gap-4">
        <div className="flex flex-wrap gap-2">
          <Button className="min-h-11" disabled={testing} onClick={running ? run.stop : run.train}>
            {name} {running ? 'stoppen' : 'trainieren'}
          </Button>
          <Button
            className="min-h-11"
            variant="outline"
            disabled={training.phase !== 'complete'}
            onClick={testing ? run.stop : run.test}
          >
            {name} {testing ? 'stoppen' : 'testen'}
          </Button>
        </div>
        <Result run={run} />
        <div className="mx-auto w-full max-w-80">
          <Board
            comparison
            row={position.row}
            column={position.column}
            visits={training.visits}
            highlighted={hits}
          />
        </div>
        {exploration === 0 && run.finished && (
          <Text className="font-semibold">
            Warum bleibt der Roboter ohne Zufall beim kleineren Ziel +{goalPoints.L}?
          </Text>
        )}
      </CardContent>
    </Card>
  );
}

export default function ComparisonTask({ active }: { active: boolean }) {
  const [rate, setRate] = useState(30);
  const change = useCallback((event: React.ChangeEvent<HTMLSelectElement>) => {
    setRate(Number(event.target.value));
  }, []);
  return (
    <div className={active ? 'grid min-w-0 gap-5 lg:col-span-2' : 'hidden'}>
      <section className="grid gap-3 border-s-4 border-primary ps-4 sm:ps-5">
        <Heading className="grid gap-2 border-0 pb-0 text-2xl leading-tight sm:text-3xl">
          <Badge className="px-3 py-1 text-sm font-semibold tracking-normal">Aufgabe 3</Badge>
          Strategien vergleichen
        </Heading>
        <Text>
          Trainiere den Roboter zweimal. Ändere nur, wie oft er zufällig auswählt. Vergleiche
          anschließend seine Testfahrten.
        </Text>
        <p className="text-sm">
          Hier nutzt du eine fertige Lernschleife. Am Ende des Gangs liegt rechts ein Ziel mit +
          {goalPoints.L} Punkten und unten eines mit +{goalPoints.H}. Jeder freie Schritt kostet
          einen Punkt, Mauer oder Rand kosten zwei.
        </p>
        <p className="sr-only">
          7 Zeilen und 7 Spalten. Start in Zeile 7, Spalte 1. Mauern trennen den offenen
          Startbereich vom Gang in Spalte 6. Am Ende des Gangs liegt rechts das Ziel mit +
          {goalPoints.L} Punkten in Zeile 6, Spalte 7 und unten das Ziel mit +{goalPoints.H} Punkten
          in Zeile 7, Spalte 6.
        </p>
      </section>
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <StrategyCard active={active} exploration={100} />
        <StrategyCard active={active} exploration={rate} change={change} />
      </div>
      <Text className="font-semibold">
        Welche Unterschiede siehst du? Wann war Ausprobieren nützlich?
        {rate !== 0 && ' Probiere bei B auch 0 von 100 aus.'}
      </Text>
    </div>
  );
}
