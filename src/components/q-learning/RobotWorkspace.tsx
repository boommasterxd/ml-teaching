'use client';

import { useEffect, useRef, useState } from 'react';
import { useInView } from 'motion/react';
import { createRetryableLoader } from '@/lib/create-retryable-loader';
import { Play, Pause, StepForward, Square, RotateCcw, Blocks, Map as MapIcon } from 'lucide-react';
import BlockControls from './BlockControls';
import LearningTable from './LearningTable';
import WallTask from './WallTask';
import { programIssue } from './program';
import type { Category } from './catalog';
import type { Edit } from './editor';
import QLearningGrid, { RoundResult } from '@/components/QLearningGrid';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Heading } from '@/components/ui/typography';
import { Spinner } from '@/components/ui/spinner';
import { maxMoves, maxCommands, maxRunMs } from '@/lib/q-learning-command';
import { initialRound } from '@/lib/q-learning-grid';
import { createRun, initialState, locked, phases, type Editor } from './program-run';
import './editor.css';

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
    if (!shouldLoad || status !== 'loading') return;
    let active = true;
    async function load() {
      const { mountEditor } = await prepareEditor();
      if (!active || !host.current) return;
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
      if (active) setStatus('error');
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

  return {
    host,
    status,
    snapshot,
    run,
    ...state,
    retry: () => setStatus('loading'),
    edit: (action: Edit) => editor.current?.edit(action),
    category,
    selectTarget: (target: string) => editor.current?.selectTarget(target),
    selectCategory: (key?: Category) => {
      editor.current?.showCategory(key);
      setCategory(key);
    },
  };
}

type Program = Omit<ReturnType<typeof useProgram>, 'host' | 'progress'>;

function RunStatus({ snapshot, phase }: Pick<Program, 'snapshot' | 'phase'>) {
  const commands = snapshot?.commands;
  const issue = snapshot?.pending
    ? snapshot.pending === 'Boolean'
      ? 'Füge eine Bedingung aus „Logik“ oder „Wahrnehmung“ ein.'
      : 'Füge einen Zahlenwert oder eine Rechnung in die freie Stelle ein.'
    : (snapshot?.issue ?? (commands && programIssue(commands)));
  if (commands?.length === 0)
    return (
      <p role="status" className="text-sm font-medium">
        Verbinde mindestens einen Block mit dem Startblock
      </p>
    );
  return (
    <>
      {!commands || issue ? (
        <Alert variant="destructive">
          <AlertDescription>{issue ?? 'Prüfe die verbundenen Blöcke.'}</AlertDescription>
        </Alert>
      ) : phase === 'error' ? (
        <Alert variant="destructive">
          <AlertDescription>
            Fehler beim Ausführen. Prüfe, ob die Richtung und alle Werte gesetzt sind und du nicht
            durch null teilst.
          </AlertDescription>
        </Alert>
      ) : (
        <p role="status" className="flex items-center gap-2 text-sm font-medium">
          <span aria-hidden="true" className="size-2 rounded-full bg-primary" />
          {phases[phase]}
          {phase === 'limit' &&
            ` · Maximal ${maxMoves} Schritte, ${maxCommands} Blöcke oder ${maxRunMs / 1000} Sekunden`}
        </p>
      )}
    </>
  );
}

function RunControls({ run, phase, round, snapshot, learning }: Program) {
  const running = phase === 'running';
  const resume = phase === 'paused' || phase === 'stepped';
  const busy = phase === 'stepping';
  const canStep = phase === 'ready' || resume;
  return (
    <>
      <div
        role="group"
        aria-label="Laufsteuerung"
        className="grid grid-cols-2 gap-2 max-sm:[&_button]:text-[0.8125rem] sm:flex sm:flex-wrap [&_button]:min-h-11 [&_button]:px-2 sm:[&_button]:px-3 [&_button]:aria-disabled:opacity-50"
      >
        <Button
          className="sm:min-w-28"
          disabled={busy}
          focusableWhenDisabled
          onClick={() => (running ? run.pause() : run.execute(resume ? 'resume' : 'start'))}
        >
          {running ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
          {running ? 'Pause' : resume ? 'Fortsetzen' : 'Start'}
        </Button>
        <Button
          variant="outline"
          disabled={!canStep}
          focusableWhenDisabled
          onClick={() => run.execute('step')}
        >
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
        <Button variant="ghost" onClick={() => run.reset(initialRound)}>
          <RotateCcw aria-hidden="true" />
          Neuer Versuch
        </Button>
      </div>
      <RunStatus snapshot={snapshot} phase={phase} />
      {learning.message && (
        <p
          className="rounded-lg bg-muted px-3 py-2 text-sm font-medium tabular-nums"
          aria-live={running ? 'off' : 'polite'}
        >
          {learning.message}
        </p>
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
          <a
            className="control-focus inline-flex min-h-11 items-center text-sm font-medium text-primary underline"
            href="#q-werte"
          >
            Zur Q-Tabelle
          </a>
        </div>
      </div>
    </>
  );
}

export default function RobotWorkspace() {
  const area = useRef<HTMLDivElement>(null);
  const near = useInView(area, { margin: '240px 0px', once: true });
  const [intent, setIntent] = useState(false);
  const { host, progress, ...program } = useProgram(near || intent);
  const prepare = near || intent ? undefined : () => setIntent(true);
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_clamp(22rem,32vw,29rem)] lg:grid-rows-[auto_1fr] lg:gap-x-8">
      <WallTask progress={progress} />
      <section className="flex min-w-0 flex-col gap-4 wrap-anywhere">
        <Heading className="workspace-heading robot-heading">
          <Blocks aria-hidden="true" />
          Dein Programm
        </Heading>
        <div
          ref={area}
          role="group"
          aria-label="Blockeditor"
          tabIndex={program.status === 'loading' ? 0 : -1}
          onFocus={prepare}
          onPointerEnter={prepare}
          onPointerDown={prepare}
          className="control-focus flex flex-1 flex-col gap-4"
        >
          {program.status === 'ready' && <RunControls {...program} />}
          <BlockControls {...program}>
            <div className="robot-canvas relative min-h-[30rem] flex-1 overflow-hidden">
              <div
                inert={locked(program.phase)}
                className="robot-editor absolute inset-0"
                ref={host}
              />
              {program.status === 'loading' && (
                <div
                  role="status"
                  className="absolute inset-0 flex items-center justify-center gap-2 text-sm"
                >
                  <Spinner aria-hidden="true" />
                  Blockeditor wird geladen
                </div>
              )}
              {program.status === 'error' && (
                <Alert variant="destructive">
                  <AlertDescription>
                    Blockeditor konnte nicht geladen werden.
                    <Button
                      onClick={() => {
                        area.current?.focus({ preventScroll: true });
                        program.retry();
                      }}
                    >
                      Erneut versuchen
                    </Button>
                  </AlertDescription>
                </Alert>
              )}
            </div>
          </BlockControls>
        </div>
      </section>
      <div className="grid min-w-0 content-start gap-6 wrap-anywhere lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:border-s lg:ps-8">
        <section id="spielfeld" tabIndex={-1} className="control-focus grid scroll-mt-24 gap-4">
          <Heading className="workspace-heading robot-heading">
            <MapIcon aria-hidden="true" />
            Spielfeld
          </Heading>
          <QLearningGrid
            round={program.round}
            onChange={program.run.reset}
            locked={locked(program.phase)}
            automatic={program.phase === 'running'}
          />
        </section>
        <LearningTable
          machine={program}
          clear={program.run.clear}
          disabled={locked(program.phase)}
        />
      </div>
    </div>
  );
}
