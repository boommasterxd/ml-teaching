import { Css, blockRendering, zelos } from 'blockly/core';

export const renderer = 'robot';
export const media = '/blockly/';

// Blockly 13 emits separate common and renderer styles. Keep both out of inline
// style elements in the live document, including when a workspace is reopened.
class RobotConstants extends zelos.ConstantProvider {
  protected override injectCSS_(_root: Document | ShadowRoot, selector: string) {
    rendererSheet.replaceSync(this.getCSS_(selector).join('\n'));
  }
}

class RobotRenderer extends zelos.Renderer {
  protected override makeConstants_() {
    return new RobotConstants();
  }
}

const rendererSheet = new CSSStyleSheet();
const commonSheet = new CSSStyleSheet();
const staging = document.createElement('div').attachShadow({ mode: 'closed' });
const container = document.createElement('div');
staging.append(container);
Css.inject(container, true, media);
commonSheet.replaceSync(staging.textContent);
blockRendering.register(renderer, RobotRenderer);

let users = 0;
export function installStyles() {
  const sheets = [commonSheet, rendererSheet];
  if (++users === 1) {
    document.adoptedStyleSheets.push(...sheets);
  }
  return () => {
    if (--users) {
      return;
    }
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter(
      (sheet) => !sheets.includes(sheet),
    );
  };
}
