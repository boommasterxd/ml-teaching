import { DialogBody, DialogDescription, DialogFooter, DialogTitle } from '../ui/dialog';
import type { ReactNode } from 'react';
import { Spinner } from '../ui/spinner';
const dialogTitleIcon = <Spinner aria-hidden="true" className="text-primary" />;

export default function LoadingStep({
  loadingText,
  withdrawAction,
}: {
  loadingText: string;
  withdrawAction: ReactNode;
}) {
  return (
    <div className="grid min-h-0 min-w-0 grid-rows-[minmax(0,1fr)_auto] gap-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:grid-rows-1 sm:items-center sm:gap-6">
      <div className="flex max-h-full min-w-0 flex-col gap-2">
        <DialogTitle id="loading-modal-title" tabIndex={-1} icon={dialogTitleIcon}>
          Bildtraining startet
        </DialogTitle>
        <DialogBody tabIndex={0} aria-labelledby="loading-modal-title">
          <DialogDescription id="loading-modal-desc" aria-live="polite">
            {loadingText}
          </DialogDescription>
        </DialogBody>
      </div>
      <DialogFooter layout="auto-fit">{withdrawAction}</DialogFooter>
    </div>
  );
}
