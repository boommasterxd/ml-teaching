import * as Blockly from 'blockly/core';
import { type Category, type Piece, categories, examplePalette } from './catalog';
import { variablePieces } from './variables';
function bound(name: string, value: string) {
  return { shadow: { type: 'robot_bound_' + name, fields: { [name]: value } } };
}

export function blockState(piece: Piece): Blockly.serialization.blocks.State {
  if (piece.type === 'if') {
    return {
      type: 'robot_if',
      extraState: piece.value === 'ifelse' ? { hasElse: true } : undefined,
    };
  }
  if (piece.field === 'VAR' || piece.type === 'variable') {
    return {
      type: 'robot_' + piece.type,
      fields: { VAR: { name: piece.value ?? 'Variable', type: '' } },
    };
  }
  if (piece.type === 'roll' || piece.type === 'dice') {
    const preset = piece.type === 'dice';
    return {
      type: 'robot_' + piece.type,
      inputs: { FROM: bound('MIN', preset ? '0' : ''), TO: bound('MAX', preset ? '99' : '') },
    };
  }
  return {
    type: 'robot_' + piece.type,
    fields: piece.field ? { [piece.field]: piece.value } : undefined,
  };
}

const horizontalDrawerSpace = 110;
// Blockly units for the widest math block, the touch scrollbar and a gutter.
export const sideDrawerSpace = 380;
export const sideDrawerMinWidth = 420;

export function drawerPlugin(
  Drawer: new (options: Blockly.Options) => Blockly.IFlyout & Blockly.IAutoHideable,
  close: () => void,
) {
  return class extends Drawer {
    // Keep Blockly's overlay geometry while allowing repeated drags from the same category.
    override autoHide(onlyClosePopups: boolean) {
      if (!this.targetWorkspace?.isDragging()) {
        super.autoHide(onlyClosePopups);
      }
    }

    override setVisible(visible: boolean) {
      if (!visible && this.isVisible() && this.targetWorkspace?.getFlyout() === this) {
        close();
      }
      super.setVisible(visible);
    }
  };
}

/** Replace only the flyout, keeping the program, variables and undo history. */
function replaceDrawer(editor: Blockly.WorkspaceSvg, horizontal: boolean) {
  const previous = editor.getFlyout()!;
  const { TOP, LEFT } = Blockly.utils.toolbox.Position;
  editor.horizontalLayout = editor.options.horizontalLayout = horizontal;
  editor.toolboxPosition = editor.options.toolboxPosition = horizontal ? TOP : LEFT;
  editor.getParentSvg().before(editor.addFlyout('svg'));
  previous.dispose();
  const drawer = editor.getFlyout()!;
  drawer.init(editor);
  drawer.autoClose = true;
  return drawer;
}

export function programOrigin(horizontal: boolean, example = false) {
  return {
    x: 18 + (horizontal || example ? 0 : sideDrawerSpace),
    y: 20 + (horizontal ? horizontalDrawerSpace : 0),
  };
}

function positionProgram(editor: Blockly.WorkspaceSvg, startId?: string) {
  if (!startId) {
    editor.scroll(0, 0);
    return;
  }
  const { x, y } = editor.getBlockById(startId)!.getRelativeToSurfaceXY();
  editor.scroll((18 - x) * editor.scale, (20 - y) * editor.scale);
}

// Offset only the axis occupied by the flyout. Keep the current row in long programs.
function drawerOffset(editor: Blockly.WorkspaceSvg) {
  let offset = 0;
  let pending = false;
  function move(next: number) {
    const delta = next - offset;
    offset = next;
    if (editor.horizontalLayout) {
      editor.scroll(editor.scrollX, editor.scrollY + delta);
    } else {
      editor.scroll(editor.scrollX + delta, editor.scrollY);
    }
  }
  editor.addChangeListener((event) => {
    if (pending && event instanceof Blockly.Events.BlockDrag && !event.isStart) {
      pending = false;
      move(0);
    }
  });
  return {
    reset() {
      offset = 0;
      pending = false;
    },
    open(drawer: Blockly.IFlyout) {
      const size = editor.horizontalLayout ? drawer.getHeight() : drawer.getWidth();
      move(size);
    },
    close() {
      if (editor.isDragging()) {
        pending = true;
      } else {
        move(0);
      }
    },
  };
}

