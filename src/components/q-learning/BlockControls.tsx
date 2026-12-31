import { type Category, categories, categoryKeys, isCategory } from './catalog';
import { type Editor, type State, locked } from './program-run';
import { FieldError, FieldSet } from '@/components/ui/field';
import {
  type FocusEvent,
  Fragment,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  useCallback,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { isLargeViewport, subscribeToLargeViewport } from '@/lib/media-queries';
import { Brain } from '@/components/icons/brain';
import { Button } from '@/components/ui/button';
import { Calculator } from '@/components/icons/calculator';
import { Card } from '@/components/ui/card';
import type { Edit } from './editor';
import { Eye } from '@/components/icons/eye';
import { GitFork } from '@/components/icons/git-fork';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Move } from '@/components/icons/move';
import { Redo2 } from '@/components/icons/redo-2';
import { Repeat2 } from '@/components/icons/repeat-2';
import { Scan } from '@/components/icons/scan';
import { Slider } from '@/components/ui/slider';
import { SlidersHorizontal } from '@/components/icons/sliders-horizontal';
import { Trash2 } from '@/components/icons/trash2';
import { Undo2 } from '@/components/icons/undo-2';
import { Variable } from '@/components/icons/variable';
import { WorkspaceModeContext } from './WorkspaceStage';
import { WorkspaceToolbar } from './WorkspaceHeading';
import { ZoomIn } from '@/components/icons/zoom-in';
import { ZoomOut } from '@/components/icons/zoom-out';
import { cn } from '@/lib/utils';
import { maxBlocks } from '@/lib/q-learning-command';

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

function commitOnEnter(event: KeyboardEvent<HTMLInputElement>) {
  if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
    event.currentTarget.blur();
  }
}

function Parameter({
  parameter: { blockId, field, value, label, decimal },
  invalid,
  edit,
  disabled,
}: {
  parameter: Snapshot['fields'][number];
  invalid: boolean;
  edit: Props['edit'];
  disabled: boolean;
}) {
  const setValue = useCallback(
    (next: number) => edit({ blockId, field, value: String(next) }),
    [edit, blockId, field],
  );
  const commit = useCallback(
    (event: FocusEvent<HTMLInputElement>) =>
      edit({ blockId, field, value: event.currentTarget.value }),
    [edit, blockId, field],
  );
  if (field === 'PERCENT') {
    return (
      <>
        <span className="text-sm">
          {label} · {value} %
        </span>
        <Slider
          aria-label={label}
          aria-valuetext={value + ' Prozent'}
          disabled={disabled}
          step={10}
          value={Number(value)}
          onValueChange={setValue}
        />
      </>
    );
  }
  return (
    <Label className="grid gap-2">
      {label}
      <Input
        disabled={disabled}
        type={field === 'NUM' && !decimal ? 'number' : 'text'}
        aria-invalid={invalid}
        aria-describedby={invalid ? 'example-issue' : undefined}
        inputMode={decimal ? 'decimal' : undefined}
        step={field === 'NUM' && !decimal ? 'any' : undefined}
        maxLength={20}
        key={value}
        defaultValue={value}
        onBlur={commit}
        onKeyDown={commitOnEnter}
      />
    </Label>
  );
}

function Parameters({ snapshot, edit, phase }: Props) {
  return (
    <div className="order-last grid w-full gap-3 rounded-xl bg-muted p-3 sm:grid-cols-2">
      {snapshot?.fields.map((parameter) => (
        <div key={parameter.blockId + parameter.field} className="grid gap-1">
          <Parameter
            invalid={snapshot.draft?.problem === parameter.blockId}
            parameter={parameter}
            edit={edit}
            disabled={locked(phase)}
          />
        </div>
      ))}
    </div>
  );
}

