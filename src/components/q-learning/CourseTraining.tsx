import { createTraining, initialTraining } from './training-run';
import { testPath, useDrive } from './strategy-run';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import type { Command } from '@/lib/q-learning-command';
import MapBuilder from './MapBuilder';
import { Progress } from '@/components/ui/progress';
import QLearningGrid from '@/components/QLearningGrid';
import WorkspaceHeading from './WorkspaceHeading';
import { customStart } from '@/lib/q-learning-layout';
import { grid } from '@/lib/q-learning-grid';

type TrainingProps = {
  commands?: Command[];
  complete: () => void;
  busy: (locked: boolean) => void;
};
export default function CourseTraining({ commands, complete, busy }: TrainingProps) {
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
      trainer.course(layout, commands, training.learning.table);
    }
  }, [commands, layout, trainer, training.learning.table, reset]);
  const edit = useCallback(() => {
    reset();
    trainer.reset();
  }, [reset, trainer]);
  return (
    <Card id="spielfeld" tabIndex={-1} className="control-focus min-w-0 scroll-mt-24 gap-3 p-4">
      {training.phase === 'ready' ? (
        <>
          <WorkspaceHeading />
          <MapBuilder layout={layout} change={setLayout} />
        </>
      ) : (
        <QLearningGrid locked={locked} automatic={locked} machine={machine} />
      )}
      {training.phase !== 'ready' && (
        <>
          <output className="text-sm">
            {training.completed} von 100 Runden · {training.goals} Mal am Schatz
          </output>
          <Progress aria-label="Trainingsrunden" max={100} value={training.completed} />
        </>
      )}
      {(training.phase === 'error' || training.phase === 'limit') && (
        <p role="alert">Das Training wurde unterbrochen. Versuche es erneut.</p>
      )}
      {finished && (
        <>
          <Button disabled={locked} onClick={drive.start}>
            Testfahrt ohne Zufall
          </Button>
          {drive.finished && (
            <output>
              {success
                ? 'Deine Lernregel führt zum Schatz!'
                : 'Der Roboter steckt fest. Trainiere weitere 100 Runden.'}
            </output>
          )}
        </>
      )}
      {running ? (
        <Button onClick={trainer.stop}>Training stoppen</Button>
      ) : (
        <Button
          variant={finished ? 'outline' : 'default'}
          disabled={!commands || locked}
          onClick={train}
        >
          {training.completed ? 'Weitere 100 Runden trainieren' : 'Training starten'}
        </Button>
      )}
      {training.phase !== 'ready' && (
        <Button disabled={locked} variant="outline" onClick={edit}>
          Karte bearbeiten und Q-Werte löschen
        </Button>
      )}
    </Card>
  );
}
