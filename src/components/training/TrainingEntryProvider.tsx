'use client';

import {
  type ReactNode,
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useState,
} from 'react';
import {
  type RememberedTrainingConsent,
  clearRememberedTrainingConsent,
  readRememberedTrainingConsent,
  writeRememberedTrainingConsent,
} from '@/lib/training-consent-storage';
import { type TrainingEngine, useTrainingEngine } from '@/hooks/useTrainingEngine';
import {
  TrainingEntryContext,
  type TrainingEntryOptions,
  TrainingSessionContext,
} from './TrainingEntryContext';
import { getPreparedTrainingWorkspace, loadTrainingWorkspace } from './training-workspace-loader';
import { usePathname, useRouter } from 'next/navigation';
import type { SetupStep } from '../modals/SetupStepTransition';
import TrainingConsentControls from './TrainingConsentControls';
import TrainingWithdrawalFeedback from './TrainingWithdrawalFeedback';
import { flushSync } from 'react-dom';
import { learningPaths } from '@/lib/learning-paths';
import { prepareToastViewport } from '../toast-loader';
import { toast } from '@/lib/toast';
import { useDeferredModule } from '@/hooks/use-deferred-module';
import { useRememberedConsent } from './use-remembered-consent';

type Entry = {
  source: string;
  trigger: HTMLElement | null;
  opener: HTMLElement | null;
  onReady?: () => void;
  phase: 'setup' | 'cancelled' | 'moving';
};

function loadSetup() {
  return import('../modals/TrainingSetupDialog');
}

function getStep(engine: TrainingEngine, workspaceReady: boolean): SetupStep {
  if (!engine.consent.hasConsented) {
    return 'consent';
  }
  if (engine.resourceLoadFailed || engine.error?.category === 'model') {
    return 'error';
  }
  if (finishAllowed(engine) && !workspaceReady) {
    return 'workspace';
  }
  if (!engine.canUseModels || engine.consent.restored) {
    return 'loading';
  }
  return 'camera';
}

function finishAllowed(engine: TrainingEngine) {
  return (
    engine.canUseModels &&
    !engine.consent.showCameraModal &&
    (!engine.consent.cameraConsent || engine.camera.stream !== null)
  );
}

function acceptTrainingConsent(
  remember: boolean,
  grant: TrainingEngine['consent']['grantConsent'],
  setRemembered: (record: RememberedTrainingConsent | null) => void,
) {
  prepareToastViewport();
  grant(remember);
  if (remember) {
    setRemembered(readRememberedTrainingConsent());
  }
}

import { useTrainingWithdrawal } from './use-training-withdrawal';
function useEntryVisit() {
  const router = useRouter();
  const pathname = usePathname();
  const inTraining = pathname === learningPaths.imagePractice;
  const setup = useDeferredModule(loadSetup);
  const workspace = useDeferredModule(loadTrainingWorkspace, getPreparedTrainingWorkspace());
  const { module } = setup;
  const [entry, setEntry] = useState<Entry | null>(null);
  const [visit, setVisit] = useState<{
    pathname: string | null;
    handoff: boolean;
  }>({
    pathname,
    handoff: false,
  });
  const activeEntry = entry?.source === pathname ? entry : null;
  const { engine, ResourceHost, resourceProps } = useTrainingEngine(
    inTraining || Boolean(activeEntry && activeEntry.phase !== 'cancelled' && module),
    inTraining,
  );
  const { consent, clearError } = engine;
  const { reset, restore } = consent;

  if (visit.pathname !== pathname) {
    const handoff = inTraining && entry?.phase === 'moving';
    setVisit({ pathname, handoff });
    setEntry(null);
    if (!handoff) {
      reset();
      clearError();
    }
  }

  const { remembered, setRemembered } = useRememberedConsent(
    pathname,
    inTraining && !visit.handoff ? restore : undefined,
  );

  return {
    router,
    pathname,
    inTraining,
    setup,
    workspace,
    entry,
    setEntry,
    visit,
    setVisit,
    activeEntry,
    engine,
    ResourceHost,
    resourceProps,
    remembered,
    setRemembered,
  };
}
function useTrainingEntryState() {
  const state = useEntryVisit();
  const { pathname, inTraining, setup, workspace, setEntry, setVisit, activeEntry, engine } = state;
  const { module, prepare } = setup;
  const { prepare: prepareWorkspace } = workspace;
  const {
    clearError,
    prepareResources,
    consent: { restore, cancel },
  } = engine;
  const prepareEntry = useCallback(() => {
    prepare();
    prepareResources();
    prepareWorkspace();
  }, [prepare, prepareResources, prepareWorkspace]);
  const openEntry = useCallback(
    (trigger: HTMLElement | null, options?: TrainingEntryOptions) => {
      if (!pathname || inTraining || activeEntry) {
        return;
      }
      const saved = readRememberedTrainingConsent();
      if (saved) {
        restore(saved);
      }
      setEntry({
        source: pathname,
        trigger,
        opener: options ? options.opener : trigger,
        onReady: options?.onReady,
        phase: 'setup',
      });
      prepareEntry();
    },
    [pathname, inTraining, activeEntry, prepareEntry, restore, setEntry],
  );
  const pendingTrigger =
    activeEntry?.phase === 'setup' && !module && !setup.failed ? activeEntry.trigger : null;
  const cancelPendingEntry = useCallback(() => {
    if (!pendingTrigger) {
      return;
    }
    setEntry(null);
    cancel();
    clearError();
  }, [pendingTrigger, cancel, clearError, setEntry]);
  const actions = useMemo(
    () => ({ openEntry, prepareEntry, pendingTrigger, cancelPendingEntry }),
    [openEntry, prepareEntry, pendingTrigger, cancelPendingEntry],
  );
  const withdrawal = useTrainingWithdrawal(pathname, inTraining);

  function closeEntry() {
    if (!activeEntry) {
      return;
    }
    if (module) {
      setEntry({ ...activeEntry, phase: 'cancelled' });
    } else {
      setEntry(null);
      activeEntry.trigger?.focus({ preventScroll: true });
    }
    cancel();
    clearError();
  }

  return {
    ...state,
    clearHandoff: () => setVisit((current) => ({ ...current, handoff: false })),
    actions,
    withdrawal,
    closeEntry,
  };
}

