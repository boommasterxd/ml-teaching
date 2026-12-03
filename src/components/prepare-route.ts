import type { useRouter } from 'next/navigation';
import { learningPaths } from '@/lib/learning-paths';
import { belowMediumViewport, reducedMotionMedia } from '@/lib/media-queries';

export function canPrepareNavigation() {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
  return connection?.saveData !== true;
}

/** Use the native route cache and prepare the destination's first-view imagery alongside it. */
export function prepareRoute(
  router: Pick<ReturnType<typeof useRouter>, 'prefetch'>,
  href: string,
  pathname = href,
) {
  if (!canPrepareNavigation()) return;
  // The CSP build requires complete static routes, so this stage gets the whole prerender.
  router.prefetch(href, { kind: 'shell' });
  if (
    (pathname === '/' || pathname === learningPaths.qLearning) &&
    window.matchMedia(reducedMotionMedia).matches
  ) {
    const variant = window.matchMedia(belowMediumViewport).matches ? 'mobile' : 'desktop';
    void import('./hero/poster-assets')
      .then(({ preloadHeroPoster, preloadRobotPoster }) =>
        pathname === '/' ? preloadHeroPoster(variant) : preloadRobotPoster(variant),
      )
      .catch(() => {});
  }
  if (pathname === learningPaths.images)
    void import('./image-hero/hero-assets')
      .then(({ preloadImageHero }) => preloadImageHero())
      .catch(() => {});
}
