import * as Blockly from 'blockly/core';
import * as german from 'blockly/msg/de';
import { type Category, type Piece, examplePalette, movementPalette, palette } from './catalog';
import {
  blockState,
  drawerLayout,
  drawerPlugin,
  programOrigin,
  revealBlock,
  showBlocks,
  sideDrawerMinWidth,
  sideDrawerSpace,
} from './block-drawer';
import { compile, firstSlot } from './compile';
import { firstBlock, saveSteps } from './course-blocks';
import {
  insertHint,
  inspectExample,
  preparedMove,
  previewTraining,
  wrapTarget,
} from './example-blocks';
import { installStyles, media, renderer } from './blockly-styles';
import { renameVariable, variableName } from './variables';
import type { Seed } from './course-draft';
import { maxBlocks } from '@/lib/q-learning-command';
import { startType } from './blocks';

const messages: Record<string, string> = {};
for (const [key, value] of Object.entries(german)) {
  if (typeof value === 'string') {
    messages[key] = value;
  }
}
Blockly.setLocale({
  ...messages,
  CONTROLS_IF_MSG_IF: 'Falls',
  CONTROLS_IF_MSG_THEN: 'dann',
  CONTROLS_IF_MSG_ELSEIF: 'sonst wenn',
  CONTROLS_IF_MSG_ELSE: 'sonst',
  ARIA_LABEL_ADD_ELSE_IF: '„Sonst wenn“ hinzufügen',
  ARIA_LABEL_REMOVE_ELSE_IF: '„Sonst wenn“ entfernen',
  MATH_RANDOM_INT_TITLE: 'Zufallszahl zwischen %1 und %2',
  VARIABLES_SET: 'Setze %1 auf %2',
});

function isFirstMission(example: boolean, learning: Seed) {
  return !example && (!learning || (typeof learning === 'object' && learning.mission === -1));
}

function createWorkspace(
  host: HTMLElement,
  example: boolean,
  close: () => void,
  learning: Seed = false,
) {
  const formula = learning === true || (typeof learning === 'object' && learning.mission >= 3);
  const horizontalLayout = host.clientWidth < sideDrawerMinWidth;
  const programScale = horizontalLayout
    ? (host.clientWidth - 32) / 305
    : (host.clientWidth - 16) / (sideDrawerSpace + 200);
  return Blockly.inject(host, {
    renderer,
    toolbox: { kind: 'flyoutToolbox', contents: [] },
    horizontalLayout,
    plugins: {
      flyoutsVerticalToolbox: drawerPlugin(Blockly.VerticalFlyout, close),
      flyoutsHorizontalToolbox: drawerPlugin(Blockly.HorizontalFlyout, close),
    },
    media,
    css: false,
    sounds: false,
    modalInputs: false,
    trashcan: false,
    comments: false,
    disable: false,
    collapse: false,
    move: { scrollbars: true, drag: true, wheel: true },
    zoom: {
      startScale:
        example || formula
          ? Math.min(0.84, Math.max(0.5, (host.clientWidth - 24) / 505))
          : Math.min(0.84, Math.max(0.6, programScale)),
      minScale: 0.5,
      maxScale: 1.25,
      scaleSpeed: 1.15,
    },
    maxBlocks: maxBlocks + 1,
    maxInstances: { [startType]: 1 },
  });
}

type Insertion = { piece: Piece; target: string };
export type Edit =
  | Insertion
  | { field: string; blockId: string; value: string }
  | 'hint'
  | 'undo'
  | 'redo'
  | 'in'
  | 'out'
  | 'home'
  | { remove: string };

function createStart(workspace: Blockly.WorkspaceSvg, example: boolean, learning: Seed) {
  const first = example ? preparedMove : firstBlock(learning);
  return Blockly.serialization.blocks.append(
    {
      type: startType,
      ...programOrigin(workspace.horizontalLayout, example),
      movable: false,
      deletable: false,
      ...(first && { next: { block: first } }),
    },
    workspace,
  );
}

const fieldNames: Record<string, string> = {
  choose: 'Zufall',
  chance: 'Zufall',
  discount: 'Zukunft',
  rate: 'Lernrate',
  times: 'Wiederholungen',
  number: 'Zahl',
  bound_MIN: 'Kleinste Zahl',
  bound_MAX: 'Größte Zahl',
  decimal: 'Zahl',
  set: 'Variable',
  variable: 'Variable',
};

function editField(workspace: Blockly.Workspace, action: Extract<Edit, { field: string }>) {
  const block = workspace.getBlockById(action.blockId);
  if (block && action.field === 'VAR') {
    renameVariable(block, action.value);
  } else {
    block?.setFieldValue(action.value, action.field);
  }
}

function fieldValue(block: Blockly.Block, field: string) {
  return field === 'VAR' ? variableName(block) : String(block.getFieldValue(field));
}

function branchLabel(block: Blockly.Block, type: string, name: string) {
  if (type !== 'if') {
    return 'Schleife';
  }
  if (name === 'ELSE') {
    return 'Sonst';
  }
  if (name === 'DO0') {
    return 'Dann';
  }
  return block.getInput('DO2') ? `Sonst wenn ${name.slice(2)}` : 'Sonst wenn';
}