function usePageHideReset(state: ReturnType<typeof useTrainingEntryState>) {
  const {
    engine: { consent, clearError },
    remembered,
    activeEntry,
    setRemembered,
    setEntry,
    clearHandoff,
  } = state;
  const [workspaceVersion, setWorkspaceVersion] = useState(0);
  const resetForPageHide = useEffectEvent(() => {
    clearRememberedTrainingConsent();
    if (!remembered && !consent.hasConsented && !activeEntry) {
      return;
    }
    // A cached document can return with the same React tree. Clear it before the freeze.
    flushSync(() => {
      consent.cancel();
      clearError();
      setRemembered(null);
      setEntry(null);
      clearHandoff();
      setWorkspaceVersion((version) => version + 1);
    });
  });

  useEffect(() => {
    const handlePageHide = () => resetForPageHide();
    window.addEventListener('pagehide', handlePageHide);
    return () => window.removeEventListener('pagehide', handlePageHide);
  }, []);

  return { workspaceVersion, setWorkspaceVersion };
}
function useTrainingEntryFlow() {
  const state = useTrainingEntryState();
  const { workspaceVersion, setWorkspaceVersion } = usePageHideReset(state);
  const {
    router,
    inTraining,
    setup,
    workspace,
    engine,
    ResourceHost,
    resourceProps,
    visit,
    clearHandoff,
    activeEntry,
    setEntry,
    actions,
    withdrawal,
    remembered,
    setRemembered,
    closeEntry,
  } = state;
  const { module, failed } = setup;
  const { consent, clearError } = engine;
  const complete =
    activeEntry?.phase === 'setup' && Boolean(module && workspace.module) && finishAllowed(engine);

  function clearTrainingConsent() {
    clearRememberedTrainingConsent();
    setRemembered(null);
    if (activeEntry) {
      closeEntry();
    } else {
      consent.cancel();
      clearError();
      if (inTraining) {
        clearHandoff();
      }
    }
  }

  function revokeConsent(waitForSettings = false) {
    clearTrainingConsent();
    if (inTraining) {
      setWorkspaceVersion((version) => version + 1);
    }
    withdrawal.begin(
      waitForSettings || Boolean(activeEntry && module),
      activeEntry?.opener ?? null,
    );
  }

  function finishClose() {
    if (!activeEntry || window.location.pathname !== activeEntry.source) {
      return;
    }
    if (activeEntry.phase === 'cancelled') {
      setEntry(null);
      if (withdrawal.active) {
        withdrawal.showAfterExit();
      } else {
        activeEntry.opener?.focus({ preventScroll: true });
      }
    } else if (complete) {
      setEntry({ ...activeEntry, phase: 'moving' });
      router.push(learningPaths.imagePractice, { transitionTypes: ['nav-forward'] });
    }
  }

  return {
    actions,
    engine,
    ResourceHost,
    resourceProps,
    pendingArrival: visit.handoff,
    workspaceVersion,
    revokeConsent,
    clearTrainingConsent,
    withdrawal,
    grantConsent: (remember: boolean) =>
      acceptTrainingConsent(remember, consent.grantConsent, setRemembered),
    inTraining,
    activeEntry,
    complete,
    workspace,
    Setup: module?.default,
    failed,
    remembered,
    setRemembered,
    closeEntry,
    finishClose,
  };
}

