'use client';

import { CircleDot as AnimatedIcon } from '../animated-icon-fallbacks';
import { CircleDot as StaticIcon } from 'lucide-react';
import { clientIcon } from './client-icon';

export const CircleDot = /* @__PURE__ */ clientIcon(AnimatedIcon, StaticIcon);
