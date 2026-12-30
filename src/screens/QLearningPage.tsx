import './q-learning.css';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Heading, Text } from '@/components/ui/typography';
import AnimatedLink from '@/components/AnimatedLink';
import { ArrowRight } from '@/components/icons/arrow-right';
import { Collapsible } from '@/components/ui/collapsible';
import LearningHubLink from '@/components/LearningHubLink';
import { RobotHeroScene } from '@/components/hero/HeroScene';
import ScrollReveal from '@/components/hero/ScrollReveal';
import TreasureGame from '@/components/q-learning/TreasureGame';
import { learningPaths } from '@/lib/learning-paths';
import { robotPosterImages } from '@/components/hero/poster-assets';

const practiceIcon = {
  content: <ArrowRight data-icon="inline-end" aria-hidden="true" />,
  position: 'end',
} as const;

function PracticeLink() {
  return (
    <AnimatedLink
      href={learningPaths.qLearningPractice}
      size="lg"
      className="mobile-action"
      navigationIcon={practiceIcon}
    >
      Zur Q-Learning-Simulation
    </AnimatedLink>
  );
}

function RobotIntro() {
  return (
    <section className="hero-section robot-intro" aria-labelledby="reward-learning-title">
      <RobotHeroScene sources={robotPosterImages}>
        <div className="hero-copy">
          <Heading as="h1" variant="hero" id="reward-learning-title">
            Lernen durch <span className="hero-accent">Belohnung</span>
          </Heading>
          <Text variant="lead" className="hero-description">
            Hilf dem Roboter, den Schatz zu finden. Was merkt er sich für den nächsten Versuch?
          </Text>
          <div className="hero-actions">
            <PracticeLink />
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
            Für den Schatz bekommt der Roboter Punkte. An der Mauer verliert er welche. Diese
            Rückmeldung heißt <strong>Belohnung</strong>. So lernt er durch Ausprobieren, welche
            Entscheidungen sich auf Dauer lohnen. Das nennt man verstärkendes Lernen (Reinforcement
            Learning).
          </Text>
        </div>
      </ScrollReveal>
    </section>
  );
}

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

function RobotDecision() {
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
            Wie kommt der Roboter zum Schatz?
          </Heading>
          <Text>
            Du wählst den ersten Weg. Beim zweiten Versuch entscheidet der Roboter selbst.
          </Text>
        </div>
      </ScrollReveal>
      <TreasureGame />
    </section>
  );
}

const terms = [
  ['Agent', 'Wer handelt? Hier ist es der Roboter.'],
  [
    'Umgebung',
    'Wo spielt der Roboter? Auf dem Spielfeld mit seinen Mauern, dem Schatz und den Spielregeln.',
  ],
  ['Zustand', 'Wo steht der Roboter gerade? Auf dieser festen Karte reicht die Position.'],
  [
    'Aktion',
    'Was versucht der Roboter? Zum Beispiel nach rechts zu fahren, auch wenn dort eine Mauer steht.',
  ],
  ['Belohnung', 'Wie viele Punkte bringt der Versuch sofort? Bei einer Mauer sind es −2.'],
  [
    'Q-Wert',
    'Wie sehr lohnt sich diese Richtung von diesem Feld aus auf Dauer? Das ist die Schätzung des Roboters.',
  ],
  [
    'Q-Tabelle',
    'Wo stehen die Schätzungen? In jeder Zeile findest du ein Feld mit seinen vier Richtungen.',
  ],
];

function RobotTerms() {
  return (
    <Collapsible
      className="landing-container border-y"
      variant="heading"
      label="Wörterbuch zum Spiel"
    >
      <dl className="grid gap-4 pb-6 sm:grid-cols-2">
        {terms.map(([term, definition]) => (
          <div key={term}>
            <dt className="font-semibold">{term}</dt>
            <dd>{definition}</dd>
          </div>
        ))}
      </dl>
    </Collapsible>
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
              Der Roboter merkt sich für jede Wahl eine Zahl. Sie schätzt, wie sehr sich diese Wahl
              auf Dauer lohnt. Diese Zahl heißt <strong>Q-Wert</strong>.
            </Text>
            <Text>
              Am Anfang sind beide Wege gleich bewertet. Pluspunkte machen einen Weg für den Roboter
              interessanter, Minuspunkte machen ihn weniger attraktiv.
            </Text>
            <Text>
              Im Spiel oben zählt der ganze Weg als eine Entscheidung. In der Simulation lernt der
              Roboter bei jedem Schritt. Dort zählt auch, was er vom nächsten Feld aus noch
              erreichen kann.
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
            Baue den Q-Learning-Algorithmus mit Blöcken. Trainiere den Roboter zum Schluss auf
            deiner eigenen Karte.
          </Text>
          <PracticeLink />
        </div>
      </ScrollReveal>
    </section>
  );
}

export default function QLearningPage() {
  return (
    <div className="landing-page">
      <RobotIntro />
      <RobotDecision />
      <ReinforcementLearningIntro />
      <QLearningMethod />
      <QLearningPractice />
      <RobotTerms />
      <Collapsible
        className="landing-container"
        variant="heading"
        label="Extra · Wie lernen Sprachmodelle?"
      >
        <LanguageModelExample />
      </Collapsible>
      <div className="landing-container">
        <LearningHubLink className="my-4 h-auto min-h-11 px-0" />
      </div>
    </div>
  );
}
