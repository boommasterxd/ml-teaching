import { useLayoutEffect, useRef } from 'react';

// The toolbar and result banner can push the board below the fold on small screens.
export function useBoardReveal(running: boolean, hasMoved = false) {
  const board = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (running || hasMoved) {
      board.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    }
  }, [running, hasMoved]);
  return board;
}
