import { createRetryableLoader } from '@/lib/create-retryable-loader';

export const loadThemeMenu = createRetryableLoader(() => import('./ThemeMenu'));
