import { executeStep, type StepRequest } from '@/lib/q-learning-command';

globalThis.onmessage = ({ data }: MessageEvent<StepRequest>) => {
  globalThis.postMessage(executeStep(data));
};
