import AnimatedLink from '@/components/AnimatedLink';
import CourseWorkspace from '@/components/q-learning/CourseWorkspace';
import { Heading } from '@/components/ui/typography';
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
    </div>
  );
}
