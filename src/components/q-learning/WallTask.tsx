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
      ? 'Der Weg führt wieder um die Mauer herum, nur spiegelverkehrt.'
      : 'Umgehe die Mauer auf dem kürzesten Weg. Jeder zusätzliche Schritt kostet Punkte.',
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
  if (progress.completed && round.returning && phase === 'goal') {
    if (!otherCompleted) {
      return 'Rückweg geschafft! In Übung 3 lernt der Roboter aus Punkten.';
    }
    return 'Beide Wege geschafft! Du hast jeden Schritt vorgegeben. In Übung 3 lernt der Roboter, selbst zu entscheiden.';
  }
  if (progress.completed && phase === 'goal') {
    return 'Schatz gefunden! Was passiert, wenn Start und Schatz die Plätze tauschen? Wähle „Nächste Übung“ und beobachte deinen Roboter.';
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
  const { progress, round, phase } = state;
  const returning = !!round.returning;
  const advance = useCallback(() => {
    document.getElementById('mission')?.focus();
    switchMap();
  }, [switchMap]);
  return (
    <section
      aria-label={returning ? 'Übung 2' : 'Übung 1'}
      className="grid min-w-0 gap-2 wrap-anywhere"
    >
      <div className="grid grid-cols-[1fr_auto] items-center gap-x-4 sm:gap-x-6">
        <Text className="text-pretty text-sm" aria-live="polite">
          {instruction(state)}
        </Text>
        <Hints key={String(returning)} returning={returning} />
      </div>
      {progress.completed && (
        <Button
          className="min-h-11 justify-self-start"
          disabled={locked(phase)}
          focusableWhenDisabled
          onClick={returning ? next : advance}
        >
          Nächste Übung
        </Button>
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
