import AnimatedLink from '@/components/AnimatedLink';
import { ArrowLeft } from '@/components/icons/arrow-left';
import { LearningChapterIntro } from '@/components/LearningChapter';
import { comingSoonLabel } from '@/content/learning-areas';
import { learningPaths } from '@/lib/learning-paths';
const animatedLinkNavigationIcon = {
  content: <ArrowLeft data-icon="inline-start" aria-hidden="true" />,
  position: 'start',
} as const;
const animatedLinkTransitionTypes = ['nav-back'];

export default function QLearningPage() {
  return (
    <div className="learning-hub landing-container">
      <LearningChapterIntro title="Q-Learning verstehen">
        <span lang="en">{comingSoonLabel}</span>
      </LearningChapterIntro>
      <AnimatedLink
        href={learningPaths.hub}
        transitionTypes={animatedLinkTransitionTypes}
        variant="link"
        className="h-auto min-h-11 px-0"
        navigationIcon={animatedLinkNavigationIcon}
      >
        Zum Lernlabor
      </AnimatedLink>
    </div>
  );
}
