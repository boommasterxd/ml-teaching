import { Heading, Text } from '@/components/ui/typography';
import { type Machine, type StepResult } from '@/lib/q-learning-command';
import { RotateCcw, StepForward } from 'lucide-react';
import { useLayoutEffect, useRef } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { Editor } from './program-run';
import { RoundResult } from '@/components/QLearningGrid';
import { exampleMove } from '@/lib/q-learning-example';

export function LearningTask({
  example,
  toggle,
  disabled,
}: {
  example: boolean;
  toggle: () => void;
  disabled: boolean;
}) {
  return (
    <section
      aria-labelledby="learning-task"
      className="grid min-w-0 gap-3 border-s-4 border-primary ps-4 sm:ps-5"
    >
      <Heading
        id="learning-task"
        className="grid gap-2 border-0 pb-0 text-2xl leading-tight sm:text-3xl"
      >
        <Badge className="px-3 py-1 text-sm font-semibold tracking-normal">Aufgabe 2</Badge>
        Q-Werte verstehen
      </Heading>
      <Text>
        {example
          ? 'Der Roboter startet in Zeile 1, Spalte 2. Wie verändert sich der Q-Wert für rechts?'
          : 'Führe einen Einzelschritt aus. Welcher Q-Wert ändert sich? Bei einem neuen Versuch behält der Roboter die Q-Werte.'}
      </Text>
      <Button
        className="min-h-11 justify-self-start"
        variant="outline"
        disabled={disabled}
        onClick={toggle}
      >
        {example ? 'Zurück zum eigenen Programm' : 'Beispielschritt ausprobieren'}
      </Button>
    </section>
  );
}

export function ExampleControls({
  editor,
  example,
  step,
  reset,
}: {
  editor: Editor;
  example: Machine | StepResult;
  step: () => void;
  reset: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const workspace = useRef<ReturnType<Editor['mountExample']> | null>(null);
  const active = 'blockId' in example ? example.blockId : null;
  useLayoutEffect(() => {
    const view = editor.mountExample(host.current!, exampleMove);
    workspace.current = view;
    return () => view.dispose();
  }, [editor]);
  useLayoutEffect(() => workspace.current?.highlight(active), [active]);
  return (
    <>
      <div
        className="robot-canvas relative h-24 overflow-hidden rounded-xl border"
        aria-hidden="true"
        inert
      >
        <div className="robot-editor absolute inset-0" ref={host} />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button className="min-h-11" onClick={step} disabled={!!active} focusableWhenDisabled>
          <StepForward aria-hidden="true" />
          Einzelschritt
        </Button>
        <Button className="min-h-11" variant="outline" onClick={reset}>
          <RotateCcw aria-hidden="true" />
          Beispiel zurücksetzen
        </Button>
      </div>
      <output>{active ? example.learning.message : 'Gehe nach rechts'}</output>
      <div className="lg:hidden">
        <RoundResult round={example.round} compact />
      </div>
    </>
  );
}
