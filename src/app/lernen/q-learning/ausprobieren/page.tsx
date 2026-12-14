import QLearningSimulationPage, { simulationTitle } from '@/screens/QLearningSimulationPage';
import { learningPaths } from '@/lib/learning-paths';
import { pageMetadata } from '@/lib/site';

export const dynamic = 'error';
export const metadata = {
  ...pageMetadata(
    simulationTitle,
    'Der Arbeitsbereich für die Q-Learning-Simulation im Lernlabor von ML Teaching.',
    learningPaths.qLearningPractice,
  ),
  robots: { index: false, follow: true },
};

export default QLearningSimulationPage;
