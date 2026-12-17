'use client';

import './editor.css';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Blocks, Map as MapIcon, Pause, Play, RotateCcw, Square, StepForward } from 'lucide-react';
import { type Editor, createRun, initialState, locked, phases } from './program-run';
import { ExampleControls, LearningTask } from './LearningTask';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import QLearningGrid, { RoundResult } from '@/components/QLearningGrid';
import { createTraining, initialTraining } from './training-run';
import { displayValue, maxCommands, maxMoves, maxRunMs } from '@/lib/q-learning-command';
import { isLargeViewport, subscribeToLargeViewport } from '@/lib/media-queries';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import BlockControls from './BlockControls';
import { Button } from '@/components/ui/button';
import type { Category } from './catalog';
import ComparisonTask from './ComparisonTask';
import type { Draft } from './example-blocks';
import type { Edit } from './editor';
import { FieldSet } from '@/components/ui/field';
import { Heading } from '@/components/ui/typography';
import LearningTable from './LearningTable';
import { Spinner } from '@/components/ui/spinner';
import TrainingControls from './TrainingControls';
import WallTask from './WallTask';
import { createRetryableLoader } from '@/lib/create-retryable-loader';
import { exampleStart } from '@/lib/q-learning-example';
import { initialRound } from '@/lib/q-learning-grid';
import { programIssue } from './program';
import { useInView } from 'motion/react';

const prepareEditor = createRetryableLoader(() => import('./editor'));

