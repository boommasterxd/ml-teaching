import { headerLegalLinks } from '@/content/site-navigation';
import { legalPageIcons } from './site-navigation-icons';

export const legalNavigationItems = headerLegalLinks.map(({ id, href, label }) => {
  const Icon = legalPageIcons[id];
  return {
    id,
    href,
    label,
    mobileIcon: { content: <Icon aria-hidden="true" />, position: 'start' as const },
    icon: {
      content: <Icon data-icon="inline-start" aria-hidden="true" />,
      position: 'start' as const,
    },
  };
});
