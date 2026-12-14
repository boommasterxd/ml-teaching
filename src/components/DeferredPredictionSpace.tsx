import { Alert, AlertDescription } from './ui/alert';
import { useCallback, useRef } from 'react';
import { Button } from './ui/button';
import type { MLClass } from '@/types/ml';
import { PredictionPlotPlaceholder } from './PredictionDiagram';
import type { PredictionSpaceResult } from '@/hooks/usePredictionSpacePreparation';
import { Spinner } from './ui/spinner';
import type { SubscribePredictionFeatures } from '@/hooks/usePredictionLoop';
import { Text } from './ui/typography';

export function DeferredPredictionSpace({
  result,
  classes,
  subscribeToFeatures,
  onRetry,
}: {
  result: PredictionSpaceResult | undefined;
  classes: readonly MLClass[];
  subscribeToFeatures: SubscribePredictionFeatures;
  onRetry: () => void;
}) {
  const region = useRef<HTMLFieldSetElement>(null);
  const loaded = result && 'Space' in result ? result : undefined;
  const Space = loaded?.Space;
  const buttonOnClick = useCallback(() => {
    region.current?.focus({ preventScroll: true });
    onRetry();
  }, [region, onRetry]);
  return (
    <fieldset
      ref={region}

      aria-label="Merkmalsraum"
      tabIndex={-1}
      className="grid min-w-0 gap-2"
    >
      {loaded && Space ? (
        <Space classes={classes} model={loaded.model} subscribeToFeatures={subscribeToFeatures} />
      ) : (
        <PredictionPlotPlaceholder classes={classes}>
          {result ? (
            <div className="absolute inset-0 flex overflow-y-auto p-2">
              <Alert variant="destructive" className="m-auto w-auto max-w-full px-2 py-1.5">
                <AlertDescription className="justify-items-center text-center">
                  Der Merkmalsraum konnte nicht angezeigt werden.
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-auto min-h-11 whitespace-normal"
                    onClick={buttonOnClick}
                  >
                    Erneut versuchen
                  </Button>
                </AlertDescription>
              </Alert>
            </div>
          ) : (
            <Text
              variant="muted"
              aria-live="polite"
              className="absolute inset-0 flex items-center justify-center gap-2 p-2 text-center"
            >
              <Spinner aria-hidden="true" />
              Merkmalsraum wird vorbereitet …
            </Text>
          )}
        </PredictionPlotPlaceholder>
      )}
    </fieldset>
  );
}
