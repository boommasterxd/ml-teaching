export function openWorker<Input, Output extends { runId: number }>(
  runId: number,
  budget: number,
  receive: (result: Output) => void,
  fail: (phase: 'limit' | 'error') => void,
) {
  const deadline = performance.now() + budget;
  const listeners = new AbortController();
  const { signal } = listeners;
  const worker = new Worker(new URL('./step.worker.ts', import.meta.url));
  let timer: number | undefined;
  const remaining = () => deadline - performance.now();
  function dispose() {
    listeners.abort();
    window.clearTimeout(timer);
    worker.terminate();
    return remaining();
  }
  function post(step: Input) {
    if (signal.aborted) {
      return;
    }
    const time = remaining();
    if (time <= 0) {
      return fail('limit');
    }
    timer = window.setTimeout(() => fail(time <= 10000 ? 'limit' : 'error'), Math.min(time, 10000));
    const request = { ...step, runId };
    try {
      worker.postMessage(request);
    } catch {
      fail('error');
    }
  }
  function onMessage({ data }: MessageEvent<Output | null>) {
    if (signal.aborted || (data && data.runId !== runId)) {
      return;
    }
    window.clearTimeout(timer);
    if (remaining() <= 0) {
      return fail('limit');
    }
    if (!data) {
      return fail('error');
    }
    receive(data);
  }
  const onError = () => !signal.aborted && fail('error');
  try {
    worker.addEventListener('message', onMessage, { signal });
    worker.addEventListener('error', onError, { signal });
    worker.addEventListener('messageerror', onError, { signal });
  } catch (error) {
    dispose();
    throw error;
  }
  return {
    dispose,
    post,
    schedule(step: () => Input, delay: number) {
      timer = window.setTimeout(() => post(step()), Math.min(delay, remaining()));
    },
  };
}
