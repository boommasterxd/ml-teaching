import AnimatedLink from '@/components/AnimatedLink';
import CourseWorkspace from '@/components/q-learning/CourseWorkspace';
import { Heading } from '@/components/ui/typography';
import { learningPaths } from '@/lib/learning-paths';

export const simulationTitle = 'Q-Learning-Simulation';
const back = ['nav-back'];

export default function QLearningSimulationPage() {
  return (
    <div className="landing-container py-2 [--page-content-max-width:108rem] [--page-content-padding:clamp(1.25rem,3vw,3rem)]">
      <CourseWorkspace>
        <header className="flex flex-wrap items-center justify-between gap-x-2">
          <Heading as="h1" className="text-lg font-semibold tracking-tight xl:text-xl">
            Schatzsuche
          </Heading>
          <AnimatedLink
            href={learningPaths.qLearning}
            transitionTypes={back}
            variant="link"
            className="min-h-9 px-0"
          >
            Erklärung
          </AnimatedLink>
        </header>
      </CourseWorkspace>
    </div>
  );
}
