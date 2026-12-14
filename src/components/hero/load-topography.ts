import type { GlassShape } from './topography-gl';

/** Load the robot geometry alongside the renderer only on the Q-learning route. */
export async function loadTopography(shape: GlassShape) {
  const [renderer, field] = await Promise.all([
    import('./topography-renderer'),
    shape === 'robot' ? import('./glass-robot-geometry') : shape,
  ]);
  return { renderer, field };
}
