'use client';

import './training-workspace.css';
import { type ReactNode, useCallback, useEffect, useState, useTransition } from 'react';
import TrainingClassFrame, {
  ClassManagementActions,
  trainingClassLabel,
  trainingGalleryLabel,
} from '@/components/TrainingClassFrame';
import TrainingCollectionFrame, {
  CollectionActionsFrame,
  CollectionContinue,
  TrainingWorkspaceHeader,
  collectionGridClass,
} from '@/components/TrainingCollectionFrame';
import {
  getPreparedTrainingWorkspace,
  loadTrainingWorkspace,
} from '@/components/training/training-workspace-loader';
import { useEntryViewportReady, useInitialEntry } from '@/components/ui/entry-policy';
import type { AppError } from '@/types/errors';
import CameraPreview from '@/components/CameraPreview';
import type { CameraView } from '@/components/CameraControls';
import { ML } from '@/constants';
import type { SetupStep } from '../components/modals/SetupStepTransition';
import TrainingError from '../components/TrainingError';
import TrainingGalleryFrame from '@/components/TrainingGalleryFrame';
import TrainingSetupDialog from '../components/modals/TrainingSetupDialog';
import { createInitialTrainingClasses } from '@/lib/training-class-defaults';
import { learningPaths } from '@/lib/learning-paths';
import { prepareRoute } from '@/components/prepare-route';
import { toast } from '@/lib/toast';
import { useDeferredModule } from '@/hooks/use-deferred-module';
import { useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useTrainingSession } from '@/components/training/TrainingEntryContext';
const trainingCollectionFrameActions = (
  <CollectionActionsFrame>
    <div className="invisible shrink-0" inert>
      <CollectionContinue canContinue={false} placement="bottom" />
    </div>
  </CollectionActionsFrame>
);

const initialClasses = createInitialTrainingClasses();
const ignoreCameraAction = () => {};
const inactiveCamera: CameraView = {
  stream: null,
  facingMode: 'user',
  active: false,
  pending: false,
  failed: false,
  onToggle: ignoreCameraAction,
  onSwitch: ignoreCameraAction,
};
const unattachedVideo = { current: null };

const initialActions = initialClasses.map((cls, index) => (
  <ClassManagementActions key={cls.id} cls={cls} position={index + 1} />
));
function InitialTrainingWorkspace({ notice }: { notice?: ReactNode }) {
  return (
    <>
      <TrainingWorkspaceHeader
        currentStep="images"
        ready={false}
        canTrain={false}
        canPredict={false}
      />
      {notice}
      <div className="training-panels" data-training-panel="images" inert>
        <TrainingCollectionFrame canContinue={false} actions={trainingCollectionFrameActions}>
          <div className={`mt-4 sm:mt-5 ${collectionGridClass}`} data-entry-admission="static">
            {initialClasses.map((cls, index) => (
              <TrainingClassFrame key={cls.id} cls={cls} position={index + 1}>
                <CameraPreview
                  camera={inactiveCamera}
                  classLabel={trainingClassLabel(cls, index + 1)}
                  remainingCapacity={ML.MAX_IMAGES_PER_CLASS - cls.images.length}
                  disabled
                  isRecording={false}
                  onStartRecording={ignoreCameraAction}
                  onStopRecording={ignoreCameraAction}
                  onFileUpload={ignoreCameraAction}
                  videoRef={unattachedVideo}
                  fileActions={initialActions[index]}
                />
                <TrainingGalleryFrame
                  color={cls.color}
                  label={trainingGalleryLabel(cls, index + 1)}
                />
              </TrainingClassFrame>
            ))}
          </div>
        </TrainingCollectionFrame>
      </div>
    </>
  );
}

function getSetupStep(
  engine: ReturnType<typeof useTrainingSession>['engine'],
  workspaceReady: boolean,
) {
  const { consent, models, resourceLoadFailed, canUseModels } = engine;
  if (consent.showConsentModal) {
    return 'consent';
  }
  if (resourceLoadFailed) {
    return 'error';
  }
  if (models.isModelLoading) {
    return 'loading';
  }
  if (consent.showCameraModal && canUseModels) {
    return 'camera';
  }
  return canUseModels && !workspaceReady ? 'workspace' : null;
}

function useSetupPresentation(step: SetupStep | null, canShow: boolean) {
  const requested = canShow ? step : null;
  const [lastStep, setLastStep] = useState(requested);
  const [initialSetup, setInitialSetup] = useState(step === 'consent');
  const [focusRequests, requestFocus] = useState(0);
  if (requested && requested !== lastStep) {
    setLastStep(requested);
  }
  if (!canShow && lastStep !== null) {
    setLastStep(null);
    setInitialSetup(false);
  }

  function onExited() {
    if (requested !== null || lastStep === null) {
      return;
    }
    if (lastStep === 'camera' || lastStep === 'loading' || lastStep === 'workspace') {
      requestFocus((previous) => previous + 1);
    }
    setLastStep(null);
    setInitialSetup(false);
  }

  return {
    focusRequests,
    initialSetup,
    step: canShow ? (requested ?? lastStep) : null,
    open: requested !== null,
    onExited,
    restoreFocus: true,
  };
}

