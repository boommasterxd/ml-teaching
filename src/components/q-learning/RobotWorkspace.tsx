'use client';

import { useEffect, useRef, useState } from 'react';
import { useInView } from 'motion/react';
import { createRetryableLoader } from '@/lib/create-retryable-loader';
import { StepForward, Trash2 } from 'lucide-react';
import QLearningGrid from '@/components/QLearningGrid';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Spinner } from '@/components/ui/spinner';
import {
  directions,
  isDirection,
  type StepRequest,
  type StepResult,
} from '@/lib/q-learning-command';
import { initialRound, type Direction } from '@/lib/q-learning-grid';
import type { mountEditor } from './editor';
import './editor.css';

type Editor = ReturnType<typeof mountEditor>;
const prepareEditor = createRetryableLoader(() => import('./editor'));

function startStep(request: StepRequest, finish: (result: StepResult | null) => void) {
  const task = new Worker(new URL('./step.worker.ts', import.meta.url));
  const timeout = window.setTimeout(() => finish(null), 10000);
  function stop() {
    window.clearTimeout(timeout);
    task.onmessage = task.onerror = task.onmessageerror = null;
    task.terminate();
  }
  task.onerror = task.onmessageerror = () => finish(null);
  task.onmessage = ({ data }: MessageEvent<StepResult | null>) => {
    finish(data?.runId === request.runId && data.blockId === request.blockId ? data : null);
  };
  try {
    task.postMessage(request);
    return stop;
  } catch (error) {
    stop();
    throw error;
  }
}

function useProgram(shouldLoad: boolean) {
  const host = useRef<HTMLDivElement>(null);
  const editor = useRef<Editor | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [direction, setDirection] = useState<Direction | undefined>();
  const [error, setError] = useState('');
  const [round, setRound] = useState(initialRound);
  const [running, setRunning] = useState(false);
  const pending = useRef<ReturnType<typeof startStep> | null>(null);
  const run = useRef(0);

  function cancel() {
    pending.current?.();
    pending.current = null;
    setRunning(false);
    setError('');
    editor.current?.highlight(null);
  }

  useEffect(() => {
    if (!shouldLoad || status !== 'loading') return;
    let active = true;
    async function load() {
      const { mountEditor } = await prepareEditor();
      if (!active || !host.current) return;
      editor.current = mountEditor(host.current, () => {
        cancel();
        setDirection(editor.current?.read()?.direction);
      });
      setDirection(editor.current.read()?.direction);
      setStatus('ready');
    }
    void load().catch(() => {
      if (active) setStatus('error');
    });
    return () => {
      active = false;
    };
  }, [status, shouldLoad]);

  useEffect(
    () => () => {
      pending.current?.();
      pending.current = null;
      editor.current?.dispose();
      editor.current = null;
    },
    [],
  );

  function step() {
    const current = editor.current;
    if (!current || pending.current) return;
    const command = current.read();
    if (!command) {
      current.highlight(current.startId);
      setError('Füge unter „Wenn du startest“ einen Block „Gehe nach“ ein.');
      return;
    }
    cancel();
    const request: StepRequest = { ...command, round, runId: ++run.current };
    setRunning(true);
    try {
      pending.current = startStep(request, (result) => {
        cancel();
        if (!result) {
          setError('Der Einzelschritt ist fehlgeschlagen.');
          return;
        }
        current.highlight(result.blockId);
        setRound(result.round);
      });
    } catch {
      cancel();
      setError('Der Einzelschritt ist fehlgeschlagen.');
    }
  }

  return {
    host,
    status,
    direction,
    running,
    error,
    round,
    step,
    retry: () => setStatus('loading'),
    edit: (value: Direction | null) => editor.current?.edit(value),
    changeRound: (value: typeof initialRound) => {
      cancel();
      setRound(value);
    },
  };
}

function BlockControls({
  direction,
  edit,
}: Pick<ReturnType<typeof useProgram>, 'direction' | 'edit'>) {
  return (
    <div
      role="group"
      aria-label="Richtungsblock bearbeiten"
      className="flex flex-wrap items-center gap-2"
    >
      <span className="text-sm font-medium">{direction ? 'Gehe nach' : 'Block hinzufügen'}</span>
      {Object.entries(directions).map(([value, label]) => (
        <Button
          key={value}
          variant="outline"
          className="h-11 px-3 aria-pressed:border-primary aria-pressed:font-bold"
          aria-pressed={direction === value}
          onClick={() => {
            if (isDirection(value)) edit(value);
          }}
        >
          {label}
        </Button>
      ))}
      <Button
        variant="ghost"
        size="icon-lg"
        className="size-11"
        aria-label="Richtungsblock entfernen"
        onClick={() => edit(null)}
      >
        <Trash2 aria-hidden="true" />
      </Button>
    </div>
  );
}

export default function RobotWorkspace() {
  const area = useRef<HTMLDivElement>(null);
  const near = useInView(area, { margin: '240px 0px', once: true });
  const [intent, setIntent] = useState(false);
  const { host, ...program } = useProgram(near || intent);
  const prepare = near || intent ? undefined : () => setIntent(true);
  return (
    <>
      <Card className="learning-area-card wrap-anywhere lg:col-start-2 lg:row-start-2">
        <CardHeader>
          <CardTitle>Spielfeld</CardTitle>
        </CardHeader>
        <CardContent>
          <QLearningGrid round={program.round} onChange={program.changeRound} />
        </CardContent>
      </Card>
      <Card className="learning-area-card wrap-anywhere lg:col-start-1 lg:row-span-2 lg:row-start-2">
        <CardHeader>
          <CardTitle>Dein Programm</CardTitle>
        </CardHeader>
        <CardContent
          ref={area}
          role="group"
          aria-label="Blockeditor"
          tabIndex={program.status === 'loading' ? 0 : -1}
          onFocus={prepare}
          onPointerEnter={prepare}
          onPointerDown={prepare}
          className="control-focus flex flex-1 flex-col gap-4"
        >
          {program.status === 'ready' && (
            <>
              <BlockControls direction={program.direction} edit={program.edit} />
              {program.error && (
                <Alert variant="destructive">
                  <AlertDescription>{program.error}</AlertDescription>
                </Alert>
              )}
              <Button
                className="min-h-11 self-start"
                disabled={program.running || program.round.outcome === 'goal'}
                focusableWhenDisabled
                onClick={program.step}
              >
                {program.running ? <Spinner /> : <StepForward aria-hidden="true" />}Einzelschritt
              </Button>
            </>
          )}
          <div className="relative min-h-64 flex-1 overflow-hidden rounded-xl border bg-muted/50">
            <div className="robot-editor absolute inset-0" ref={host} />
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
        </CardContent>
      </Card>
    </>
  );
}
