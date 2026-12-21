'use client';

import { Maximize2 as AnimatedIcon } from '../animated-icon-fallbacks';
import { Maximize2 as StaticIcon } from 'lucide-react';
import { clientIcon } from './client-icon';

export const Maximize2 = /* @__PURE__ */ clientIcon(AnimatedIcon, StaticIcon);
