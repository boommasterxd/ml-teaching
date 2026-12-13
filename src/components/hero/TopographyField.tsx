'use client';

import { type FieldPlayback, useTopographyRenderer } from './use-topography-renderer';
import {
  type MouseEvent,
  type PointerEvent,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { cancelFrame, frame, useMotionValue, useSpring } from 'motion/react';
import { motionTokens, useTempoTransition } from '@animate-ui/react/utils/motion';
import Button from '@/components/Button';
import { Effect } from '@animate-ui/react/primitives/effects/effect';
import { GlassImpulses } from './glass-impulses';
import type { GlassShape } from './topography-gl';

export type GlassReveal = 'waiting' | 'fade' | 'ready';

interface PointerPoint {
  clientX: number;
  clientY: number;
}

function useFieldMotion(playback: FieldPlayback) {
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const raised = useMotionValue(0);
  const x = useSpring(pointerX, { stiffness: 120, damping: 20 });
  const y = useSpring(pointerY, { stiffness: 120, damping: 20 });
  const lift = useSpring(raised, { stiffness: 80, damping: 18 });
  const playbackValue = useMotionValue(playback);
  const paused = playback !== 'running';
  const wasPaused = useRef(paused);
  const [ripples] = useState(() => new GlassImpulses());
  const values = useMemo(
    () => ({ x, y, lift, ripples, playback: playbackValue }),
    [x, y, lift, ripples, playbackValue],
  );
  useEffect(() => {
    ripples.setPaused(paused);
    if (paused) {
      for (const value of [x, y, lift]) {
        value.stop();
      }
    } else if (wasPaused.current) {
      x.set(pointerX.get());
      y.set(pointerY.get());
      lift.set(raised.get());
    }
    wasPaused.current = paused;
    playbackValue.set(playback);
  }, [paused, playback, playbackValue, ripples, x, y, lift, pointerX, pointerY, raised]);
  useEffect(() => () => ripples.clear(), [ripples]);
  return { values, pointerX, pointerY, raised };
}

function pointInCanvas(canvas: HTMLCanvasElement, point: PointerPoint, fromKeyboard = false) {
  const rect = canvas.getBoundingClientRect();
  return fromKeyboard
    ? { x: rect.width / 2, y: rect.height / 2 }
    : { x: point.clientX - rect.left, y: point.clientY - rect.top };
}

function useFieldPointer(
  canvas: RefObject<HTMLCanvasElement | null>,
  { pointerX, pointerY, raised }: ReturnType<typeof useFieldMotion>,
  paused: boolean,
) {
  const pending = useRef<PointerPoint | null>(null);
  const measure = useCallback(() => {
    const point = pending.current;
    pending.current = null;
    if (!point || !canvas.current || window.getSelection()?.isCollapsed === false) {
      return;
    }
    const { x, y } = pointInCanvas(canvas.current, point);
    pointerX.set(x);
    pointerY.set(y);
    raised.set(1);
  }, [canvas, pointerX, pointerY, raised]);
  const cancelPending = useCallback(() => {
    pending.current = null;
    cancelFrame(measure);
  }, [measure]);
  useLayoutEffect(() => {
    if (!paused) {
      return cancelPending;
    }
  }, [cancelPending, paused]);

  function move({ clientX, clientY, pointerType }: PointerEvent<HTMLButtonElement>) {
    if (paused || pointerType === 'touch') {
      return;
    }
    const shouldSchedule = pending.current === null;
    pending.current = { clientX, clientY };
    if (shouldSchedule) {
      frame.read(measure);
    }
  }

  function leave() {
    cancelPending();
    raised.set(0);
  }

  return { move, leave };
}

/** Animate UI's Topography pointer hills and bounded waves, with explicit animation disposal. */
export default function TopographyField({
  onUnavailable,
  onRendered,
  paused: userPaused = false,
  inView = true,
  shape = 'ring',
  reveal,
}: {
  onUnavailable: () => void;
  onRendered: (ready: boolean) => void;
  paused?: boolean;
  inView?: boolean;
  shape?: GlassShape;
  reveal?: GlassReveal;
}) {
  const surface = useRef<HTMLDivElement>(null);
  const fade = useTempoTransition(motionTokens.transition.fade);
  const visiblePlayback = userPaused ? 'paused' : 'running';
  const playback = inView ? visiblePlayback : 'offscreen';
  const paused = playback !== 'running';
  const motion = useFieldMotion(playback);
  const { values } = motion;
  const { ripples } = values;
  const canvas = useTopographyRenderer(
    surface,
    values,
    onUnavailable,
    onRendered,
    shape,
    reveal !== undefined,
  );
  const pointer = useFieldPointer(canvas, motion, paused);

  const sendImpulse = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      const element = canvas.current;
      if (!element || paused || window.getSelection()?.isCollapsed === false) {
        return;
      }
      ripples.send(pointInCanvas(element, event, event.detail === 0));
    },
    [canvas, paused, ripples],
  );

  return (
    <div className="hero-field-canvas">
      {reveal === undefined ? (
        <div ref={surface} className="size-full" aria-hidden="true" />
      ) : (
        <Effect
          ref={surface}
          className="size-full"
          aria-hidden="true"
          fade
          initial={false}
          animate={reveal === 'waiting' ? 'hidden' : 'visible'}
          transition={reveal === 'fade' ? fade : motionTokens.transition.instant}
        />
      )}
      <Button
        type="button"
        variant="ghost"
        className="hero-glass-input"
        aria-label="Lichtimpuls im Glas auslösen"
        disabled={paused}
        onPointerMove={pointer.move}
        onPointerLeave={pointer.leave}
        onPointerCancel={pointer.leave}
        onClick={sendImpulse}
      />
    </div>
  );
}
