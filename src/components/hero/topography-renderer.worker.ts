import type { FieldFrame, initializeTopographyRenderer } from './topography-renderer';
import type { GlassShape } from './topography-gl';
import { createTopographyContext } from './topography-context';
import { loadTopography } from './load-topography';

export type RenderRequest =
  | { type: 'start'; canvas: OffscreenCanvas; shape: GlassShape }
  | { type: 'draw'; frame: FieldFrame };

export type RenderResponse =
  | { type: 'ready'; maxRasterDimension: number; rippleCapacity: number }
  | { type: 'drawn'; result: boolean | 'pending' };

function respond(message: RenderResponse) {
  globalThis.postMessage(message);
}
let canvas: OffscreenCanvas | undefined;
let renderer: ReturnType<typeof initializeTopographyRenderer>;

function reportUnavailable() {
  respond({ type: 'drawn', result: false });
}

async function startRenderer(surface: OffscreenCanvas, shape: GlassShape) {
  const gl = createTopographyContext(surface);
  if (!gl) {
    return reportUnavailable();
  }
  canvas = surface;
  surface.addEventListener('webglcontextlost', reportUnavailable, { once: true });
  // Signal unsupported WebGL without first loading and evaluating the shader module.
  const { renderer: module, field } = await loadTopography(shape);
  if (gl.isContextLost()) {
    return reportUnavailable();
  }
  renderer = module.initializeTopographyRenderer(gl, field);
  if (!renderer) {
    return reportUnavailable();
  }
  respond({
    type: 'ready',
    maxRasterDimension: renderer.maxRasterDimension,
    rippleCapacity: renderer.rippleCapacity,
  });
}

globalThis.addEventListener('message', ({ data }: MessageEvent<RenderRequest>) => {
  if (data.type === 'start') {
    void startRenderer(data.canvas, data.shape).catch(reportUnavailable);
    return;
  }
  if (!canvas || !renderer) {
    return;
  }
  const { frame } = data;
  const width = Math.max(1, Math.floor(frame.width * frame.dpr));
  const height = Math.max(1, Math.floor(frame.height * frame.dpr));
  if (canvas.width !== width) {
    canvas.width = width;
  }
  if (canvas.height !== height) {
    canvas.height = height;
  }
  respond({ type: 'drawn', result: renderer.draw(frame) });
});
