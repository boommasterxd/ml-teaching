import { Card, CardTitle } from '@/components/ui/card';
import { Heading, Text } from '@/components/ui/typography';
import { Item, ItemContent, ItemDescription, ItemGroup, ItemTitle } from '@/components/ui/item';
import AnimatedLink from '@/components/AnimatedLink';
import { ArrowRight } from '@/components/icons/arrow-right';
import { Camera } from '@/components/icons/camera';
import DeferredKnnQuiz from '@/components/knn-quiz/DeferredKnnQuiz';
import { EntryReveal } from '@/components/ui/entry-reveal';
import EverydayQuiz from '@/components/quiz/EverydayQuiz';
import { ImagePlus } from '@/components/icons/image-plus';
import { Lightbulb } from '@/components/icons/lightbulb';
import ScrollReveal from '@/components/hero/ScrollReveal';
import { Separator } from '@/components/ui/separator';
import { learningPaths } from '@/lib/learning-paths';
const animatedLinkNavigationIcon = {
  content: <ArrowRight data-icon="inline-end" aria-hidden="true" />,
  position: 'end',
} as const;

const tips = [
  {
    Icon: ImagePlus,
    title: 'Mehr Ansichten',
    text: 'Sammle pro Klasse möglichst 15 bis 20 Bilder. Fotografiere das Objekt von vorn, von oben und von der Seite.',
  },
  {
    Icon: Lightbulb,
    title: 'Andere Hintergründe',
    text: 'Wechsle Licht und Hintergrund. Sonst erkennt dein Modell vielleicht dein Zimmer statt deiner Tasse.',
  },
  {
    Icon: Camera,
    title: 'Neue Bilder testen',
    text: 'Teste mit neuen Bildern. Wird etwas verwechselt? Ergänze Beispiele und trainiere noch einmal.',
  },
];

export function LearningContent() {
  return (
    <>
      <section aria-labelledby="section-tips">
        <div className="landing-section landing-container image-tip-layout">
          <ScrollReveal kind="text">
            <div className="landing-section-heading">
              <Text variant="muted">04 / Bessere Beispiele</Text>
              <Heading id="section-tips">Bessere Trainingsbilder</Heading>
              <Text variant="lead">
                Unterschiedliche Aufnahmen helfen dem Modell, das Objekt statt des Hintergrunds zu
                erkennen.
              </Text>
            </div>
          </ScrollReveal>
          <ItemGroup aria-label="Tipps für Trainingsbilder" className="image-tips">
            {tips.map(({ Icon, title, text }, index) => (
              <ScrollReveal key={title} kind="reading" index={index} asChild>
                <li>
                  <Separator />
                  <Item>
                    <ItemContent className="landing-tip-content">
                      <ItemTitle>
                        <Text variant="lead" className="shrink-0 font-mono tabular-nums">
                          {String(index + 1).padStart(2, '0')}
                        </Text>
                        <Icon className="size-4 shrink-0 text-primary" aria-hidden="true" />
                        <h3>{title}</h3>
                      </ItemTitle>
                      <ItemDescription className="line-clamp-none">{text}</ItemDescription>
                    </ItemContent>
                  </Item>
                </li>
              </ScrollReveal>
            ))}
          </ItemGroup>
        </div>
      </section>
      <section className="image-everyday-quiz" aria-labelledby="section-examples">
        <div className="landing-container landing-section">
          <ScrollReveal kind="text">
            <div className="landing-section-heading">
              <Text variant="muted">05 / Im Alltag</Text>
              <Heading id="section-examples">Wo steckt Bilderkennung drin?</Heading>
              <Text variant="lead">
                Wähle die drei Beispiele aus, bei denen Bilderkennung zum Einsatz kommt.
              </Text>
            </div>
          </ScrollReveal>
          <EverydayQuiz />
        </div>
      </section>
      <section className="landing-container landing-section" aria-labelledby="section-knn-quiz">
        <ScrollReveal kind="text">
          <div className="landing-section-heading">
            <Text variant="muted">06 / KNN ausprobieren</Text>
            <Heading id="section-knn-quiz">Welche Nachbarn zählen?</Heading>
            <Text variant="lead">
              Finde die nächsten Nachbarn der Raute. Entscheide danach, welche Klasse die meisten
              Stimmen bekommt.
            </Text>
          </div>
        </ScrollReveal>
        <EntryReveal kind="surface">
          <DeferredKnnQuiz />
        </EntryReveal>
      </section>
      <ImageTrainingAction />
    </>
  );
}

function ImageTrainingAction() {
  return (
    <section className="landing-container landing-section" aria-labelledby="section-cta">
      <Card rim="ruby" className="landing-cta image-training-cta">
        <EntryReveal kind="text" asChild>
          <CardTitle id="section-cta">Trainiere deine eigenen Klassen.</CardTitle>
        </EntryReveal>
        <EntryReveal kind="text" index={1} className="mobile-action">
          <AnimatedLink
            href={learningPaths.imagePractice}
            size="lg"
            className="mobile-action"
            navigationIcon={animatedLinkNavigationIcon}
          >
            Jetzt ausprobieren
          </AnimatedLink>
        </EntryReveal>
      </Card>
    </section>
  );
}
