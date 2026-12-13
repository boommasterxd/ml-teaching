import { DropdownMenuContent, DropdownMenuGroup, DropdownMenuLinkItem } from './ui/dropdown-menu';
import { type LegalPage } from '@/content/site-navigation';
import Link from './IntentLink';
import { legalNavigationItems } from './legal-navigation-items';

const pages = legalNavigationItems.map(({ id, href, label, mobileIcon: icon }) => {
  return {
    id,
    label,
    link: <Link href={href} navigationIcon={icon} />,
    current: <Link href={href} aria-current="page" navigationIcon={icon} />,
  };
});
export default function LegalMobileMenu({ selectedValue }: { selectedValue: LegalPage }) {
  return (
    <DropdownMenuContent align="end" selectedValue={selectedValue} data-legal-mobile-menu="">
      <DropdownMenuGroup>
        {pages.map(({ id, label, link, current }) => {
          return (
            <DropdownMenuLinkItem
              key={id}
              highlightValue={id}
              className="legal-page-link min-h-11"
              render={selectedValue === id ? current : link}
            >
              {label}
            </DropdownMenuLinkItem>
          );
        })}
      </DropdownMenuGroup>
    </DropdownMenuContent>
  );
}
