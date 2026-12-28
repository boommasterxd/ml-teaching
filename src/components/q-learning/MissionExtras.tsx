import { Collapsible } from '@/components/ui/collapsible';
import { Lightbulb } from '@/components/icons/lightbulb';
import RoundReplay from './RoundReplay';

export const missions = [
  ['wall', 'Ein fester Weg'],
  ['choice', 'Zufällig losgehen'],
  ['loop', 'Immer weiter'],
  ['points', 'Punkte merken'],
  ['future', 'Vorausdenken'],
  ['discount', 'Die Zukunft gewichten'],
  ['rate', 'In kleinen Schritten lernen'],
  ['best', 'Das Wissen nutzen'],
  ['explore', 'Neues ausprobieren'],
  ['compare', 'Das Rennen'],
  ['train', 'Deine eigene Karte'],
] as const;

const ideasLabel = (
  <span>
    <Lightbulb className="mx-1 inline size-5 text-primary" aria-hidden="true" /> Ideen zum
    Ausprobieren
  </span>
);

type Mission = (typeof missions)[number][0];

const ideas = {
  wall: [
    'Findest du zwei Wege zum Schatz? Vergleiche die Punkte.',
    'Wie viele Schritte kannst du einsparen?',
  ],
  choice: [
    'Starte das gleiche Programm fünfmal. Welche Richtungen siehst du?',
    'Kommt eine Richtung mehrmals hintereinander vor?',
  ],
  loop: [
    'Was passiert, wenn der Roboter nur vor der Schleife eine Richtung auslost?',
    'Wie weit kommt er, wenn er bei jedem Schritt neu lost?',
  ],
  points: [
    'Vergleiche die Q-Werte nach einem Schritt auf ein freies Feld und einem Stoß gegen eine Mauer.',
    'Welchen Wert hat die Richtung, die direkt zum Schatz führt?',
  ],
  future: [
    'Vergleiche Runde 1 und 2 im Experiment. Welcher Schritt profitiert zuerst vom Schatz?',
    'Welchen Q-Wert hat der Schritt direkt vor dem letzten Zug in Runde 2?',
  ],
  discount: [
    'Vergleiche 100 % und 90 %. Wie verändert sich der Wert des ersten Schritts in Runde 3?',
    'Was passiert, wenn die Zukunft zu 0 % zählt?',
  ],
  rate: [
    'Vergleiche im Experiment eine Lernrate von 50 % mit 100 %.',
    'Wie viele Runden braucht der letzte Schritt jeweils, um einen Q-Wert von mindestens 9 zu erreichen?',
  ],
  best: [
    'Starte mehrere Versuche. Ändert sich der Weg zum Schatz?',
    'Welche Richtung wählt der Roboter, wenn zwei Q-Werte gleich hoch sind?',
  ],
  explore: [
    'Beobachte, wann der Roboter von seinem bisherigen Weg abweicht.',
    'Findet er dabei einen kürzeren Weg zum Schatz?',
  ],
  compare: [
    'Welcher Roboter findet den größeren Schatz?',
    'Wie verändert sich das Rennen, wenn Roboter B öfter zufällig abbiegt?',
  ],
  train: [
    'Baue eine Mauer auf dem kürzesten Weg zum Schatz.',
    'Trainiere erneut. Welchen Umweg nimmt der Roboter bei der Testfahrt?',
  ],
} satisfies Record<Mission, string[]>;

export function MissionExtras({ mission }: { mission: Mission }) {
  const showExperiment = !['wall', 'choice', 'loop', 'points'].includes(mission);
  return (
    <>
      {showExperiment && (
        <Collapsible
          className="border-t text-sm"
          label="Experiment · Wie lernt der Roboter über mehrere Runden?"
        >
          <RoundReplay
            key={mission}
            fullValue={mission === 'future'}
            showLearningRate={mission !== 'future' && mission !== 'discount'}
          />
        </Collapsible>
      )}
      <Collapsible className="border-t text-sm" label={ideasLabel}>
        <ul className="grid list-disc gap-2 ps-5 pb-4">
          {ideas[mission].map((idea) => (
            <li key={idea}>{idea}</li>
          ))}
        </ul>
      </Collapsible>
    </>
  );
}
