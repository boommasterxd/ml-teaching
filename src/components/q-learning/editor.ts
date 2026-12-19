import * as Blockly from 'blockly/core';
import * as german from 'blockly/msg/de';
import {
  type Category,
  type Piece,
  categories,
  examplePalette,
  movementPalette,
  palette,
} from './catalog';
import {
  arrangeExample,
  insertHint,
  inspectExample,
  learningProgram,
  preparedMove,
  previewTraining,
  wrapTarget,
} from './example-blocks';
import { compile, firstSlot } from './compile';
import { installStyles, media, renderer } from './blockly-styles';
import { maxBlocks } from '@/lib/q-learning-command';
import { startType } from './blocks';

const messages: Record<string, string> = {};
for (const [key, value] of Object.entries(german)) {
  if (typeof value === 'string') {
    messages[key] = value;
  }
}
Blockly.setLocale(messages);
function createWorkspace(host: HTMLElement, example: boolean, close: () => void) {
  const horizontalLayout = host.clientWidth < 450;
  const Drawer: new (options: Blockly.Options) => Blockly.IFlyout = horizontalLayout
    ? Blockly.HorizontalFlyout
    : Blockly.VerticalFlyout;
  class BlockDrawer extends Drawer {
    override setVisible(visible: boolean) {
      if (!visible && this.isVisible()) {
        close();
      }
      super.setVisible(visible);
    }
  }
  return Blockly.inject(host, {
    renderer,
    toolbox: { kind: 'flyoutToolbox', contents: [] },
    horizontalLayout,
    plugins: { flyoutsVerticalToolbox: BlockDrawer, flyoutsHorizontalToolbox: BlockDrawer },
    media,
    css: false,
    sounds: false,
    trashcan: false,
    comments: false,
    disable: false,
    collapse: false,
    move: { scrollbars: true, drag: true, wheel: true },
    zoom: {
      startScale: example
        ? Math.min(0.84, Math.max(0.5, (host.clientWidth - 24) / 505))
        : Math.min(0.84, Math.max(0.6, (host.clientWidth - 32) / 305)),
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

function createStart(workspace: Blockly.WorkspaceSvg, example: boolean, learning: boolean) {
  const first = learning ? learningProgram() : { type: 'robot_move', fields: { DIRECTION: 'up' } };
  return Blockly.serialization.blocks.append(
    {
      type: startType,
      x: workspace.horizontalLayout || example ? 18 : 330,
      y: workspace.horizontalLayout ? 130 : 20,
      movable: false,
      deletable: false,
      next: { block: example ? preparedMove : first },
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
  decimal: 'Zahl',
  set: 'Variable',
  variable: 'Variable',
};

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
  for (const [index, block] of blocks.entries()) {
    if (!open && !block.outputConnection) {
      open = firstSlot(block);
    }
    const type = block.type.slice(6);
    for (const input of ['DO', 'ELSE']) {
      const connection = block.getInput(input)?.connection;
      if (!connection) {
        continue;
      }
      const branch = input === 'DO' ? 'Dann' : 'Sonst';
      const label = type === 'if' ? branch : 'Schleife';
      targets.push({ key: block.id + input, label: `${label} · Block ${index}`, connection });
    }
    for (const field of ['PERCENT', 'NUM', 'NAME']) {
      if (block.getField(field)) {
        fields.push({
          blockId: block.id,
          field,
          decimal: type === 'decimal',
          label: `${fieldNames[type]} · Block ${index}`,
          value: String(block.getFieldValue(field)),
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

function blockState(piece: Piece) {
  return {
    type: 'robot_' + piece.type,
    fields: piece.field ? { [piece.field]: piece.value } : undefined,
  };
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
    last.dispose(false);
  }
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
  const { output } = piece;
  const wrap = output && !open;
  if (workspace.remainingCapacity() < (wrap ? 2 : 1)) {
    return undefined;
  }
  if (open && (!output || (open.getCheck() && !open.getCheck()?.includes(output)))) {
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
  return block.id;
}

function program(workspace: Blockly.WorkspaceSvg, example: boolean, learning: boolean) {
  const start = createStart(workspace, example, learning);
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
    return {
      ...(example ? { commands: null, issue: undefined } : compile(start)),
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
      workspace.scroll(0, 0);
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
      workspace.getBlockById(action.blockId)?.setFieldValue(action.value, action.field);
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

function showBlocks(
  drawer: Blockly.IFlyout,
  category: Category,
  addPiece: (piece: Piece) => void,
  signal: AbortSignal,
  available: Piece[],
) {
  const pieces = available.filter((piece) => piece.category === category);
  drawer.show(pieces.map((piece) => ({ kind: 'block', gap: 12, ...blockState(piece) })));
  drawer.scrollToStart();
  const canvas = drawer.getWorkspace().getCanvas();
  canvas.setAttribute('aria-label', categories[category].label);
  // Blockly also draws connection markers in the list. Only workspace sockets are interactive.
  canvas.querySelectorAll('.blocklyHighlightedConnectionPath').forEach((path) => {
    path.setAttribute('aria-hidden', 'true');
  });
  const blocks = drawer
    .getContents()
    .map((item) => item.getElement())
    .filter((item) => item instanceof Blockly.BlockSvg);
  for (const [index, block] of blocks.entries()) {
    const root = block.getSvgRoot();
    const option = root.querySelector<SVGElement>('[role="option"]');
    if (!option) {
      continue;
    }
    const label = () => {
      option.removeAttribute('aria-owns');
      option.setAttribute(
        'aria-label',
        available === examplePalette ? pieces[index].label : block.toString(),
      );
    };
    label();
    option.tabIndex = 0;
    option.addEventListener(
      'focus',
      () => {
        queueMicrotask(label);
        drawer.getWorkspace().scrollBoundsIntoView(block.getBoundingRectangle(), 8);
      },
      { signal },
    );
    option.addEventListener(
      'keydown',
      (event) => {
        if (event.key !== 'Enter' && event.key !== ' ') {
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        addPiece(pieces[index]);
      },
      { signal },
    );
    root.addEventListener(
      'pointerup',
      (event) => {
        const workspace = drawer.targetWorkspace!;
        const gesture = workspace.getGesture();
        if (!gesture || gesture.isDragging() || event.button !== 0) {
          return;
        }
        workspace.cancelCurrentGesture();
        label();
        addPiece(pieces[index]);
      },
      { signal },
    );
  }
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
function observeSize(host: HTMLElement, workspace: Blockly.WorkspaceSvg, example: boolean) {
  const observer = new ResizeObserver(() => {
    if (host.clientWidth) {
      Blockly.svgResize(workspace);
      if (example) {
        arrangeExample(workspace, host.clientWidth);
      }
    }
  });
  if (example) {
    workspace.addChangeListener((event) => {
      if (event instanceof Blockly.Events.BlockCreate) {
        arrangeExample(workspace, host.clientWidth);
      }
    });
  }
  observer.observe(host);
  return observer;
}

export function mountEditor(
  host: HTMLElement,
  changed: () => void,
  close: () => void,
  example = false,
  learning = false,
) {
  const removeStyles = installStyles();
  let workspace: Blockly.WorkspaceSvg | undefined;
  let options: AbortController | undefined;
  let observer: ResizeObserver | undefined;
  function dispose() {
    observer?.disconnect();
    options?.abort();
    workspace?.dispose();
    workspace = undefined;
    removeStyles();
    host.replaceChildren();
  }
  try {
    const editor = createWorkspace(host, example, () => {
      options?.abort();
      close();
    });
    workspace = editor;
    const drawer = editor.getFlyout()!;
    drawer.autoClose = true;
    drawer.hide();
    editor.scroll(0, 0);
    const blocks = program(editor, example, learning);
    let target = 'root';
    function reveal(id: string) {
      const block = editor.getBlockById(id);
      if (block) {
        editor.scrollBoundsIntoView(block.getBoundingRectangleWithoutChildren(), 12);
      }
    }
    const { snapshot } = blocks;
    const sync = watchChanges(editor, snapshot, changed);
    observer = observeSize(host, editor, example);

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
          return drawer.hide();
        }
        const listeners = new AbortController();
        const choices = basic ? movementPalette : palette;
        showBlocks(
          drawer,
          category,
          (piece) => this.edit({ piece, target }),
          listeners.signal,
          example ? examplePalette : choices,
        );
        options = listeners;
      },
      lock(locked: boolean) {
        editor.hideChaff();
        editor.setIsReadOnly(locked);
      },
      edit(action: Edit) {
        const id = blocks.edit(action);
        sync();
        if (id) {
          void Blockly.renderManagement.finishQueuedRenders().then(() => {
            if (host.isConnected && workspace) {
              reveal(id);
            }
          });
        }
      },
      dispose,
      highlight(id: string | null) {
        editor.highlightBlock(id);
        if (id) {
          reveal(id);
        }
      },
    };
  } catch (error) {
    dispose();
    throw error;
  }
}
