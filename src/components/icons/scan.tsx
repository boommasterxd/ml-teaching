'use client';

import { Scan as AnimatedIcon } from '../animated-icon-fallbacks';
import { Scan as StaticIcon } from 'lucide-react';
import { clientIcon } from './client-icon';

export const Scan = /* @__PURE__ */ clientIcon(AnimatedIcon, StaticIcon);
