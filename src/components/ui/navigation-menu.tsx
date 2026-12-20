'use client';

import { type ComponentProps, type RefObject, useCallback, useMemo, useRef } from 'react';
import { navigationMenuListStyle, navigationMenuTriggerStyle } from './navigation-menu-trigger';
import { NavigationMenu as BaseNavigationMenu } from '@base-ui/react/navigation-menu';
import { DisclosureTriggerLabel } from './disclosure-trigger';
import { MenuHighlight } from './menu-highlight';
import { NavigationMenu as Primitive } from '@animate-ui/react/primitives/base-ui/navigation-menu';
import { ScrollFadeViewport } from './scroll-fade-viewport';
import { cn } from '@/lib/utils';
const scrollFadeViewportRender = <Primitive.Viewport />;

export function NavigationMenu({
  className,
  children,
  mobilePopup,
  onValueChange,
  ...props
}: Primitive.Root.Props<string> & {
  mobilePopup?: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  return (
    <Primitive.Root<string>
      render={useMemo(
        () => (
          <div ref={root} />
        ),
        [root],
      )}
      className={cn('relative max-w-max', className)}
      onValueChange={useCallback(
        (value, details) => {
          onValueChange?.(value, details);
          const { target } = details.event;
          if (
            details.reason === 'escape-key' &&
            !details.isCanceled &&
            target instanceof Element &&
            target.closest('.header-menu-panel')
          ) {
            // Restore keyboard focus while the closing visual remains mounted.
            root.current
              ?.querySelector<HTMLButtonElement>('button[aria-expanded="true"]')
              ?.focus({ preventScroll: true });
          }
        },
        [onValueChange, root],
      )}
      {...props}
    >
      {children}
      <HeaderMenuPopup root={root} mobile={mobilePopup} />
    </Primitive.Root>
  );
}

function HeaderMenuPopup({
  root,
  mobile,
}: {
  root: RefObject<HTMLDivElement | null>;
  mobile?: boolean;
}) {
  const mobileAnchor = useCallback(
    () => root.current?.closest('.site-header-inner') ?? null,
    [root],
  );
  return (
    <Primitive.Portal container={root}>
      <Primitive.Positioner
        className="header-menu-positioner"
        anchor={mobile ? mobileAnchor : undefined}
        positionMethod={mobile ? 'absolute' : 'fixed'}
        sideOffset={mobile ? 5 : 12}
        collisionAvoidance={useMemo(
          () => ({ side: 'none', align: 'none', fallbackAxisSide: 'none' }),
          [],
        )}
      >
        <Primitive.Popup
          render={useMemo(
            () => (
              <div />
            ),
            [],
          )}
          className={cn('header-menu-panel', mobile && 'header-menu-panel-mobile')}
        >
          <ScrollFadeViewport render={scrollFadeViewportRender} className="header-menu-viewport" />
        </Primitive.Popup>
      </Primitive.Positioner>
    </Primitive.Portal>
  );
}

/** Apply Animate UI's list isolation through CSS for the static CSP. */
export function NavigationMenuList({
  className,
  current,
  ...props
}: ComponentProps<typeof BaseNavigationMenu.List> & { current?: string | null }) {
  return (
    <MenuHighlight current={current}>
      <BaseNavigationMenu.List
        data-slot="navigation-menu-list"
        className={cn(navigationMenuListStyle, className)}
        {...props}
      />
    </MenuHighlight>
  );
}

export const NavigationMenuItem = Primitive.Item;
export const NavigationMenuContent = Primitive.Content;

export function firstNavigationMenuLink(trigger: HTMLButtonElement) {
  const id = trigger.getAttribute('aria-controls');
  if (!id) {
    return null;
  }
  return trigger.ownerDocument
    .getElementById(id)
    ?.querySelector<HTMLAnchorElement>('[data-slot="navigation-menu-content"][data-open] a[href]');
}

export function NavigationMenuTrigger({ children, onKeyDown, ...props }: Primitive.Trigger.Props) {
  return (
    <Primitive.Trigger
      type="button"
      render={useCallback(
        (triggerProps, { open }) => (
          <button {...triggerProps}>
            <DisclosureTriggerLabel open={open}>{children}</DisclosureTriggerLabel>
          </button>
        ),
        [children],
      )}
      className={navigationMenuTriggerStyle}
      onKeyDown={useCallback(
        (event) => {
          onKeyDown?.(event);
          if (event.defaultPrevented || event.baseUIHandlerPrevented || event.key !== 'ArrowDown') {
            return;
          }
          const first = firstNavigationMenuLink(event.currentTarget);
          if (first) {
            event.preventDefault();
            event.preventBaseUIHandler();
            first.focus();
          }
        },
        [onKeyDown],
      )}
      {...props}
    />
  );
}

export function NavigationMenuLink({ className, ...props }: Primitive.Link.Props) {
  return (
    <BaseNavigationMenu.Link
      className={cn(
        'control-focus block rounded-sm p-2 text-sm aria-[current=page]:font-semibold',
        className,
      )}
      {...props}
    />
  );
}
