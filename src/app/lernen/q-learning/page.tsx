import QLearningPage from '@/screens/QLearningPage';
import { learningPaths } from '@/lib/learning-paths';
import { pageMetadata } from '@/lib/site';

export const dynamic = 'error';
export const metadata = {
  ...pageMetadata(
    'Lernen durch Belohnung',
    'Der Roboter steht vor einer Mauer. Lerne, wie er mit Q-Learning aus Punkten lernt, welche Schritte sich auf dem Weg zum Ziel lohnen.',
    learningPaths.qLearning,
  ),
  robots: { index: false, follow: true },
};

export default QLearningPage;
