import { type ExampleSignal, exampleImageProps } from './examples';

const prepared: Partial<Record<ExampleSignal, Promise<void>>> = {};

/** Share native srcset selection and one bounded in-flight decode per public example. */
export function prepareExample(signal: ExampleSignal) {
  return (prepared[signal] ??= new Promise<void>((resolve, reject) => {
    const image = new Image();
    const props = exampleImageProps(signal);
    const listeners = new AbortController();
    const options = { signal: listeners.signal };
    const finish = (error?: Error) => {
      if (listeners.signal.aborted) {
        return;
      }
      listeners.abort();
      clearTimeout(deadline);
      if (error) {
        reject(error);
      } else {
        resolve();
      }
    };
    const deadline = setTimeout(() => {
      image.removeAttribute('srcset');
      image.removeAttribute('src');
      finish(new Error('Example image timed out'));
    }, 8_000);
    image.addEventListener(
      'load',
      () => {
        void image.decode().then(
          () => finish(),
          () => finish(new Error('Example image unavailable')),
        );
      },
      options,
    );
    image.addEventListener('error', () => finish(new Error('Example image unavailable')), options);
    image.sizes = props.sizes ?? '192px';
    image.srcset = props.srcSet ?? '';
    image.src = props.src;
  }).catch((error: unknown) => {
    delete prepared[signal];
    throw error;
  }));
}
