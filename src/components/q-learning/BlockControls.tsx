import { useState, type ReactNode } from 'react';
import {
  Move,
  Eye,
  Repeat2,
  GitFork,
  Calculator,
  Brain,
  Variable,
  Trash2,
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  Scan,
  SlidersHorizontal,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { maxBlocks } from '@/lib/q-learning-command';
import type { Edit } from './editor';
import { categories, categoryKeys, type Category } from './catalog';
import { locked, type Editor, type State } from './program-run';

type Snapshot = ReturnType<Editor['snapshot']>;
type Props = { snapshot?: Snapshot; edit: (action: Edit) => void; phase: State['phase'] };
const icons = {
  movement: Move,
  sensing: Eye,
  control: Repeat2,
  logic: GitFork,
  math: Calculator,
  learning: Brain,
  variables: Variable,
};

function Parameters({ snapshot, edit, phase }: Props) {
  return (
    <div className="order-last grid w-full gap-3 rounded-xl bg-muted p-3 sm:grid-cols-2">
      {snapshot?.fields.map(({ blockId, field, value, label }) => (
        <div key={blockId} className="grid gap-1">
          {field === 'PERCENT' ? (
            <>
              <span className="text-sm">
                {label} · {value} %
              </span>
              <Slider
                aria-label={label}
                aria-valuetext={value + ' Prozent'}
                disabled={locked(phase)}
                step={10}
                value={Number(value)}
                onValueChange={(n) => edit({ blockId, field, value: String(n) })}
              />
            </>
          ) : (
            <Label className="grid gap-2">
              {label}
              <Input
                disabled={locked(phase)}
                type={field === 'NUM' ? 'number' : 'text'}
                step={field === 'NUM' ? 'any' : undefined}
                maxLength={20}
                key={value}
                defaultValue={value}
                onBlur={(event) => edit({ blockId, field, value: event.target.value })}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') event.currentTarget.blur();
                }}
              />
            </Label>
          )}
        </div>
      ))}
    </div>
  );
}

function Settings(props: Props) {
  const { snapshot } = props;
  const [settings, setSettings] = useState(false);
  return (
    <>
      {!!snapshot?.fields.length && (
        <Button
          variant="outline"
          aria-expanded={settings}
          className="ms-auto h-11 max-sm:w-11"
          title="Werte"
          onClick={() => setSettings(!settings)}
        >
          <SlidersHorizontal aria-hidden="true" />
          <span className="max-sm:sr-only">Werte</span>
        </Button>
      )}
      {!!snapshot?.fields.length && settings && <Parameters {...props} />}
    </>
  );
}

function Categories({
  active,
  change,
  disabled,
}: {
  active?: Category;
  change: (value?: Category) => void;
  disabled: boolean;
}) {
  return (
    <div
      role="group"
      aria-label="Blockkategorien"
      className="grid grid-cols-2 content-start gap-1 border-b bg-background/80 p-2 sm:grid-cols-4 lg:grid-cols-1 lg:border-e lg:border-b-0"
    >
      {categoryKeys.map((key) => {
        const Icon = icons[key];
        return (
          <Button
            key={key}
            variant="ghost"
            className="robot-category min-h-11 justify-start rounded-lg px-2 text-[0.8125rem] max-sm:gap-1 max-sm:px-1 max-sm:text-xs aria-pressed:bg-muted aria-pressed:font-bold"
            data-category={key}
            aria-expanded={active === key}
            aria-pressed={active === key}
            disabled={disabled}
            onClick={() => change(active === key ? undefined : key)}
          >
            <Icon aria-hidden="true" />
            {categories[key].label}
          </Button>
        );
      })}
    </div>
  );
}

const tools = [
  ['undo', 'Rückgängig', Undo2],
  ['redo', 'Wiederholen', Redo2],
  ['out', 'Verkleinern', ZoomOut],
  ['in', 'Vergrößern', ZoomIn],
  ['home', 'Zum Startblock', Scan],
] as const;

export default function BlockControls({
  snapshot,
  edit,
  phase,
  children,
  category: active,
  selectCategory,
  selectTarget,
}: Props & {
  children: ReactNode;
  category?: Category;
  selectCategory: (key?: Category) => void;
  selectTarget: (target: string) => void;
}) {
  const [destination, setDestination] = useState('root');
  const disabled = locked(phase);
  const target = snapshot?.targets.find((t) => t.key === destination) ?? snapshot?.targets[0];
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border bg-muted/40">
      <div className="flex min-h-11 flex-wrap items-center gap-1 border-b bg-background/80 px-2 max-sm:gap-0 max-sm:px-1">
        {tools.map(([key, label, Icon]) => (
          <Button
            key={key}
            variant="ghost"
            size="icon-lg"
            className="size-10 max-sm:size-8"
            aria-label={label}
            title={label}
            disabled={disabled || !snapshot}
            onClick={() => edit(key)}
          >
            <Icon aria-hidden="true" />
          </Button>
        ))}
        <Settings snapshot={snapshot} edit={edit} phase={phase} />
        <span className="ms-auto text-xs font-medium tabular-nums">
          {snapshot?.count ?? 0} / {maxBlocks}
        </span>
        <Button
          variant="ghost"
          size="icon-lg"
          className="size-10 max-sm:size-8"
          aria-label="Letzten Block entfernen"
          title="Letzten Block entfernen"
          disabled={disabled || !target || target.empty}
          onClick={() => edit({ remove: target!.key })}
        >
          <Trash2 aria-hidden="true" />
        </Button>
      </div>
      <div className="grid flex-1 grid-cols-1 grid-rows-[auto_1fr] lg:grid-cols-[auto_minmax(0,1fr)] lg:grid-rows-1">
        <Categories active={active} change={selectCategory} disabled={disabled || !snapshot} />
        <div className="flex min-w-0 flex-col">
          {snapshot && target && !disabled && snapshot.targets.length > 1 && (
            <div className="flex flex-wrap items-center gap-1 border-b p-2 text-xs">
              Einfügen in
              {snapshot.targets.map((item) => (
                <Button
                  key={item.key}
                  variant={target.key === item.key ? 'secondary' : 'ghost'}
                  size="sm"
                  aria-pressed={target.key === item.key}
                  onClick={() => {
                    setDestination(item.key);
                    selectTarget(item.key);
                  }}
                >
                  {item.label}
                </Button>
              ))}
            </div>
          )}
          {children}
        </div>
      </div>
    </div>
  );
}
