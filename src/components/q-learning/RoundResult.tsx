import { type Machine, directions } from '@/lib/q-learning-command';
import { Text } from '@/components/ui/typography';

const feedback = {
  start: 'Startfeld',
  free: 'Freies Feld',
  wall: 'Mauer',
  edge: 'Rand',
  goal: 'Ziel erreicht!',
};

export function RoundResult({ round, compact }: { round: Machine['round']; compact?: boolean }) {
  const { row, column, steps, points, outcome, direction, reward } = round;
  const lastMove = direction ? `Nach ${directions[direction]}` : 'Keine Richtung';
  const score = `${reward > 0 ? '+' : ''}${String(reward).replace('-', '−')} ${Math.abs(reward) === 1 ? 'Punkt' : 'Punkte'}`;

  const position = `Z${row + 1} · S${column + 1}`;
  const total = String(points).replace('-', '−');
  if (compact) {
    return (
      <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-center tabular-nums">
        <Text variant="small">
          {position} · {lastMove} · {score}
        </Text>
        <Text variant="small">
          {steps} {steps === 1 ? 'Schritt' : 'Schritte'} · Gesamt: {total}{' '}
          {Math.abs(points) === 1 ? 'Punkt' : 'Punkte'}
        </Text>
      </div>
    );
  }
  return (
    <div className="grid gap-2 px-3 pt-4 text-center tabular-nums">
      <dl className="grid grid-cols-3 divide-x divide-border/60 text-xs text-muted-foreground [&_dd]:mt-1 [&_dd]:text-base [&_dd]:font-semibold [&_dd]:text-foreground">
        <div>
          <dt>Position</dt>
          <dd>
            <span aria-hidden="true">{position}</span>
            <span className="sr-only">
              Zeile {row + 1}, Spalte {column + 1}
            </span>
          </dd>
        </div>
        <div>
          <dt>Schritte</dt>
          <dd>{steps}</dd>
        </div>
        <div>
          <dt>Punkte</dt>
          <dd>{total}</dd>
        </div>
      </dl>
      <p className="min-h-5 text-sm text-muted-foreground">
        {feedback[outcome]}
        {direction && ` · ${lastMove} · ${score}`}
      </p>
    </div>
  );
}
