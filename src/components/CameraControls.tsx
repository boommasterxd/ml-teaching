import { AlertCircle } from './icons/alert-circle';
import Button from './Button';
import { Pause } from './icons/pause';
import { Play } from './icons/play';
import { Spinner } from './ui/spinner';
import { SwitchCamera } from './icons/switch-camera';
import { VideoOff } from './icons/video-off';
import { cn } from '@/lib/utils';

export interface CameraView {
  stream: MediaStream | null;
  facingMode: 'user' | 'environment';
  active: boolean;
  pending: boolean;
  failed: boolean;
  onToggle: () => void;
  onSwitch: () => void;
}

export default function CameraControls({
  camera,
  onStartIntent,
}: {
  camera: CameraView;
  onStartIntent?: () => void;
}) {
  const { active, stream, pending, failed, onToggle, onSwitch } = camera;
  const startLabel = failed ? 'Kamera erneut starten' : 'Kamera aktivieren';
  const label = active ? 'Kamera pausieren' : startLabel;
  const inactiveLabel = failed ? 'Keine Kameraverbindung' : 'Kamera aus';
  const Icon = active ? Pause : Play;
  const prepare = active ? undefined : onStartIntent;
  const cameraOff = !pending && !failed;
  const showError = !pending && failed;
  return (
    <>
      {!stream && (
        <p
          aria-live="polite"
          className={cn(
            'absolute inset-0 flex items-center justify-center gap-2 px-3 text-center text-sm text-media-foreground',
            showError && 'flex-col',
          )}
        >
          {pending && <Spinner aria-hidden="true" />}
          {showError && <AlertCircle aria-hidden="true" size={24} animateOnView />}
          {cameraOff && <VideoOff aria-hidden="true" size={24} animateOnView />}
          <span className={showError ? undefined : 'sr-only'}>
            {pending ? 'Kamera wird verbunden …' : inactiveLabel}
          </span>
        </p>
      )}
      <Button
        variant="secondary"
        size="icon"
        className="control-focus-media absolute bottom-2 left-2 size-11 shadow-sm"
        aria-label={label}
        title={label}
        onClick={onToggle}
        onPointerEnter={prepare}
        onPointerDown={prepare}
        onFocus={prepare}
      >
        <Icon data-icon aria-hidden="true" />
      </Button>
      <Button
        variant="secondary"
        size="icon"
        className="control-focus-media absolute right-2 bottom-2 size-11 shadow-sm"
        aria-label="Kamera wechseln"
        title="Kamera wechseln"
        aria-disabled={!stream || undefined}
        onClick={stream ? onSwitch : undefined}
      >
        <SwitchCamera data-icon aria-hidden="true" />
      </Button>
    </>
  );
}
