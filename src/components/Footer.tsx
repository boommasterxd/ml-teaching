import { EntryReveal } from './ui/entry-reveal';
import Link from './IntentLink';
import SiteBrand from './SiteBrand';
import { headerLegalLinks } from '@/content/site-navigation';

const buildYear = new Date().getFullYear();
/** Compact global identity, route-owned actions and information links. */
export default function Footer() {
  return (
    <footer className="site-footer">
      <EntryReveal kind="shell" asChild>
        <div className="site-footer-inner">
          <div className="footer-brand">
            <SiteBrand />
            <p className="footer-copyright">&copy; {buildYear} Yannick Schäfer &amp; Mara Tesche</p>
          </div>
          <div id="footer-route-actions" className="empty:hidden" />
          <nav aria-label="Rechtliche Links">
            <ul className="footer-links">
              {headerLegalLinks.map(({ href, label }) => (
                <li key={href}>
                  <Link href={href} className="footer-link">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </EntryReveal>
    </footer>
  );
}
