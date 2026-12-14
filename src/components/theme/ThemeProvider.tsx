'use client';

import { type ReactNode, createContext, useContext, useMemo } from 'react';
import type { ThemeSelection } from '@/lib/theme';
import { ThemeToggler } from '@animate-ui/react/primitives/effects/theme-toggler';
import { useThemePreference } from './useThemePreference';

type ThemeContextValue = Pick<
  ReturnType<typeof useThemePreference>,
  'preference' | 'setRemember'
> & { select: (selection: ThemeSelection) => void };
const ThemeContext = createContext<ThemeContextValue | null>(null);

export function useTheme() {
  const value = useContext(ThemeContext);
  if (!value) {
    throw new Error('Theme controls require ThemeProvider.');
  }
  return value;
}

function ThemeValues({
  children,
  preference,
  select,
  setRemember,
  toggleTheme,
}: Pick<ReturnType<typeof useThemePreference>, 'select' | 'preference' | 'setRemember'> & {
  children: ReactNode;
  toggleTheme: Parameters<ReturnType<typeof useThemePreference>['select']>[1];
}) {
  const value = useMemo<ThemeContextValue>(
    () => ({ preference, select: (theme) => select(theme, toggleTheme), setRemember }),
    [preference, select, toggleTheme, setRemember],
  );
  return <ThemeContext value={value}>{children}</ThemeContext>;
}
export function ThemeProvider({ children }: { children: ReactNode }) {
  const { preference, select, setRemember, finishWipe } = useThemePreference();
  // Keep the primitive's constant reset style in the hashed static HTML.
  return (
    <ThemeToggler
      theme={preference.selection}
      resolvedTheme={preference.resolved}
      setTheme={finishWipe}
      direction="ltr"
    >
      {({ toggleTheme }) => (
        <ThemeValues
          preference={preference}
          select={select}
          toggleTheme={toggleTheme}
          setRemember={setRemember}
        >
          {children}
        </ThemeValues>
      )}
    </ThemeToggler>
  );
}
