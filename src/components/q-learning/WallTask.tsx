import { type State, locked } from './program-run';
import { useCallback, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { AnimatedFeedback } from '@/components/ui/animated-feedback';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/typography';

function Hints({ returning }: { returning: boolean }) {
  const hints = [
    returning
      ? 'Der Schatz liegt jetzt links. Welche Blöcke schicken dich nach rechts?'
      : 'Rechts steht eine Mauer. Welche Richtung ist frei?',
    returning
      ? 'Gehe oben um die Mauer. Tausche rechts gegen links.'
      : 'Gehe oben oder unten um die Mauer. Jeder Umweg kostet Punkte.',
  ];
  const [shown, setShown] = useState(0);
  const advance = useCallback(
    () => setShown((current) => (current + 1) % (hints.length + 1)),
    [hints.length],
  );
  return (
    <>
      <Button
        className="min-h-11 w-fit self-center"
        variant="outline"
        aria-controls="wall-hint"
        aria-expanded={shown > 0}
        onClick={advance}
      >
        {['Tipp', 'Tipp 2', 'Schließen'][shown]}
      </Button>
      <div id="wall-hint" aria-live="polite" aria-atomic="true" className="col-span-full">
        <AnimatePresence initial={false}>
          {hints.slice(0, shown).map((hint, index) => (
            <AnimatedFeedback key={hint} contentClassName="pt-3">
              <Text className="font-medium">
                Tipp {index + 1} · {hint}
              </Text>
            </AnimatedFeedback>
          ))}
        </AnimatePresence>
      </div>
    </>
  );
}

function instruction({ round, progress, phase, otherCompleted }: State) {
  if (progress.completed && otherCompleted) {
    return 'Beide Wege geschafft! Du hast jeden Schritt vorgegeben. In Mission 2 lernt der Roboter, selbst zu entscheiden.';
  }
  if (progress.completed) {
    return 'Schatz gefunden! Was passiert, wenn Start und Schatz die Plätze tauschen? Wähle „Start und Schatz tauschen“ und beobachte deinen Roboter.';
  }
  if (round.outcome === 'goal') {
    return 'Du hast den Roboter selbst zum Schatz gesteuert. Baue den Weg jetzt mit Bewegungsblöcken nach und drücke „Start“.';
  }
  if (round.returning) {
    if (phase === 'end') {
      return 'Dein Programm hat den Schatz verfehlt. Ändere die Richtungen in deinen Blöcken, damit der Roboter den Schatz links erreicht. Drücke erneut „Start“.';
    }
    return 'Start und Schatz haben die Plätze getauscht. Prüfe, welche Blöcke du ändern musst, damit der Roboter den Schatz links erreicht.';
  }
  if (phase === 'end') {
    return 'Der Roboter ist stehen geblieben. Welche Schritte fehlen noch bis zum Schatz? Ergänze oder ändere die Bewegungsblöcke und drücke erneut „Start“.';
  }
  return 'Programmiere den Roboter so, dass er allein um die Mauer zum Schatz fährt. Verbinde dazu Bewegungsblöcke unter „Wenn du startest“ und drücke „Start“.';
}

export default function WallTask({
  state,
  switchMap,
  next,
}: {
  state: State;
  switchMap: () => void;
  next: () => void;
}) {
  const { progress, round, phase, otherCompleted } = state;
  const done = progress.completed && otherCompleted;
  const returning = !!round.returning;
  return (
    <section aria-label="Mission 1" className="grid min-w-0 gap-2 wrap-anywhere">
      <div className="grid grid-cols-[1fr_auto] items-center gap-x-2">
        <Text className="text-pretty text-sm" aria-live="polite">
          <strong>{returning ? 'Aufgabe 2' : 'Aufgabe 1'} · </strong>
          {instruction(state)}
        </Text>
        <Hints key={String(returning)} returning={returning} />
      </div>
      {(progress.completed || returning) && (
        <div className="flex flex-wrap gap-2">
          <Button
            className="min-h-11"
            variant={returning || done ? 'outline' : 'default'}
            disabled={locked(phase)}
            focusableWhenDisabled
            onClick={switchMap}
          >
            {returning ? 'Zurück zur ersten Aufgabe' : 'Start und Schatz tauschen'}
          </Button>
          {done && (
            <Button className="min-h-11" disabled={locked(phase)} onClick={next}>
              Weiter zu Mission 2 · Q-Learning
            </Button>
          )}
        </div>
      )}
      {progress.completed && (
        <div className="grid gap-2" aria-live="polite" aria-atomic="true">
          <ol className="flex flex-wrap gap-x-8 gap-y-2 text-sm tabular-nums">
            {progress.results.map(({ steps, points }, index) => {
              const label = index === progress.results.length - 1 ? 'Letzter' : 'Vorletzter';
              return (
                <li key={label}>
                  <strong>{label} Erfolg</strong>
                  {' · '}
                  {steps} Schritte · {points} {Math.abs(points) === 1 ? 'Punkt' : 'Punkte'}
                </li>
              );
            })}
          </ol>
          {progress.results.length === 2 && (
            <Text>Welcher Weg brauchte weniger Schritte? Wie hat das die Punkte verändert?</Text>
          )}
        </div>
      )}
    </section>
  );
}
