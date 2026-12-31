import { type Locator, type Page, expect, test } from '@playwright/test';
import { learningPaths } from '../../src/lib/learning-paths';

async function startMission(page: Page) {
  await page.goto(learningPaths.qLearningPractice);
  await page.getByRole('button', { name: 'Mission 1 starten' }).click();
}

async function expectRound(board: Locator, steps: number, points: number) {
  const values = board.locator('dl dd');
  await expect(values.nth(1)).toHaveText(String(steps));
  await expect(values.nth(2)).toHaveText(String(points).replace('-', '−'));
}

test('Blockly runs one local worker step under the production policy', async ({ page }) => {
  const violations: string[] = [];
  page.on('console', (message) => {
    if (/content security policy/i.test(message.text())) {
      violations.push(message.text());
    }
  });
  await startMission(page);
  await expect(page.getByRole('button', { name: 'Spielfeld vergrößern' })).toBeVisible();
  const editor = page.getByRole('group', { name: 'Blockeditor' });
  const start = editor.locator('.robot_start');
  await expect(start.locator('.robot_move')).toHaveCount(1);
  await page.getByRole('button', { name: 'Letzten Block entfernen' }).click();
  await expect(page.getByText('Verbinde mindestens einen Block mit dem Startblock')).toBeVisible();
  await expect(editor.locator('.blocklyDraggable')).toHaveCount(0);
  await editor.getByRole('button', { name: 'Bewegung' }).click();
  const moves = editor.locator('.blocklyFlyout .robot_move');
  await expect(moves).toHaveCount(4);
  await editor.locator('.robot-canvas').scrollIntoViewIfNeeded();
  const source = await moves.first().boundingBox();
  const target = await start.boundingBox();
  if (!source || !target) {
    throw Error('Missing movement block or start block');
  }
  await page.mouse.move(source.x + 24, source.y + 18);
  await page.mouse.down();
  await page.mouse.move(target.x + 24, target.y + target.height + 11, { steps: 20 });
  await page.mouse.up();
  await expect(start.locator('.robot_move')).toBeVisible();
  const step = page.getByRole('button', { name: 'Einzelschritt' });
  const worker = page.waitForEvent('worker');
  await step.click();
  expect(new URL((await worker).url()).origin).toBe(new URL(page.url()).origin);
  const board = page.locator('#spielfeld');
  await expect(board.getByText(/Freies Feld/)).toBeVisible();
  await expect(board.getByText('Z1 · S2')).toBeVisible();
  await expectRound(board, 1, -1);
  await expect(page.locator('.robot_move.blocklyHighlighted')).toBeVisible();

  await page.getByRole('button', { name: 'Letzten Block entfernen' }).press('Enter');
  await expect(page.getByText('Verbinde mindestens einen Block mit dem Startblock')).toBeVisible();
  await step.press('Enter');
  await expect(page.locator('.robot_start.blocklyHighlighted')).toBeVisible();
  await expectRound(board, 1, -1);

  await editor.getByRole('button', { name: 'Bewegung' }).press('Enter');
  await editor.getByRole('option', { name: 'Gehe nach rechts' }).press('Enter');
  await step.press('Enter');
  await expect(board.getByText(/Freies Feld/)).toBeVisible();
  await expect(board.getByText('Z1 · S3')).toBeVisible();
  expect(violations).toEqual([]);
});

