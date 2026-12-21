'use client';

import { Variable as AnimatedIcon } from '../animated-icon-fallbacks';
import { Variable as StaticIcon } from 'lucide-react';
import { clientIcon } from './client-icon';

export const Variable = /* @__PURE__ */ clientIcon(AnimatedIcon, StaticIcon);
