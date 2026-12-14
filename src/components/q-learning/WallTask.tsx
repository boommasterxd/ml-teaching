import { Heading, Text } from '@/components/ui/typography';
import { useCallback, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { AnimatedFeedback } from '@/components/ui/animated-feedback';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
        className="min-h-11 w-fit md:col-start-2 md:row-start-1 md:self-center"
        variant="outline"
        aria-controls="wall-hint"
        aria-expanded={shown > 0}
        onClick={advance}
      >
        {['Tipp anzeigen', 'Zweiten Tipp anzeigen', 'Tipps ausblenden'][shown]}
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
    <section
      aria-labelledby="wall-task"
      className="grid min-w-0 gap-4 border-s-4 border-primary ps-4 wrap-anywhere sm:ps-5"
    >
      <div className="grid md:grid-cols-[1fr_auto] md:gap-x-5">
        <Heading
          id="wall-task"
          className="grid gap-2 border-0 pb-0 text-2xl leading-tight sm:text-3xl"
        >
          <Badge className="px-3 py-1 text-sm font-semibold tracking-normal">
            Aufgabe 1{progress.completed && ' · Erledigt'}
          </Badge>
          Den Roboter um die Mauer führen
        </Heading>
        <Text className="col-span-full pt-2 text-pretty max-md:pb-3">
          Führe den Roboter mit Blöcken um die Mauer. Probiere zuerst{' '}
          <strong>‚Gehe nach oben‘</strong> mit <strong>Einzelschritt</strong> aus.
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
