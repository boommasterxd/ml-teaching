import { type StepRequest, executeStep } from '@/lib/q-learning-command';

globalThis.addEventListener('message', ({ data }: MessageEvent<StepRequest>) => {
  globalThis.postMessage(executeStep(data));
});
