/** Bind one file read or image decode to its upload lifetime. */
export async function waitForImageLoad(
  target: FileReader | HTMLImageElement,
  signal: AbortSignal,
  start: () => void,
  message: string,
) {
  signal.throwIfAborted();
  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  try {
    await new Promise<void>((resolve, reject) => {
      target.addEventListener('load', () => resolve(), options);
      target.addEventListener('error', () => reject(new Error(message)), options);
      signal.addEventListener(
        'abort',
        () => {
          reject(signal.reason);
          if (target instanceof FileReader) {
            target.abort();
          }
        },
        options,
      );
      start();
    });
  } finally {
    listeners.abort();
  }
}
