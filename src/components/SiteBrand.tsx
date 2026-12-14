'use client';

import { ActionFeedback } from './ui/action-feedback';
import Link from './IntentLink';
import SiteLogo from './SiteLogo';
import { useCallback } from 'react';
const linkNavigationIcon = {
  content: <SiteLogo className="brand-mark" />,
  position: 'start',
} as const;
const linkTransitionTypes = ['nav-back'];

function scrollHome() {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top: 0, behavior: reduce ? 'instant' : 'smooth' });
}

export default function SiteBrand() {
  return (
    <ActionFeedback>
      <Link
        href="/"
        transitionTypes={linkTransitionTypes}
        className="site-brand"
        aria-label="ML Teaching – Startseite"
        navigationIcon={linkNavigationIcon}
        onNavigate={useCallback((event) => {
          const { pathname, search, hash } = window.location;
          if (pathname !== '/' || search) {
            return;
          }
          event.preventDefault();
          if (hash) {
            window.history.pushState(null, '', '/');
          }
          scrollHome();
        }, [])}
      >
        <span>ML Teaching</span>
      </Link>
    </ActionFeedback>
  );
}
