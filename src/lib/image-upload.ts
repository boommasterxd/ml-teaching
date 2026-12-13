import {
  IMAGE_INPUT_LIMITS,
  assertImageDimensions,
  validateImageInput,
} from './image-input-policy';
import { acquireImageUpload } from './image-upload-queue';
import { waitForImageLoad } from './image-load';

async function prepareImage(file: File, signal: AbortSignal) {
  const controller = new AbortController();
  const abort = () => controller.abort(signal.reason);
  signal.addEventListener('abort', abort, { once: true });
  if (signal.aborted) {
    abort();
  }
  const timer = setTimeout(
    () =>
      controller.abort(
        new Error(
          'Das Bild konnte nicht innerhalb von 15 Sekunden geladen werden. Bitte verkleinere es oder versuche es erneut.',
        ),
      ),
    IMAGE_INPUT_LIMITS.PREPARATION_TIMEOUT_MS,
  );
  try {
    await validateImageInput(file, controller.signal);
    controller.signal.throwIfAborted();
    return await decodeImage(file, controller.signal);
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', abort);
  }
}

async function decodeImage(file: File, signal: AbortSignal) {
  const image = new Image();
  const url = URL.createObjectURL(file);
  const dispose = () => {
    image.src = '';
    URL.revokeObjectURL(url);
  };
  try {
    await waitForImageLoad(
      image,
      signal,
      () => {
        image.src = url;
      },
      'Das Bild konnte nicht geladen werden.',
    );
    signal.throwIfAborted();
    assertImageDimensions(image.naturalWidth, image.naturalHeight);
    return { image, dispose };
  } catch (error) {
    dispose();
    throw error;
  }
}

/** Serialize originals globally; release the source only after feature extraction settles. */
export async function processImageFiles(
  files: File[],
  onImage: (image: HTMLImageElement) => 'capacity' | void | Promise<'capacity' | void>,
  onError: (message: string) => void,
  signal: AbortSignal,
  hasCapacity: () => boolean = () => true,
): Promise<number> {
  async function processNext(index: number): Promise<number> {
    const file = files[index];
    if (!file) {
      return 0;
    }
    if (signal.aborted) {
      return 0;
    }
    let release: (() => void) | undefined;
    try {
      release = await acquireImageUpload(signal);
      if (signal.aborted) {
        return 0;
      }
      if (!hasCapacity()) {
        return files.length - index;
      }
      const prepared = await prepareImage(file, signal);
      try {
        if (signal.aborted) {
          return 0;
        }
        if (!hasCapacity() || (await onImage(prepared.image)) === 'capacity') {
          return files.length - index;
        }
      } finally {
        prepared.dispose();
      }
    } catch (error) {
      if (!signal.aborted) {
        onError(
          `"${file.name}": ${error instanceof Error ? error.message : 'Das Bild konnte nicht verarbeitet werden.'}`,
        );
      }
    } finally {
      release?.();
    }
    return processNext(index + 1);
  }
  return processNext(0);
}