function slots(start: Blockly.Block) {
  const blocks = start.getDescendants(true);
  const targets = [{ key: 'root', label: 'Hauptprogramm', connection: start.nextConnection! }];
  const fields: {
    blockId: string;
    field: string;
    decimal: boolean;
    label: string;
    value: string;
  }[] = [];
  let open: Blockly.Connection | null = null;
  let index = -1;
  for (const block of blocks) {
    if (!block.isShadow()) {
      index++;
    }
    if (!open && !block.outputConnection) {
      open = firstSlot(block);
    }
    const type = block.type.slice(6);
    for (const input of block.inputList) {
      if (input.type !== Blockly.inputs.inputTypes.STATEMENT || !input.connection) {
        continue;
      }
      targets.push({
        key: block.id + input.name,
        label: `${branchLabel(block, type, input.name)} · Block ${index}`,
        connection: input.connection,
      });
    }
    for (const field of ['PERCENT', 'NUM', 'TIMES', 'VAR', 'MIN', 'MAX']) {
      if (block.getField(field)) {
        fields.push({
          blockId: block.id,
          field,
          decimal: type === 'decimal',
          label: `${fieldNames[type]} · Block ${index}`,
          value: fieldValue(block, field),
        });
      }
    }
  }
  return { targets, open, fields };
}

function end(connection: Blockly.Connection) {
  let tail = connection;
  while (tail.targetBlock()?.nextConnection) {
    tail = tail.targetBlock()!.nextConnection!;
  }
  return tail;
}

function extendExample(move: Blockly.Block, piece: Piece, state: ReturnType<typeof blockState>) {
  const writer = move.getNextBlock();
  if (writer) {
    return piece.type === 'combine' ? wrapTarget(writer, state) : undefined;
  }
  if (piece.type !== 'adjust' || !move.workspace.remainingCapacity()) {
    return undefined;
  }
  const block = Blockly.serialization.blocks.append(state, move.workspace, { recordUndo: true });
  move.nextConnection!.connect(block.previousConnection!);
  return block.id;
}

function removeLast(root: Blockly.Block, key: string) {
  const socket = slots(root).targets.find((item) => item.key === key)?.connection;
  if (socket?.isConnected()) {
    const last =
      root.type === 'robot_move'
        ? socket.targetBlock()!.getDescendants(true).at(-1)!
        : end(socket).getSourceBlock();
    const leaf = last.type === 'robot_save' ? last.getDescendants(true).at(-1) : last;
    (leaf?.isShadow() ? last : leaf)?.dispose(false);
  }
}

function fitsInput(open: Blockly.Connection, piece: Piece) {
  const checks = open.getCheck();
  return piece.type === 'set' || (piece.output && (!checks || checks.includes(piece.output)));
}

function insert(
  workspace: Blockly.WorkspaceSvg,
  start: Blockly.Block,
  { piece, target }: Insertion,
) {
  const { targets, open } = slots(start);
  const socket = targets.find((item) => item.key === target)?.connection ?? start.nextConnection!;
  const state = blockState(piece);
  if (start.type === 'robot_move' && !open) {
    return extendExample(start, piece, state);
  }
  const tail = end(socket);
  const writer = tail.getSourceBlock();
  if (!open && piece.type === 'math' && writer.type === 'robot_save') {
    return wrapTarget(writer, state);
  }
  const { output } = piece;
  const wrap = output && !open;
  if (workspace.remainingCapacity() < (wrap ? 2 : 1)) {
    return undefined;
  }
  if (open && !fitsInput(open, piece)) {
    return undefined;
  }
  const block = Blockly.serialization.blocks.append(
    wrap ? { type: 'robot_read', inputs: { VALUE: { block: state } } } : state,
    workspace,
    { recordUndo: true },
  );
  if (open && block.outputConnection) {
    open.connect(block.outputConnection);
  } else if (block.previousConnection) {
    tail.connect(block.previousConnection);
  }
  return wrap ? block.getInputTargetBlock('VALUE')?.id : block.id;
}

