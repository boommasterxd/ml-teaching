import { type Learning, directionKeys, displayValue, valuesAt } from '@/lib/q-learning-command';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { directionIcons } from './direction-icons';

const markers = {
  up: 'left-1/2 top-0 -translate-x-1/2 -translate-y-3/4',
  right: 'right-0 top-1/2 translate-x-[85%] -translate-y-1/2',
  down: 'bottom-0 left-1/2 -translate-x-1/2 translate-y-3/4',
  left: 'left-0 top-1/2 -translate-x-[85%] -translate-y-1/2',
};

export default function DirectionValues({
  flash,
  learning,
  index,
}: {
  flash: boolean;
  learning: Learning;
  index: number;
}) {
  const values = valuesAt(learning, index);
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10">
      {directionKeys.map((key) => {
        const Icon = directionIcons[key];
        const full = displayValue(values[key]);
        const value =
          full.length > 6 ? values[key].toExponential(1).replace('.', ',').replace('+', '') : full;
        const changed = flash && learning.last?.from === index && learning.last.direction === key;
        return (
          <Badge
            variant={changed ? 'default' : 'outline'}
            key={key}
            className={cn(
              'absolute gap-0 px-1 py-0 leading-4 font-semibold tabular-nums',
              markers[key],
              !changed && 'border-foreground/50 bg-background',
              !changed && values[key] > 0 && 'text-emerald-800 dark:text-emerald-300',
              !changed && values[key] < 0 && 'text-red-800 dark:text-red-300',
              value.length > 4 && 'px-0.5 text-[10px]',
              changed && 'border-primary',
            )}
          >
            <Icon aria-hidden="true" animate={false} />
            {values[key] > 0 ? '+' : ''}
            {value}
          </Badge>
        );
      })}
    </div>
  );
}
