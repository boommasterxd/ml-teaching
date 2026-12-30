import { Bot } from '@/components/icons/bot';
import { BrickWall } from '@/components/icons/brick-wall';
import { CircleDot } from '@/components/icons/circle-dot';
import { Gem } from '@/components/icons/gem';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { comparisonReward } from '@/lib/q-learning-grid';

function highlightStyle(tile: string) {
  return tile === 'G'
    ? 'border-warning bg-warning-soft text-warning shadow-lg shadow-warning/25 [&>svg]:size-2/3'
    : 'border-primary ring-2 ring-primary/70';
}

function Landmark({
  tile,
  occupied,
  compact,
  points,
}: {
  tile: string;
  occupied: boolean;
  compact?: boolean;
  points?: number;
}) {
  const Marker = tile === 'S' ? CircleDot : Gem;
  return (
    <>
      {tile === '#' && <BrickWall aria-hidden="true" className="size-4/5" />}
      {points && (
        <span
          className={cn(
            'font-bold tabular-nums',
            compact ? 'text-xs sm:text-sm' : undefined,
            occupied && 'absolute top-0.5 text-[10px] leading-none',
          )}
        >
          +{points}
        </span>
      )}
      {(tile === 'S' || tile === 'G') && (
        <Marker
          aria-hidden="true"
          className={
            occupied ? 'pointer-events-none absolute top-[12%] right-[12%] size-[22%]' : 'size-1/2'
          }
        />
      )}
    </>
  );
}

export default function BoardCell({
  robot,
  tile,
  occupied,
  compact,
  outline,
  trail,
  highlighted,
  children,
}: {
  children?: ReactNode;
  robot?: ReactNode;
  tile: string;
  occupied: boolean;
  compact?: boolean;
  outline?: 'border-foreground/50' | 'border-foreground/35';
  trail?: string;
  highlighted?: boolean;
}) {
  const points = comparisonReward(tile);
  const cornerMarker = tile === 'S' || tile === 'G';
  return (
    <div
      className={cn(
        'relative grid aspect-square place-items-center border bg-background',
        compact ? 'rounded-md' : 'rounded-lg',
        outline ?? 'border-foreground/60',
        tile !== '#' && trail,
        highlighted && highlightStyle(tile),
        tile === '#' && 'bg-foreground text-background',
        cornerMarker &&
          '[&_.board-robot]:size-[54%] [&_.board-robot]:-translate-x-[12%] [&_.board-robot]:translate-y-[12%]',
        cornerMarker && 'has-[[data-dialog-robot]]:text-primary-foreground',
        occupied && !robot && 'border-primary bg-primary text-primary-foreground',
      )}
    >
      {occupied &&
        (robot ?? (
          <Bot
            aria-hidden="true"
            className={cn('board-robot size-3/5', points && 'size-1/2 self-end')}
          />
        ))}
      <Landmark tile={tile} occupied={occupied} compact={compact} points={points} />
      {children}
    </div>
  );
}
