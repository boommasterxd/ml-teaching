'use client';

import { KNN_RING_RADIUS, KnnPoint as PointGlyph } from '@/components/network/KnnArtwork';
import type { KnnPoint, KnnPosition } from '@/lib/knn';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import {
  motionTokens,
  useShouldReduceMotion,
  useTempoTransition,
} from '@animate-ui/react/utils/motion';
import Button from '@/components/Button';
import { Effect } from '@animate-ui/react/primitives/effects/effect';
import { useCallback } from 'react';
import { useMemo } from 'react';
const effectAnimatepathLength = { pathLength: 1 } as const;
const effectInitial = { pathLength: 0 } as const;

interface PointProps {
  point: KnnPoint;
  distance: number;
  query: KnnPosition;
  selected: boolean;
  disabled: boolean;
  errorAttempt: number;
  onChoose: (id: string) => void;
  onDismiss: () => void;
}
function usePointMotion({ point, query, disabled, errorAttempt }: PointProps) {
  const reduce = useShouldReduceMotion();
  const timing = useTempoTransition(motionTokens.transition.shake);
  const draw = useTempoTransition(motionTokens.transition.fade);
  const { shake } = motionTokens.shift;
  const showError = !disabled && Boolean(errorAttempt);
  const placement = useMemo(
    () => ({
      left: `${point.x}%`,
      top: `${point.y}%`,
      '--knn-point-offset-x': point.x - query.x,
      '--knn-point-offset-y': point.y - query.y,
    }),
    [point, query],
  );
  const effectAnimate = useMemo(
    () => ({
      x: showError && !reduce ? [0, -shake, shake, -shake * 0.66, shake * 0.66, 0] : 0,
    }),
    [showError, reduce, shake],
  );
  return { reduce, timing, draw, showError, placement, effectAnimate };
}
export default function KnnQuizPoint(props: PointProps) {
  const { point, distance, selected, disabled, errorAttempt, onChoose, onDismiss } = props;
  const { reduce, timing, draw, showError, placement, effectAnimate } = usePointMotion(props);
  const buttonOnBlur = useCallback(() => {
    if (errorAttempt) {
      onDismiss();
    }
  }, [errorAttempt, onDismiss]);
  const buttonOnClick = useCallback(() => onChoose(point.id), [onChoose, point]);
  const tooltipTriggerRender = useMemo(
    () => (
      <Button
        variant="ghost"
        size="icon-lg"
        className="knn-point-control size-(--knn-point-size) disabled:opacity-100"
        style={placement}
        disabled={disabled}
        aria-label={`${point.signal === 'dog' ? 'Hund' : 'Katze'}, Punkt ${point.id.replace('point-', '')}, Abstand zur Raute: ${distance.toLocaleString('de-DE', { maximumFractionDigits: 1 })} Einheiten`}
        aria-pressed={selected}
        aria-invalid={showError || undefined}
        onClick={buttonOnClick}
        onBlur={buttonOnBlur}
      >
        <Effect
          asChild
          initial={false}
          animate={effectAnimate}
          transition={timing}
          key={errorAttempt}
        >
          <svg viewBox="-12 -12 24 24" className="size-full" aria-hidden="true">
            <PointGlyph x={0} y={0} signal={point.signal} />
            {selected && (
              <Effect
                asChild
                initial={reduce ? false : effectInitial}
                animate={effectAnimatepathLength}
                transition={draw}
              >
                <circle
                  cx="0"
                  cy="0"
                  r={KNN_RING_RADIUS}
                  fill="none"
                  stroke="var(--primary)"
                  strokeWidth="1"
                />
              </Effect>
            )}
          </svg>
        </Effect>
      </Button>
    ),
    [
      placement,
      disabled,
      point,
      distance,
      selected,
      showError,
      buttonOnClick,
      buttonOnBlur,
      effectAnimate,
      timing,
      errorAttempt,
      reduce,
      draw,
    ],
  );
  return (
    // Feedback survives the browser's delayed focus scroll; only user dismissal clears it.
    <Tooltip
      open={showError}
      onOpenChange={useCallback(
        (open, { reason }) => {
          if (!open && (reason === 'escape-key' || reason === 'outside-press')) {
            onDismiss();
          }
        },
        [onDismiss],
      )}
    >
      <TooltipTrigger closeOnClick={false} render={tooltipTriggerRender} />
      <TooltipContent sideOffset={6} collisionPadding={12}>
        Wähle einen Punkt näher an der Raute.
      </TooltipContent>
    </Tooltip>
  );
}
