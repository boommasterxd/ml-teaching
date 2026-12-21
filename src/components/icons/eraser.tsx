'use client';

import { Eraser as AnimatedIcon } from '../animated-icon-fallbacks';
import { Eraser as StaticIcon } from 'lucide-react';
import { clientIcon } from './client-icon';

export const Eraser = /* @__PURE__ */ clientIcon(AnimatedIcon, StaticIcon);
