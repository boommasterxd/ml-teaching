'use client';

import { StepForward as AnimatedIcon } from '../animated-icon-fallbacks';
import { StepForward as StaticIcon } from 'lucide-react';
import { clientIcon } from './client-icon';

export const StepForward = /* @__PURE__ */ clientIcon(AnimatedIcon, StaticIcon);
