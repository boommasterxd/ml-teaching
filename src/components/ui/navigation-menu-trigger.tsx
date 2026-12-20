'use client';

import { DisclosureTriggerLabel, disclosureTriggerStyle } from './disclosure-trigger';
import { Button as BaseButton } from '@base-ui/react/button';
import type { ComponentProps } from 'react';

export const navigationMenuTriggerStyle = `${disclosureTriggerStyle} header-menu-trigger aria-[current=page]:font-semibold`;
export const navigationMenuListStyle = 'group flex list-none items-center justify-center gap-1';

/** The initial trigger can render before a breakpoint-specific menu root is mounted. */
export function InitialNavigationMenuTrigger({
  children,
  ...props
}: ComponentProps<typeof BaseButton>) {
  return (
    <BaseButton
      type="button"
      aria-expanded={false}
      className={navigationMenuTriggerStyle}
      {...props}
    >
      <DisclosureTriggerLabel open={props['aria-expanded'] === true}>
        {children}
      </DisclosureTriggerLabel>
    </BaseButton>
  );
}
