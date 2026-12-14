import { type Rank, Tensor, browser } from '@tensorflow/tfjs-core';
import { afterEach, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import type { FeatureExtractor } from '@/types/ml-models';
import { retireModel } from '@/lib/ml-runtime';
import { useImageFeatureExtraction } from '@/hooks/useImageFeatureExtraction';

vi.mock('@tensorflow/tfjs-core', async (original) => ({
  ...(await original<typeof import('@tensorflow/tfjs-core')>()),
  browser: { fromPixels: vi.fn() },
}));

afterEach(() => vi.restoreAllMocks());

it('discards queued and in-flight uploads when training closes and releases GPU resources in order', async () => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext');
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
    configurable: true,
    value: vi.fn(() => ({
      setTransform: vi.fn(),
      drawImage: vi.fn(),
    })),
  });
  const pixels = Object.assign(new Tensor<Rank.R3>([1, 1, 3], 'float32', {}, 1), {
    dispose: vi.fn(),
  });
  vi.mocked(browser.fromPixels).mockReturnValue(pixels);
  const readback = Promise.withResolvers<Float32Array>();
  const features = Object.assign(new Tensor<Rank.R3>([1, 1, 3], 'float32', {}, 1), {
    data: () => readback.promise,
    dispose: vi.fn(),
  });
  const model = {
    infer: vi.fn(() => features),
    dispose: vi.fn(),
  } satisfies FeatureExtractor;
  const { result, unmount } = renderHook(() => useImageFeatureExtraction(model));
  const image = document.createElement('img');
  image.width = 224;
  image.height = 224;

  const active = result.current.extractFeatures(image, false, true);
  await waitFor(() => expect(model.infer).toHaveBeenCalledOnce());
  const queued = result.current.extractFeatures(image, false, true);
  expect(await result.current.extractFeatures(image, false)).toBeNull();
  unmount();
  retireModel(model);
  expect(await queued).toBeNull();
  expect(model.dispose).not.toHaveBeenCalled();

  readback.resolve(new Float32Array([1, 0]));
  expect(await active).toBeNull();
  expect(model.infer).toHaveBeenCalledOnce();
  expect(pixels.dispose).toHaveBeenCalledOnce();
  expect(features.dispose).toHaveBeenCalledOnce();
  expect(model.dispose).toHaveBeenCalledOnce();
});
