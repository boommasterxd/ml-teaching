import { Alert, AlertDescription } from '@/components/ui/alert';
import { Card, CardTitle } from '@/components/ui/card';
import { createTraining, initialTraining } from './training-run';
import { testPath, useDrive } from './strategy-run';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import MapBuilder from './MapBuilder';
import QLearningGrid from '@/components/QLearningGrid';
import { cellIndex } from '@/lib/q-learning-command';
import { customStart } from '@/lib/q-learning-layout';
import { grid } from '@/lib/q-learning-grid';

type Stage = 'first' | 'build' | 'test' | 'again';
const titles = {
  first: '1 · Den Weg lernen',
  build: '2 · Den Weg verändern',
  test: '3 · Den alten Weg testen',
  again: '4 · Einen neuen Weg lernen',
};
const prompts = {
  first: 'Trainiere den Roboter. Starte dann die Testfahrt und merke dir seinen Weg zum Schatz.',
  build: 'Die Zahlen zeigen den alten Weg. Baue dort eine Mauer oder verschiebe den Schatz.',
  test: 'Der Roboter hat noch die alten Q-Werte. Findet er den Schatz trotzdem?',
  again:
    'Jetzt darf der Roboter auf deinem Feld weiterlernen. Was ändert sich bei der nächsten Testfahrt?',
};
function result(stage: Stage, success: boolean) {
  if (stage === 'test') {
    return success
      ? 'Der alte Weg funktioniert noch! Wie geht es nach dem Training?'
      : 'Der Roboter steckt fest. Er folgt noch den Pfeilen vom alten Feld.';
  }
  if (!success) {
    return 'Noch kein Weg gefunden. Lass den Roboter weiter üben.';
  }
  return stage === 'first'
    ? 'Schatz gefunden! Jetzt kannst du den Weg verändern.'
    : 'Schatz gefunden! Der Roboter hat seine Q-Werte an dein Feld angepasst.';
}

function useExperiment() {
  const [stage, setStage] = useState<Stage>('first');
  const [layout, setLayout] = useState<readonly string[]>(grid);
  const [state, update] = useState(initialTraining);
  const [trainer] = useState(() => createTraining(update));
  useEffect(() => trainer.dispose, [trainer]);
  const running = state.phase === 'running';
  const { learning } = state;
  const path = useMemo(
    () =>
      running ? [state.round] : testPath(customStart(stage === 'build' ? grid : layout), learning),
    [running, state.round, layout, stage, learning],
  );
  const drive = useDrive(path.length - 1);
  const { reset } = drive;
  const [ready, prepare] = useState(false);
  const train = useCallback(() => {
    reset();
    prepare(true);
    trainer.practice(layout, learning.table);
  }, [layout, learning, reset, trainer]);
  const next = useCallback(() => {
    document.getElementById('experiment')?.focus();
    reset();
    prepare(stage === 'build');
    if (stage === 'first') {
      setStage('build');
    }
    if (stage === 'build') {
      setStage('test');
    }
    if (stage === 'test') {
      setStage('again');
    }
  }, [stage, reset]);
  const restart = useCallback(() => {
    reset();
    trainer.reset();
    setStage('first');
    setLayout(grid);
    prepare(false);
  }, [reset, trainer]);
  const round = path[drive.step] ?? path[0];
  const success = round.outcome === 'goal';
  const failed = state.phase === 'error' || state.phase === 'limit';
  const trainingNeeded = !ready || failed || (drive.finished && !success && stage !== 'test');
  const editing = stage === 'build';
  const done = drive.finished;
  const route = useMemo(() => path.map(cellIndex), [path]);
  const machine = useMemo(() => ({ round, learning }), [round, learning]);
  return {
    route,
    machine,
    completed: done && success && stage === 'again',
    stage,
    ready,
    trainingNeeded,
    drive,
    failed,
    layout,
    setLayout,
    success,
    running,
    state,
    done,
    editing,
    train,
    next,
    reset,
    restart,
  };
}
type Experiment = ReturnType<typeof useExperiment>;
function Actions({ experiment, free }: { experiment: Experiment; free: () => void }) {
  const {
    stage,
    trainingNeeded,
    drive,
    layout,
    success,
    running,
    done,
    editing,
    train,
    next,
    reset,
    restart,
  } = experiment;
  return (
    <div className="flex flex-wrap gap-2 [&_button]:min-h-11">
      {editing && (
        <Button disabled={layout.join('') === grid.join('')} onClick={next}>
          Umbau fertig
        </Button>
      )}
      {!editing && !running && trainingNeeded && (
        <Button onClick={train}>
          {stage === 'first' ? 'Roboter trainieren' : 'Weitertrainieren'}
        </Button>
      )}
      {!editing && !running && !trainingNeeded && (
        <Button variant={done ? 'outline' : 'default'} onClick={drive.moving ? reset : drive.start}>
          {drive.moving ? 'Stopp' : 'Testfahrt starten'}
        </Button>
      )}
      {done && stage !== 'again' && (success || stage === 'test') && (
        <Button onClick={next}>
          {stage === 'test' ? 'Weiter zum Training' : 'Spielfeld umbauen'}
        </Button>
      )}
      {experiment.completed && <Button onClick={free}>Nächste Übung</Button>}
      <Button variant="ghost" onClick={restart}>
        {running ? 'Training abbrechen' : 'Von vorn beginnen'}
      </Button>
    </div>
  );
}
export default function MapExperiment({
  free,
  complete,
}: {
  free: () => void;
  complete: () => void;
}) {
  const experiment = useExperiment();
  const {
    stage,
    route,
    machine,
    drive,
    layout,
    setLayout,
    success,
    running,
    state,
    done,
    editing,
    failed,
    ready,
  } = experiment;
  useEffect(() => {
    if (experiment.completed) {
      complete();
    }
  }, [experiment.completed, complete]);
  return (
    <Card
      id="experiment"
      tabIndex={-1}
      className="control-focus scroll-mt-24 col-span-full mx-auto grid w-full max-w-4xl min-w-0 grid-cols-1 items-start gap-4 p-4 md:grid-cols-2 md:grid-rows-[auto_1fr] md:gap-x-8"
    >
      <div className="grid min-w-0 gap-3">
        <CardTitle className="text-xl">{titles[stage]}</CardTitle>
        <p>{prompts[stage]}</p>
        {failed && (
          <Alert variant="destructive">
            <AlertDescription>
              Das Training wurde unterbrochen. Versuche es erneut.
            </AlertDescription>
          </Alert>
        )}
        <output className="text-sm font-medium empty:hidden">
          {running && `Training · ${state.completed} von ${state.rounds} Runden`}
          {done && result(stage, success)}
          {drive.moving && 'Testfahrt läuft'}
          {!running &&
            ready &&
            !failed &&
            !done &&
            !drive.moving &&
            stage !== 'test' &&
            'Training geschafft! Teste, welchen Weg der Roboter nimmt.'}
        </output>
        {!editing && <Actions experiment={experiment} free={free} />}
      </div>
      {editing ? (
        <>
          <div className="md:col-start-2 md:row-span-2 md:row-start-1">
            <MapBuilder layout={layout} change={setLayout} route={route} />
          </div>
          <Actions experiment={experiment} free={free} />
        </>
      ) : (
        <div className="contents md:[&>div:first-child]:col-start-2 md:[&>div:first-child]:row-span-2 md:[&>div:first-child]:row-start-1">
          <QLearningGrid
            machine={machine}
            locked={false}
            automatic={running || drive.moving}
            hideLink
          />
        </div>
      )}
    </Card>
  );
}
