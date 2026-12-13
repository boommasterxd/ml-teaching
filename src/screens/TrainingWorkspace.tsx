'use client';

import { Alert, AlertDescription } from '../components/ui/alert';
import {
  type Dispatch,
  type ReactNode,
  type SetStateAction,
  addTransitionType,
  startTransition,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { type TrainingStep, useTrainingPanelLoading } from '../components/training-panel-loading';
import { TrainingWorkspaceHeader, trainingSteps } from '@/components/TrainingCollectionFrame';
import Button from '../components/Button';
import { Spinner } from '../components/ui/spinner';
import TrainingPanels from '../components/TrainingPanels';
import { useDeferredTrainingDialogs } from '../components/DeferredTrainingDialogs';
import { useMotionPreference } from '@/components/ui/use-motion-preference';
import { useTrainingSession } from '@/components/training/TrainingEntryContext';
import { useTrainingWorkspace } from '../hooks/useTrainingWorkspace';

function useTrainingNavigation(
  canTrain: boolean,
  canPredict: boolean,
  selection: TrainingStep,
  setSelection: Dispatch<SetStateAction<TrainingStep>>,
) {
  const { reduce } = useMotionPreference();
  const { modules, prepared, status, prepare, open } = useTrainingPanelLoading(
    canTrain,
    canPredict,
  );
  const previous = useRef(selection);
  const moveFocus = useRef(true);
  const available = selection === 'prediction' && !canPredict ? 'training' : selection;
  const current = canTrain ? available : 'images';
  if (selection !== current) {
    setSelection(current);
  }
  useLayoutEffect(() => {
    if (previous.current === current) {
      return;
    }
    previous.current = current;
    const shouldMoveFocus = moveFocus.current;
    moveFocus.current = true;
    if (!shouldMoveFocus) {
      return;
    }
    const headingId = trainingSteps.find(({ step }) => step === current)?.id;
    const heading = headingId && document.getElementById(headingId);
    if (!heading) {
      return;
    }
    heading.focus({ preventScroll: true });
    heading.scrollIntoView?.({ block: 'nearest', behavior: 'instant' });
  }, [current]);
  const select = (step: TrainingStep) => {
    const from = trainingSteps.findIndex((item) => item.step === current);
    const to = trainingSteps.findIndex((item) => item.step === step);
    const type = to < from ? 'training-back' : 'training-forward';
    open(
      step,
      (focusOnCommit) => {
        if (step !== current) {
          moveFocus.current = focusOnCommit;
        }
        setSelection(step);
      },
      reduce || from === to
        ? undefined
        : (commit) =>
            startTransition(() => {
              addTransitionType(type);
              commit();
            }),
    );
  };
  const onPrepare = (step: TrainingStep) => {
    if (step !== 'images' && step !== current) {
      prepare(step);
    }
  };
  return { current, select, onPrepare, modules, prepared, status };
}

function TrainingPanelFeedback({
  status,
  retry,
}: {
  status: ReturnType<typeof useTrainingNavigation>['status'];
  retry: (step: TrainingStep) => void;
}) {
  const buttonOnClick = useCallback(() => {
    if (status) {
      retry(status.step);
    }
  }, [retry, status]);
  if (!status) {
    return null;
  }
  if (status.state === 'loading') {
    return (
      <p aria-live="polite" className="flex items-center gap-2 text-sm text-muted-foreground">
        <Spinner aria-hidden="true" /> Ansicht wird geladen …
      </p>
    );
  }
  return (
    <Alert variant="destructive">
      <AlertDescription>
        <p>Die Ansicht konnte nicht geladen werden.</p>
        {status.needsReload ? (
          <p>Lade die Seite neu. Dabei gehen deine Trainingsdaten verloren.</p>
        ) : (
          <Button variant="outline" size="sm" onClick={buttonOnClick}>
            Erneut versuchen
          </Button>
        )}
      </AlertDescription>
    </Alert>
  );
}

/** The form, capture and panel state mount only after model consent. */
export default function TrainingWorkspace({
  ready,
  focusRequest,
  notice,
}: {
  ready: boolean;
  focusRequest: number;
  notice?: ReactNode;
}) {
  const { engine } = useTrainingSession();
  const [selection, setSelection] = useState<TrainingStep>('images');
  const workspace = useTrainingWorkspace(selection, engine);
  const { resources, data, dialogs, cardActions } = workspace;
  const { Dialogs, pendingDialog } = useDeferredTrainingDialogs(dialogs.modal, dialogs.closeModal);
  const canPredict = data.canTrain && resources.hasTrainedModel && !data.training.isTraining;
  const flow = useTrainingNavigation(data.canTrain, canPredict, selection, setSelection);

  const focusedRequest = useRef(0);
  const { mainHeadingRef } = resources;
  useLayoutEffect(() => {
    if (!ready || focusRequest === 0 || focusRequest === focusedRequest.current) {
      return;
    }
    const heading = mainHeadingRef.current;
    if (!heading) {
      return;
    }
    focusedRequest.current = focusRequest;
    heading.focus({ preventScroll: true });
  }, [ready, focusRequest, mainHeadingRef]);

  const dialogsRemoveClass = useCallback<
    NonNullable<React.ComponentProps<NonNullable<typeof Dialogs>>['removeClass']>
  >(
    (id) => {
      cardActions.onUploadResult(id, null);
      data.classes.removeClass(id);
    },
    [cardActions, data],
  );
  const dialogsClearClass = useCallback<
    NonNullable<React.ComponentProps<NonNullable<typeof Dialogs>>['clearClass']>
  >(
    (id) => {
      cardActions.onUploadResult(id, null);
      data.classes.clearClass(id);
    },
    [cardActions, data],
  );
  return (
    <>
      <TrainingWorkspaceHeader
        currentStep={flow.current}
        ready={ready}
        canTrain={data.canTrain}
        canPredict={canPredict}
        onSelect={flow.select}
        onPrepare={flow.onPrepare}
      />
      {notice}
      <TrainingPanelFeedback
        status={flow.status}
        retry={useCallback(
          (step) => {
            document.getElementById(`training-step-${step}`)?.focus({ preventScroll: true });
            flow.select(step);
          },
          [flow],
        )}
      />
      <TrainingPanels
        workspace={workspace}
        pendingDialog={pendingDialog}
        ready={ready}
        step={flow.current}
        modules={flow.modules}
        prepared={flow.prepared}
        openingPrediction={flow.status?.state === 'loading' && flow.status.step === 'prediction'}
        onSelect={flow.select}
        onPrepare={flow.onPrepare}
      />
      <span aria-live="polite" className="sr-only">
        {pendingDialog ? 'Dialog wird geladen.' : ''}
      </span>
      {Dialogs && (
        <Dialogs
          modal={dialogs.modal}
          classes={data.classes.classes}
          closeModal={dialogs.closeModal}
          removeImage={data.classes.removeImage}
          clearClass={dialogsClearClass}
          removeClass={dialogsRemoveClass}
        />
      )}
    </>
  );
}
