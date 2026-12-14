'use client';

import {
  type ResolvedTheme,
  THEME_STORAGE_KEY,
  type ThemeSelection,
  applyTheme,
  parseTheme,
  readRememberedTheme,
  rememberTheme,
  resolveTheme,
  systemPrefersDark,
} from '@/lib/theme';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from '@/lib/toast';
import { useThemeWipe } from './useThemeWipe';

export interface ThemePreference {
  selection: ThemeSelection;
  resolved: ResolvedTheme;
  remember: boolean;
  revision: number;
}

const initial: ThemePreference = {
  selection: 'system',
  resolved: 'light',
  remember: false,
  revision: 0,
};

const rememberUnavailable =
  'Dein Browser erlaubt das Merken nicht. Die Auswahl gilt für diesen Aufruf.';

export function useThemePreference() {
  const [preference, setPreference] = useState(initial);
  const current = useRef(initial);
  const update = useCallback((next: ThemePreference) => {
    current.current = next;
    setPreference(next);
  }, []);
  const applyCurrent = useCallback(() => {
    const { selection, resolved } = current.current;
    applyTheme(selection, resolved);
  }, []);
  const { startWipe, finishWipe } = useThemeWipe(applyCurrent);
  const select = useCallback(
    (selection: ThemeSelection, toggleTheme: (selection: ThemeSelection) => void) => {
      const previous = current.current;
      const saved = !previous.remember || rememberTheme(selection);
      if (!saved) {
        toast.error(rememberUnavailable, { id: 'theme-storage' });
      }
      const resolved = resolveTheme(selection, systemPrefersDark());
      update({
        selection,
        resolved,
        remember: previous.remember && saved,
        revision: previous.revision + 1,
      });
      startWipe(selection, resolved, toggleTheme);
    },
    [startWipe, update],
  );
  const setRemember = useCallback(
    (remember: boolean) => {
      const previous = current.current;
      const saved = rememberTheme(remember ? previous.selection : null);
      if (!saved) {
        toast.error(
          remember
            ? rememberUnavailable
            : 'Die gespeicherte Auswahl konnte nicht gelöscht werden. Bitte lösche die Website-Daten in deinem Browser.',
          { id: 'theme-storage' },
        );
      }
      update({
        ...previous,
        remember: remember && saved,
      });
    },
    [update],
  );
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const applyExternal = (selection: ThemeSelection, remember: boolean) => {
      const resolved = resolveTheme(selection, media.matches);
      const previous = current.current;
      if (
        previous.selection !== selection ||
        previous.resolved !== resolved ||
        previous.remember !== remember
      ) {
        update({
          selection,
          resolved,
          remember,
          revision: previous.revision + 1,
        });
      }
      applyTheme(selection, resolved);
    };
    const stored = readRememberedTheme();
    applyExternal(stored ?? 'system', stored !== null);
    const changedSystem = () => {
      if (current.current.selection === 'system') {
        applyExternal('system', current.current.remember);
      }
    };
    const changedStorage = (event: StorageEvent) => {
      if (event.key !== null && event.key !== THEME_STORAGE_KEY) {
        return;
      }
      try {
        if (event.storageArea && event.storageArea !== window.localStorage) {
          return;
        }
      } catch {
        return;
      }
      const selection = event.key === null ? null : parseTheme(event.newValue);
      applyExternal(selection ?? 'system', selection !== null);
    };
    media.addEventListener('change', changedSystem);
    window.addEventListener('storage', changedStorage);
    return () => {
      media.removeEventListener('change', changedSystem);
      window.removeEventListener('storage', changedStorage);
    };
  }, [update]);

  return { preference, select, setRemember, finishWipe };
}