type Run = ReturnType<typeof createRun>;
function useEditor(shouldLoad: boolean, run?: Run) {
  const host = useRef<HTMLDivElement>(null);
  const editor = useRef<Editor | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [category, setCategory] = useState<Category>();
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
          setSnapshot(editor.current?.snapshot());
        },
        () => setCategory(undefined),
        !run,
      );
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
  }, [status, shouldLoad, run]);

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
  const selectCategory = useCallback((key?: Category) => {
    editor.current?.showCategory(key);
    setCategory(key);
  }, []);
  return {
    host,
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

type TrainingDraft = Draft & { expression: NonNullable<Draft['expression']> };
type Controls = ReturnType<typeof useEditor>;
type Program = Controls & typeof initialState & { run: Run };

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
        disabled={!snapshot}
        className="grid min-w-0 grid-cols-2 disabled:invisible gap-2 max-sm:[&_button]:text-[0.8125rem] sm:flex sm:flex-row sm:flex-wrap [&_button]:min-h-11 [&_button]:px-2 sm:[&_button]:px-3 [&_button]:aria-disabled:opacity-50"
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
      {snapshot ? (
        <RunStatus snapshot={snapshot} phase={phase} />
      ) : (
        <div aria-hidden="true" className="h-5" />
      )}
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

function useTask(program: typeof initialState & { run: Run }, request: () => void) {
  const [draft, setDraft] = useState<TrainingDraft>();
  const [training, setTraining] = useState(initialTraining);
  const [trainer] = useState(() => createTraining(setTraining));
  useEffect(() => trainer.dispose, [trainer]);
  const [selected, select] = useState('wall');
  const learn = selected === 'loop';
  const comparing = selected === 'compare';
  const picker = useRef<HTMLSelectElement>(null);
  const compare = useCallback(() => {
    select('compare');
    picker.current?.focus();
    picker.current?.scrollIntoView({ block: 'center' });
  }, []);
  const [example, setExample] = useState(exampleStart);
  const [answer, choose] = useState('');

  const restart = useCallback(() => {
    trainer.reset();
    setDraft(undefined);
    setExample(exampleStart);
  }, [trainer]);
  const { run, phase } = program;
  const toggle = useCallback(
    (event: React.ChangeEvent<HTMLSelectElement>) => {
      if (locked(phase) || phase === 'stepped') {
        run.stop();
      }
      if (training.phase === 'running' || training.phase === 'stepping') {
        trainer.pause();
      }
      request();
      select(event.target.value);
    },
    [run, phase, request, training.phase, trainer],
  );
  const desktop = useSyncExternalStore(subscribeToLargeViewport, isLargeViewport, () => false);
  const lessonKey = draft ? 'training' : 'example';
  const lesson = draft ? training : example;
  const machine = learn ? lesson : program;
  const disabled = locked(program.phase);
  const table = (
    <LearningTable
      key={learn ? lessonKey : 'program'}
      machine={machine}
      clear={learn ? undefined : program.run.clear}
      disabled={disabled}
    />
  );
  return {
    learn,
    comparing,
    selected,
    compare,
    picker,
    draft,
    setDraft,
    training,
    trainer,
    restart,
    example,
    toggle,
    answer,
    choose,
    setExample,
    desktop,
    machine,
    table,
  };
}

function ProgramCanvas({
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
      <p className="mb-3 text-sm text-muted-foreground">
        Wähle eine Kategorie und ziehe Blöcke auf die gepunktete Fläche.
      </p>
      <BlockControls {...program} phase={phase}>
        <div className="robot-canvas relative min-h-[30rem] flex-1 overflow-hidden">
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

function useWorkspace() {
  const area = useRef<HTMLFieldSetElement>(null);
  const near = useInView(area, { amount: 0.15, once: true });
  const [intent, setIntent] = useState(false);
  const [state, setState] = useState(initialState);
  const [run] = useState(() => createRun(setState));
  const request = useCallback(() => setIntent(true), []);
  const task = useTask({ ...state, run }, request);
  const wall = useEditor(task.selected === 'wall' && (near || intent), run);
  const loop = useEditor(task.learn);
  const current = task.learn ? loop : wall;

  const prepare = near || intent ? undefined : request;
  const { retry } = current;
  const retryLoad = useCallback(() => {
    area.current?.focus({ preventScroll: true });
    retry();
  }, [retry]);
  return { area, state, run, task, wall, loop, current, prepare, retryLoad };
}

function LessonControls({
  task,
  loop,
  area,
}: Pick<ReturnType<typeof useWorkspace>, 'task' | 'loop' | 'area'>) {
  const { setDraft, restart } = task;
  const returnToExample = useCallback(() => {
    restart();
    area.current?.focus();
  }, [area, restart]);
  const train = useCallback(() => {
    const editor = loop.editor.current;
    editor?.sync();
    const draft = editor?.snapshot().draft;
    if (draft?.expression) {
      setDraft({ ...draft, expression: draft.expression });
    }
  }, [loop.editor, setDraft]);
  return (
    <>
      {loop.snapshot?.draft && loop.editor.current && (
        <div className={task.learn && !task.draft ? 'grid min-w-0 gap-4' : 'hidden'}>
          <ExampleControls
            editor={loop.editor.current}
            draft={loop.snapshot.draft}
            edit={loop.edit}
            machine={task.example}
            setMachine={task.setExample}
            train={train}
            compare={task.compare}
            answered={!!task.answer}
          />
        </div>
      )}
      {task.learn && task.draft?.expression && loop.editor.current && (
        <TrainingControls
          editor={loop.editor.current}
          draft={task.draft}
          state={task.training}
          run={task.trainer}
          restart={returnToExample}
        />
      )}
    </>
  );
}

export default function RobotWorkspace() {
  const { area, state, run, task, wall, loop, current, prepare, retryLoad } = useWorkspace();
  const title = task.draft ? 'Training ab 0' : 'Beispiel mit vorbereiteten Werten';
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_clamp(22rem,32vw,29rem)] lg:grid-rows-[auto_1fr] lg:gap-x-8">
      <div className="grid gap-4">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <NativeSelect
            aria-label="Aufgabe auswählen"
            onFocus={prepare}
            onPointerDown={prepare}
            onPointerEnter={prepare}
            className="w-full sm:max-w-sm"
            ref={task.picker}
            value={task.selected}
            onChange={task.toggle}
          >
            <NativeSelectOption value="wall">
              1 · Den Roboter um die Mauer führen
            </NativeSelectOption>
            <NativeSelectOption value="loop">2 · Die Lernschleife bauen</NativeSelectOption>
            <NativeSelectOption value="compare">3 · Strategien vergleichen</NativeSelectOption>
          </NativeSelect>
          {!task.comparing && (
            <a
              className="control-focus inline-flex min-h-11 items-center text-sm font-medium text-primary underline"
              href="#q-werte"
            >
              Zu den Q-Werten
            </a>
          )}
        </div>
        {task.learn && !task.draft && <LearningTask answer={task.answer} choose={task.choose} />}
        <div hidden={task.selected !== 'wall'}>
          <WallTask progress={state.progress} />
        </div>
      </div>
      <ComparisonTask active={task.comparing} />
      <section hidden={task.comparing} className="flex min-w-0 flex-col gap-4 wrap-anywhere">
        <Heading className="workspace-heading robot-heading">
          <Blocks aria-hidden="true" />
          {task.learn ? title : 'Dein Programm'}
        </Heading>
        <FieldSet
          ref={area}
          aria-label="Blockeditor"
          tabIndex={current.status === 'loading' ? 0 : -1}
          onFocus={prepare}
          onPointerEnter={prepare}
          onPointerDown={prepare}
          className="control-focus min-w-0 flex-1 gap-4"
        >
          <LessonControls area={area} task={task} loop={loop} />
          {!task.learn && <RunControls {...wall} {...state} run={run} />}
          {!task.desktop && <div className="lg:hidden">{task.table}</div>}
          <ProgramCanvas
            program={wall}
            phase={state.phase}
            hidden={task.learn}
            retryLoad={retryLoad}
          />
          {(task.learn || loop.status === 'ready') && (
            <ProgramCanvas
              program={loop}
              hidden={!task.learn || !!task.draft}
              retryLoad={retryLoad}
            />
          )}
        </FieldSet>
      </section>
      <div
        hidden={task.comparing}
        className="grid min-w-0 content-start gap-6 wrap-anywhere lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:border-s lg:ps-8"
      >
        <section id="spielfeld" tabIndex={-1} className="control-focus grid scroll-mt-24 gap-4">
          <Heading className="workspace-heading robot-heading">
            <MapIcon aria-hidden="true" />
            Spielfeld
          </Heading>
          <QLearningGrid
            round={task.machine.round}
            onChange={task.learn ? undefined : run.reset}
            locked={locked(state.phase)}
            automatic={state.phase === 'running' || task.training.phase === 'running'}
          />
        </section>
        {task.desktop && task.table}
      </div>
    </div>
  );
}
