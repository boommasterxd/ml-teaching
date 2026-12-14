import AnimatedLink from '@/components/AnimatedLink';
import ErrorGlassArtwork from '@/components/hero/ErrorGlassArtwork';
import { Home } from '@/components/icons/home';
import PublicErrorScene from '@/components/PublicErrorScene';
import { errorDigitsPosterImages } from '@/components/hero/poster-assets';
const animatedLinkNavigationIcon = {
  content: <Home data-icon="inline-start" aria-hidden="true" />,
  position: 'start',
} as const;
const animatedLinkTransitionTypes = ['nav-back'];
const publicErrorSceneArtwork = <ErrorGlassArtwork digits sources={errorDigitsPosterImages} />;

export default function NotFoundPage() {
  return (
    <PublicErrorScene
      artwork={publicErrorSceneArtwork}
      code="404"
      title="Seite nicht gefunden"
      description="Prüfe die Adresse oder geh zur Startseite."
    >
      <AnimatedLink
        href="/"
        transitionTypes={animatedLinkTransitionTypes}
        size="lg"
        navigationIcon={animatedLinkNavigationIcon}
      >
        Zurück zur Startseite
      </AnimatedLink>
    </PublicErrorScene>
  );
}
