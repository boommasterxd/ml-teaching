import { Alert, AlertDescription } from '@/components/ui/alert';
import { movesPerRound, validRounds } from '@/lib/q-learning-training';
import { Progress } from '@/components/ui/progress';
import type { TrainingState } from './training-run';

const labels = {
  ready: 'Bereit',
  running: 'Training läuft',
  stepping: 'Einzelzug läuft',
  paused: 'Pausiert',
  stopped: 'Gestoppt',
  complete: 'Durchgang abgeschlossen',
  limit: 'Zeitlimit erreicht',
  error: 'Training fehlgeschlagen',
};

function Balance({ state }: { state: TrainingState }) {
  const total = state.previous + state.completed;
  const successes = state.previousGoals + state.goals;
  return (
    <section
      aria-label="Gesamtbilanz"
      className="grid content-start gap-1 border-t pt-3 sm:border-s sm:border-t-0 sm:ps-5 sm:pt-0"
    >
      <p className="font-semibold">Gesamtbilanz</p>
      <p>
        {total} {total === 1 ? 'Runde' : 'Runden'} beendet
      </p>
      <p>
        {successes} Mal am Ziel · {total - successes} Mal am Schrittlimit
      </p>
    </section>
  );
}

export default function TrainingProgress({
  state,
  count,
}: {
  state: TrainingState;
  count: number;
}) {
  const { completed, phase, lastRound } = state;
  const rounds = phase === 'ready' ? count : state.rounds;
  const running = phase === 'running';
  const active = running || phase === 'paused' || phase === 'stepping';
  const announced = running ? Math.floor(completed / 25) * 25 : completed;
  const progress = (value: number) =>
    value + ' von ' + rounds + (rounds === 1 ? ' Runde beendet' : ' Runden beendet');
  const outcome = lastRound === 'goal' ? 'Ziel erreicht' : 'Schrittlimit erreicht';
  return (
    <div className="grid gap-3 text-sm tabular-nums sm:grid-cols-2 sm:gap-5">
      <div className="grid content-start gap-2">
        <output className="font-semibold" aria-atomic="true">
          {labels[phase]}
          <span className="sr-only">
            {phase !== 'ready' && ' · ' + progress(announced)}
            {!running && lastRound && ' · ' + outcome}
            {phase === 'paused' && ' · Schritte in dieser Runde: ' + state.round.steps}
          </span>
        </output>
        {validRounds(rounds) && (
          <>
            <p>{progress(completed)}</p>
            <Progress
              aria-label="Aktueller Durchgang"
              value={completed}
              max={rounds}
              aria-valuetext={progress(completed)}
            />
          </>
        )}
        {active && (
          <p>
            Schritte in dieser Runde · {state.round.steps} von {movesPerRound}
          </p>
        )}
        {lastRound && (
          <p>
            Runde {completed} · {outcome}
          </p>
        )}
      </div>
      <Balance state={state} />
      {(phase === 'error' || phase === 'limit') && (
        <Alert variant="destructive">
          <AlertDescription>
            Setze das Training zurück oder prüfe den Zielwert im Beispiel.
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
