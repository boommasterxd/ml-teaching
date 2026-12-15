'use client';

import './editor.css';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Blocks, Map as MapIcon, Pause, Play, RotateCcw, Square, StepForward } from 'lucide-react';
import { type Editor, createRun, initialState, locked, phases } from './program-run';
import { ExampleControls, LearningTask } from './LearningTask';
import QLearningGrid, { RoundResult } from '@/components/QLearningGrid';
import { displayValue, maxCommands, maxMoves, maxRunMs } from '@/lib/q-learning-command';
import { exampleStart, exampleStep } from '@/lib/q-learning-example';
import { isLargeViewport, subscribeToLargeViewport } from '@/lib/media-queries';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import BlockControls from './BlockControls';
import { Button } from '@/components/ui/button';
import type { Category } from './catalog';
import type { Edit } from './editor';
import { FieldSet } from '@/components/ui/field';
import { Heading } from '@/components/ui/typography';
import LearningTable from './LearningTable';
import { Spinner } from '@/components/ui/spinner';
import WallTask from './WallTask';
import { createRetryableLoader } from '@/lib/create-retryable-loader';
import { initialRound } from '@/lib/q-learning-grid';
import { programIssue } from './program';
import { useInView } from 'motion/react';

const prepareEditor = createRetryableLoader(() => import('./editor'));

function useProgram(shouldLoad: boolean) {
  const host = useRef<HTMLDivElement>(null);
  const editor = useRef<Editor | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [category, setCategory] = useState<Category>();
  const [snapshot, setSnapshot] = useState<ReturnType<Editor['snapshot']>>();
  const [state, setState] = useState(initialState);
  const [run] = useState(() => createRun(setState));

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
          run.edited();
          setSnapshot(editor.current?.snapshot());
        },
        () => setCategory(undefined),
      );
      run.attach(editor.current);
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
  }, [status, shouldLoad, run]);

  useEffect(
    () => () => {
      run.attach(null);
      editor.current?.dispose();
      editor.current = null;
    },
    [run],
  );

  const retry = useCallback(() => setStatus('loading'), []);
  const edit = useCallback((action: Edit) => editor.current?.edit(action), []);
  const selectTarget = useCallback((target: string) => editor.current?.selectTarget(target), []);
  const selectCategory = useCallback((key?: Category) => {
    editor.current?.showCategory(key);
    setCategory(key);
  }, []);
  return {
    host,
    editor,
    status,
    snapshot,
    run,
    ...state,
    retry,
    edit,
    category,
    selectTarget,
    selectCategory,
  };
}

type Program = Omit<ReturnType<typeof useProgram>, 'host' | 'progress'>;

function editorIssue(snapshot: Program['snapshot']) {
  if (snapshot?.pending) {
    return snapshot.pending === 'Boolean'
      ? 'Füge eine Bedingung aus „Logik“ oder „Wahrnehmung“ ein.'
      : 'Füge einen Zahlenwert oder eine Rechnung in die freie Stelle ein.';
  }
  if (!snapshot?.commands) {
    return snapshot?.issue ?? 'Prüfe die verbundenen Blöcke.';
  }
  return snapshot.issue ?? programIssue(snapshot.commands);
}

function RunStatus({ snapshot, phase }: Pick<Program, 'snapshot' | 'phase'>) {
  if (snapshot?.commands?.length === 0) {
    return (
      <output className="block text-sm font-medium">
        Verbinde mindestens einen Block mit dem Startblock
      </output>
    );
  }
  const issue = editorIssue(snapshot);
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
    <output className="flex items-center gap-2 text-sm font-medium">
      <span aria-hidden="true" className="size-2 rounded-full bg-primary" />
      {phases[phase]}
      {phase === 'limit' &&
        ` · Maximal ${maxMoves} Schritte, ${maxCommands} Blöcke oder ${maxRunMs / 1000} Sekunden`}
    </output>
  );
}

