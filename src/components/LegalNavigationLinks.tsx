'use client';

import {
  NavigationMenu,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
} from './ui/navigation-menu';
import AnimatedLink from './AnimatedLink';
import { type LegalPage } from '@/content/site-navigation';
import { MenuHighlightItem } from './ui/menu-highlight';
import { legalNavigationItems } from './legal-navigation-items';

const pages = legalNavigationItems.map(({ id, href, label, icon }) => {
  return { id, label, link: <AnimatedLink href={href} variant="ghost" navigationIcon={icon} /> };
});

/** Compose the highlight and its link in the same client boundary so the item can attach its ref. */
export default function LegalNavigationLinks({ page }: { page: LegalPage }) {
  return (
    <NavigationMenu orientation="vertical" className="block max-w-none">
      <NavigationMenuList current={page} className="flex-col items-stretch">
        {pages.map(({ id, label, link }) => (
          <NavigationMenuItem key={id}>
            <MenuHighlightItem value={id}>
              <NavigationMenuLink active={page === id} className="legal-page-link" render={link}>
                {label}
              </NavigationMenuLink>
            </MenuHighlightItem>
          </NavigationMenuItem>
        ))}
      </NavigationMenuList>
    </NavigationMenu>
  );
}
