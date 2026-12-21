'use client';

import { ZoomOut as AnimatedIcon } from '../animate-ui/icons/zoom-out';
import { ZoomOut as StaticIcon } from 'lucide-react';
import { clientIcon } from './client-icon';

export const ZoomOut = /* @__PURE__ */ clientIcon(AnimatedIcon, StaticIcon);
