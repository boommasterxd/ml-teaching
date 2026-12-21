'use client';

import { DisclosureTriggerLabel, disclosureTriggerStyle } from './disclosure-trigger';
import { type ReactNode, useCallback, useState } from 'react';
import { Collapsible as Primitive } from '@animate-ui/react/primitives/base-ui/collapsible';
import { cn } from '@/lib/utils';
import { useControlHydrated } from './use-control-hydration';

const variants = {
  default: 'my-1.5',
  heading: 'my-3 text-lg font-semibold',
  hint: 'text-primary',
};

export function Collapsible({
  children,
  className,
  label,
  onOpenChange,
  variant = 'default',
  lazy = false,
}: {
  children: ReactNode;
  className?: string;
  label: ReactNode;
  onOpenChange?: (open: boolean) => void;
  variant?: keyof typeof variants;
  lazy?: boolean;
}) {
  const hydrated = useControlHydrated();
  // Sliders need a visible first measurement. Preserve their state on later opens.
  const [visited, setVisited] = useState(false);
  const rememberOpen = useCallback(
    (open: boolean) => {
      setVisited(true);
      onOpenChange?.(open);
    },
    [onOpenChange],
  );
  return (
    <Primitive.Root onOpenChange={rememberOpen} data-slot="collapsible" className={className}>
      <Primitive.Trigger
        type="button"
        className={cn(
          disclosureTriggerStyle,
          '-ml-2.5 max-w-full text-left hover:bg-accent aria-expanded:bg-accent',
          variants[variant],
        )}
        render={useCallback(
          (props, { open }) => (
            <button {...props}>
              <DisclosureTriggerLabel open={open}>{label}</DisclosureTriggerLabel>
            </button>
          ),
          [label],
        )}
      />
      {/* Keep static content available without Motion's inline styles in initial HTML. */}
      {hydrated ? (
        <Primitive.Panel keepMounted={visited && !lazy}>{children}</Primitive.Panel>
      ) : (
        !lazy && <div hidden>{children}</div>
      )}
    </Primitive.Root>
  );
}