function program(workspace: Blockly.WorkspaceSvg, example: boolean, learning: Seed) {
  const start = createStart(workspace, example, learning);
  if (!example && start instanceof Blockly.BlockSvg) {
    // The single course editor owns the SVG referenced by the program preview.
    start.getSvgRoot().id = 'robot-program-stack';
  }
  const root = example ? start.getNextBlock()! : start;
  if (example) {
    root.setEditable(false);
    // Keep the prepared connection intact while narrowing both ends.
    root.previousConnection!.setCheck(['prepared', 'robot_move']);
    start.nextConnection!.setCheck('prepared');
    root.previousConnection!.setCheck('prepared');
  }
  workspace.clearUndo();
  function snapshot() {
    const { open, targets, fields } = slots(root);
    // Blockly counts built-in shadow inputs as blocks. Only count the child's own work.
    workspace.options.maxBlocks =
      maxBlocks + 1 + workspace.getAllBlocks(false).filter((block) => block.isShadow()).length;
    return {
      ...(example ? { commands: null, issue: undefined } : compile(start)),
      steps: example ? undefined : saveSteps(root),
      draft: example ? inspectExample(root) : undefined,
      fields,
      count: maxBlocks - workspace.remainingCapacity(),
      pending: open ? (open.getCheck()?.[0] ?? 'Any') : null,
      targets: targets.map(({ key, label, connection }) => ({
        key,
        label,
        empty: !connection.isConnected(),
      })),
    };
  }
  function edit(action: Edit) {
    if (typeof action === 'string' || !('piece' in action)) {
      workspace.hideChaff();
    }
    if (action === 'home') {
      return start.id;
    }
    if (action === 'in' || action === 'out') {
      workspace.zoomCenter(action === 'in' ? 1 : -1);
      return undefined;
    }
    if (action === 'undo' || action === 'redo') {
      workspace.undo(action === 'redo');
      return undefined;
    }
    if (typeof action === 'object' && 'field' in action) {
      editField(workspace, action);
      return action.blockId;
    }
    if (typeof action === 'object' && 'remove' in action) {
      removeLast(root, action.remove);
      return undefined;
    }
    Blockly.Events.setGroup(true);
    try {
      if (action === 'hint') {
        return insertHint(root);
      }
      return insert(workspace, root, action);
    } finally {
      Blockly.Events.setGroup(false);
    }
  }
  return {
    snapshot,
    edit,
    get startId() {
      return start.id;
    },
  };
}

function watchChanges(
  editor: Blockly.WorkspaceSvg,
  snapshot: ReturnType<typeof program>['snapshot'],
  changed: () => void,
) {
  let previous = JSON.stringify(snapshot());
  function sync() {
    const next = JSON.stringify(snapshot());
    if (previous === next) {
      return;
    }
    previous = next;
    changed();
  }
  editor.addChangeListener((event) => {
    if (!event.isUiEvent) {
      sync();
    }
  });
  return sync;
}
function observeSize(host: HTMLElement, workspace: Blockly.WorkspaceSvg, resize?: () => void) {
  const observer = new ResizeObserver(() => {
    if (host.clientWidth) {
      Blockly.svgResize(workspace);
      resize?.();
    }
  });
  observer.observe(host);
  return observer;
}

export function mountEditor(
  host: HTMLElement,
  changed: () => void,
  close: () => void,
  example = false,
  learning: Seed = false,
) {
  const removeStyles = installStyles();
  let workspace: Blockly.WorkspaceSvg | undefined;
  let options: AbortController | undefined;
  let observer: ResizeObserver | undefined;
  let restore: (() => void) | undefined;
  function dispose() {
    restore = undefined;
    observer?.disconnect();
    options?.abort();
    workspace?.dispose();
    workspace = undefined;
    removeStyles();
    host.replaceChildren();
  }
  try {
    const onClose = () => {
      options?.abort();
      queueMicrotask(() => restore?.());
      close();
    };
    const editor = createWorkspace(host, example, onClose, learning);
    workspace = editor;
    editor.scroll(0, 0);
    const blocks = program(editor, example, learning);
    const drawer = drawerLayout(editor, host, example ? undefined : blocks.startId);
    restore = () => drawer.restore();

    let target = 'root';
    const { snapshot } = blocks;
    const sync = watchChanges(editor, snapshot, changed);
    observer = observeSize(host, editor, () => drawer.resize());

    return {
      get startId() {
        return blocks.startId;
      },
      snapshot,
      sync,
      previewTraining: (container: HTMLElement) =>
        previewTraining(editor, container, createWorkspace, observeSize),
      selectTarget(key: string) {
        target = key;
      },
      showCategory(category?: Category, basic = false) {
        options?.abort();
        if (!category) {
          return drawer.current.hide();
        }
        drawer.reopen = () => this.showCategory(category, basic);
        const listeners = new AbortController();
        const available = basic ? movementPalette : palette;
        const choices = example ? examplePalette : available;
        showBlocks(
          drawer.current,
          category,
          (piece, field) => this.edit({ piece, target }, field),
          listeners.signal,
          choices,
        );
        drawer.prepare(isFirstMission(example, learning));
        options = listeners;
      },
      lock(locked: boolean) {
        editor.hideChaff();
        editor.setIsReadOnly(locked);
      },
      edit(action: Edit, focusField?: string) {
        const id = blocks.edit(action);
        if (action === 'home') {
          drawer.home();
        }
        sync();
        if (id) {
          void Blockly.renderManagement.finishQueuedRenders().then(() => {
            if (host.isConnected && workspace) {
              revealBlock(editor, id, focusField);
            }
          });
        }
        return !!id;
      },
      dispose,
      highlight(id: string | null) {
        editor.highlightBlock(id);
        if (id) {
          revealBlock(editor, id);
        }
      },
    };
  } catch (error) {
    dispose();
    throw error;
  }
}
