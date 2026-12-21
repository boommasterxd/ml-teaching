'use client';

import { GitFork as AnimatedIcon } from '../animated-icon-fallbacks';
import { GitFork as StaticIcon } from 'lucide-react';
import { clientIcon } from './client-icon';

export const GitFork = /* @__PURE__ */ clientIcon(AnimatedIcon, StaticIcon);
