'use client';

import { BrickWall as AnimatedIcon } from '../animated-icon-fallbacks';
import { BrickWall as StaticIcon } from 'lucide-react';
import { clientIcon } from './client-icon';

export const BrickWall = /* @__PURE__ */ clientIcon(AnimatedIcon, StaticIcon);
