import { Heading, Text } from '@/components/ui/typography';
import { comingSoonLabel, rewardPracticeComingSoon } from '@/content/learning-areas';
import AnimatedLink from '@/components/AnimatedLink';
import { ArrowLeft } from '@/components/icons/arrow-left';
import { Card } from '@/components/ui/card';
import { EntryReveal } from '@/components/ui/entry-reveal';
import RewardExperiment from '@/components/home/RewardExperiment';
import { learningPaths } from '@/lib/learning-paths';
const animatedLinkNavigationIcon = {
  content: <ArrowLeft data-icon="inline-start" aria-hidden="true" />,
  position: 'start',
} as const;
const animatedLinkTransitionTypes = ['nav-back'];

export default function RewardPracticePage() {
  return (
    <div className="learning-hub landing-container reward-practice">
      <div className="reward-practice-intro">
        <AnimatedLink
          href={learningPaths.hub}
          transitionTypes={animatedLinkTransitionTypes}
          variant="link"
          className="h-auto min-h-11 px-0"
          navigationIcon={animatedLinkNavigationIcon}
        >
          Zum Lernlabor
        </AnimatedLink>
        <div className="space-y-4">
          <Heading as="h1" className="reward-practice-title">
            {rewardPracticeComingSoon ? 'Lernen durch Belohnung' : 'Belohnungen ausprobieren'}
          </Heading>
          <EntryReveal kind="reading" asChild>
            {rewardPracticeComingSoon ? (
              <Text lang="en">{comingSoonLabel}</Text>
            ) : (
              <Text>
                Wähle ein Ziel und vergleiche die Beispielwege der Figur zum Stern und zum Schatz.
              </Text>
            )}
          </EntryReveal>
        </div>
      </div>
      {!rewardPracticeComingSoon && (
        <EntryReveal asChild>
          <Card className="w-full max-w-[38rem] p-[clamp(1rem,3vw,2rem)]">
            <RewardExperiment />
          </Card>
        </EntryReveal>
      )}
    </div>
  );
}
