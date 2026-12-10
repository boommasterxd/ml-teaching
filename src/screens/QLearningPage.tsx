import AnimatedLink from '@/components/AnimatedLink';
import RobotHeroScene from '@/components/hero/RobotHeroScene';
import ScrollReveal from '@/components/hero/ScrollReveal';
import { robotPosterImages } from '@/components/hero/poster-assets';
import { ArrowLeft } from '@/components/icons/arrow-left';
import { ArrowRight } from '@/components/icons/arrow-right';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Heading, Text } from '@/components/ui/typography';
import { learningPaths } from '@/lib/learning-paths';

function RoboHero() {
  return (
    <section className="hero-section" aria-labelledby="reward-learning-title">
      <RobotHeroScene sources={robotPosterImages}>
        <div className="hero-copy">
          <Heading as="h1" variant="hero" id="reward-learning-title">
            Lernen durch <span className="hero-accent">Belohnung</span>
          </Heading>
          <Text variant="lead" className="hero-description">
            Wie findet eine KI durch Ausprobieren heraus, welche Entscheidung sie ihrem Ziel
            näherbringt?
          </Text>
          <div className="hero-actions">
            <Button size="lg" render={<a href="#roboter-entscheidung" />}>
              Zum Roboterbeispiel
              <ArrowRight data-icon="inline-end" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </RobotHeroScene>
    </section>
  );
}

function ReinforcementLearningIntro() {
  return (
    <section className="home-chapter landing-container" aria-labelledby="reinforcement-learning">
      <ScrollReveal kind="reading" asChild className="home-introduction-grid">
        <div>
          <Heading id="reinforcement-learning" className="home-chapter-title">
            Was ist Reinforcement Learning?
          </Heading>
          <Text>
            Reinforcement Learning, auf Deutsch „verstärkendes Lernen“, ist eine Methode des
            maschinellen Lernens. Ein System probiert Handlungen aus und bekommt dafür eine
            Rückmeldung in Form einer Belohnung. Daraus lernt es, welche Entscheidungen sich auf
            Dauer lohnen.
          </Text>
          <Text>
            Das hilft bei KI-Aufgaben, bei denen Menschen ein Ziel vorgeben können, aber nicht für
            jede Situation den besten nächsten Schritt kennen.
          </Text>
          <Text>
            Wie das funktioniert, zeigt ein einfaches Beispiel: Ein Roboter soll auf einem Spielfeld
            ans Ziel kommen. Für seine Schritte bekommt er Punkte. Daran lässt sich zeigen, warum
            sich manchmal ein Umweg lohnt.
          </Text>
        </div>
      </ScrollReveal>
    </section>
  );
}

const decisions = [
  {
    title: 'Gegen die Mauer laufen',
    description:
      'Der Roboter versucht, nach rechts zu gehen. Die Mauer blockiert den Schritt. Er bleibt auf seinem Feld und bekommt Minuspunkte.',
  },
  {
    title: 'Einen Umweg nehmen',
    description:
      'Der Roboter geht zuerst nach oben auf ein freies Feld. Von dort kommt er um die Mauer herum. Am Ziel bekommt er Pluspunkte.',
  },
];

function ExampleCards({
  examples,
}: {
  examples: readonly { title: string; description: string }[];
}) {
  return (
    <div className="home-experiments-grid md:grid-cols-2">
      {examples.map(({ title, description }, index) => (
        <ScrollReveal key={title} kind="surface" index={index}>
          <Card className="learning-area-card h-full">
            <CardHeader>
              <CardTitle as="h3">{title}</CardTitle>
            </CardHeader>
            <CardContent>
              <Text>{description}</Text>
            </CardContent>
          </Card>
        </ScrollReveal>
      ))}
    </div>
  );
}

function RoboDecision() {
  return (
    <section
      id="roboter-entscheidung"
      className="landing-section landing-container scroll-mt-20"
      aria-labelledby="reward-learning-decision"
      tabIndex={-1}
    >
      <ScrollReveal kind="reading" asChild className="landing-section-heading">
        <div>
          <Heading id="reward-learning-decision" className="home-chapter-title">
            Beispiel: Wenn sich ein Umweg lohnt
          </Heading>
          <Text>Auf dem Spielfeld versperrt eine Mauer rechts den direkten Weg zum Ziel.</Text>
        </div>
      </ScrollReveal>
      <ExampleCards examples={decisions} />
    </section>
  );
}

