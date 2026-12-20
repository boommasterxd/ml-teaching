import 'blockly/blocks';
import * as Blockly from 'blockly/core';
import { type Category, categories } from './catalog';
import { InlineVariable } from './inline-fields';
import { maxMoves } from '@/lib/q-learning-command';

type Setup = (block: Blockly.Block) => void;

// Keep course identifiers and connection rules local. Never modify Blockly's global defaults.
function standard(type: string, category: Category, setup?: Setup) {
  const definition: { init: (this: Blockly.Block) => void } = Blockly.Blocks[type];
  return {
    init(this: Blockly.Block) {
      definition.init.call(this);
      this.setColour(categories[category].colour);
      this.previousConnection?.setCheck('robot_move');
      this.nextConnection?.setCheck('robot_move');
      for (const input of this.inputList) {
        if (input.type === Blockly.inputs.inputTypes.STATEMENT) {
          input.connection?.setCheck('robot_move');
        }
      }
      setup?.(this);
    },
  };
}

function replaceField(block: Blockly.Block, name: string, field: Blockly.Field) {
  const input = block.inputList.find((row) => row.fieldRow.includes(block.getField(name)!))!;
  const index = input.fieldRow.indexOf(block.getField(name)!);
  input.removeField(name);
  input.insertFieldAt(index, field, name);
}

function range(block: Blockly.Block) {
  for (const name of ['FROM', 'TO']) {
    block.getInput(name)?.setCheck('Bound');
  }
}

export const standardBlocks = {
  robot_set: standard('variables_set', 'variables', (block) => {
    replaceField(block, 'VAR', new InlineVariable('Variable'));
    block.getInput('VALUE')?.setCheck('Number');
  }),
  robot_variable: standard('variables_get', 'variables', (block) => {
    replaceField(block, 'VAR', new InlineVariable('Variable'));
    block.outputConnection?.setCheck('Number');
  }),
  robot_roll: standard('math_random_int', 'math', range),
  robot_dice: standard('math_random_int', 'math', range),
  robot_number: standard('math_number', 'math', (block) => {
    block.outputConnection?.setCheck(['Number', 'Bound']);
    const number = block.getField('NUM');
    if (number instanceof Blockly.FieldNumber) {
      number.setMin(-10000);
      number.setMax(10000);
      number.setValue(1);
    }
  }),
  robot_decimal: standard('math_number', 'math', (block) => {
    // Keep incomplete decimal input editable so the example can explain invalid values.
    replaceField(block, 'NUM', new Blockly.FieldTextInput('0,5'));
  }),
  robot_math: standard('math_arithmetic', 'math', (block) => {
    const operator = block.getField('OP');
    if (operator instanceof Blockly.FieldDropdown) {
      const options = operator.getOptions().filter(([, value]) => value !== 'POWER');
      options.push(['Maximum', 'maximum']);
      operator.setOptions(options);
      const { tooltip } = block;
      block.setTooltip(() =>
        operator.getValue() === 'maximum'
          ? 'Nimm die größere der beiden Zahlen.'
          : Blockly.Tooltip.getTooltipOfObject({ tooltip }),
      );
    }
  }),
  robot_if: standard('controls_ifelse', 'control'),
  robot_times: standard('controls_repeat', 'control', (block) => {
    const count = block.getField('TIMES');
    if (count instanceof Blockly.FieldNumber) {
      count.setMin(1);
      count.setMax(maxMoves);
      count.setValue(3);
    }
  }),
  robot_until: standard('controls_whileUntil', 'control', (block) => {
    const mode = block.getField('MODE');
    if (mode instanceof Blockly.FieldDropdown) {
      replaceField(block, 'MODE', new Blockly.FieldLabel('Wiederhole bis'));
      block.setTooltip(Blockly.Msg['CONTROLS_WHILEUNTIL_TOOLTIP_UNTIL']);
    }
  }),
  robot_logic: standard('logic_operation', 'logic'),
  robot_compare: standard('logic_compare', 'logic', (block) => {
    block.getInput('A')?.setCheck('Number');
    block.getInput('B')?.setCheck('Number');
  }),
};
