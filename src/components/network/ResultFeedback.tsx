import { Alert, AlertDescription, AlertTitle } from '../ui/alert';
import { type ExampleSignal, KNN_EXAMPLES, KNN_NEIGHBOR_COUNT } from '@/lib/network-demo';
import { motionTokens, useShouldReduceMotion } from '@animate-ui/react/utils/motion';
import { Cat } from '../icons/cat';
import { Dog } from '../icons/dog';
import { Effect } from '@animate-ui/react/primitives/effects/effect';
import { KnnPoint } from './KnnArtwork';
import { NETWORK_EXAMPLES } from './examples';
import { useMemo } from 'react';
const effectAnimatescale = { scale: 1, opacity: 1 } as const;
const effectInitialscale = { scale: 0.82, opacity: 0 } as const;
const effectAnimatepathLength = { pathLength: 1 } as const;
const effectInitialpathLength = { pathLength: 0 } as const;
const effectAnimate = { pathLength: 1 } as const;
const effectInitial = { pathLength: 0 } as const;

const voteTimings = Array.from({ length: KNN_NEIGHBOR_COUNT }, (_, index) => ({
  duration: 0.38,
  delay: index * 0.08,
  ease: motionTokens.ease.draw,
}));
function VoteGraphic({ signal }: { signal: ExampleSignal }) {
  const { neighbors, winner } = KNN_EXAMPLES[signal];
  const reduce = useShouldReduceMotion();
  const Icon = winner === 'dog' ? Dog : Cat;
  const effectTransitionduration = useMemo(
    () => ({ duration: 0.28, delay: reduce ? 0 : 0.62, ease: motionTokens.ease.draw }) as const,
    [reduce],
  );
  const effectTransition = useMemo(
    () => ({ duration: 0.2, delay: reduce ? 0 : 0.5, ease: motionTokens.ease.draw }) as const,
    [reduce],
  );
  return (
    <div className="network-vote-graphic" aria-hidden="true">
      <svg viewBox="0 0 152 60" fill="none" className="size-full">
        {neighbors.map((neighbor, index) => {
          const y = 10 + index * 20;
          return (
            <g key={neighbor.id}>
              <Effect
                asChild
                initial={reduce ? false : effectInitial}
                animate={effectAnimate}
                transition={voteTimings[reduce ? 0 : index]}
              >
                <path d={`M13 ${y}H30C54 ${y} 56 30 78 30`} className="network-vote-path" />
              </Effect>
              <KnnPoint x={9} y={y} signal={neighbor.signal} />
            </g>
          );
        })}
        <Effect
          asChild
          initial={reduce ? false : effectInitialpathLength}
          animate={effectAnimatepathLength}
          transition={effectTransition}
        >
          <path d="M78 30H112" className="network-vote-trunk" />
        </Effect>
      </svg>
      <Effect
        asChild
        initial={reduce ? false : effectInitialscale}
        animate={effectAnimatescale}
        transition={effectTransitionduration}
      >
        <span className="network-winner-seal">
          <Icon aria-hidden="true" className="size-3/5" />
        </span>
      </Effect>
    </div>
  );
}

export default function ResultFeedback({ signal }: { signal: ExampleSignal }) {
  const { votes, winner } = KNN_EXAMPLES[signal];
  const label = NETWORK_EXAMPLES[winner].name;
  return (
    <Alert variant="result" role="presentation" className="network-verdict">
      <AlertTitle className="col-start-1 row-start-1 self-end">{label} erkannt</AlertTitle>
      <AlertDescription className="col-start-1 row-start-2 self-start">
        {votes[winner]} von {KNN_NEIGHBOR_COUNT} Nachbarn stimmen für {label}.
      </AlertDescription>
      <VoteGraphic signal={signal} />
    </Alert>
  );
}
