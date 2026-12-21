'use client';

import { Gem as AnimatedIcon } from '../animated-icon-fallbacks';
import { Gem as StaticIcon } from 'lucide-react';
import { clientIcon } from './client-icon';

export const Gem = /* @__PURE__ */ clientIcon(AnimatedIcon, StaticIcon);
