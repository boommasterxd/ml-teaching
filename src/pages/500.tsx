import AnimatedLink from '@/components/AnimatedLink';
import ErrorGlassArtwork from '@/components/hero/ErrorGlassArtwork';
import Head from 'next/head';
import type { InferGetStaticPropsType } from 'next';
import PublicErrorScene from '@/components/PublicErrorScene';
import { contourPosterPreload } from '@/components/hero/contour-poster';
import { errorRingPosterImages } from '@/components/hero/poster-assets';
import { useMemo } from 'react';

export function getStaticProps() {
  return { props: { poster: errorRingPosterImages } };
}

export default function ServerError({ poster }: InferGetStaticPropsType<typeof getStaticProps>) {
  const publicErrorSceneArtwork = useMemo(
    () => <ErrorGlassArtwork deferStartup preloadMobile={false} sources={poster} />,
    [poster],
  );
  return (
    <>
      <Head>
        <title>Seite konnte nicht geladen werden | ML Teaching</title>
        <link rel="preload" {...contourPosterPreload(poster, 'mobile')} />
      </Head>
      <main id="main-content" tabIndex={-1} className="app-main">
        <PublicErrorScene
          code="500"
          title="Diese Seite konnte nicht geladen werden"
          description="Bitte versuche es später erneut."
          artwork={publicErrorSceneArtwork}
        >
          <AnimatedLink href="/" size="lg">
            Zur Startseite
          </AnimatedLink>
        </PublicErrorScene>
      </main>
    </>
  );
}