function Settings(props: Props) {
  const { snapshot } = props;
  const [settings, setSettings] = useState(false);
  const toggle = useCallback(() => setSettings((current) => !current), []);
  return (
    <>
      {!!snapshot?.fields.length && (
        <Button
          variant="outline"
          aria-expanded={settings}
          className="ms-auto max-sm:me-1 max-sm:size-8"
          title="Werte"
          onClick={toggle}
        >
          <SlidersHorizontal aria-hidden="true" />
          <span className="max-sm:sr-only">Werte</span>
        </Button>
      )}
      {!!snapshot?.fields.length && settings && <Parameters {...props} />}
      {snapshot?.draft?.issue && (
        <FieldError id="example-issue" className="order-last w-full py-2">
          {snapshot.draft.issue}
        </FieldError>
      )}
    </>
  );
}

// Moving focus out of Blockly before the click closes the flyout and reverses the toggle.
function deferCategoryFocus(event: MouseEvent<HTMLButtonElement>) {
  if (event.button === 0) {
    event.preventDefault();
  }
}

function CategoryButton({
  category,
  compact,
  selected,
  disabled,
  select,
}: {
  category: Category;
  compact: boolean;
  selected: boolean;
  disabled: boolean;
  select: (event: MouseEvent<HTMLButtonElement>) => void;
}) {
  const [open, setOpen] = useState(false);
  const Icon = icons[category];
  const { label } = categories[category];
  const button = useMemo(
    () => (
      <Button
        variant="ghost"
        className={cn(
          'robot-category min-h-11 rounded-lg aria-pressed:bg-muted aria-pressed:font-bold',
          compact
            ? 'size-11 p-0 [&_svg]:size-5'
            : 'justify-start px-2 text-[0.8125rem] max-lg:gap-1 max-lg:px-1 max-lg:text-xs lg:min-h-10',
        )}
        data-category={category}
        aria-label={label}
        aria-expanded={selected}
        aria-pressed={selected}
        disabled={disabled}
        onMouseDown={selected ? deferCategoryFocus : undefined}
        onClick={select}
      >
        <Icon aria-hidden="true" />
        {!compact && label}
      </Button>
    ),
    [Icon, category, compact, disabled, label, select, selected],
  );
  if (!compact) {
    return button;
  }
  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      <TooltipTrigger render={button} />
      <TooltipContent collisionPadding={8}>{label}</TooltipContent>
    </Tooltip>
  );
}

function Categories({
  active,
  change,
  disabled,
  compact,
}: {
  active?: Category;
  change: (value?: Category) => void;
  disabled: boolean;
  compact: boolean;
}) {
  const [showAll, setShowAll] = useState(false);
  const toggleAll = useCallback(() => {
    if (showAll && active !== 'movement') {
      change();
    }
    setShowAll(!showAll);
  }, [active, change, showAll]);
  const select = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      const { category } = event.currentTarget.dataset;
      if (isCategory(category)) {
        if (active === category) {
          event.currentTarget.focus({ preventScroll: true });
        }
        change(active === category ? undefined : category);
      }
    },
    [active, change],
  );
  return (
    <FieldSet
      aria-label="Blockkategorien"
      data-all-categories={showAll}
      className="flex min-w-0 flex-row flex-wrap content-start gap-1 border-b bg-background/80 p-2 lg:grid lg:grid-cols-1 lg:border-e lg:border-b-0"
    >
      <TooltipProvider delay={350}>
        {categoryKeys.map((key) => (
          <Fragment key={key}>
            <CategoryButton
              category={key}
              compact={compact}
              selected={active === key}
              disabled={disabled}
              select={select}
            />
            {key === 'movement' && (
              <Button
                className="robot-more hidden min-h-11"
                variant="ghost"
                aria-expanded={showAll}
                onClick={toggleAll}
                disabled={disabled}
              >
                {showAll ? 'Weniger' : 'Weitere Blöcke'}
              </Button>
            )}
          </Fragment>
        ))}
      </TooltipProvider>
    </FieldSet>
  );
}

const tools = [
  ['undo', 'Rückgängig', Undo2],
  ['redo', 'Wiederholen', Redo2],
  ['out', 'Verkleinern', ZoomOut],
  ['in', 'Vergrößern', ZoomIn],
  ['home', 'Zum Startblock', Scan],
] as const;

