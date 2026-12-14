'use client';

import { type ReactElement, useCallback, useMemo, useState } from 'react';
import { AnimateIcon } from '@animate-ui/react/icons';
import { Button as ButtonPrimitive } from '@animate-ui/react/primitives/buttons/button';
import { motionTokens } from '@animate-ui/react/utils/motion';
import { useMotionPreference } from './use-motion-preference';

/** Keep Animate UI's press Slot and use Motion's numeric scale of 1 at rest. */
export function ActionFeedback({
  children,
  disabled,
  tapScale,
}: {
  children: ReactElement;
  disabled?: boolean;
  tapScale?: number;
}) {
  const { reduce } = useMotionPreference();
  const [focused, setFocused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);

  const clearPointerFeedback = useCallback(() => {
    setHovered(false);
    setPressed(false);
  }, []);

  const buttonPrimitiveWhileTap = useMemo(
    () => ({ scale: tapScale ?? motionTokens.scale.press }) as const,
    [tapScale],
  );
  return (
    <AnimateIcon
      animate={!disabled && (focused || hovered || pressed)}
      onFocusCapture={useCallback(() => setFocused(true), [setFocused])}
      onBlurCapture={useCallback(() => setFocused(false), [setFocused])}
      onPointerEnter={useCallback(
        (event) => setHovered(event.pointerType !== 'touch'),
        [setHovered],
      )}
      onPointerLeave={clearPointerFeedback}
      onPointerDown={useCallback(
        (event) => {
          if (event.isPrimary && event.button === 0) {
            setPressed(true);
          }
        },
        [setPressed],
      )}
      onPointerUp={useCallback(() => setPressed(false), [setPressed])}
      onPointerCancel={clearPointerFeedback}
      className="contents"
    >
      <ButtonPrimitive
        asChild
        disabled={disabled}
        initial={false}
        whileTap={disabled || reduce ? undefined : buttonPrimitiveWhileTap}
      >
        {children}
      </ButtonPrimitive>
    </AnimateIcon>
  );
}
