/**
 * useModelTraining.ts
 *
 * React hook that validates training prerequisites and trains a KNN classifier
 * from collected image feature vectors. Exposes training state and derived
 * validation flags so the UI can reflect readiness and progress.
 */
import { createClassifier, loadTensorFlow, retainBackendWork } from '../lib/ml-runtime';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ClassNameValidity } from '@/lib/training-class-names';
import type { Classifier } from '../types/ml-models';
import type { ErrorCategory } from '../types/errors';
import { ML } from '../constants';
import type { MLClass } from '../types/ml';
import type { Tensor2D } from '@tensorflow/tfjs-core';

/**
 * Grouped callbacks passed to {@link useModelTraining} to report results
 * and update parent state after a training run.
 */
export interface TrainingCallbacks {
  setClassifier: (c: Classifier) => void;
  setHasTrainedModel: (v: boolean) => void;
  onError: (category: Extract<ErrorCategory, 'training' | 'validation'>, msg: string) => void;
}

export interface TrainingProgress {
  processed: number;
  total: number;
}

const progressIntervalMs = 100;

async function waitForTrainingUi(ms: number, signal: AbortSignal) {
  signal.throwIfAborted();
  await new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(() => {
      signal.removeEventListener('abort', cancel);
      resolve();
    }, ms);

    function cancel() {
      clearTimeout(timeout);
      reject(signal.reason);
    }

    signal.addEventListener('abort', cancel, { once: true });
  });
}

/**
 * Installs one normalized matrix per class without rebuilding it for every image.
 * Yields when matrix preparation needs more than one slice of browser time.
 */
async function trainClassifier(
  classes: MLClass[],
  newClassifier: Classifier,
  signal: AbortSignal,
  onProgress: (processed: number) => void,
): Promise<void> {
  const tf = await loadTensorFlow();
  const featureCount = classes[0].images[0].featureArray.length;
  const dataset: Record<string, Tensor2D> = {};
  let processed = 0;
  let yieldAt = performance.now() + ML.TRAINING_SLICE_MS;
  try {
    async function* batches() {
      for (const cls of classes) {
        signal.throwIfAborted();
        const rowCount = cls.images.length;
        const rows = new Float32Array(rowCount * featureCount);
        for (const [row, { featureArray }] of cls.images.entries()) {
          if (featureArray.length !== featureCount) {
            throw new Error('Invalid feature vector size.');
          }
          rows.set(featureArray, row * featureCount);
          if (performance.now() >= yieldAt) {
            yield waitForTrainingUi(0, signal).then(() => signal);
            yieldAt = performance.now() + ML.TRAINING_SLICE_MS;
          }
        }
        dataset[cls.id] = tf.tidy(() => {
          const examples = tf.tensor2d(rows, [rowCount, featureCount]);
          return tf.div(examples, tf.norm(examples, 'euclidean', 1, true));
        });
        processed += rowCount;
        onProgress(processed);
      }
    }
    for await (const activeSignal of batches()) {
      activeSignal.throwIfAborted();
    }
    newClassifier.setClassifierDataset(dataset);
  } catch (error) {
    tf.dispose(dataset);
    throw error;
  }
}

/**
 * Validates all training prerequisites and reports the first encountered error.
 *
 * @returns `true` when all prerequisites are met, `false` when an error was reported.
 */
function validateClasses(
  classes: MLClass[],
  { hasInvalidNames, hasDuplicateNames }: ClassNameValidity,
  onError: (category: Extract<ErrorCategory, 'training' | 'validation'>, msg: string) => void,
): boolean {
  if (classes.length < ML.MIN_CLASSES) {
    onError(
      'validation',
      `Du brauchst mindestens ${ML.MIN_CLASSES} Klassen, um ein Modell zu trainieren.`,
    );
    return false;
  }
  const classesWithFewImages = classes.filter((c) => c.images.length < ML.MIN_IMAGES_PER_CLASS);
  if (classesWithFewImages.length > 0) {
    const names = classesWithFewImages
      .map((c) => `"${c.name || 'Ohne Namen'}" (${c.images.length} Bilder)`)
      .join(', ');
    onError(
      'validation',
      `Zu wenig Bilder: ${names}. Jede Klasse braucht mindestens ${ML.MIN_IMAGES_PER_CLASS} Bilder.`,
    );
    return false;
  }
  if (hasInvalidNames) {
    onError('validation', 'Gib jeder Klasse einen Namen.');
    return false;
  }
  if (hasDuplicateNames) {
    onError('validation', 'Gib jeder Klasse einen eigenen Namen.');
    return false;
  }
  return true;
}

