'use client';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from '../ui/alert-dialog';
import { DialogBody, DialogFooter, DialogHeading } from '../ui/dialog';
import { useCallback, useMemo, useRef } from 'react';
import { Button } from '../ui/button';
import ModalContent from '../ModalContent';
import { ShieldCheck } from '../icons/shield-check';
import { cn } from '@/lib/utils';
import { useDialogReturnFocus } from '../dialog-state';

interface TrainingConsentDialogProps {
  isOpen: boolean;
  canRevokeCamera: boolean;
  onClose: () => void;
  onRevokeCamera: () => void;
  onRevokeConsent: () => void;
  onRevokeIntent: () => void;
  onExited: () => void;
}

function useSettingsContent({
  isOpen,
  canRevokeCamera,
  onClose,
  onRevokeCamera,
  onRevokeConsent,
  onRevokeIntent,
}: TrainingConsentDialogProps) {
  const closeButton = useRef<HTMLButtonElement>(null);
  const actionLayout = 'h-auto min-h-11 py-1 leading-tight whitespace-normal';

  const alertDialogActionOnClick = useCallback(() => {
    onClose();
    onRevokeConsent();
  }, [onClose, onRevokeConsent]);
  const buttonOnClick = useCallback(() => {
    onClose();
    onRevokeCamera();
  }, [onClose, onRevokeCamera]);
  const dialogHeadingIcon = useMemo(
    () => <ShieldCheck animate={isOpen} aria-hidden="true" />,
    [isOpen],
  );
  const alertDialogContentRender = useMemo(
    () => (
      <ModalContent
        className={cn(
          '[--dialog-gap:1.25rem] [--dialog-padding:1rem] sm:[--dialog-padding:1.5rem]',
          canRevokeCamera && 'sm:max-w-xl',
        )}
      >
        <DialogHeading icon={dialogHeadingIcon}>
          <AlertDialogTitle
            id="training-settings-title"
            className="text-lg leading-tight font-semibold"
          >
            Einstellungen zum Bildtraining
          </AlertDialogTitle>
        </DialogHeading>
        <DialogBody tabIndex={0} aria-labelledby="training-settings-title">
          <AlertDialogDescription className="text-sm leading-relaxed text-muted-foreground">
            Ein Widerruf beendet das Bildtraining und löscht vorhandene Trainingsdaten.
          </AlertDialogDescription>
        </DialogBody>
        <DialogFooter
          className={cn(canRevokeCamera && 'sm:grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)]')}
        >
          <AlertDialogCancel ref={closeButton} className={actionLayout}>
            Schließen
          </AlertDialogCancel>
          {canRevokeCamera && (
            <Button
              type="button"
              variant="outline"
              className={actionLayout}
              onClick={buttonOnClick}
            >
              Kamera ausschalten
            </Button>
          )}
          <AlertDialogAction
            type="button"
            className={actionLayout}
            onPointerEnter={onRevokeIntent}
            onPointerDown={onRevokeIntent}
            onFocus={onRevokeIntent}
            onClick={alertDialogActionOnClick}
          >
            Einwilligung widerrufen
          </AlertDialogAction>
        </DialogFooter>
      </ModalContent>
    ),
    [
      canRevokeCamera,
      dialogHeadingIcon,
      closeButton,
      actionLayout,
      buttonOnClick,
      onRevokeIntent,
      alertDialogActionOnClick,
    ],
  );
  return { closeButton, alertDialogContentRender };
}
export default function TrainingConsentDialog(props: TrainingConsentDialogProps) {
  const { isOpen, onClose, onExited } = props;
  const opener = useDialogReturnFocus(isOpen);
  const { closeButton, alertDialogContentRender } = useSettingsContent(props);
  return (
    <AlertDialog
      open={isOpen}
      onOpenChange={useCallback(
        (open) => {
          if (!open) {
            onClose();
          }
        },
        [onClose],
      )}
    >
      <AlertDialogContent
        aria-modal
        ref={opener}
        initialFocus={closeButton}
        finalFocus={false}
        onExited={onExited}
        render={alertDialogContentRender}
      />
    </AlertDialog>
  );
}
