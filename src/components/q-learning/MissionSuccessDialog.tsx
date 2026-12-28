'use client';

import { DialogBody, DialogDescription, DialogFooter, DialogTitle } from '@/components/ui/dialog';
import { AlertCircle } from '@/components/icons/alert-circle';
import { Button } from '@/components/ui/button';
import { CheckCircle2 } from '@/components/icons/check-circle2';
import Dialog from '@/components/Dialog';
import ModalContent from '@/components/ModalContent';
import { useShouldReduceMotion } from '@animate-ui/react/utils/motion';

export default function MissionSuccessDialog({
  open,
  goalOnly,
  insight,
  final,
  onClose,
  onNext,
}: {
  open: boolean;
  goalOnly: boolean;
  insight: string;
  final: boolean;
  onClose: () => void;
  onNext: () => void;
}) {
  const reduceMotion = useShouldReduceMotion();
  return (
    <Dialog
      isOpen={open}
      labelledBy="mission-success-title"
      describedBy="mission-success-message"
      onClose={onClose}
    >
      <ModalContent
        maxWidth="lg"
        className="text-center [--dialog-gap:1.25rem] [--dialog-padding:1rem] sm:[--dialog-padding:1.5rem]"
      >
        {goalOnly ? (
          <AlertCircle
            className="mx-auto size-[min(4rem,16dvh)] shrink-0 text-primary"
            aria-hidden="true"
          />
        ) : (
          <CheckCircle2
            className="mx-auto size-[min(4rem,16dvh)] shrink-0 text-success"
            animate={open && !reduceMotion}
            persistOnAnimateEnd
            aria-hidden="true"
          />
        )}
        <div className="flex min-h-0 flex-col gap-2">
          <DialogTitle id="mission-success-title" className="text-xl">
            {goalOnly ? 'Schatz gefunden, Mission noch offen' : 'Mission geschafft!'}
          </DialogTitle>
          <DialogBody tabIndex={0} aria-labelledby="mission-success-title">
            <DialogDescription id="mission-success-message">{insight}</DialogDescription>
          </DialogBody>
        </div>
        <DialogFooter layout="auto-fit">
          {goalOnly || final ? (
            <Button className="min-h-11" onClick={onClose}>
              {goalOnly ? 'Weiterarbeiten' : 'Schließen'}
            </Button>
          ) : (
            <>
              <Button variant="outline" className="min-h-11" onClick={onClose}>
                Hier bleiben
              </Button>
              <Button className="min-h-11" onClick={onNext}>
                Nächste Mission
              </Button>
            </>
          )}
        </DialogFooter>
      </ModalContent>
    </Dialog>
  );
}
