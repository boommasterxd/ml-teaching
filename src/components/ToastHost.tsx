'use client';

import './ui/toast.css';
import { Alert, AlertDescription } from './ui/alert';
import { type ComponentType, useEffect, useState, useSyncExternalStore } from 'react';
import {
  TOAST_VISIBLE_LIMIT,
  getInitialToasts,
  getPendingToasts,
  subscribeToPendingToasts,
  toast,
} from '@/lib/toast';
import Button from './Button';
import { X } from './icons/x';
import { loadToaster } from './toast-loader';

function dismissNotification(event: React.MouseEvent<HTMLButtonElement>) {
  const { notification } = event.currentTarget.dataset;
  if (notification) {
    toast.dismiss(notification);
  }
}
/** Only load the viewport after an action produces a notification. */
export default function ToastHost() {
  const pending = useSyncExternalStore(
    subscribeToPendingToasts,
    getPendingToasts,
    getInitialToasts,
  );
  const [Toaster, setToaster] = useState<ComponentType | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (pending.length === 0 || Toaster) {
      return;
    }
    let active = true;
    void loadToaster().then(
      ({ Toaster: Loaded }) => {
        if (active) {
          setToaster(() => Loaded);
        }
      },
      () => {
        if (active) {
          setFailed(true);
        }
      },
    );
    return () => {
      active = false;
    };
  }, [pending, Toaster]);

  if (Toaster) {
    return <Toaster />;
  }
  if (!failed || pending.length === 0) {
    return null;
  }

  return (
    <div className="app-toast-viewport flex flex-col gap-3">
      {pending.slice(-TOAST_VISIBLE_LIMIT).map(({ id, message, description, type }) => (
        <Alert
          key={id}
          role={type === 'error' ? 'alert' : 'status'}
          variant={type === 'error' ? 'destructive' : 'default'}
          className="pointer-events-auto grid-cols-[1fr_auto] items-center bg-popover"
        >
          <AlertDescription className="col-start-1 wrap-anywhere">
            <p>{message}</p>
            {description && (
              <section
                aria-label={message}
                className="control-focus control-focus-inset max-h-[min(35dvh,16rem)] overflow-y-auto whitespace-pre-line"
              >
                {description}
              </section>
            )}
          </AlertDescription>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Meldung schließen"
            data-notification={id}
            onClick={dismissNotification}
          >
            <X aria-hidden="true" />
          </Button>
        </Alert>
      ))}
    </div>
  );
}
