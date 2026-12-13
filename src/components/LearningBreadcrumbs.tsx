import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import JsonLd from '@/components/JsonLd';
import { learningPaths } from '@/lib/learning-paths';
import { siteConfig } from '@/lib/site';
const breadcrumbLinkTransitionTypes = ['nav-back'];

const imageLearningTrail = [
  { name: 'Lernlabor', path: learningPaths.hub },
  { name: 'Bilderkennung verstehen', path: learningPaths.images },
  { name: 'Bildmodell trainieren', path: learningPaths.imagePractice },
] as const;

type ImageLearningPath = typeof learningPaths.images | typeof learningPaths.imagePractice;

function trail(currentPath: ImageLearningPath) {
  const items = imageLearningTrail.slice(0, currentPath === learningPaths.images ? 2 : 3);
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map(({ name, path }, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name,
      item: new URL(path, siteConfig.url).href,
    })),
  };

  return { items, structuredData };
}
const trails = {
  [learningPaths.images]: trail(learningPaths.images),
  [learningPaths.imagePractice]: trail(learningPaths.imagePractice),
};
export default function LearningBreadcrumbs({ currentPath }: { currentPath: ImageLearningPath }) {
  const { items, structuredData } = trails[currentPath];
  return (
    <>
      <JsonLd data={structuredData} />
      <Breadcrumb aria-label="Seitenpfad" className="pt-3 sm:pt-4">
        <BreadcrumbList>
          {items.map(({ name, path }) => {
            const isCurrentPage = path === currentPath;
            return (
              <BreadcrumbItem key={path} animateSeparator={!isCurrentPage}>
                {isCurrentPage ? (
                  <BreadcrumbPage>{name}</BreadcrumbPage>
                ) : (
                  <>
                    <BreadcrumbLink href={path} transitionTypes={breadcrumbLinkTransitionTypes}>
                      {name}
                    </BreadcrumbLink>
                    <BreadcrumbSeparator />
                  </>
                )}
              </BreadcrumbItem>
            );
          })}
        </BreadcrumbList>
      </Breadcrumb>
    </>
  );
}
