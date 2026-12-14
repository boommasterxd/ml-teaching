import { Activity, ViewTransition, useCallback, useMemo } from 'react';
import type { TrainingPanelModules, TrainingStep } from './training-panel-loading';
import type { CameraView } from './CameraControls';
import type { PendingTrainingDialog } from './DeferredTrainingDialogs';
import TrainingClassesPanel from './TrainingClassesPanel';
import { useMotionPreference } from './ui/use-motion-preference';
import { usePredictionSpacePreparation } from '@/hooks/usePredictionSpacePreparation';
import type { useTrainingWorkspace } from '@/hooks/useTrainingWorkspace';

const stepFlow = {
  default: 'none',
  'nav-forward': 'none',
  'nav-back': 'none',
  'training-forward': 'training-flow',
  'training-back': 'training-flow',
};

type TrainingWorkspace = ReturnType<typeof useTrainingWorkspace>;

function useTrainingCameraView(camera: TrainingWorkspace['resources']['camera']) {
  const { stream, facingMode, active, isPending, hasFailed, start, pause, toggleCamera } = camera;
  return useMemo<CameraView>(
    () => ({
      stream,
      facingMode,
      active,
      pending: isPending,
      failed: hasFailed,
      onToggle: active ? pause : start,
      onSwitch: toggleCamera,
    }),
    [stream, facingMode, active, isPending, hasFailed, pause, start, toggleCamera],
  );
}

/** Only the selected panel runs effects. Prepare a single inactive panel after intent. */
export default function TrainingPanels({
  workspace,
  pendingDialog,
  ready,
  step,
  modules,
  prepared,
  openingPrediction,
  onSelect,
  onPrepare,
}: {
  workspace: TrainingWorkspace;
  pendingDialog?: PendingTrainingDialog;
  ready: boolean;
  step: TrainingStep;
  modules: TrainingPanelModules;
  prepared: TrainingStep | null;
  openingPrediction: boolean;
  onSelect: (step: TrainingStep) => void;
  onPrepare: (step: TrainingStep) => void;
}) {
  const { reduce } = useMotionPreference();
  const { resources, data, cardActions } = workspace;
  const { camera, prediction } = resources;
  const { classes } = data;
  const space = usePredictionSpacePreparation(
    resources.hasTrainedModel ? classes.classes : undefined,
    resources.canAutoStartPrediction &&
      (step === 'prediction' || prepared === 'prediction' || openingPrediction),
  );
  const cameraView = useTrainingCameraView(camera);
  const { training: TrainingControls, prediction: PredictionPanel } = modules;

  const trainingControlsOnPredictIntent = useCallback(() => onPrepare('prediction'), [onPrepare]);
  const trainingControlsOnPredict = useCallback(() => onSelect('prediction'), [onSelect]);
  const trainingClassesPanelOnContinueIntent = useCallback(
    () => onPrepare('training'),
    [onPrepare],
  );
  const trainingClassesPanelOnContinue = useCallback(() => onSelect('training'), [onSelect]);
  return (
    <ViewTransition
      name={`training-panel-${step}`}
      default="none"
      update={reduce ? 'none' : stepFlow}
    >
      <div inert={!ready} className="training-panels" data-training-panel={step}>
        {step === 'images' && (
          <TrainingClassesPanel
            entryReady={ready}
            classes={classes.classes}
            nameControl={classes.nameControl}
            validateNames={classes.validateNames}
            camera={cameraView}
            mainHeadingRef={resources.mainHeadingRef}
            cardActions={cardActions}
            pendingDialog={pendingDialog}
            onAddClass={classes.addClass}
            onContinue={trainingClassesPanelOnContinue}
            onContinueIntent={trainingClassesPanelOnContinueIntent}
            canContinue={data.canTrain}
          />
        )}
        {TrainingControls && (step === 'training' || prepared === 'training') && (
          <Activity mode={step === 'training' ? 'visible' : 'hidden'}>
            <TrainingControls
              entryReady={ready && step === 'training'}
              classes={classes.classes}
              canTrain={data.canTrain}
              hasPendingUploads={data.activity.hasUploads}
              progress={data.training.progress}
              hasTrainedModel={resources.hasTrainedModel}
              hasInvalidNames={data.training.hasInvalidNames}
              hasDuplicateNames={data.hasDuplicateNames}
              onTrain={data.trainModel}
              onPredict={trainingControlsOnPredict}
              onPredictIntent={trainingControlsOnPredictIntent}
            />
          </Activity>
        )}
        {PredictionPanel && (step === 'prediction' || prepared === 'prediction') && (
          <Activity mode={step === 'prediction' ? 'visible' : 'hidden'}>
            <PredictionPanel
              entryReady={ready && step === 'prediction'}
              camera={cameraView}
              classes={classes.classes}
              prediction={prediction.prediction}
              isPredicting={step === 'prediction' && prediction.isPredicting}
              hasTrainedModel={resources.hasTrainedModel}
              predictVideoRef={resources.predictVideoRef}
              onVisibilityChange={resources.onPredictionVisibilityChange}
              subscribeToFeatures={prediction.subscribeToFeatures}
              space={space}
            />
          </Activity>
        )}
      </div>
    </ViewTransition>
  );
}