function useCameraErrorNotice(error: AppError | null, canNotify: boolean) {
  useEffect(() => {
    if (canNotify && error?.category === 'camera') {
      toast.error(`${error.message} Du kannst stattdessen Bilder auswählen.`, {
        id: 'training-camera',
      });
    }
  }, [canNotify, error]);
}

function useVisitWorkspace(hasConsented: boolean) {
  const workspace = useDeferredModule(loadTrainingWorkspace, getPreparedTrainingWorkspace());
  const { prepare, module: workspaceModule } = workspace;
  useEffect(() => {
    if (hasConsented) {
      prepare();
    }
  }, [hasConsented, prepare]);

  const Workspace = hasConsented ? workspaceModule?.default : undefined;
  return { workspace, prepare, Workspace };
}
function TrainingVisit({
  initialWorkspace,
  breadcrumbs,
}: {
  initialWorkspace: boolean;
  breadcrumbs?: ReactNode;
}) {
  const router = useRouter();
  const {
    engine,
    pendingArrival,
    revokeConsent,
    clearTrainingConsent,
    grantConsent,
    setupSuppressed,
    prepareWithdrawal,
  } = useTrainingSession();
  const { error, consent, models } = engine;
  const [leavingWorkspace, startLeavingWorkspace] = useTransition();
  const initialDocument = useInitialEntry();
  const entryViewportReady = useEntryViewportReady();
  const { workspace, prepare, Workspace } = useVisitWorkspace(consent.hasConsented);
  const setupStep = getSetupStep(engine, Boolean(Workspace));
  const { initialSetup, focusRequests, ...setup } = useSetupPresentation(
    setupStep,
    !leavingWorkspace && !setupSuppressed && (initialDocument || entryViewportReady),
  );
  const blocked = setupStep !== null || setup.step !== null;
  const ready = !blocked && !initialSetup && engine.canUseModels && entryViewportReady;
  useCameraErrorNotice(error, entryViewportReady && setup.step === null);
  const prepareReturn = useCallback(() => prepareRoute(router, learningPaths.images), [router]);
  const declineConsent = useCallback(
    () => router.push(learningPaths.images, { transitionTypes: ['nav-back'] }),
    [router],
  );
  const dismissSetup = useCallback(
    (withdraw: boolean) => {
      if (withdraw) {
        clearTrainingConsent();
        startLeavingWorkspace(declineConsent);
      } else {
        declineConsent();
      }
    },
    [startLeavingWorkspace, declineConsent, clearTrainingConsent],
  );
  const prepareConsent = useCallback(() => {
    prepare();
    engine.prepareResources();
  }, [prepare, engine]);
  const notice = useMemo(
    () =>
      error?.category === 'model' &&
      setup.step === null && (
        <TrainingError
          message={error.message}
          onReturn={declineConsent}
          onReturnIntent={prepareReturn}
        />
      ),
    [error, setup, declineConsent, prepareReturn],
  );

  return (
    <div className="bg-background text-foreground pb-10 sm:pb-16">
      <div className="training-workspace" inert={blocked}>
        {breadcrumbs}
        {Workspace ? (
          <Workspace
            ready={ready}
            focusRequest={focusRequests + Number(pendingArrival)}
            notice={notice}
          />
        ) : (
          <InitialTrainingWorkspace notice={notice} />
        )}
      </div>
      <TrainingSetupDialog
        initialContent={initialDocument && initialWorkspace && initialSetup}
        {...setup}
        loadingText={models.loadingText}
        onDeclineConsent={dismissSetup}
        onDeclineIntent={prepareReturn}
        declineConsentHref={learningPaths.images}
        onConfirmConsentIntent={prepareConsent}
        onConfirmConsent={grantConsent}
        onWithdrawConsent={revokeConsent}
        onWithdrawIntent={prepareWithdrawal}
        onDeclineCamera={consent.declineCameraConsent}
        onConfirmCamera={consent.grantCameraConsent}
        onRetryModel={engine.retryModels}
        workspaceFailed={workspace.failed}
        onRetryWorkspace={prepare}
      />
    </div>
  );
}

/** Keep the build-rendered setup in place while a visit loads its workspace. */
export default function TrainingPage({ breadcrumbs }: { breadcrumbs?: ReactNode }) {
  const { workspaceVersion } = useTrainingSession();
  return (
    <TrainingVisit
      key={workspaceVersion}
      initialWorkspace={workspaceVersion === 0}
      breadcrumbs={breadcrumbs}
    />
  );
}
