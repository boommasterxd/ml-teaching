import * as Blockly from 'blockly/core';
import * as german from 'blockly/msg/de';
import { type Category, type Piece, categories, palette } from './catalog';
import { installStyles, media, renderer } from './blockly-styles';
import { compile } from './compile';
import { maxBlocks } from '@/lib/q-learning-command';
import { startType } from './blocks';

const messages: Record<string, string> = {};
for (const [key, value] of Object.entries(german)) {
  if (typeof value === 'string') {
    messages[key] = value;
  }
}
Blockly.setLocale(messages);
function createWorkspace(host: HTMLElement, close: () => void) {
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
      startScale: Math.min(0.84, Math.max(0.6, (host.clientWidth - 32) / 305)),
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
  | 'undo'
  | 'redo'
  | 'in'
  | 'out'
  | 'home'
  | { remove: string };

function createStart(workspace: Blockly.WorkspaceSvg) {
  return Blockly.serialization.blocks.append(
    {
      type: startType,
      x: workspace.horizontalLayout ? 18 : 330,
      y: workspace.horizontalLayout ? 130 : 20,
      movable: false,
      deletable: false,
      next: { block: { type: 'robot_move', fields: { DIRECTION: 'up' } } },
    },
    workspace,
  );
}

function firstSlot(block: Blockly.Block): Blockly.Connection | null {
  for (const { connection, type } of block.inputList) {
    if (!connection || type !== Blockly.inputs.inputTypes.VALUE) {
      continue;
    }
    const value = connection.targetBlock();
    if (!value) {
      return connection;
    }
    const nested = firstSlot(value);
    if (nested) {
      return nested;
    }
  }
  return null;
}

const fieldNames: Record<string, string> = {
  choose: 'Zufall',
  chance: 'Zufall',
  discount: 'Zukunft',
  rate: 'Lernrate',
  times: 'Wiederholungen',
  number: 'Zahl',
  set: 'Variable',
  variable: 'Variable',
};

function slots(start: Blockly.Block) {
  const blocks = start.getDescendants(true);
  const targets = [{ key: 'root', label: 'Hauptprogramm', connection: start.nextConnection! }];
  const fields: { blockId: string; field: string; label: string; value: string }[] = [];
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

function insert(
  workspace: Blockly.WorkspaceSvg,
  start: Blockly.Block,
  { piece, target }: Insertion,
) {
  const { targets, open } = slots(start);
  const socket = targets.find((item) => item.key === target)?.connection ?? start.nextConnection!;
  const tail = end(socket);
  const { output } = piece;
  const wrap = output && !open;
  if (workspace.remainingCapacity() < (wrap ? 2 : 1)) {
    return undefined;
  }
  if (open && (!output || (open.getCheck() && !open.getCheck()?.includes(output)))) {
    return undefined;
  }
  const state = blockState(piece);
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

function program(workspace: Blockly.WorkspaceSvg) {
  const start = createStart(workspace);
  workspace.clearUndo();
  function snapshot() {
    const { open, targets, fields } = slots(start);
    return {
      ...compile(start),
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
    if ('field' in action) {
      workspace.getBlockById(action.blockId)?.setFieldValue(action.value, action.field);
      return action.blockId;
    }
    if ('remove' in action) {
      const socket = slots(start).targets.find((item) => item.key === action.remove)?.connection;
      if (socket?.isConnected()) {
        end(socket).getSourceBlock().dispose(false);
      }
      return undefined;
    }
    Blockly.Events.setGroup(true);
    try {
      return insert(workspace, start, action);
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
) {
  const pieces = palette.filter((piece) => piece.category === category);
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
      option.setAttribute('aria-label', block.toString());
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

export function mountEditor(host: HTMLElement, changed: () => void, close: () => void) {
  const removeStyles = installStyles();
  let workspace: Blockly.WorkspaceSvg | undefined;
  let options: AbortController | undefined;
  const observer = new ResizeObserver(() => {
    if (workspace) {
      Blockly.svgResize(workspace);
    }
  });
  function dispose() {
    observer.disconnect();
    options?.abort();
    workspace?.dispose();
    workspace = undefined;
    removeStyles();
    host.replaceChildren();
  }
  try {
    const editor = createWorkspace(host, () => {
      options?.abort();
      close();
    });
    workspace = editor;
    const drawer = editor.getFlyout()!;
    drawer.autoClose = true;
    drawer.hide();
    editor.scroll(0, 0);
    const blocks = program(editor);
    let target = 'root';
    function reveal(id: string) {
      const block = editor.getBlockById(id);
      if (block) {
        editor.scrollBoundsIntoView(block.getBoundingRectangleWithoutChildren(), 12);
      }
    }
    const { snapshot } = blocks;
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
    observer.observe(host);

    return {
      mountExample,
      get startId() {
        return blocks.startId;
      },
      snapshot,
      sync,
      selectTarget(key: string) {
        target = key;
      },
      showCategory(category?: Category) {
        options?.abort();
        if (!category) {
          return drawer.hide();
        }
        const listeners = new AbortController();
        showBlocks(drawer, category, (piece) => this.edit({ piece, target }), listeners.signal);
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

// The editable workspace owns the shared styles and stays mounted during the example.
function mountExample(host: HTMLElement, command: { blockId: string; direction: string }) {
  const workspace = Blockly.inject(host, {
    renderer,
    media,
    css: false,
    sounds: false,
    readOnly: true,
    move: { scrollbars: false },
    zoom: { startScale: 0.84 },
  });
  Blockly.serialization.blocks.append(
    {
      type: 'robot_move',
      id: command.blockId,
      fields: { DIRECTION: command.direction },
      x: 16,
      y: 16,
    },
    workspace,
  );
  const observer = new ResizeObserver(() => Blockly.svgResize(workspace));
  observer.observe(host);
  return {
    highlight: (id: string | null) => workspace.highlightBlock(id),
    dispose() {
      observer.disconnect();
      workspace.dispose();
    },
  };
}
