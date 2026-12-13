import AnimatedLink from './AnimatedLink';
import { Card } from './ui/card';
import { EntryReveal } from './ui/entry-reveal';
import LegalBackLink from './LegalBackLink';
import LegalDesktopNavigation from './LegalDesktopNavigation';
import LegalMobileNavigation from './LegalMobileNavigation';
import { type LegalPage } from '@/content/site-navigation';
import { Text } from './ui/typography';
import { legalNavigationItems as pages } from './legal-navigation-items';
function InitialLegalLinks({ page }: { page: LegalPage }) {
  return (
    <ul className="flex list-none flex-col gap-1">
      {pages.map(({ id, href, label, icon }) => {
        return (
          <li key={id}>
            <AnimatedLink
              href={href}
              variant="ghost"
              aria-current={page === id ? 'page' : undefined}
              className="legal-page-link"
              navigationIcon={icon}
            >
              {label}
            </AnimatedLink>
          </li>
        );
      })}
    </ul>
  );
}

export default function LegalNavigation({ page }: { page: LegalPage }) {
  return (
    <EntryReveal kind="navigation" asChild>
      <aside className="legal-sidebar">
        <LegalBackLink />
        <LegalMobileNavigation selectedValue={page} />
        <div className="legal-navigation-group">
          <Text variant="muted">Informationen</Text>
          <Card as="nav" aria-label="Informationsseiten" className="legal-navigation">
            <LegalDesktopNavigation page={page}>
              <InitialLegalLinks page={page} />
            </LegalDesktopNavigation>
          </Card>
        </div>
      </aside>
    </EntryReveal>
  );
}
