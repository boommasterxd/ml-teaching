'use client';

import AnimatedLink from '@/components/AnimatedLink';
import AppErrorGlassArtwork from '@/components/hero/AppErrorGlassArtwork';
import Button from '@/components/Button';
import PublicErrorScene from '@/components/PublicErrorScene';
const animatedLinkTransitionTypes = ['nav-back'];
const publicErrorSceneArtwork = <AppErrorGlassArtwork />;

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <PublicErrorScene
      artwork={publicErrorSceneArtwork}
      title="Diese Seite konnte nicht geladen werden"
      description="Bitte versuche es erneut."
      announce
    >
      <Button size="lg" onClick={reset}>
        Erneut versuchen
      </Button>
      <AnimatedLink
        href="/"
        transitionTypes={animatedLinkTransitionTypes}
        variant="outline"
        size="lg"
      >
        Zur Startseite
      </AnimatedLink>
    </PublicErrorScene>
  );
}
