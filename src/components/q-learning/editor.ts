import * as Blockly from 'blockly/core';
import * as german from 'blockly/msg/de';
import { directions, isDirection, type MoveCommand } from '@/lib/q-learning-command';
import type { Direction } from '@/lib/q-learning-grid';
import { installStyles, media, renderer } from './blockly-styles';

const messages: Record<string, string> = {};
for (const [key, value] of Object.entries(german)) {
  if (typeof value === 'string') messages[key] = value;
}
Blockly.setLocale(messages);
const startType = 'robot_start';
const moveType = 'robot_move';
Blockly.common.defineBlocksWithJsonArray([
  { type: startType, message0: 'Wenn du startest', nextStatement: moveType, colour: '#354569' },
  {
    type: moveType,
    message0: 'Gehe nach %1',
    args0: [
      {
        type: 'field_dropdown',
        name: 'DIRECTION',
        options: Object.entries(directions).map(([value, label]) => [label, value]),
      },
    ],
    previousStatement: moveType,
    colour: '#00675e',
  },
]);

function createWorkspace(host: HTMLElement) {
  return Blockly.inject(host, {
    renderer,
    media,
    css: false,
    sounds: false,
    trashcan: false,
    comments: false,
    disable: false,
    collapse: false,
    horizontalLayout: true,
    move: { scrollbars: false, drag: false, wheel: false },
    maxInstances: { [startType]: 1, [moveType]: 1 },
    toolbox: {
      kind: 'categoryToolbox',
      contents: [
        { kind: 'category', name: 'Bewegung', contents: [{ kind: 'block', type: moveType }] },
      ],
    },
  });
}

function program(workspace: Blockly.WorkspaceSvg) {
  const start = Blockly.serialization.blocks.append(
    {
      type: startType,
      x: 24,
      y: 32,
      movable: false,
      deletable: false,
      next: { block: { type: moveType } },
    },
    workspace,
  );
  function read(): MoveCommand | null {
    const block = start.getNextBlock();
    const direction: unknown = block?.getFieldValue('DIRECTION');
    if (block?.type !== moveType || !block.isEnabled() || !isDirection(direction)) return null;
    return { type: 'move', direction, blockId: block.id };
  }
  function edit(direction: Direction | null) {
    const existing = workspace.getBlocksByType(moveType, false)[0];
    workspace.getToolbox()?.clearSelection();
    if (!direction) {
      existing?.dispose(false);
      return;
    }
    const block = existing ?? Blockly.serialization.blocks.append({ type: moveType }, workspace);
    block.setFieldValue(direction, 'DIRECTION');
    if (!start.getNextBlock() && block.previousConnection) {
      start.nextConnection?.connect(block.previousConnection);
    }
  }
  return { read, edit, startId: start.id };
}

export function mountEditor(host: HTMLElement, changed: () => void) {
  const removeStyles = installStyles();
  let workspace: Blockly.WorkspaceSvg | undefined;
  const observer = new ResizeObserver(() => {
    if (workspace) Blockly.svgResize(workspace);
  });
  function dispose() {
    observer.disconnect();
    workspace?.dispose();
    removeStyles();
    host.replaceChildren();
  }
  try {
    const editor = createWorkspace(host);
    workspace = editor;
    const blocks = program(editor);
    let previous = blocks.read();
    editor.addChangeListener((event) => {
      if (event.isUiEvent) return;
      const next = blocks.read();
      if (previous?.blockId === next?.blockId && previous?.direction === next?.direction) return;
      previous = next;
      changed();
    });
    observer.observe(host);
    return {
      ...blocks,
      dispose,
      highlight: (id: string | null) => editor.highlightBlock(id),
    };
  } catch (error) {
    dispose();
    throw error;
  }
}
