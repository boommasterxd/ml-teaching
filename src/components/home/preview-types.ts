import type { Goal } from './RewardBoard';
import type { RefObject } from 'react';

export type PreviewKind = 'image' | 'reward';
export type PreviewSlots = Record<PreviewKind, RefObject<HTMLDivElement | null>>;

export interface PreviewPlayback {
  signal: 'cat' | 'dog';
  imageSequence: string;
  animateImage: boolean;
  showImageMotion: boolean;
  rewardGoal: Goal | null;
  rewardSequence: string;
  animateReward: boolean;
  showRewardMotion: boolean;
}
