'use client';

import { Alert, AlertDescription } from '../ui/alert';
import { DialogBody, DialogDescription, DialogFooter, DialogTitle } from '../ui/dialog';
import { type ReactNode, useCallback, useMemo, useState } from 'react';
import SetupStepTransition, { type SetupStep } from './SetupStepTransition';
import AnimatedLink from '../AnimatedLink';
import Button from '../Button';
import CameraStep from './CameraStep';
import ConsentStep from './ConsentStep';
import Dialog from '../Dialog';
import LoadingStep from './LoadingStep';
import ModalContent from '../ModalContent';
import { RotateCcw } from '../icons/rotate-ccw';
import SetupActionFooter from './SetupActionFooter';
import { Spinner } from '../ui/spinner';
const animatedLinkTransitionTypes = ['nav-back'];

interface TrainingSetupDialogProps {
  initialContent: boolean;
  step: SetupStep | null;
  open?: boolean;
  restoreFocus?: boolean;
  onExited?: () => void;
  loadingText: string;
  onWithdrawConsent: () => void;
  onWithdrawIntent?: () => void;
  onDeclineConsent: (withdraw: boolean) => void;
  onDeclineIntent?: () => void;
  declineConsentHref?: string;
  onConfirmConsentIntent?: () => void;
  onConfirmConsent: (remember: boolean) => void;
  onDeclineCamera: () => void;
  onConfirmCamera: () => void;
  cameraPending?: boolean;
  cameraError?: string;
  onRetryCamera?: () => void;
  onRetryModel?: () => void;
  workspaceFailed?: boolean;
  onRetryWorkspace?: () => void;
}

function WorkspaceStep({
  failed,
  onRetry,
  cancelAction,
}: {
  failed: boolean;
  onRetry?: () => void;
  cancelAction: ReactNode;
}) {
  const [attempted, setAttempted] = useState(false);
  const buttonOnClick = useCallback(() => {
    if (!failed) {
      return;
    }
    setAttempted(true);
    onRetry?.();
  }, [failed, setAttempted, onRetry]);
  return (
    <>
      <DialogTitle id="workspace-modal-title" tabIndex={-1}>
        Bildtraining vorbereiten
      </DialogTitle>
      <DialogBody>
        <div id="workspace-modal-desc">
          {failed ? (
            <Alert variant="destructive" role="alert">
              <AlertDescription>Das Bildtraining konnte nicht starten.</AlertDescription>
            </Alert>
          ) : (
            <DialogDescription className="flex items-center gap-2" aria-live="polite">
              <Spinner aria-hidden="true" /> Das Bildtraining wird vorbereitet …
            </DialogDescription>
          )}
        </div>
      </DialogBody>
      <DialogFooter layout="auto-fit">
        {cancelAction}
        {(failed || attempted) && (
          <Button aria-disabled={!failed || undefined} onClick={buttonOnClick}>
            Erneut versuchen
          </Button>
        )}
      </DialogFooter>
    </>
  );
}

function ModelLoadError({
  declineAction,
  onRetryModel,
  withdrawAction,
}: {
  declineAction: ReactNode;
  onRetryModel?: () => void;
  withdrawAction: ReactNode;
}) {
  return (
    <>
      <DialogTitle id="error-modal-title" tabIndex={-1}>
        KI-Modell konnte nicht geladen werden
      </DialogTitle>
      <DialogBody tabIndex={0} aria-labelledby="error-modal-title">
        <DialogDescription id="error-modal-desc">Prüfe deine Internetverbindung.</DialogDescription>
      </DialogBody>
      <SetupActionFooter>
        {declineAction}
        {withdrawAction}
        <Button onClick={onRetryModel}>Erneut versuchen</Button>
      </SetupActionFooter>
    </>
  );
}

function SetupWithdrawalAction({
  showIcon,
  onWithdrawConsent,
  onWithdrawIntent,
}: Pick<TrainingSetupDialogProps, 'onWithdrawConsent' | 'onWithdrawIntent'> & {
  showIcon: boolean;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      onClick={onWithdrawConsent}
      onPointerEnter={onWithdrawIntent}
      onPointerDown={onWithdrawIntent}
      onFocus={onWithdrawIntent}
    >
      {showIcon && <RotateCcw data-icon="inline-start" aria-hidden="true" />}
      Einwilligung widerrufen
    </Button>
  );
}