function useActions(edit: Props['edit']) {
  return useMemo(
    () =>
      tools.map(([key, label, Icon]) => ({
        key,
        label,
        Icon,
        activate: () => edit(key),
      })),
    [edit],
  );
}
function useRemoveBlock(edit: Props['edit'], target?: Snapshot['targets'][number]) {
  return useCallback(() => {
    if (target && !target.empty) {
      edit({ remove: target.key });
    }
  }, [edit, target]);
}

function CategoryToggle({ expanded, toggle }: { expanded: boolean; toggle: () => void }) {
  const label = expanded ? 'Blockkategorien einklappen' : 'Blockkategorien ausklappen';
  const PanelIcon = expanded ? PanelLeftClose : PanelLeftOpen;
  return (
    <Button
      variant="ghost"
      size="icon-lg"
      className="size-10 max-sm:size-8"
      aria-label={label}
      aria-expanded={expanded}
      title={label}
      onClick={toggle}
    >
      <PanelIcon aria-hidden="true" className="max-lg:rotate-90" />
    </Button>
  );
}

type ControlProps = Props & {
  children: ReactNode;
  category?: Category;
  selectCategory: (key?: Category) => void;
  selectTarget: (target: string) => void;
};
function useCategories(selectCategory: ControlProps['selectCategory']) {
  const desktop = useSyncExternalStore(subscribeToLargeViewport, isLargeViewport, () => false);
  const mode = useContext(WorkspaceModeContext) === 'program' ? 'program' : 'split';
  const [labels, setLabels] = useState({ program: true, split: false });
  const [visible, setVisible] = useState(true);
  const expanded = desktop ? labels[mode] : visible;
  const toggleCategories = useCallback(() => {
    if (desktop) {
      setLabels((current) => ({ ...current, [mode]: !current[mode] }));
      return;
    }
    if (visible) {
      selectCategory();
    }
    setVisible(!visible);
  }, [desktop, mode, selectCategory, visible]);
  return { desktop, expanded, toggleCategories };
}

export default function BlockControls({
  snapshot,
  edit,
  phase,
  children,
  category: active,
  selectCategory,
  selectTarget,
}: ControlProps) {
  const [destination, setDestination] = useState('root');
  const { desktop, expanded, toggleCategories } = useCategories(selectCategory);
  const disabled = locked(phase);
  const target = snapshot?.targets.find((t) => t.key === destination) ?? snapshot?.targets[0];
  const actions = useActions(edit);
  const remove = useRemoveBlock(edit, target);
  const chooseTarget = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      const { value } = event.currentTarget;
      setDestination(value);
      selectTarget(value);
    },
    [selectTarget],
  );
  return (
    <Card surface="workspace" className="min-h-0 flex-1 overflow-hidden">
      <WorkspaceToolbar>
        <CategoryToggle expanded={expanded} toggle={toggleCategories} />
        {actions.map(({ key, label, Icon, activate }) => (
          <Button
            key={key}
            variant="ghost"
            size="icon-lg"
            className="size-10 max-sm:size-8"
            aria-label={label}
            title={label}
            disabled={disabled || !snapshot}
            onClick={activate}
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
          onClick={remove}
        >
          <Trash2 aria-hidden="true" />
        </Button>
      </WorkspaceToolbar>
      <div className="flex flex-1 flex-col lg:flex-row">
        {(desktop || expanded) && (
          <Categories
            compact={!expanded}
            active={active}
            change={selectCategory}
            disabled={disabled || !snapshot}
          />
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          {snapshot && target && !disabled && snapshot.targets.length > 1 && (
            <div className="flex flex-wrap items-center gap-1 border-b px-2 py-1 text-xs">
              Einfügen in
              {snapshot.targets.map((item) => (
                <Button
                  key={item.key}
                  variant={target.key === item.key ? 'secondary' : 'ghost'}
                  size="sm"
                  aria-pressed={target.key === item.key}
                  value={item.key}
                  onClick={chooseTarget}
                >
                  {item.label}
                </Button>
              ))}
            </div>
          )}
          {children}
        </div>
      </div>
    </Card>
  );
}
