'use client';

import {
  type ReactNode,
  ViewTransition,
  addTransitionType,
  startTransition,
  useCallback,
  useMemo,
} from 'react';
import { useMotionPreference } from './use-motion-preference';

type Scope = 'training' | 'mission' | 'workspace' | 'table';

export function usePanelChange(scope: Scope) {
  const { reduce } = useMotionPreference();
  return useCallback(
    (back: boolean, commit: () => void) => {
      if (reduce) {
        commit();
        return;
      }
      startTransition(() => {
        addTransitionType(scope);
        addTransitionType(back ? 'training-back' : 'training-forward');
        commit();
      });
    },
    [reduce, scope],
  );
}

// Nested panels only capture changes initiated at their own level.
export function FlowPanel({
  scope,
  step,
  children,
}: {
  scope: Scope;
  step: string;
  children: ReactNode;
}) {
  const { reduce } = useMotionPreference();
  const update = useMemo(() => ({ default: 'none', [scope]: 'training-flow' }), [scope]);
  return (
    <ViewTransition
      name={`${scope}-panel-${step}`}
      default="none"
      update={reduce ? 'none' : update}
    >
      {children}
    </ViewTransition>
  );
}