const terms = [
  {
    number: '01',
    term: 'Agent',
    definition:
      'Ein Agent entscheidet, was er als Nächstes tut, und führt die Aktion aus. Hier ist der Roboter der Agent. Er wählt zum Beispiel, ob er nach rechts oder nach oben geht.',
  },
  {
    number: '02',
    term: 'Umgebung',
    definition:
      'Die Umgebung ist die Welt, in der der Agent handelt. Hier ist das Spielfeld mit seinen Regeln die Umgebung. Die Mauer blockiert einen Schritt nach rechts, ein freies Feld lässt den Roboter weitergehen.',
  },
  {
    number: '03',
    term: 'Zustand',
    definition:
      'Der Zustand beschreibt die aktuelle Situation. Weil das Spielfeld gleich bleibt, reicht hier die Position des Roboters. Vor der Mauer steht er auf einem anderen Feld als nach einem Schritt nach oben.',
  },
  {
    number: '04',
    term: 'Aktion',
    definition:
      'Eine Aktion ist eine Handlung, die der Agent auswählt. Der Roboter wählt zum Beispiel „nach rechts“. Das ist seine Aktion, auch wenn die Mauer ihn aufhält und sich sein Zustand dadurch nicht ändert.',
  },
  {
    number: '05',
    term: 'Unmittelbare Belohnung',
    definition:
      'Die unmittelbare Belohnung ist die Rückmeldung in Punkten direkt nach einer Aktion. Beim Versuch, gegen die Mauer zu gehen, bekommt der Roboter Minuspunkte. Die Pluspunkte für das Ziel bekommt er erst bei dem Schritt, mit dem er es erreicht.',
  },
] as const;

