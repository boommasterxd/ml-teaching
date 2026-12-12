import AnimatedLink from '@/components/AnimatedLink';
import RobotWorkspace from '@/components/q-learning/RobotWorkspace';
import { ArrowLeft } from '@/components/icons/arrow-left';
import { Lightbulb } from 'lucide-react';
import { EntryReveal } from '@/components/ui/entry-reveal';
import { Heading, Text } from '@/components/ui/typography';
import { learningPaths } from '@/lib/learning-paths';

export const simulationTitle = 'Q-Learning-Simulation';

export default function QLearningSimulationPage() {
  return (
    <div className="landing-container grid grid-cols-1 gap-5 py-6 md:py-10">
      <header className="grid grid-cols-1 justify-items-start gap-2 md:grid-cols-[1fr_auto] md:items-center">
        <AnimatedLink
          href={learningPaths.hub}
          transitionTypes={['nav-back']}
          variant="link"
          className="h-auto min-h-11 px-0 md:col-span-2"
          navigationIcon={{
            content: <ArrowLeft data-icon="inline-start" aria-hidden="true" />,
            position: 'start',
          }}
        >
          Zum Lernlabor
        </AnimatedLink>
        <Heading
          as="h1"
          className="wrap-anywhere text-4xl font-semibold tracking-tight sm:text-5xl"
        >
          {simulationTitle}
        </Heading>
        <EntryReveal kind="reading" asChild>
          <Text variant="lead" className="max-w-[60ch] text-pretty text-base">
            Wähle eine Kategorie und ziehe Blöcke auf die gepunktete Fläche. Wie findet der Roboter
            den besten Weg zum Ziel?
          </Text>
        </EntryReveal>
        <AnimatedLink
          href={learningPaths.qLearning}
          transitionTypes={['nav-back']}
          variant="outline"
          size="lg"
          className="h-auto min-h-11 max-w-full py-2 text-center whitespace-normal md:col-start-2 md:row-start-2"
        >
          Q-Learning verstehen
        </AnimatedLink>
      </header>
      <details className="rounded-2xl border bg-muted/50 px-4 text-sm">
        <summary className="control-focus cursor-pointer py-3 font-medium">
          <Lightbulb className="mx-1 inline size-5 text-primary" aria-hidden="true" /> Ideen zum
          Ausprobieren
        </summary>
        <ul className="grid list-disc gap-2 ps-5 pb-4">
          <li>Findest du zwei Wege zum Ziel? Vergleiche die Punkte.</li>
          <li>Welche Schritte kannst du mit einer Schleife wiederholen?</li>
          <li>Wann lohnt es sich für den Roboter, eine neue Richtung auszuprobieren?</li>
          <li>
            Baue deine eigene Rechnung. Wie ändert sich der Q-Wert bei einer anderen Lernrate?
          </li>
        </ul>
      </details>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.8fr)_minmax(21rem,1fr)]">
        <RobotWorkspace />
      </div>
    </div>
  );
}
