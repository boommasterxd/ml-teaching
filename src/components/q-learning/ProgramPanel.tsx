import { Alert, AlertDescription } from '@/components/ui/alert';
import { type Editor, type createRun, initialState, locked, phases } from './program-run';
import { useCallback, useEffect, useRef, useState } from 'react';
import BlockControls from './BlockControls';
import { Button } from '@/components/ui/button';
import type { Category } from './catalog';
import type { Edit } from './editor';
import { FieldSet } from '@/components/ui/field';
import MoveLimitDialog from './MoveLimitDialog';
import { Pause } from '@/components/icons/pause';
import { Play } from '@/components/icons/play';
import { RotateCcw } from '@/components/icons/rotate-ccw';
import { RoundResult } from './RoundResult';
import type { Seed } from './course-draft';
import { Separator } from '@/components/ui/separator';
import { Spinner } from '@/components/ui/spinner';
import { Square } from '@/components/icons/square';
import { StepForward } from '@/components/icons/step-forward';
import type { ViewMode } from './WorkspaceStage';
import { createRetryableLoader } from '@/lib/create-retryable-loader';
import { displayValue } from '@/lib/q-learning-command';
import { firstPolicyCourse } from '@/lib/q-learning-course';
import { programIssue } from './program';
import { useAfterRobotStep } from './use-after-robot-step';

const prepareEditor = createRetryableLoader(() => import('./editor'));

export type Run = ReturnType<typeof createRun>;
export function useEditor(shouldLoad: boolean, run?: Run, learning: Seed = false) {
  const host = useRef<HTMLDivElement>(null);
  const editor = useRef<Editor | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [category, setCategory] = useState<Category>();
  const [edited, setEdited] = useState(false);
  const [snapshot, setSnapshot] = useState<ReturnType<Editor['snapshot']>>();

  useEffect(() => {
    if (!shouldLoad || status !== 'loading') {
      return undefined;
    }
    let active = true;
    async function load() {
      const { mountEditor } = await prepareEditor();
      if (!active || !host.current) {
        return;
      }
      editor.current = mountEditor(
        host.current,
        () => {
          run?.edited();
          setEdited(true);
          setSnapshot(editor.current?.snapshot());
        },
        () => setCategory(undefined),
        !run,
        learning,
      );
      if (typeof learning === 'object' && learning.mission === 0) {
        editor.current.showCategory('movement');
        setCategory('movement');
      }
      run?.attach(editor.current);
      setSnapshot(editor.current.snapshot());
      setStatus('ready');
    }
    void load().catch(() => {
      if (active) {
        setStatus('error');
      }
    });
    return () => {
      active = false;
    };
  }, [status, shouldLoad, run, learning]);

  useEffect(
    () => () => {
      run?.attach(null);
      editor.current?.dispose();
      editor.current = null;
    },
    [run],
  );

  const retry = useCallback(() => setStatus('loading'), []);
  const edit = useCallback((action: Edit) => editor.current?.edit(action), []);
  const selectTarget = useCallback((target: string) => editor.current?.selectTarget(target), []);
  const selectCategory = useCallback((key?: Category, basic?: boolean) => {
    editor.current?.showCategory(key, basic);
    setCategory(key);
  }, []);
  return {
    host,
    edited,
    learningProgram: !!learning,
    mission: typeof learning === 'object' && learning.mission >= 0 ? learning.mission : undefined,
    editor,
    status,
    snapshot,
    retry,
    edit,
    category,
    selectTarget,
    selectCategory,
  };
}

type Controls = ReturnType<typeof useEditor>;
type Program = Controls &
  typeof initialState & {
    run: Run;
    onStart?: () => void;
    onStep?: () => void;
    next: () => void;
  };

