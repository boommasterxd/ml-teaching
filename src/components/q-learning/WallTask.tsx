import { useCallback, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { AnimatedFeedback } from '@/components/ui/animated-feedback';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/typography';
import type { WallProgress } from './program-run';

const hints = [
  'Direkt rechts ist eine Mauer. Welche Richtung ist frei?',
  'Geh über die oberste oder die unterste Zeile um die Mauer.',
];

function Hints() {
  const [shown, setShown] = useState(0);
  const advance = useCallback(() => setShown((current) => (current + 1) % (hints.length + 1)), []);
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

export default function WallTask({ progress }: { progress: WallProgress }) {
  return (
    <section aria-label="Aufgabe 1" className="grid min-w-0 gap-2 wrap-anywhere">
      <div className="grid items-center gap-x-2 grid-cols-[1fr_auto]">
        <Text className="text-pretty text-sm">
          {progress.completed ? (
            <strong>Ziel erreicht! Probiere einen anderen Weg.</strong>
          ) : (
            <>
              Teste mit <strong>Einzelschritt</strong> den Weg zum Ziel.
            </>
          )}
        </Text>
        <Hints />
      </div>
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
