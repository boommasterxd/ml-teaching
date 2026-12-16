import { Alert, AlertDescription } from '@/components/ui/alert';
import { type ChangeEvent, useCallback, useLayoutEffect, useRef, useState } from 'react';
import { Field, FieldError, FieldLabel, FieldSet } from '@/components/ui/field';
import { Pause, Play, RotateCcw, Square, StepForward } from 'lucide-react';
import { type TrainingState, canStartTraining, type createTraining, speeds } from './training-run';
import { maxRounds, movesPerRound, validRounds } from '@/lib/q-learning-training';
import { Button } from '@/components/ui/button';
import type { Draft } from './example-blocks';
import type { Editor } from './program-run';
import type { Expression } from '@/lib/q-learning-expression';
import { Input } from '@/components/ui/input';
import { Slider } from '@/components/ui/slider';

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

function Progress({ state }: { state: TrainingState }) {
  const { completed, goals, phase, lastRound, rounds } = state;
  const total = state.previous + completed;
  const successes = state.previousGoals + goals;
  const running = phase === 'running';
  const announced = running ? Math.floor(completed / 25) * 25 : completed;
  const progress = (value: number) =>
    value + ' von ' + rounds + (rounds === 1 ? ' Runde beendet' : ' Runden beendet');
  const outcome = lastRound === 'goal' ? 'Ziel erreicht' : 'Schrittlimit erreicht';
  return (
    <div className="grid gap-1 text-sm tabular-nums">
      <output className="font-semibold" aria-atomic="true">
        {labels[phase]}
        <span className="sr-only">
          {' '}
          {phase !== 'ready' && '· ' + progress(announced)}
          {!running && lastRound && ' · ' + outcome}
          {phase === 'paused' && ' · Schritte in dieser Runde: ' + state.round.steps}
        </span>
      </output>
      {phase !== 'ready' && <p>{progress(completed)}</p>}
      {total > 0 && (
        <p>
          Insgesamt {total} {total === 1 ? 'Runde' : 'Runden'} · {successes} Mal am Ziel ·{' '}
          {total - successes} Mal am Schrittlimit
        </p>
      )}
      {lastRound && (
        <p>
          Runde {total} · {outcome}
        </p>
      )}
      {running || phase === 'paused' ? (
        <p>
          Schritte in dieser Runde · {state.round.steps} von {movesPerRound}
        </p>
      ) : null}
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

type Props = {
  state: TrainingState;
  run: ReturnType<typeof createTraining>;
  editor: Editor;
  draft: Draft & { expression: Expression };
  restart: () => void;
};

function Settings({
  state,
  run,
  count,
  change,
}: Pick<Props, 'state' | 'run'> & { count: string; change: (value: string) => void }) {
  const locked =
    state.phase === 'running' || state.phase === 'paused' || state.phase === 'stepping';
  const invalid = !validRounds(Number(count));
  const speedLabel = speeds[state.speed].label;
  const edit = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => change(event.currentTarget.value),
    [change],
  );
  return (
    <div className="grid grid-cols-[1fr_2fr] gap-4">
      <Field data-invalid={invalid}>
        <FieldLabel htmlFor="training-rounds">
          {state.phase === 'complete' ? 'Weitere Runden' : 'Runden'}
        </FieldLabel>
        <Input
          id="training-rounds"
          type="number"
          inputMode="numeric"
          min={1}
          max={maxRounds}
          step={1}
          className="h-11"
          disabled={locked}
          value={count}
          onChange={edit}
          aria-invalid={invalid}
          aria-describedby={invalid ? 'round-error' : undefined}
        />
        {invalid && (
          <FieldError id="round-error">Ganze Zahl von 1 bis {maxRounds} eingeben.</FieldError>
        )}
      </Field>
      <Field>
        <div className="flex flex-wrap justify-between gap-x-2 text-sm font-medium">
          <span id="training-speed">Tempo</span>
          <span className="text-muted-foreground">{speedLabel}</span>
        </div>
        <Slider
          aria-labelledby="training-speed"
          aria-valuetext={speedLabel}
          className="h-11"
          min={0}
          max={speeds.length - 1}
          step={1}
          value={state.speed}
          onValueChange={run.setSpeed}
        />
      </Field>
    </div>
  );
}

export default function TrainingControls({ state, run, editor, draft, restart }: Props) {
  const [count, change] = useState(String(state.rounds));
  const host = useRef<HTMLDivElement>(null);
  const controls = useRef<HTMLFieldSetElement>(null);
  useLayoutEffect(() => {
    controls.current?.querySelector<HTMLInputElement>('input:enabled')?.focus();
    return editor.previewTraining(host.current!);
  }, [editor]);
  const running = state.phase === 'running';
  const paused = state.phase === 'paused';
  const toggle = useCallback(() => {
    if (running) {
      run.pause();
    } else {
      run.start(draft.expression, Number(count));
    }
  }, [running, run, draft, count]);
  const step = useCallback(
    () => run.start(draft.expression, Number(count), 'stepping'),
    [run, draft, count],
  );
  const canStep = canStartTraining(state.phase, Number(count));
  const label = paused || state.phase === 'stepping' ? 'Fortsetzen' : 'Start';
  return (
    <>
      <p>
        Alle vier Richtungen sind gleich wahrscheinlich. Nach dem Ziel oder {movesPerRound}{' '}
        Schritten startet der Roboter mit den gelernten Q-Werten neu.
      </p>
      <FieldSet ref={controls} aria-label="Training einstellen" className="max-w-md gap-3">
        <Settings state={state} run={run} count={count} change={change} />
        <FieldSet
          aria-label="Training steuern"
          className="grid grid-cols-2 gap-2 sm:grid-cols-3 [&_button]:min-h-11"
        >
          <Button
            className="max-sm:px-2"
            onClick={toggle}
            disabled={!running && !canStep}
            focusableWhenDisabled
          >
            {running ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
            {running ? 'Pause' : label}
          </Button>
          <Button
            variant="outline"
            onClick={run.stop}
            disabled={!running && !paused}
            focusableWhenDisabled
          >
            <Square aria-hidden="true" /> Stopp
          </Button>
          <Button
            variant="outline"
            onClick={step}
            disabled={!canStep}
            focusableWhenDisabled
            className="max-sm:col-span-2"
          >
            <StepForward aria-hidden="true" /> Einzelzug
          </Button>
        </FieldSet>
      </FieldSet>
      <Progress state={state} />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t pt-4">
        <p id="reset-warning" className="text-sm">
          Beim Zurücksetzen gehen alle gelernten Q-Werte verloren.
        </p>
        <Button
          variant="outline"
          onClick={run.reset}
          aria-describedby="reset-warning"
          className="min-h-11"
        >
          <RotateCcw aria-hidden="true" /> Zurücksetzen
        </Button>
      </div>
      <div className="robot-canvas relative h-80 overflow-hidden">
        <span className="sr-only">Wähle zufällig. Gehe in diese Richtung. {draft.description}</span>
        <div ref={host} className="robot-editor absolute inset-0" />
      </div>
      <Button variant="ghost" className="min-h-11 justify-self-start" onClick={restart}>
        <RotateCcw aria-hidden="true" /> Beispiel neu starten
      </Button>
    </>
  );
}
