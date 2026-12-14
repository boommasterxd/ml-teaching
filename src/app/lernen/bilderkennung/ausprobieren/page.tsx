import { learningResourceId, pageMetadata, siteConfig, webApplicationId } from '@/lib/site';
import JsonLd from '@/components/JsonLd';
import LearningBreadcrumbs from '@/components/LearningBreadcrumbs';
import TrainingPage from '@/screens/TrainingPage';
import { learningPaths } from '@/lib/learning-paths';
const trainingPageBreadcrumbs = <LearningBreadcrumbs currentPath={learningPaths.imagePractice} />;

export const dynamic = 'error';
const title = 'Eigenes Bilderkennungsmodell trainieren';
const description =
  'Sammle eigene Fotos, trainiere ein Bildmodell und teste deine Bilderkennung lokal im Browser. Das Modell wird erst nach deiner Einwilligung geladen.';
export const metadata = pageMetadata(title, description, learningPaths.imagePractice);

const url = `${siteConfig.url}${learningPaths.imagePractice}`;
const structuredData = {
  '@context': 'https://schema.org',
  '@type': ['WebPage', 'LearningResource'],
  '@id': learningResourceId(learningPaths.imagePractice),
  url,
  name: title,
  description,
  inLanguage: siteConfig.language,
  isAccessibleForFree: true,
  isPartOf: { '@id': webApplicationId },
  learningResourceType: 'Interaktive Übung',
  teaches: ['Ein Bildmodell mit eigenen Beispielen trainieren und testen'],
};

export default function ImagePracticePage() {
  return (
    <>
      <JsonLd data={structuredData} />
      <TrainingPage breadcrumbs={trainingPageBreadcrumbs} />
    </>
  );
}