function SetupCancelAction({
  href,
  onIntent,
  onCancel,
}: {
  href?: string;
  onIntent?: () => void;
  onCancel: () => void;
}) {
  return href ? (
    <AnimatedLink href={href} variant="secondary" transitionTypes={animatedLinkTransitionTypes}>
      Abbrechen
    </AnimatedLink>
  ) : (
    <Button
      type="button"
      variant="secondary"
      onPointerEnter={onIntent}
      onFocus={onIntent}
      onPointerDown={onIntent}
      onClick={onCancel}
    >
      Abbrechen
    </Button>
  );
}

function useSetupActions({
  step,
  onDeclineConsent,
  onDeclineCamera,
  declineConsentHref,
  onDeclineIntent,
  onWithdrawConsent,
  onWithdrawIntent,
}: TrainingSetupDialogProps) {
  const dismiss = useCallback(
    () => onDeclineConsent(step === 'workspace'),
    [onDeclineConsent, step],
  );
  const decline = {
    consent: dismiss,
    camera: onDeclineCamera,
    loading: undefined,
    error: dismiss,
    workspace: dismiss,
  };
  const declineAction = useMemo(
    () => (
      <SetupCancelAction
        href={step === 'workspace' ? undefined : declineConsentHref}
        onIntent={onDeclineIntent}
        onCancel={dismiss}
      />
    ),
    [step, declineConsentHref, onDeclineIntent, dismiss],
  );
  const withdrawAction = useMemo(
    () => (
      <SetupWithdrawalAction
        showIcon={step === 'loading'}
        onWithdrawConsent={onWithdrawConsent}
        onWithdrawIntent={onWithdrawIntent}
      />
    ),
    [step, onWithdrawConsent, onWithdrawIntent],
  );

  return { decline, declineAction, withdrawAction };
}
export default function TrainingSetupDialog(props: TrainingSetupDialogProps) {
  const { decline, declineAction, withdrawAction } = useSetupActions(props);
  const {
    initialContent,
    step,
    open = step !== null,
    onExited,
    restoreFocus = !onExited,
    loadingText,
    onConfirmConsentIntent,
    onConfirmConsent,
    onDeclineCamera,
    onConfirmCamera,
    cameraPending,
    cameraError,
    onRetryCamera,
    onRetryModel,
    workspaceFailed = false,
    onRetryWorkspace,
  } = props;
  return (
    <Dialog
      initialContent={initialContent}
      isOpen={open}
      labelledBy={`${step}-modal-title`}
      describedBy={`${step}-modal-desc`}
      onClose={step ? decline[step] : undefined}
      restoreFocus={restoreFocus}
      onExited={onExited}
    >
      <ModalContent className="@container/training-setup max-w-xl [--dialog-padding:1rem] sm:[--dialog-padding:1.5rem]">
        {step && (
          <SetupStepTransition step={step} animateHeight={step !== 'camera' || !cameraError}>
            {step === 'consent' && (
              <ConsentStep
                declineAction={declineAction}
                onConfirmIntent={onConfirmConsentIntent}
                onConfirm={onConfirmConsent}
              />
            )}
            {step === 'loading' && (
              <LoadingStep loadingText={loadingText} withdrawAction={withdrawAction} />
            )}
            {step === 'camera' && (
              <CameraStep
                onDecline={onDeclineCamera}
                onConfirm={onConfirmCamera}
                pending={cameraPending}
                error={cameraError}
                onRetry={onRetryCamera}
                withdrawAction={withdrawAction}
              />
            )}
            {step === 'error' && (
              <ModelLoadError
                declineAction={declineAction}
                onRetryModel={onRetryModel}
                withdrawAction={withdrawAction}
              />
            )}
            {step === 'workspace' && (
              <WorkspaceStep
                failed={workspaceFailed}
                onRetry={onRetryWorkspace}
                cancelAction={declineAction}
              />
            )}
          </SetupStepTransition>
        )}
      </ModalContent>
    </Dialog>
  );
}