function drawerOptions(drawer: Blockly.IFlyout) {
  return Array.from(
    drawer.getWorkspace().getCanvas().querySelectorAll<SVGElement>('[role="option"]'),
  );
}

export function drawerLayout(editor: Blockly.WorkspaceSvg, host: HTMLElement, startId?: string) {
  let drawer = editor.getFlyout()!;
  drawer.autoClose = true;
  drawer.hide();
  const offset = drawerOffset(editor);
  function home() {
    offset.reset();
    positionProgram(editor, startId);
  }
  home();
  return {
    home,
    restore() {
      if (startId && !drawer.isVisible()) {
        offset.close();
      }
    },
    prepare(firstMission: boolean) {
      if (editor.horizontalLayout && firstMission) {
        host.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      }
      if (startId) {
        offset.open(drawer);
      }
    },
    get current() {
      return drawer;
    },
    reopen: undefined as (() => void) | undefined,
    resize() {
      const horizontal = host.clientWidth < sideDrawerMinWidth;
      if (!startId || horizontal === editor.horizontalLayout) {
        return;
      }
      const visible = drawer.isVisible();
      const focused = drawerOptions(drawer).findIndex(
        (option) => option === document.activeElement,
      );
      drawer = replaceDrawer(editor, horizontal);
      home();
      if (visible) {
        this.reopen?.();
        drawerOptions(drawer)[focused]?.focus({ preventScroll: true });
      }
    },
  };
}

export function revealBlock(editor: Blockly.WorkspaceSvg, id: string, focusField?: string) {
  const block = editor.getBlockById(id);
  if (block) {
    editor.scrollBoundsIntoView(block.getBoundingRectangleWithoutChildren(), 12);
    if (focusField) {
      editableField(block, focusField)?.showEditor();
    }
  }
}

function editableField(block: Blockly.Block, name: string) {
  if (name === 'MIN' || name === 'MAX') {
    return block.getInputTargetBlock(name === 'MIN' ? 'FROM' : 'TO')?.getField(name);
  }
  return block.getField(name);
}

function clickedField(block: Blockly.BlockSvg, event: PointerEvent) {
  if (
    block.type !== 'robot_roll' &&
    block.type !== 'robot_dice' &&
    block.type !== 'robot_set' &&
    block.type !== 'robot_variable'
  ) {
    return undefined;
  }
  return ['MIN', 'MAX', 'VAR'].find((name) => {
    const field = editableField(block, name);
    const target = field?.getSourceBlock();
    const root =
      target instanceof Blockly.BlockSvg && target.isShadow()
        ? target.getSvgRoot()
        : field?.getSvgRoot();
    const rect = root?.getBoundingClientRect();
    return (
      rect &&
      event.clientX >= rect.left &&
      event.clientX <= rect.right &&
      event.clientY >= rect.top &&
      event.clientY <= rect.bottom
    );
  });
}

export function showBlocks(
  drawer: Blockly.IFlyout,
  category: Category,
  addPiece: (piece: Piece, field?: string) => boolean,
  signal: AbortSignal,
  available: Piece[],
) {
  const filtered = available.filter((piece) => piece.category === category);
  const pieces =
    category === 'variables' ? variablePieces(drawer.targetWorkspace!, filtered) : filtered;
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
    const insert = (field?: string) => {
      const piece = pieces[index];
      if (addPiece(piece, field) && piece.type === 'set') {
        const [next] = variablePieces(drawer.targetWorkspace!, [piece]);
        pieces[index] = next;
        block.getField('VAR')?.loadState({ name: next.value, type: '' });
        label();
      }
    };
    const option = root.querySelector<SVGElement>('[role="option"]');
    if (!option) {
      continue;
    }
    const label = () => {
      option.removeAttribute('aria-owns');
      option.setAttribute(
        'aria-label',
        available === examplePalette || pieces[index].type === 'roll' || pieces[index].type === 'if'
          ? pieces[index].label
          : block.toString(),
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
        insert();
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
        const field = clickedField(block, event);
        workspace.cancelCurrentGesture();
        label();
        insert(field);
      },
      { signal },
    );
  }
}