/**
 * Manages training state, input validation, and the KNN training procedure.
 *
 * @param classes - The list of ML classes, each carrying its captured images and feature vectors.
 * @param callbacks - Grouped callbacks for updating parent state and reporting errors.
 * @param validation - Rendered validity and the current form snapshot for activation.
 * @returns An object with the training state flag, the train function, and derived validation flags.
 */
export function useModelTraining(
  classes: MLClass[],
  callbacks: TrainingCallbacks,
  validation: { current: ClassNameValidity; read: () => ClassNameValidity },
) {
  const { setClassifier, setHasTrainedModel, onError } = callbacks;
  const {
    current: { hasInvalidNames, hasDuplicateNames },
    read,
  } = validation;
  const [progress, setProgress] = useState<TrainingProgress | null>(null);
  const trainingRef = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      trainingRef.current?.abort();
    },
    [classes],
  );

  /**
   * True when all training prerequisites are met: minimum class count,
   * minimum images per class, no invalid names, and no duplicate names.
   */
  const canTrain = useMemo(
    () =>
      classes.length >= ML.MIN_CLASSES &&
      classes.every((c) => c.images.length >= ML.MIN_IMAGES_PER_CLASS) &&
      !hasInvalidNames &&
      !hasDuplicateNames,
    [classes, hasInvalidNames, hasDuplicateNames],
  );

  /**
   * Validates all prerequisites and trains a new KNN classifier from the
   * stored feature vectors. The model loader owns replacement and disposal.
   * Reports validation or training errors via `onError` and
   * reports registered images while the async operation is active.
   */
  const trainModel = useCallback(
    async (completionFeedbackMs = 0) => {
      if (trainingRef.current && !trainingRef.current.signal.aborted) {
        return;
      }
      if (!validateClasses(classes, read(), onError)) {
        return;
      }
      const controller = new AbortController();
      trainingRef.current = controller;
      const total = classes.reduce((count, cls) => count + cls.images.length, 0);
      setProgress({ processed: 0, total });
      let nextProgressAt = 0;
      let newClassifier: Classifier | null = null;
      const releaseBackend = retainBackendWork();
      try {
        newClassifier = await createClassifier();
        await waitForTrainingUi(ML.TRAINING_UI_YIELD_MS, controller.signal);
        await trainClassifier(classes, newClassifier, controller.signal, (processed) => {
          const now = performance.now();
          if (processed === total || now < nextProgressAt) {
            return;
          }
          nextProgressAt = now + progressIntervalMs;
          setProgress({ processed, total });
        });
        if (completionFeedbackMs > 0 && !document.hidden) {
          setProgress({ processed: total, total });
          await waitForTrainingUi(completionFeedbackMs, controller.signal);
        }
        controller.signal.throwIfAborted();
        setClassifier(newClassifier);
        newClassifier = null;
        setHasTrainedModel(true);
      } catch {
        newClassifier?.dispose();
        if (!controller.signal.aborted) {
          onError('training', 'Fehler beim Training des Modells.');
        }
      } finally {
        releaseBackend?.();
        if (trainingRef.current === controller) {
          trainingRef.current = null;
          setProgress(null);
        }
      }
    },
    [classes, setClassifier, setHasTrainedModel, onError, read],
  );

  const isTrainingActive = useCallback(
    () => Boolean(trainingRef.current && !trainingRef.current.signal.aborted),
    [],
  );
  return {
    isTraining: progress !== null,
    progress,
    isTrainingActive,
    trainModel,
    canTrain,
    hasInvalidNames,
    hasDuplicateNames,
  };
}
