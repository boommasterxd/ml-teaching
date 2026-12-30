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

export const horizontalDrawerSpace = 110;

/** Leave room for the drawer on first open, preserving manual pans. */
export function prepareCompactDrawer(editor: Blockly.WorkspaceSvg, host: HTMLElement) {
  const initialScroll = -horizontalDrawerSpace * editor.scale;
  editor.scroll(0, initialScroll);
  return () => {
    if (Math.abs(editor.scrollY - initialScroll) < 1) {
      editor.scroll(editor.scrollX, 0);
    }
    host.scrollIntoView({ block: 'nearest', behavior: 'instant' });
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
  addPiece: (piece: Piece, field?: string) => void,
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
      addPiece(piece, field);
      if (field) {
        drawer.hide();
        return;
      }
      if (piece.type === 'set') {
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