function editorIssue(snapshot: Program['snapshot'], mission: Program['mission']) {
  if (
    mission === 0 &&
    snapshot?.fields.some((field) => field.field === 'VAR' && !field.value.trim())
  ) {
    return 'Der Variablenname darf nicht leer sein. Tippe im Programm auf das leere Feld.';
  }
  if (snapshot?.pending) {
    if (mission === 0) {
      return snapshot.pending === 'Boolean'
        ? 'Setze einen Vergleich aus „Logik“ in den Falls-Block.'
        : 'Setze eine Variable oder eine Zahl in die freie Stelle.';
    }
    return snapshot.pending === 'Boolean'
      ? 'Füge eine Bedingung aus „Logik“ oder „Wahrnehmung“ ein.'
      : 'Füge einen Zahlenwert oder eine Rechnung in die freie Stelle ein.';
  }
  if (!snapshot?.commands) {
    return snapshot?.issue ?? 'Prüfe die verbundenen Blöcke.';
  }
  return snapshot.issue ?? programIssue(snapshot.commands);
}

function RunStatus({ snapshot, phase, mission }: Pick<Program, 'snapshot' | 'phase' | 'mission'>) {
  if (snapshot?.commands?.length === 0) {
    return (
      <output className="block text-sm font-medium">
        Verbinde mindestens einen Block mit dem Startblock
      </output>
    );
  }
  if (
    snapshot?.fields.some(
      ({ field, value }) => (field === 'MIN' || field === 'MAX') && !value.trim(),
    )
  ) {
    return (
      <output className="block text-sm font-medium">
        Tippe in beide Felder der Zufallszahl und gib die Grenzen ein.
      </output>
    );
  }
  const issue = editorIssue(snapshot, mission);
  if (issue || phase === 'error') {
    return (
      <Alert variant="destructive">
        <AlertDescription>
          {issue ??
            'Fehler beim Ausführen. Prüfe, ob die Richtung und alle Werte gesetzt sind und du nicht durch null teilst.'}
        </AlertDescription>
      </Alert>
    );
  }
  return (
    <output data-phase={phase} className="flex items-center gap-2 text-sm font-medium">
      <span aria-hidden="true" className="size-2 rounded-full bg-primary" />
      {mission !== undefined && phase === 'end' ? 'Programm beendet' : phases[phase]}
    </output>
  );
}

function emptyMission(mission: Program['mission'], snapshot: Program['snapshot']) {
  return mission !== undefined && !snapshot?.commands?.length;
}

export function RunButtons({
  round,
  run,
  phase,
  snapshot,
  mission,
  onStart,
  onStep,
  next,
}: Pick<
  Program,
  'round' | 'run' | 'phase' | 'snapshot' | 'mission' | 'onStart' | 'onStep' | 'next'
>) {
  const running = phase === 'running';
  const resume = phase === 'paused' || phase === 'stepped' || phase === 'moveLimit';
  const [presented, setPresented] = useState<Program['round']>();
  const atLimit = phase === 'moveLimit';
  useAfterRobotStep(atLimit, () => setPresented(round));
  const busy = (locked(phase) && !running && !resume) || (atLimit && presented !== round);
  const empty = emptyMission(mission, snapshot);
  const canStep = phase === 'ready' || resume;
  const startLabel = resume ? 'Fortsetzen' : 'Start';
  const toggle = useCallback(() => {
    if (running) {
      run.pause();
    } else {
      onStart?.();
      run.execute(resume ? 'resume' : 'start');
    }
  }, [run, running, resume, onStart]);
  const step = useCallback(() => {
    onStep?.();
    run.execute('step');
  }, [run, onStep]);
  const reset = run.restart;
  return (
    <FieldSet
      aria-label="Laufsteuerung"
      data-run-controls=""
      disabled={!snapshot}
      className="grid min-w-0 grid-cols-2 gap-1 disabled:invisible max-sm:[&_button]:text-[0.8125rem] sm:flex sm:flex-row sm:flex-wrap sm:items-center md:max-lg:[&_button:has(>svg)]:px-2 [&_button]:aria-disabled:opacity-50"
    >
      <Button
        className="sm:min-w-28 lg:min-w-30"
        disabled={busy || empty}
        focusableWhenDisabled
        onClick={toggle}
      >
        {running ? (
          <Pause data-icon="inline-start" aria-hidden="true" />
        ) : (
          <Play data-icon="inline-start" aria-hidden="true" />
        )}
        {running ? 'Pause' : startLabel}
      </Button>
      <Button variant="ghost" disabled={!canStep || empty} focusableWhenDisabled onClick={step}>
        <StepForward data-icon="inline-start" aria-hidden="true" />
        Einzelschritt
      </Button>
      <Button
        variant="ghost"
        disabled={!running && !resume && !busy}
        focusableWhenDisabled
        onClick={run.stop}
      >
        <Square data-icon="inline-start" aria-hidden="true" />
        <span className="robot-stop-label">Stopp</span>
      </Button>
      <Separator
        orientation="vertical"
        className="mx-1 hidden data-[orientation=vertical]:h-6 sm:block"
      />
      <Button variant="ghost" onClick={reset} title="Neuer Versuch">
        <RotateCcw data-icon="inline-start" aria-hidden="true" />
        <span className="robot-reset-label md:max-lg:sr-only">Neuer Versuch</span>
      </Button>
      <MoveLimitDialog
        open={atLimit && presented === round}
        onClose={run.pause}
        next={next}
        random={mission !== undefined && mission >= 1 && mission < firstPolicyCourse}
        resume={toggle}
      />
    </FieldSet>
  );
}

