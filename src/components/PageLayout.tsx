import './legal.css';
import LegalNavigation from './LegalNavigation';
import type { LegalPage } from '@/content/site-navigation';
import type { ReactNode } from 'react';

/** Shared legal reading layout beneath the persistent site shell. */
export default function PageLayout({ children, page }: { children: ReactNode; page: LegalPage }) {
  return (
    <div className="page-layout legal-layout">
      <LegalNavigation page={page} />
      {children}
    </div>
  );
}
