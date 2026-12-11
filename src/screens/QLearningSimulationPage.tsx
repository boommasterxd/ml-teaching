import AnimatedLink from '@/components/AnimatedLink';
import { ArrowLeft } from '@/components/icons/arrow-left';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Empty, EmptyDescription } from '@/components/ui/empty';
import { EntryReveal } from '@/components/ui/entry-reveal';
import { Heading, Text } from '@/components/ui/typography';
import { learningPaths } from '@/lib/learning-paths';

export const simulationTitle = 'Q-Learning-Simulation';

export default function QLearningSimulationPage() {
  return (
    <div className="learning-hub landing-container grid grid-cols-1 gap-8 md:gap-10">
      <header className="grid grid-cols-1 justify-items-start gap-4">
        <AnimatedLink
          href={learningPaths.hub}
          transitionTypes={['nav-back']}
          variant="link"
          className="h-auto min-h-11 px-0"
          navigationIcon={{
            content: <ArrowLeft data-icon="inline-start" aria-hidden="true" />,
            position: 'start',
          }}
        >
          Zum Lernlabor
        </AnimatedLink>
        <Heading as="h1" className="learning-hub-heading wrap-anywhere">
          {simulationTitle}
        </Heading>
        <EntryReveal kind="reading" asChild>
          <Text variant="lead" className="max-w-[46ch] text-pretty">
            Programmiere den Roboter, bring ihn ans Ziel und finde heraus, wie er aus Punkten lernt.
          </Text>
        </EntryReveal>
        <AnimatedLink
          href={learningPaths.qLearning}
          transitionTypes={['nav-back']}
          variant="outline"
          size="lg"
          className="mobile-action h-auto min-h-11 max-w-full py-2 text-center whitespace-normal"
        >
          Q-Learning verstehen
        </AnimatedLink>
      </header>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-8">
        <Card className="learning-area-card wrap-anywhere lg:col-span-2">
          <CardHeader>
            <CardTitle>Aufgaben</CardTitle>
            <CardDescription>Es gibt noch keine Aufgaben.</CardDescription>
          </CardHeader>
        </Card>
        <Card className="learning-area-card wrap-anywhere lg:col-start-2 lg:row-start-2">
          <CardHeader>
            <CardTitle>Spielfeld</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-1">
            <Empty className="min-h-28 bg-muted/50 p-4 md:p-12 lg:min-h-48">
              <EmptyDescription>Das Spielfeld ist noch nicht verfügbar.</EmptyDescription>
            </Empty>
          </CardContent>
        </Card>
        <Card className="learning-area-card wrap-anywhere lg:col-start-1 lg:row-span-2 lg:row-start-2">
          <CardHeader>
            <CardTitle>Dein Programm</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-1">
            <Empty className="min-h-28 bg-muted/50 p-4 md:p-12">
              <EmptyDescription>Der Editor ist noch nicht verfügbar.</EmptyDescription>
            </Empty>
          </CardContent>
        </Card>
        <Card className="learning-area-card wrap-anywhere lg:col-start-2 lg:row-start-3">
          <CardHeader>
            <CardTitle>Q-Learning-Tabelle</CardTitle>
            <CardDescription>Hier erscheinen später die Q-Werte des Roboters.</CardDescription>
          </CardHeader>
        </Card>
      </div>
    </div>
  );
}
