import type { RenderRequest, RenderResponse } from './topography-renderer.worker';
import type { FieldFrame } from './topography-renderer';
import type { GlassShape } from './topography-gl';

export function createTopographyWorker(
  canvas: HTMLCanvasElement,
  shape: GlassShape,
  onUnavailable: () => void,
) {
  if (typeof Worker !== 'function' || typeof canvas.transferControlToOffscreen !== 'function') {
    return null;
  }

  let worker: Worker | undefined;
  try {
    worker = new Worker(new URL('./topography-renderer.worker.ts', import.meta.url));
    const surface = canvas.transferControlToOffscreen();
    const start: RenderRequest = { type: 'start', canvas: surface, shape };
    worker.postMessage(start, [surface]);
  } catch {
    worker?.terminate();
    return null;
  }

  const bridge = worker;
  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  let ready: Extract<RenderResponse, { type: 'ready' }> | undefined;
  let inFlight = false;
  let painted = false;
  let failed = false;
  let queuedFrame: FieldFrame | undefined;
  function fail() {
    if (failed) {
      return;
    }
    failed = true;
    onUnavailable();
  }
  function sendFrame(frame: FieldFrame) {
    inFlight = true;
    const request: RenderRequest = { type: 'draw', frame };
    bridge.postMessage(request);
  }
  bridge.addEventListener(
    'error',
    (event) => {
      event.preventDefault();
      fail();
    },
    options,
  );
  bridge.addEventListener('messageerror', fail, options);
  bridge.addEventListener(
    'message',
    ({ data }: MessageEvent<RenderResponse>) => {
      if (data.type === 'ready') {
        ready = data;
        return;
      }
      inFlight = false;
      if (data.result === false) {
        return fail();
      }
      painted ||= data.result === true;
      if (queuedFrame) {
        const frame = queuedFrame;
        queuedFrame = undefined;
        sendFrame(frame);
      }
    },
    options,
  );
  return {
    get busy() {
      return inFlight;
    },
    get maxRasterDimension() {
      return ready?.maxRasterDimension ?? 8192;
    },
    get rippleCapacity() {
      return ready?.rippleCapacity ?? 0;
    },
    draw(frame: FieldFrame) {
      if (failed) {
        return false;
      }
      if (ready) {
        if (inFlight) {
          queuedFrame = frame;
        } else {
          sendFrame(frame);
        }
      }
      return painted ? true : ('pending' as const);
    },
    dispose() {
      listeners.abort();
      queuedFrame = undefined;
      bridge.terminate();
    },
  };
}
