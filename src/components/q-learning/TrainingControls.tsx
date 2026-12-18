import {
  type ChangeEvent,
  type MouseEvent,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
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
import TrainingProgress from './TrainingProgress';
import { percentages } from '@/lib/q-learning-command';

type Props = {
  state: TrainingState;
  run: ReturnType<typeof createTraining>;
  editor: Editor;
  draft: Draft & { expression: Expression };
  restart: () => void;
  next?: () => void;
};

function RoundSelection({
  state,
  count,
  change,
}: Pick<Props, 'state'> & { count: string; change: (value: string) => void }) {
  const locked =
    state.phase === 'running' || state.phase === 'paused' || state.phase === 'stepping';
  const invalid = !validRounds(Number(count));
  const select = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => change(event.currentTarget.value),
    [change],
  );
  const edit = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => change(event.currentTarget.value),
    [change],
  );
  return (
    <Field data-invalid={invalid} className="gap-2" aria-labelledby="round-label">
      <FieldLabel id="round-label" htmlFor="training-rounds">
        {state.phase === 'complete' ? 'Weitere Runden' : 'Runden'}
      </FieldLabel>
      <div className="grid grid-cols-[4.75rem_repeat(5,minmax(0,1fr))] gap-1 sm:gap-2">
        <Input
          id="training-rounds"
          type="number"
          inputMode="numeric"
          min={1}
          max={maxRounds}
          step={1}
          className="h-11 px-2"
          disabled={locked}
          value={count}
          onChange={edit}
          aria-invalid={invalid}
          aria-describedby={invalid ? 'round-error' : undefined}
        />
        {[1, 10, 50, 100, maxRounds].map((rounds) => (
          <Button
            key={rounds}
            value={rounds}
            onClick={select}
            disabled={locked}
            aria-pressed={Number(count) === rounds}
            variant={Number(count) === rounds ? 'default' : 'outline'}
            className="h-11 px-0 tabular-nums"
          >
            {rounds}
          </Button>
        ))}
      </div>
      {invalid && (
        <FieldError id="round-error">Ganze Zahl von 1 bis {maxRounds} eingeben.</FieldError>
      )}
    </Field>
  );
}

function Tempo({ state, run }: Pick<Props, 'state' | 'run'>) {
  const speedLabel = speeds[state.speed].label;
  return (
    <Field
      orientation="horizontal"
      className="grid grid-cols-[auto_1fr_5.5rem] text-sm font-medium"
    >
      <span id="training-speed">Tempo</span>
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
      <span className="text-end text-muted-foreground">{speedLabel}</span>
    </Field>
  );
}

export default function TrainingControls({ state, run, editor, draft, restart, next }: Props) {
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
  const startLabel = state.phase === 'complete' ? 'Weitertrainieren' : 'Start';
  const label = paused || state.phase === 'stepping' ? 'Fortsetzen' : startLabel;
  return (
    <>
      <p>
        Der Roboter wählt die Richtung mit dem höchsten Q-Wert. Bei {percentages.choose} % der Züge
        probiert er eine zufällige Richtung aus. Nach dem Ziel oder {movesPerRound} Schritten
        startet der Roboter mit den gelernten Q-Werten neu.
      </p>
      <FieldSet ref={controls} aria-label="Training einstellen" className="max-w-md gap-3">
        <RoundSelection state={state} count={count} change={change} />
        <Tempo state={state} run={run} />
        <FieldSet
          aria-label="Training steuern"
          className="grid grid-cols-[1.3fr_1fr] gap-2 sm:grid-cols-[1.3fr_1fr_1fr] [&_button]:min-h-11"
        >
          <Button
            className="max-sm:px-2"
            onClick={toggle}
            disabled={!running && !canStep}
            focusableWhenDisabled
          >
            {running ? (
              <Pause aria-hidden="true" />
            ) : (
              <Play className="max-[360px]:hidden" aria-hidden="true" />
            )}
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
      <TrainingProgress state={state} count={Number(count)} />
      <TrainingSummary state={state} next={next} />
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
        <span className="sr-only">
          Wähle Richtung mit {percentages.choose} % Zufall. Gehe in diese Richtung.{' '}
          {draft.description}
        </span>
        <div ref={host} className="robot-editor absolute inset-0" />
      </div>
      <Button variant="ghost" className="min-h-11 justify-self-start" onClick={restart}>
        <RotateCcw aria-hidden="true" /> Beispiel neu starten
      </Button>
    </>
  );
}

function TrainingSummary({ state, next }: Pick<Props, 'state' | 'next'>) {
  return (
    <>
      {state.phase === 'complete' ? (
        <output className="text-sm font-medium">
          Schatz erreicht · {state.goals} von {state.completed} Runden.
          {state.previous > 0
            ? ` Davor waren es ${state.previousGoals} von ${state.previous} Runden.`
            : ' Wähle „Weitertrainieren“ und vergleiche die Ergebnisse.'}
        </output>
      ) : null}
      {next && (
        <Button className="min-h-11 justify-self-start" onClick={next}>
          Nächste Mission
        </Button>
      )}
    </>
  );
}