test('connected moves resume at the next block and stop at the goal', async ({ page }) => {
  await startMission(page);
  const editor = page.getByRole('group', { name: 'Blockeditor' });
  await editor.scrollIntoViewIfNeeded();
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const board = page.locator('#spielfeld');
  await editor.getByRole('button', { name: 'Bewegung', exact: true }).click();
  await editor
    .getByRole('option', { name: 'Gehe nach rechts' })
    .click({ position: { x: 18, y: 12 } });
  const addMove = async (direction: string) => {
    await button('Bewegung').press('Enter');
    await editor.getByRole('option', { name: 'Gehe nach ' + direction }).press('Enter');
  };
  await addMove('rechts');
  await addMove('rechts');
  await addMove('unten');
  await addMove('links');
  await button('Einzelschritt').press('Enter');
  await expectRound(board, 1, -1);
  await button('Einzelschritt').press('Enter');
  await expectRound(board, 2, -2);
  await button('Fortsetzen').click();
  await expect(page.getByText('Schatz gefunden! Mission 1 geschafft.')).toBeVisible();
  await expectRound(board, 5, 6);
  await expect(board).toContainText('Nach unten · +10 Punkte');
  await expect(page.getByText('Neues Ziel. Gleich geht’s wieder los.')).toBeVisible();
  await expectRound(board, 0, 0);
  const story = page.getByRole('dialog', {
    name: 'Oh nein! Jetzt funktioniert mein Weg nicht mehr.',
  });
  await expect(story).toBeVisible({ timeout: 15000 });
  await page.keyboard.press('Escape');
  await expect(story).toBeHidden();
  await expectRound(board, 0, 0);
  await expect(editor.locator('.robot_start .robot_move')).toHaveCount(6);
});

test('a learner can assemble the update, keep it across attempts and change the learning rate', async ({
  page,
}) => {
  await startMission(page);
  await page.getByRole('button', { name: /Mission auswählen/ }).click();
  await page.getByRole('menuitemradio', { name: /Punkte merken/ }).click();
  const intro = page.getByRole('dialog', { name: 'Wie gut war mein Zug?' });
  await intro.getByRole('button', { name: 'Zur Aufgabe' }).click();
  await expect(intro).toBeHidden();
  await expect(page.getByRole('button', { name: /Mission auswählen/ })).toContainText(
    'Punkte merken',
  );
  const editor = page.getByRole('group', { name: 'Blockeditor' });
  await editor.scrollIntoViewIfNeeded();
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click();
  const addBlock = async (name: string, pointer = false) => {
    const option = editor.getByRole('option', { name, exact: true });
    // Blockly scrolls its SVG flyout on focus, independently of page scrolling.
    await option.focus();
    if (pointer) {
      await option.click({ position: { x: 18, y: 12 } });
    } else {
      await option.press('Enter');
    }
  };
  await click('Letzten Block entfernen');
  await click('Bewegung');
  await addBlock('Gehe nach oben', true);
  await click('Lernen');
  await addBlock('Schreibe Q-Wert ?', true);
  await click('Rechnen');
  await addBlock('? + ?');
  await click('Lernen');
  await addBlock('Alter Q-Wert');
  await click('Rechnen');
  await addBlock('? × ?');
  await click('Lernen');
  await addBlock('Lernrate 50 %');
  await click('Rechnen');
  await addBlock('? - ?');
  await click('Rechnen');
  await addBlock('? + ?');
  await click('Wahrnehmung');
  await addBlock('Punkte des Zugs');
  await click('Rechnen');
  await addBlock('? × ?');
  await click('Lernen');
  await addBlock('Zukunft 90 %');
  await click('Lernen');
  await addBlock('Bester Folgewert');
  await click('Lernen');
  await addBlock('Alter Q-Wert');
  await click('Start');
  await expect(page.getByText('Q-Wert: 0 → -0,5')).toBeVisible({ timeout: 10000 });
  await click('Neuer Versuch');
  const table = page.locator('#q-werte');
  await expect(table.getByText('-0,5', { exact: true })).toBeVisible();
  await click('Nebeneinander');
  await click('Werte');
  await editor.getByRole('slider', { name: /Lernrate/ }).press('End');
  await click('Start');
  await expect(page.getByText('Q-Wert: 0 → -1')).toBeVisible({ timeout: 10000 });
  await table.getByRole('button', { name: 'Versuch und Q-Werte zurücksetzen' }).click();
  await expect(table.getByRole('cell')).toHaveText(['0', '0', '0', '0']);
});
