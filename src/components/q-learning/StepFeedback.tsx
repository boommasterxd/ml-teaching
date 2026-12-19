import { type Machine, directions } from '@/lib/q-learning-command';
import { type MouseEvent, useCallback, useLayoutEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { FieldSet } from '@/components/ui/field';
import { number } from '@/lib/q-learning-example';

const events = {
  start: 'Start',
  wall: 'Mauer getroffen',
  edge: 'Rand erreicht',
  free: 'Ein Feld weiter',
  goal: 'Schatz gefunden',
};

function insight({ last, update }: Machine['learning']) {
  if (!last || !update) {
    return '';
  }
  if (number(update.value) === number(last.old)) {
    return 'Der angezeigte Q-Wert bleibt gleich.';
  }
  if (update.target !== undefined && last.old === 0 && last.best === 0 && !update.formula) {
    return `Der Roboter übernimmt hier die Hälfte der Punkte. Er bewertet „nach ${directions[last.direction]}“ am Ausgangsfeld jetzt ${update.value > 0 ? 'besser' : 'schlechter'}.`;
  }
  if (update.formula && update.target !== undefined) {
    return `Deine Blöcke ergeben den Zielwert ${number(update.target)}. Der neue Q-Wert liegt genau zwischen ${number(last.old)} und ${number(update.target)}.`;
  }
  if (update.target !== undefined && last.best > 0) {
    return `Am nächsten Feld kennt der Roboter schon eine gute Richtung (Q-Wert ${number(last.best)}). Die Hälfte davon zählt zu den Punkten dieses Schritts dazu.`;
  }
  return update.value > last.old
    ? 'Der Roboter schätzt diesen Weg jetzt besser ein.'
    : 'Der Roboter schätzt diesen Weg jetzt schlechter ein.';
}

type Props = {
  machine: Machine;
  answer?: (higher: boolean) => void;
  correct?: boolean;
};

export default function StepFeedback({ machine, answer, correct }: Props) {
  const { round, learning } = machine;
  const { last, update } = learning;
  const focus = useRef<HTMLDivElement>(null);
  const choose = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      answer?.(event.currentTarget.value === 'higher');
    },
    [answer],
  );
  useLayoutEffect(() => {
    if (answer || correct !== undefined) {
      focus.current?.focus({ preventScroll: true });
    }
  }, [answer, correct]);
  if (!last) {
    return null;
  }
  const points = round.reward > 0 ? '+' + number(round.reward) : number(round.reward);
  const direction = directions[last.direction];
  return (
    <div
      ref={focus}
      tabIndex={-1}
      className="control-focus grid gap-2 rounded-lg border-s-4 border-primary bg-primary/5 p-3 text-sm tabular-nums"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-2 font-semibold">
        <span>
          Nach {direction} · {events[round.outcome]}
        </span>
        <span>
          {points} {Math.abs(round.reward) === 1 ? 'Punkt' : 'Punkte'}
        </span>
      </div>
      {answer && (
        <FieldSet aria-label="Q-Wert vorhersagen" className="gap-2">
          <p>
            Der Q-Wert für „nach {direction}“ war {number(last.old)}. Was passiert jetzt?
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button className="min-h-11" variant="outline" value="higher" onClick={choose}>
              Er steigt
            </Button>
            <Button className="min-h-11" variant="outline" value="lower" onClick={choose}>
              Er sinkt
            </Button>
          </div>
        </FieldSet>
      )}
      {update && (
        <output className="grid gap-1">
          <strong>
            {correct === true && 'Richtig! '}
            {correct === false && 'Anders als vermutet! '}Q-Wert für „nach {direction}“:{' '}
            {number(last.old)} → {number(update.value)}
          </strong>
          <span>{insight(learning)}</span>
        </output>
      )}
      {!answer && !update && (
        <output>
          Bester Q-Wert am neuen Feld: {number(last.best)}. Drücke „Einzelschritt“, um den Q-Wert am
          Ausgangsfeld anzupassen.
        </output>
      )}
    </div>
  );
}
