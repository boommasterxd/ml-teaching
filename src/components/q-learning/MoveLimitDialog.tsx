import { DialogBody, DialogDescription, DialogFooter, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import Dialog from '@/components/Dialog';
import ModalContent from '@/components/ModalContent';
import { X } from '@/components/icons/x';
import { maxMoves } from '@/lib/q-learning-command';

export default function MoveLimitDialog({
  open,
  onClose,
  next,
  random,
  resume,
}: {
  open: boolean;
  onClose: () => void;
  next: () => void;
  random: boolean;
  resume: () => void;
}) {
  return (
    <Dialog
      isOpen={open}
      labelledBy="move-limit-title"
      describedBy="move-limit-message"
      onClose={onClose}
    >
      <ModalContent>
        <div className="flex items-center justify-between gap-2">
          <DialogTitle id="move-limit-title">Der Roboter macht Pause</DialogTitle>
          <Button variant="ghost" size="icon" aria-label="Schließen" onClick={onClose}>
            <X aria-hidden="true" />
          </Button>
        </div>
        <DialogBody>
          <DialogDescription id="move-limit-message">
            Nach jeweils {maxMoves} Schritten hält der Roboter an, wenn er den Schatz noch nicht
            gefunden hat.{' '}
            {random && 'Wenn er jede Richtung auslost, kann die Suche sehr lange dauern. '}
            Mit „Weiterlaufen“ geht es vom aktuellen Feld aus weiter. Ist das Programm zu Ende,
            beginnt es dort von vorn. Du kannst die Mission auch überspringen und später
            wiederkommen.
          </DialogDescription>
        </DialogBody>
        <DialogFooter layout="auto-fit">
          <Button variant="outline" className="min-h-11" onClick={next}>
            Nächste Mission
          </Button>
          <Button className="min-h-11" onClick={resume}>
            Weiterlaufen
          </Button>
        </DialogFooter>
      </ModalContent>
    </Dialog>
  );
}