function RunControls({ run, phase, round, snapshot, learning }: Program) {
  const running = phase === 'running';
  const resume = phase === 'paused' || phase === 'stepped';
  const busy = phase === 'stepping';
  const canStep = phase === 'ready' || resume;
  const startLabel = resume ? 'Fortsetzen' : 'Start';
  const toggle = useCallback(() => {
    if (running) {
      run.pause();
    } else {
      run.execute(resume ? 'resume' : 'start');
    }
  }, [run, running, resume]);
  const step = useCallback(() => run.execute('step'), [run]);
  const reset = useCallback(() => run.reset(initialRound), [run]);
  return (
    <>
      <FieldSet
        aria-label="Laufsteuerung"
        className="grid min-w-0 grid-cols-2 gap-2 max-sm:[&_button]:text-[0.8125rem] sm:flex sm:flex-row sm:flex-wrap [&_button]:min-h-11 [&_button]:px-2 sm:[&_button]:px-3 [&_button]:aria-disabled:opacity-50"
      >
        <Button className="sm:min-w-28" disabled={busy} focusableWhenDisabled onClick={toggle}>
          {running ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
          {running ? 'Pause' : startLabel}
        </Button>
        <Button variant="outline" disabled={!canStep} focusableWhenDisabled onClick={step}>
          <StepForward aria-hidden="true" />
          Einzelschritt
        </Button>
        <Button
          variant="outline"
          disabled={!running && !resume && !busy}
          focusableWhenDisabled
          onClick={run.stop}
        >
          <Square aria-hidden="true" />
          Stopp
        </Button>
        <Button variant="ghost" onClick={reset}>
          <RotateCcw aria-hidden="true" />
          Neuer Versuch
        </Button>
      </FieldSet>
      <RunStatus snapshot={snapshot} phase={phase} />
      {learning.message && (
        <p
          className="rounded-lg bg-muted px-3 py-2 text-sm font-medium tabular-nums"
          aria-live={running ? 'off' : 'polite'}
        >
          {learning.message}
        </p>
      )}
      {learning.variables && (
        <dl className="flex flex-wrap gap-3">
          {Object.entries(learning.variables).map(([name, value]) => (
            <div key={name} className="flex gap-2">
              <dt>{name}</dt>
              <dd className="font-semibold">{displayValue(value)}</dd>
            </div>
          ))}
        </dl>
      )}
      <div className="grid justify-items-center lg:hidden">
        <RoundResult round={round} compact />
        <div className="flex flex-wrap justify-center gap-x-4">
          <a
            className="control-focus inline-flex min-h-11 items-center text-sm font-medium text-primary underline"
            href="#spielfeld"
          >
            Zum Spielfeld
          </a>
        </div>
      </div>
    </>
  );
}

function useTask(program: Program) {
  const [learn, setLearn] = useState(false);
  const [example, setExample] = useState<typeof exampleStart | ReturnType<typeof exampleStep>>();
  const { run } = program;
  const toggle = useCallback(() => {
    run.reset(initialRound);
    setExample(undefined);
    setLearn((value) => !value);
  }, [run]);
  const switchExample = useCallback(
    () => setExample((current) => (current ? undefined : exampleStart)),
    [],
  );
  const step = useCallback(() => setExample(exampleStep()), []);
  const reset = useCallback(() => setExample(exampleStart), []);
  const desktop = useSyncExternalStore(subscribeToLargeViewport, isLargeViewport, () => false);
  const machine = example ?? program;
  const disabled = locked(program.phase);
  const table = (
    <LearningTable
      key={example ? 'example' : 'program'}
      machine={machine}
      clear={example ? undefined : program.run.clear}
      disabled={disabled}
    />
  );
  return { learn, example, toggle, switchExample, step, reset, desktop, machine, disabled, table };
}

function ProgramCanvas({
  program,
  host,
  hidden,
  retryLoad,
}: {
  program: Program;
  host: React.RefObject<HTMLDivElement | null>;
  hidden: boolean;
  retryLoad: () => void;
}) {
  return (
    <div className={hidden ? 'hidden' : 'flex min-h-0 flex-1 flex-col'}>
      <BlockControls {...program}>
        <div className="robot-canvas relative min-h-[30rem] flex-1 overflow-hidden">
          <div inert={locked(program.phase)} className="robot-editor absolute inset-0" ref={host} />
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

export default function RobotWorkspace() {
  const area = useRef<HTMLFieldSetElement>(null);
  const near = useInView(area, { margin: '240px 0px', once: true });
  const [intent, setIntent] = useState(false);
  const { host, progress, ...program } = useProgram(near || intent);
  const task = useTask(program);
  const request = useCallback(() => setIntent(true), []);
  const prepare = near || intent ? undefined : request;
  const { retry } = program;
  const retryLoad = useCallback(() => {
    area.current?.focus({ preventScroll: true });
    retry();
  }, [retry]);
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_clamp(22rem,32vw,29rem)] lg:grid-rows-[auto_1fr] lg:gap-x-8">
      <div className="grid gap-4">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <Button
            className="min-h-11 justify-self-start"
            variant="outline"
            onClick={task.toggle}
            disabled={task.disabled}
          >
            {task.learn ? 'Zurück zu Aufgabe 1' : 'Zu Aufgabe 2'}
          </Button>
          <a
            className="control-focus inline-flex min-h-11 items-center text-sm font-medium text-primary underline"
            href="#q-werte"
          >
            Zu den Q-Werten
          </a>
        </div>
        {task.learn ? (
          <LearningTask
            example={!!task.example}
            toggle={task.switchExample}
            disabled={task.disabled || program.status !== 'ready'}
          />
        ) : (
          <WallTask progress={progress} />
        )}
      </div>
      <section className="flex min-w-0 flex-col gap-4 wrap-anywhere">
        <Heading className="workspace-heading robot-heading">
          <Blocks aria-hidden="true" />
          {task.example ? 'Beispielprogramm' : 'Dein Programm'}
        </Heading>
        <FieldSet
          ref={area}
          aria-label="Blockeditor"
          tabIndex={program.status === 'loading' ? 0 : -1}
          onFocus={prepare}
          onPointerEnter={prepare}
          onPointerDown={prepare}
          className="control-focus min-w-0 flex-1 gap-4"
        >
          {task.example && program.editor.current && (
            <ExampleControls
              editor={program.editor.current}
              example={task.example}
              step={task.step}
              reset={task.reset}
            />
          )}
          {!task.example && program.status === 'ready' && <RunControls {...program} />}
          {!task.desktop && task.table}
          <ProgramCanvas
            program={program}
            host={host}
            hidden={!!task.example}
            retryLoad={retryLoad}
          />
        </FieldSet>
      </section>
      <div className="grid min-w-0 content-start gap-6 wrap-anywhere lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:border-s lg:ps-8">
        <section id="spielfeld" tabIndex={-1} className="control-focus grid scroll-mt-24 gap-4">
          <Heading className="workspace-heading robot-heading">
            <MapIcon aria-hidden="true" />
            Spielfeld
          </Heading>
          <QLearningGrid
            round={task.machine.round}
            onChange={task.example ? undefined : program.run.reset}
            locked={locked(program.phase)}
            automatic={program.phase === 'running'}
          />
        </section>
        {task.desktop && task.table}
      </div>
    </div>
  );
}
