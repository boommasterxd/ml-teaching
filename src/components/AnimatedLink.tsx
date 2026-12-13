'use client';

import { Button } from './ui/button';
import type { ComponentProps } from 'react';
import Link from './IntentLink';
import { useMemo } from 'react';

type AnimatedLinkProps = ComponentProps<typeof Link> &
  Pick<ComponentProps<typeof Button>, 'variant' | 'size'>;

/** Native Next navigation with the same press and icon feedback as shared buttons. */
export default function AnimatedLink({
  variant,
  size,
  className,
  children,
  ...props
}: AnimatedLinkProps) {
  const buttonRender = useMemo(() => <Link {...props} />, [props]);
  return (
    <Button variant={variant} size={size} className={className} render={buttonRender}>
      {children}
    </Button>
  );
}
