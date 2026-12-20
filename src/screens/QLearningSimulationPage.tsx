import AnimatedLink from '@/components/AnimatedLink';
import CourseWorkspace from '@/components/q-learning/CourseWorkspace';
import { Heading } from '@/components/ui/typography';
import { Lightbulb } from 'lucide-react';
import RoundReplay from '@/components/q-learning/RoundReplay';
import { learningPaths } from '@/lib/learning-paths';

export const simulationTitle = 'Q-Learning-Simulation';
const back = ['nav-back'];

export default function QLearningSimulationPage() {
  return (
    <div className="landing-container grid grid-cols-1 gap-2 py-2 sm:gap-4 [--page-content-max-width:108rem] [--page-content-padding:clamp(1.25rem,3vw,3rem)]">
      <header className="flex flex-wrap items-center justify-between gap-x-2">
        <Heading as="h1" className="text-lg font-semibold tracking-tight sm:text-3xl">
          {simulationTitle}
        </Heading>
        <AnimatedLink
          href={learningPaths.qLearning}
          transitionTypes={back}
          variant="link"
          className="min-h-11 px-0"
        >
          <span className="sm:hidden">Erklärung</span>
          <span className="max-sm:hidden">Q-Learning verstehen</span>
        </AnimatedLink>
      </header>
      <CourseWorkspace />
      <details className="border-t text-sm">
        <summary className="control-focus cursor-pointer py-3 font-medium">
          Experiment · Wie lernt der Roboter über mehrere Runden?
        </summary>
        <RoundReplay />
      </details>
      <details className="border-t text-sm">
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
    </div>
  );
}
