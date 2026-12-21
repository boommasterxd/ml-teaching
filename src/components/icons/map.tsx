'use client';

import { Map as AnimatedIcon } from '../animated-icon-fallbacks';
import { Map as StaticIcon } from 'lucide-react';
import { clientIcon } from './client-icon';

export const Map = /* @__PURE__ */ clientIcon(AnimatedIcon, StaticIcon);
