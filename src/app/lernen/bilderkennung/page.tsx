import { learningResourceId, pageMetadata, siteConfig, webApplicationId } from '@/lib/site';
import ImageRecognitionPage from '@/screens/ImageRecognitionPage';
import JsonLd from '@/components/JsonLd';
import LearningBreadcrumbs from '@/components/LearningBreadcrumbs';
import { learningPaths } from '@/lib/learning-paths';
const imageRecognitionPageBreadcrumbs = <LearningBreadcrumbs currentPath={learningPaths.images} />;

export const dynamic = 'error';
const title = 'Bilderkennung verstehen';
const description =
  'Entdecke, wie eine KI Bilder unterscheidet. Folge einem Bild durch MobileNet und KNN und teste dein Wissen mit interaktiven Übungen.';
export const metadata = pageMetadata(title, description, learningPaths.images);

const url = `${siteConfig.url}${learningPaths.images}`;
const structuredData = {
  '@context': 'https://schema.org',
  '@type': ['WebPage', 'LearningResource'],
  '@id': learningResourceId(learningPaths.images),
  url,
  name: title,
  description,
  inLanguage: siteConfig.language,
  isAccessibleForFree: true,
  isPartOf: { '@id': webApplicationId },
  teaches: ['Bildmerkmale mit MobileNet beschreiben', 'Bilder mit KNN zuordnen'],
};
export default function ImageLearningPage() {
  return (
    <>
      <JsonLd data={structuredData} />
      <ImageRecognitionPage breadcrumbs={imageRecognitionPageBreadcrumbs} />
    </>
  );
}
