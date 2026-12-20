'use client';

import { ChevronDown } from '../icons/chevron-down';
import type { ReactNode } from 'react';

export const disclosureTriggerStyle =
  'control-focus group relative inline-flex min-h-8 w-max items-center justify-center rounded-full px-2.5 py-1 text-sm font-medium';

export function DisclosureTriggerLabel({
  children,
  open = false,
}: {
  children: ReactNode;
  open?: boolean;
}) {
  return (
    <>
      {children}
      <ChevronDown
        size={28}
        animate={open}
        className="ml-1 size-3 shrink-0 group-aria-expanded:rotate-180"
        aria-hidden="true"
      />
    </>
  );
}
