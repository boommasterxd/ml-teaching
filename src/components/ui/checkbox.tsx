'use client';

import { Check as CheckIcon } from '../icons/check';
import type { ComponentProps } from 'react';
import { Input } from './input';
import { cn } from '@/lib/utils';
import { useCallback } from 'react';
import { useShouldReduceMotion } from '@animate-ui/react/utils/motion';

type CheckboxProps = Pick<
  ComponentProps<'input'>,
  'id' | 'aria-labelledby' | 'aria-describedby' | 'className'
> & {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
};

// A native input keeps the consent form free of inline styles through hydration.
export function Checkbox({ className, checked, onCheckedChange, ...props }: CheckboxProps) {
  const reduceMotion = useShouldReduceMotion();
  return (
    <span className={cn('relative inline-grid size-4 shrink-0', className)}>
      <Input
        {...props}
        type="checkbox"
        checked={checked}
        data-slot="checkbox"
        onChange={useCallback(
          (event) => onCheckedChange(event.currentTarget.checked),
          [onCheckedChange],
        )}
        className="size-full cursor-pointer appearance-none rounded-[4px] p-0 checked:border-primary checked:bg-primary dark:checked:bg-primary"
      />
      {checked && (
        <span
          data-slot="checkbox-indicator"
          className="pointer-events-none absolute inset-0 grid place-content-center text-primary-foreground"
        >
          <CheckIcon className="size-3.5" aria-hidden="true" animate={!reduceMotion} />
        </span>
      )}
    </span>
  );
}
