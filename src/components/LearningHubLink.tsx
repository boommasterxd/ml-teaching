import AnimatedLink from './AnimatedLink';
import { ArrowLeft } from './icons/arrow-left';
import { learningPaths } from '@/lib/learning-paths';

const back = ['nav-back'];
const backIcon = {
  content: <ArrowLeft data-icon="inline-start" aria-hidden="true" />,
  position: 'start',
} as const;

export default function LearningHubLink({ className }: { className: string }) {
  return (
    <AnimatedLink
      href={learningPaths.hub}
      transitionTypes={back}
      variant="link"
      className={className}
      navigationIcon={backIcon}
    >
      Zum Lernlabor
    </AnimatedLink>
  );
}
