'use client';

import { Move as AnimatedIcon } from '../animated-icon-fallbacks';
import { Move as StaticIcon } from 'lucide-react';
import { clientIcon } from './client-icon';

export const Move = /* @__PURE__ */ clientIcon(AnimatedIcon, StaticIcon);