export function ProgramHint() {
  return (
    <p className="robot-program-hint text-sm text-muted-foreground">
      Block antippen oder ins Programm ziehen.
    </p>
  );
}

export function RunFeedback({
  phase,
  round,
  snapshot,
  learning,
  progress,
  mission,
  mode,
}: Pick<Program, 'phase' | 'round' | 'snapshot' | 'learning' | 'progress' | 'mission'> & {
  mode: ViewMode;
}) {
  const running = phase === 'running';
  return (
    <div className="grid min-w-0 gap-2">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        {snapshot ? (
          <RunStatus mission={mission} snapshot={snapshot} phase={phase} />
        ) : (
          <div aria-hidden="true" className="h-5" />
        )}
        {mode !== 'board' && <ProgramHint />}
      </div>
      {mode === 'program' && round.steps > 0 && (
        <div className="grid justify-items-center lg:hidden">
          <RoundResult round={round} compact />
          {mission === undefined && !round.layout && phase === 'goal' && progress.completed && (
            <a
              className="control-focus inline-flex min-h-11 items-center text-sm font-medium text-primary underline"
              href="#mission"
            >
              Übung geschafft
            </a>
          )}
        </div>
      )}
      {learning.message && (mission !== undefined || !learning.update) && (
        <p
          className="rounded-lg bg-muted px-3 py-2 text-sm font-medium tabular-nums"
          aria-live={running ? 'off' : 'polite'}
        >
          {learning.message}
        </p>
      )}
      {learning.variables && (
        <dl className="flex flex-wrap gap-3 text-sm">
          {Object.entries(learning.variables).map(([name, value]) => (
            <div key={name} className="flex gap-2">
              <dt>{name}</dt>
              <dd className="font-semibold">{displayValue(value)}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

export function ProgramCanvas({
  program,
  phase = 'ready',
  hidden,
  retryLoad,
}: {
  program: Controls;
  phase?: Program['phase'];
  hidden: boolean;
  retryLoad: () => void;
}) {
  return (
    <div className={hidden ? 'hidden' : 'flex min-h-0 flex-1 flex-col'}>
      <BlockControls {...program} phase={phase}>
        <div className="robot-canvas relative min-h-72 flex-1 overflow-hidden md:min-h-40">
          <div inert={locked(phase)} className="robot-editor absolute inset-0" ref={program.host} />
          {program.status === 'loading' && (
            <output className="absolute inset-0 flex items-center justify-center gap-2 text-sm">
              <Spinner aria-hidden="true" />
              Blockeditor wird geladen
            </output>
          )}
          {program.status === 'error' && (
            <Alert variant="destructive">
              <AlertDescription>
                Blockeditor konnte nicht geladen werden.
                <Button onClick={retryLoad}>Erneut versuchen</Button>
              </AlertDescription>
            </Alert>
          )}
        </div>
      </BlockControls>
    </div>
  );
}
