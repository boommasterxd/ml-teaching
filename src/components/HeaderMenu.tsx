'use client';

import {
  type HeaderMenuOpening,
  containsCurrentPage,
  currentHeaderItem,
  findHeaderTrigger,
  headerMenus,
  home,
} from './header-menu-model';
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  firstNavigationMenuLink,
} from './ui/navigation-menu';
import { type RefCallback, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { HeaderMenuGroups } from './HeaderMenuPanel';
import IntentLink from './IntentLink';
import { MenuHighlightItem } from './ui/menu-highlight';
import { navigationMenuTriggerStyle } from './ui/navigation-menu-trigger';
import { useTrainingEntry } from './training/TrainingEntryContext';
const navigationMenuLinkRender = <IntentLink href={home.href} />;

interface HeaderMenuProps {
  mobile: boolean;
  pathname: string;
  initialOpening: HeaderMenuOpening | null;
  focusRef: RefCallback<HTMLDivElement>;
}

function HomeNavigationItem({ active }: { active: boolean }) {
  return (
    <NavigationMenuItem>
      <MenuHighlightItem value={home.href}>
        <NavigationMenuLink
          data-header-control={home.href}
          active={active}
          className={navigationMenuTriggerStyle}
          render={navigationMenuLinkRender}
        >
          {home.label}
        </NavigationMenuLink>
      </MenuHighlightItem>
    </NavigationMenuItem>
  );
}

function useMenuDestinations(
  mobile: boolean,
  menuClass: string,
  close: () => void,
  cancel: (() => void) | undefined,
) {
  return useMemo(
    () =>
      headerMenus(mobile).map(({ label, groups }) => ({
        label,
        groups,
        onCurrentDestination: (link: HTMLAnchorElement) => {
          cancel?.();
          close();
          const root = link.closest(`.${menuClass}`);
          if (root) {
            findHeaderTrigger(root, label)?.focus({ preventScroll: true });
          }
        },
        onTrainingEntry: (link: HTMLAnchorElement) => {
          const root = link.closest(`.${menuClass}`);
          return {
            opener: root ? findHeaderTrigger(root, label) : null,
            onReady: () => close(),
          };
        },
      })),
    [mobile, menuClass, close, cancel],
  );
}
function focusFirstLink(value: string) {
  const active = document.activeElement;
  if (!(active instanceof HTMLButtonElement) || active.dataset.headerControl !== value) {
    return undefined;
  }
  const frame = requestAnimationFrame(() => {
    if (document.activeElement === active) {
      firstNavigationMenuLink(active)?.focus();
    }
  });
  return () => cancelAnimationFrame(frame);
}
export function HeaderMenu({ mobile, pathname, initialOpening, focusRef }: HeaderMenuProps) {
  const [open, setOpen] = useState<{ pathname: string; value: string | null }>({
    pathname,
    value: null,
  });
  const handoff = useRef(initialOpening && { pathname, opening: initialOpening });
  if (open.pathname !== pathname) {
    setOpen({ pathname, value: null });
  }
  const value = open.pathname === pathname ? open.value : null;
  const current = mobile ? value : currentHeaderItem(pathname);
  const menuClass = mobile ? 'header-menu-mobile' : 'header-menu-desktop';
  const trainingEntry = useTrainingEntry();
  const pendingInMenu = Boolean(trainingEntry?.pendingTrigger?.closest(`.${menuClass}`));

  useEffect(() => {
    const pending = handoff.current;
    if (pending?.pathname !== pathname) {
      handoff.current = null;
      return;
    }
    // Mount the portal container before opening the queued popup.
    const frame = requestAnimationFrame(() => {
      if (handoff.current === pending) {
        setOpen({ pathname, value: pending.opening.label });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [pathname]);

  useEffect(() => {
    const opening = handoff.current?.opening;
    if (!opening || opening.label !== value) {
      return;
    }
    handoff.current = null;
    if (opening.reason !== 'first') {
      return;
    }
    return focusFirstLink(value);
  }, [value]);

  const close = useCallback(() => setOpen({ pathname, value: null }), [pathname]);
  const menus = useMenuDestinations(
    mobile,
    menuClass,
    close,
    pendingInMenu ? trainingEntry?.cancelPendingEntry : undefined,
  );
  const navigationMenuOnValueChange = useCallback<
    NonNullable<React.ComponentProps<typeof NavigationMenu>['onValueChange']>
  >(
    (next, details) => {
      if (pendingInMenu && details.reason === 'trigger-hover') {
        details.cancel();
        return;
      }
      if (pendingInMenu && next !== value) {
        trainingEntry?.cancelPendingEntry?.();
      }
      handoff.current = null;
      setOpen({ pathname, value: next });
    },
    [pendingInMenu, value, trainingEntry, handoff, setOpen, pathname],
  );
  return (
    <NavigationMenu
      ref={focusRef}
      value={value}
      onValueChange={navigationMenuOnValueChange}
      mobilePopup={mobile}
      className={menuClass}
    >
      <NavigationMenuList current={current}>
        {!mobile && <HomeNavigationItem active={pathname === home.href} />}
        {menus.map(({ label, groups, onCurrentDestination, onTrainingEntry }) => (
          <NavigationMenuItem key={label} value={label}>
            <MenuHighlightItem value={label}>
              <NavigationMenuTrigger
                data-header-control={label}
                data-current-section={!mobile && current === label ? '' : undefined}
              >
                {label}
              </NavigationMenuTrigger>
            </MenuHighlightItem>
            <NavigationMenuContent
              data-slot="navigation-menu-content"
              className="header-menu-content"
            >
              <HeaderMenuGroups
                groups={groups}
                current={containsCurrentPage(groups, pathname) ? pathname : null}
                onCurrentDestination={onCurrentDestination}
                onTrainingEntry={onTrainingEntry}
              />
            </NavigationMenuContent>
          </NavigationMenuItem>
        ))}
      </NavigationMenuList>
    </NavigationMenu>
  );
}
