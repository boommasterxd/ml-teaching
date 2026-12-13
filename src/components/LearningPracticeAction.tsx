import { comingSoonLabel, type learningAreas } from '@/content/learning-areas';
import AnimatedLink from '@/components/AnimatedLink';
import { ArrowRight } from '@/components/icons/arrow-right';
import Button from '@/components/Button';
const animatedLinkNavigationIcon = {
  content: <ArrowRight data-icon="inline-end" aria-hidden="true" />,
  position: 'end',
} as const;

const actionClass = 'mobile-action h-auto min-h-11 max-w-full justify-self-start whitespace-normal';

export default function LearningPracticeAction({
  area,
  id,
}: {
  area: (typeof learningAreas)[number];
  id?: string;
}) {
  if (area.comingSoon) {
    return (
      <Button
        id={id}
        disabled
        lang="en"
        variant="secondary"
        size="lg"
        className={`${actionClass} learning-action-pending`}
      >
        {comingSoonLabel}
      </Button>
    );
  }
  return (
    <AnimatedLink
      id={id}
      href={area.href}
      size="lg"
      className={actionClass}
      navigationIcon={animatedLinkNavigationIcon}
    >
      {area.action}
    </AnimatedLink>
  );
}