function RoboTerms() {
  return (
    <section className="home-chapter" aria-labelledby="reward-learning-terms">
      <div className="home-questions-grid landing-container">
        <ScrollReveal kind="text">
          <div>
            <Text className="home-chapter-label">Grundbegriffe</Text>
            <Heading id="reward-learning-terms" className="home-chapter-title">
              So lernt der Roboter
            </Heading>
          </div>
        </ScrollReveal>
        <ol className="divide-y divide-border/70">
          {terms.map(({ number, term, definition }, index) => (
            <li key={term} className="py-5 first:pt-0 last:pb-0">
              <ScrollReveal kind="reading" index={index} asChild>
                <div className="grid grid-cols-[2.25rem_minmax(0,1fr)] items-baseline gap-x-4">
                  <span className="font-mono text-sm font-medium text-primary" aria-hidden="true">
                    {number}
                  </span>
                  <div className="space-y-1.5">
                    <Heading as="h3" className="home-chapter-subtitle text-foreground">
                      {term}
                    </Heading>
                    <Text className="text-foreground">{definition}</Text>
                  </div>
                </div>
              </ScrollReveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function QLearningMethod() {
  return (
    <section className="home-chapter landing-container" aria-labelledby="reward-learning-method">
      <ScrollReveal kind="surface">
        <Card className="home-purpose-grid">
          <CardHeader className="home-purpose-intro gap-0 px-0">
            <Text className="home-chapter-label">Das Verfahren</Text>
            <CardTitle id="reward-learning-method" className="home-chapter-title">
              Was ist Q-Learning?
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 px-0">
            <Text>
              Q-Learning ist eine Methode des Reinforcement Learning. Ein Agent, also ein System,
              das Entscheidungen trifft, schätzt für jede Aktion in einer bestimmten Situation, wie
              sehr sie sich auf Dauer lohnt. Diese Schätzung heißt <strong>Q-Wert</strong>. Sie
              berücksichtigt sowohl die sofortige Belohnung als auch die Belohnungen, die der Agent
              bei späteren Entscheidungen erwartet.
            </Text>
            <Text>
              Nach jeder Aktion passt der Agent den Q-Wert anhand der erhaltenen Belohnung und
              seiner bisherigen Schätzung für die beste nächste Aktion an. Durch wiederholtes
              Ausprobieren lernt er, welche Aktionen sich in welcher Situation lohnen.
            </Text>
            <Text>
              Beim Roboter kann ein Schritt in den Umweg einen hohen Q-Wert haben, weil er später
              zum Ziel führt und dort Punkte bringt.
            </Text>
          </CardContent>
        </Card>
      </ScrollReveal>
    </section>
  );
}

const rainbowAnswers = [
  {
    title: 'Antwort A',
    description:
      '„Ein Regenbogen entsteht, wenn Regentropfen das Sonnenlicht brechen, in seine Farben zerlegen und zurückwerfen.“',
  },
  {
    title: 'Antwort B',
    description:
      '„Sonnenlicht trifft auf Regentropfen. Die Tropfen lenken das Licht um und machen seine Farben sichtbar.“',
  },
];

function LanguageModelExample() {
  return (
    <section className="home-chapter landing-container" aria-labelledby="reward-learning-language">
      <ScrollReveal kind="reading" asChild className="landing-section-heading">
        <div>
          <Heading id="reward-learning-language" className="home-chapter-title">
            Wie lernen Sprachmodelle aus Rückmeldungen?
          </Heading>
          <Text>
            Auch Sprachmodelle können mit Reinforcement Learning weitertrainiert werden. Stell dir
            vor, du bittest ein Modell: „Erklär mir einen Regenbogen in einem Satz.“ Welche dieser
            beiden Antworten erfüllt die Bitte besser?
          </Text>
        </div>
      </ScrollReveal>
      <ExampleCards examples={rainbowAnswers} />
      <ScrollReveal kind="reading" asChild className="mt-8 grid max-w-[65ch] gap-4">
        <div>
          <Text>
            Antwort A passt besser zur Bitte, weil sie bei einem Satz bleibt. Beim Training von
            InstructGPT verglichen Menschen mehrere Antworten und ordneten sie danach, welche besser
            passte. Aus vielen solchen Vergleichen lernte ein Bewertungsmodell vorherzusagen, welche
            Antworten Menschen bevorzugen würden.
          </Text>
          <Text>
            Beim weiteren Training diente die Bewertung dieses Modells als Belohnung für das
            Sprachmodell. So lernte es, häufiger Antworten zu geben, die gut bewertet werden. Das
            nennt man Reinforcement Learning mit menschlichem Feedback (RLHF). InstructGPT nutzte
            dafür die Methode PPO. Das Roboterbeispiel oben erklärt die Methode Q-Learning.
          </Text>
          <Text>
            <a
              href="https://openai.com/index/instruction-following/#methods"
              rel="noreferrer"
              className="underline underline-offset-4"
            >
              So wurde InstructGPT trainiert (OpenAI, Englisch)
            </a>
          </Text>
        </div>
      </ScrollReveal>
      <AnimatedLink
        href={learningPaths.hub}
        transitionTypes={['nav-back']}
        variant="link"
        className="mt-4 h-auto min-h-11 px-0"
        navigationIcon={{
          content: <ArrowLeft data-icon="inline-start" aria-hidden="true" />,
          position: 'start',
        }}
      >
        Zum Lernlabor
      </AnimatedLink>
    </section>
  );
}

function QLearningPractice() {
  return (
    <section className="home-chapter landing-container" aria-labelledby="reward-learning-practice">
      <ScrollReveal kind="reading" asChild className="landing-section-heading mb-0">
        <div>
          <Heading id="reward-learning-practice" className="home-chapter-title">
            Q-Learning selbst ausprobieren
          </Heading>
          <Text>
            In der Simulation kannst du beobachten, wie sich Entscheidungen durch Belohnungen
            verändern.
          </Text>
          <AnimatedLink
            href={learningPaths.qLearningPractice}
            size="lg"
            className="mobile-action"
            navigationIcon={{
              content: <ArrowRight data-icon="inline-end" aria-hidden="true" />,
              position: 'end',
            }}
          >
            Zur Q-Learning-Simulation
          </AnimatedLink>
        </div>
      </ScrollReveal>
    </section>
  );
}

export default function QLearningPage() {
  return (
    <div className="landing-page">
      <RoboHero />
      <ReinforcementLearningIntro />
      <RoboDecision />
      <RoboTerms />
      <QLearningMethod />
      <LanguageModelExample />
      <QLearningPractice />
    </div>
  );
}
