import { type StepRequest, executeStep } from '@/lib/q-learning-command';
import { type TrainingRequest, trainBatch } from '@/lib/q-learning-training';

globalThis.addEventListener('message', ({ data }: MessageEvent<StepRequest | TrainingRequest>) => {
  globalThis.postMessage(data.type === 'train' ? trainBatch(data) : executeStep(data));
});
