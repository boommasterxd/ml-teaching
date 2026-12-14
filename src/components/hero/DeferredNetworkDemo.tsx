'use client';

import { Activity, Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DiagramSurface,
  NetworkInputButtons,
  NetworkLoadAlert,
  StaticNetworkDiagram,
} from '@/components/NeuralNetFrame';
import type { ExampleSignal } from '@/components/network/examples';
import { createRetryableLoader } from '@/lib/create-retryable-loader';
import { prepareExample } from '@/components/network/prepare-example';
import { useInView } from 'motion/react';
import { useNeuralNetAnimation } from '@/hooks/useNeuralNetAnimation';
import { usePageVisible } from '@animate-ui/react/utils/use-page-visible';

const prepareDemo = createRetryableLoader(async () => ({
  default: (await import('@/components/NeuralNetViz')).NetworkDiagram,
}));
const NetworkDiagram = lazy(prepareDemo);

function useMountedRef() {
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  return mounted;
}

function useDemoViewport() {
  const surface = useRef<HTMLDivElement>(null);
  const inView = useInView(surface);
  const pageVisible = usePageVisible();
  return { surface, visible: inView && pageVisible };
}

function useNetworkDemo() {
  const [prepared, setPrepared] = useState(false);
  const [active, setActive] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pendingSignal, setPendingSignal] = useState<'dog' | 'cat' | null>(null);
  const pending = useRef(false);
  const ready = useRef(false);
  const mounted = useMountedRef();
  const { surface, visible } = useDemoViewport();
  const state = useNeuralNetAnimation(visible);
  const { triggerAnimation } = state;

  const prepare = useCallback(
    (signal?: ExampleSignal) => {
      void Promise.all([prepareDemo(), signal ? prepareExample(signal) : Promise.resolve()])
        .then(() => {
          if (mounted.current) {
            setPrepared(true);
          }
        })
        .catch(() => {});
    },
    [mounted, setPrepared],
  );
  const activate = useCallback(
    (signal: 'dog' | 'cat') => {
      if (pending.current || state.animating) {
        return;
      }
      pending.current = true;
      ready.current = false;
      setPendingSignal(signal);
      setFailed(false);
      void Promise.all([prepareDemo(), prepareExample(signal)])
        .then(() => {
          if (!mounted.current) {
            return;
          }
          setPrepared(true);
          ready.current = true;
          if (active) {
            pending.current = false;
            ready.current = false;
            triggerAnimation(signal);
            setPendingSignal(null);
          } else {
            setActive(true);
          }
        })
        .catch(() => {
          if (!mounted.current) {
            return;
          }
          pending.current = false;
          ready.current = false;
          setPendingSignal(null);
          setFailed(true);
        });
    },
    [
      pending,
      state,
      ready,
      setPendingSignal,
      setFailed,
      mounted,
      setPrepared,
      active,
      triggerAnimation,
      setActive,
    ],
  );
  const startPreparedSignal = useCallback(() => {
    if (!pendingSignal || !pending.current || !ready.current) {
      return;
    }
    pending.current = false;
    ready.current = false;
    triggerAnimation(pendingSignal);
    setPendingSignal(null);
  }, [pendingSignal, triggerAnimation]);

  return {
    prepared,
    active,
    failed,
    pendingSignal,
    surface,
    visible,
    state,
    prepare,
    activate,
    startPreparedSignal,
  };
}
export default function DeferredNetworkDemo() {
  const {
    prepared,
    active,
    failed,
    pendingSignal,
    surface,
    visible,
    state,
    prepare,
    activate,
    startPreparedSignal,
  } = useNetworkDemo();
  const diagramSurfaceControls = useMemo(
    () => (
      <NetworkInputButtons
        activeSignal={pendingSignal ?? state.activeSignal}
        busy={Boolean(pendingSignal) || state.animating}
        onTrigger={activate}
        onIntent={prepare}
      />
    ),
    [pendingSignal, state, activate, prepare],
  );
  return (
    <div
      ref={surface}
      className="landing-demo"
      onPointerEnter={useCallback(() => prepare(), [prepare])}
      onFocusCapture={useCallback(() => prepare(), [prepare])}
      onPointerDown={useCallback(() => prepare(), [prepare])}
    >
      <DiagramSurface isPreparing={Boolean(pendingSignal)} controls={diagramSurfaceControls}>
        {!active && (
          <>
            <StaticNetworkDiagram />
            {failed ? (
              <NetworkLoadAlert />
            ) : (
              <p className="network-result text-sm text-muted-foreground" aria-live="polite">
                {pendingSignal ? 'Beispiel wird geladen…' : 'Wähle ein Beispiel.'}
              </p>
            )}
          </>
        )}
        {prepared && (
          <Suspense fallback={null}>
            <Activity mode={active ? 'visible' : 'hidden'}>
              <NetworkDiagram
                {...state}
                visible={visible}
                onReady={startPreparedSignal}
                preparing={Boolean(pendingSignal)}
                failed={failed}
                requestedSignal={pendingSignal ?? undefined}
              />
            </Activity>
          </Suspense>
        )}
      </DiagramSurface>
    </div>
  );
}
