import { useEffect, useEffectEvent } from 'react';

// Leave time to see the board and read its status before the next action.
export function useAfterRobotStep(ready: boolean, report: () => void, delayMs = 1000) {
  const notify = useEffectEvent(report);
  useEffect(() => {
    if (!ready) {
      return undefined;
    }
    let timer: number | undefined;
    const frame = requestAnimationFrame(() => {
      timer = window.setTimeout(() => notify(), delayMs);
    });
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [ready, delayMs]);
}
