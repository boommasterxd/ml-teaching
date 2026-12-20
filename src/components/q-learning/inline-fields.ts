import * as Blockly from 'blockly/core';
import { renameVariable } from './variables';

// Blockly queues its first resize. Anchor the editor before it receives focus.
function positionEditor(field: Blockly.Field, widget: HTMLElement) {
  if (!widget.parentElement) {
    return;
  }
  const bounds = field.getScaledBBox();
  const position = Blockly.utils.style.pageToContainerOffset(
    bounds.left,
    bounds.top,
    widget.parentElement,
  );
  widget.style.left = position.x + 'px';
  widget.style.top = position.y + 'px';
  widget.style.width = bounds.right - bounds.left + 'px';
  widget.style.height = bounds.bottom - bounds.top + 'px';
}

class BoundField extends Blockly.FieldTextInput {
  static override fromJson() {
    return new BoundField('');
  }
  override getText() {
    return super.getText() || '\u00a0'.repeat(5);
  }
  protected override widgetCreate_() {
    const input = super.widgetCreate_();
    if (input.parentElement) {
      positionEditor(this, input.parentElement);
    }
    input.inputMode = 'numeric';
    input.setAttribute('aria-label', this.name === 'MIN' ? 'Kleinste Zahl' : 'Größte Zahl');
    return input;
  }
}
Blockly.fieldRegistry.register('robot_inline', BoundField);

// Keep Blockly's variable IDs, serialization and undo, with a direct name editor.
export class InlineVariable extends Blockly.FieldVariable {
  protected override createSVGArrow_() {
    // The inline editor has no dropdown menu.
  }
  override refreshVariableName() {
    super.refreshVariableName();
    if (this.getSvgRoot()) {
      this.recomputeAriaContext();
    }
  }
  override recomputeAriaContext() {
    if (!super.recomputeAriaContext()) {
      return false;
    }
    const element = this.getFocusableElement();
    element.removeAttribute('aria-haspopup');
    element.removeAttribute('aria-expanded');
    element.setAttribute('aria-label', 'Variablenname ändern: ' + this.getText());
    return true;
  }
  protected override showEditor_() {
    const block = this.getSourceBlock();
    if (!(block instanceof Blockly.BlockSvg)) {
      return;
    }
    const input = document.createElement('input');
    input.className = 'blocklyHtmlInput';
    input.setAttribute('aria-label', 'Variablenname');
    input.maxLength = 20;
    input.value = this.getText();
    input.style.fontSize = 12 * block.workspace.getAbsoluteScale() + 'pt';
    const field = this.getSvgRoot();
    Blockly.WidgetDiv.show(
      this,
      block.RTL,
      () => {
        field?.classList.remove('blocklyEditing');
        if (input.value !== this.getText()) {
          renameVariable(block, input.value);
        }
      },
      block.workspace,
    );
    field?.classList.add('blocklyEditing');
    const widget = Blockly.WidgetDiv.getDiv()!;
    widget.append(input);
    positionEditor(this, widget);
    input.addEventListener('keydown', (event) => {
      if (event.isComposing) {
        return;
      }
      if (event.key === 'Escape') {
        input.value = this.getText();
      }
      if (['Escape', 'Enter', 'Tab'].includes(event.key)) {
        event.stopPropagation();
        Blockly.WidgetDiv.hideIfOwner(this);
      }
    });
    input.addEventListener('blur', () => Blockly.WidgetDiv.hideIfOwner(this));
    input.focus({ preventScroll: true });
    input.select();
  }
}
