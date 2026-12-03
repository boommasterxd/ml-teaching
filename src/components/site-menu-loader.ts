import { createRetryableLoader } from '@/lib/create-retryable-loader';

export const loadHeaderMenu = createRetryableLoader(() => import('./HeaderMenu'));

export function prepareHeaderMenu() {
  // Deliberate activation owns loading feedback and can retry a failed preparation.
  void loadHeaderMenu().catch(() => undefined);
}
