import { Bubble, BubbleContent } from '@/components/ui/bubble';
import { EntryReveal } from '@/components/ui/entry-reveal';
import type { Round } from '@/lib/q-learning-grid';
import { cn } from '@/lib/utils';

export function TreasureNotice({ round }: { round: Round }) {
  // Replay maps start in an outer column. Keep the opposite end of the board visible.
  const below = round.row === 0;
  return (
    <EntryReveal
      activation
      className={cn(
        'pointer-events-none absolute inset-x-0 flex',
        round.column === 0 ? 'justify-start' : 'justify-end',
        below ? 'top-[calc(20%+0.75rem)]' : 'bottom-[calc(20%+0.75rem)]',
        round.row === 1 && 'bottom-[calc(80%+0.5rem)]',
      )}
    >
      <Bubble
        aria-hidden="true"
        className={cn(
          'drop-shadow-lg after:border-foreground after:bg-foreground',
          below ? 'after:top-0' : 'after:top-full',
          round.column === 0 ? 'after:left-6' : 'after:right-3',
        )}
      >
        <BubbleContent className="border-foreground bg-foreground px-4 py-2 text-center text-base leading-tight font-semibold text-background shadow-none">
          Huch, der Schatz
          <br />
          liegt jetzt woanders!
        </BubbleContent>
      </Bubble>
    </EntryReveal>
  );
}