export default function TrainingEntryProvider({ children }: { children: ReactNode }) {
  const flow = useTrainingEntryFlow();
  const { actions, engine, pendingArrival, workspaceVersion, revokeConsent, grantConsent } = flow;
  const { inTraining, activeEntry, remembered, setRemembered, withdrawal } = flow;
  const { ResourceHost, resourceProps } = flow;
  const { consent } = engine;
  const revokeCamera = useCallback(() => {
    if (inTraining) {
      engine.revokeCamera();
    } else if (remembered?.camera === 'allowed') {
      writeRememberedTrainingConsent(remembered.expiresAt, 'declined', true);
    }
    setRemembered(readRememberedTrainingConsent());
  }, [inTraining, engine, remembered, setRemembered]);
  return (
    <TrainingEntryContext value={actions}>
      <TrainingSessionContext
        value={useMemo(
          () => ({
            engine,
            pendingArrival,
            workspaceVersion,
            revokeConsent: () => revokeConsent(),
            clearTrainingConsent: flow.clearTrainingConsent,
            prepareWithdrawal: withdrawal.prepare,
            setupSuppressed: Boolean(withdrawal.active),
            grantConsent,
          }),
          [engine, pendingArrival, workspaceVersion, revokeConsent, flow, withdrawal, grantConsent],
        )}
      >
        {children}
      </TrainingSessionContext>
      {ResourceHost && <ResourceHost {...resourceProps} />}
      <TrainingEntryOverlay flow={flow} />
      <TrainingConsentControls
        visible={Boolean(remembered || (inTraining && consent.hasConsented))}
        blocked={
          Boolean(activeEntry || withdrawal.active) || (inTraining && consent.showConsentModal)
        }
        canRevokeCamera={
          inTraining
            ? consent.cameraConsent || consent.restored?.camera === 'allowed'
            : remembered?.camera === 'allowed'
        }
        onRevokeCamera={revokeCamera}
        onRevokeConsent={useCallback(() => revokeConsent(true), [revokeConsent])}
        onRevokeIntent={withdrawal.prepare}
        onExited={withdrawal.showAfterExit}
      />
      <TrainingWithdrawalFeedback
        withdrawal={withdrawal}
        resourcesReleased={!engine.models.mobilenetModel && !engine.models.classifier}
      />
    </TrainingEntryContext>
  );
}

function TrainingEntryOverlay({ flow }: { flow: ReturnType<typeof useTrainingEntryFlow> }) {
  const { activeEntry, Setup, complete, failed, engine, workspace } = flow;
  const { consent } = engine;
  const [lastStep, setLastStep] = useState<SetupStep>('consent');
  const open = activeEntry?.phase === 'setup' && !complete;
  const step = open ? getStep(engine, Boolean(workspace.module)) : lastStep;
  const loading = open && !Setup && !failed;
  const onReady = activeEntry?.onReady;
  const cancel = useEffectEvent(flow.closeEntry);
  useLayoutEffect(() => {
    if (open && Setup) {
      onReady?.();
    }
  }, [open, Setup, onReady]);
  useEffect(() => {
    if (!open || Setup || !failed) {
      return;
    }
    cancel();
    toast.error('Die Einrichtung konnte nicht geladen werden. Versuche es erneut.');
  }, [open, Setup, failed]);
  useLayoutEffect(() => {
    if (!loading) {
      return;
    }
    const dismissOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) {
        return;
      }
      event.preventDefault();
      cancel();
    };
    document.addEventListener('keydown', dismissOnEscape);
    return () => document.removeEventListener('keydown', dismissOnEscape);
  }, [loading]);
  if (open && step !== lastStep) {
    setLastStep(step);
  }
  const setupOnDeclineConsent = useCallback<
    NonNullable<React.ComponentProps<NonNullable<typeof Setup>>['onDeclineConsent']>
  >(
    (withdraw) => {
      if (withdraw) {
        flow.clearTrainingConsent();
      } else {
        flow.closeEntry();
      }
    },
    [flow],
  );
  const setupOnWithdrawConsent = useCallback(() => flow.revokeConsent(), [flow]);
  if (!activeEntry) {
    return null;
  }
  if (Setup) {
    return (
      <Setup
        initialContent={false}
        step={step}
        open={open}
        onExited={flow.finishClose}
        loadingText={engine.models.loadingText}
        onWithdrawConsent={setupOnWithdrawConsent}
        onWithdrawIntent={flow.withdrawal.prepare}
        onDeclineConsent={setupOnDeclineConsent}
        onConfirmConsentIntent={engine.prepareResources}
        onConfirmConsent={flow.grantConsent}
        onDeclineCamera={consent.declineCameraConsent}
        onConfirmCamera={consent.grantCameraConsent}
        cameraPending={engine.camera.isPending}
        cameraError={engine.error?.category === 'camera' ? engine.error.message : undefined}
        onRetryCamera={engine.camera.retryCamera}
        onRetryModel={engine.retryModels}
        workspaceFailed={workspace.failed}
        onRetryWorkspace={workspace.prepare}
      />
    );
  }
  return (
    <span aria-live="polite" className="sr-only">
      {loading ? 'Einrichtung wird geladen …' : ''}
    </span>
  );
}
