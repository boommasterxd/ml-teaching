import { expect, test, type APIResponse } from '@playwright/test';
import { learningPaths } from '../../src/lib/learning-paths';

function expectStrictPolicy(response: APIResponse) {
  const policies = response
    .headersArray()
    .filter(({ name }) => name.toLowerCase() === 'content-security-policy');
  expect(policies).toHaveLength(1);
  const directives = policies[0].value.split(';').map((directive) => directive.trim());
  expect(directives).toEqual(
    expect.arrayContaining(["default-src 'none'", "frame-ancestors 'none'", "object-src 'none'"]),
  );
  expect(policies[0].value).not.toMatch(/'unsafe-inline'|'unsafe-eval'/);
}

test('canonical public HTML has strict security headers and its cache policy excludes RSC', async ({
  request,
}) => {
  const redirect = await request.get(`${learningPaths.images}/?tag=one&tag=two`, {
    maxRedirects: 0,
  });
  expect(redirect.status()).toBe(308);
  const canonicalUrl = new URL(redirect.headers().location, redirect.url());
  expect(canonicalUrl.origin).toBe(new URL(redirect.url()).origin);
  expect(canonicalUrl.pathname).toBe(learningPaths.images);
  expect(canonicalUrl.searchParams.getAll('tag')).toEqual(['one', 'two']);

  const html = await request.get(canonicalUrl.href, { maxRedirects: 0 });
  expect(html.status()).toBe(200);
  expect(html.headers()['content-type']).toContain('text/html');
  expect(html.headers()['strict-transport-security']).toBe(
    'max-age=31536000; includeSubDomains; preload',
  );
  expect(html.headers()['cache-control']).toBe('public, max-age=300, must-revalidate');
  expectStrictPolicy(html);

  const payload = await request.get(canonicalUrl.href, { headers: { RSC: '1' } });
  expect(payload.status()).toBe(200);
  expect(payload.headers()['content-type']).toContain('text/x-component');
  expect(payload.headers()['cache-control']).not.toContain('max-age=300');
});

test('native error documents keep strict CSP and /404 forbids storage', async ({ request }) => {
  const errors = [
    { path: '/404', status: 404, title: 'Seite nicht gefunden' },
    { path: '/missing-delivery-test-page', status: 404, title: 'Seite nicht gefunden' },
    { path: '/500', status: 500, title: 'Diese Seite konnte nicht geladen werden' },
  ];
  for (const { path, status, title } of errors) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).toBe(status);
    if (path === '/404') expect(response.headers()['cache-control']).toBe('no-store');
    expect(response.headers()['content-type']).toContain('text/html');
    expectStrictPolicy(response);
    expect(await response.text()).toContain(title);
  }
});

test('Blockly runs one local worker step under the production policy', async ({ page }) => {
  const violations: string[] = [];
  page.on('console', (message) => {
    if (/content security policy/i.test(message.text())) violations.push(message.text());
  });
  await page.goto(learningPaths.qLearningPractice);
  await expect(page.getByText('Start · Zeile 2, Spalte 2')).toBeVisible();
  const editor = page.getByRole('group', { name: 'Blockeditor' });
  const start = editor.locator('.robot_start');
  await expect(
    editor.getByText('Verbinde mindestens einen Block mit dem Startblock'),
  ).toBeVisible();
  await expect(editor.locator('.blocklyDraggable')).toHaveCount(0);
  await editor.getByRole('button', { name: 'Bewegung' }).click();
  const moves = editor.locator('.blocklyFlyout .robot_move');
  await expect(moves).toHaveCount(4);
  await editor.locator('.robot-canvas').scrollIntoViewIfNeeded();
  const source = await moves.first().boundingBox();
  const target = await start.boundingBox();
  if (!source || !target) throw Error('Missing movement block or start block');
  await page.mouse.move(source.x + 24, source.y + 18);
  await page.mouse.down();
  await page.mouse.move(target.x + 24, target.y + target.height + 11, { steps: 20 });
  await page.mouse.up();
  await expect(start.locator('.robot_move')).toBeVisible();
  const step = page.getByRole('button', { name: 'Einzelschritt' });
  const worker = page.waitForEvent('worker');
  await step.click();
  expect(new URL((await worker).url()).origin).toBe(new URL(page.url()).origin);
  await expect(page.getByText('Freies Feld · Zeile 1, Spalte 2')).toBeVisible();
  await expect(page.locator('#spielfeld').getByText('1 Schritt · Gesamt: −1 Punkt')).toBeVisible();
  await expect(page.locator('.robot_move.blocklyHighlighted')).toBeVisible();

  await page.getByRole('button', { name: 'Letzten Block entfernen' }).press('Enter');
  await expect(page.getByText('Verbinde mindestens einen Block mit dem Startblock')).toBeVisible();
  await step.press('Enter');
  await expect(page.locator('.robot_start.blocklyHighlighted')).toBeVisible();
  await expect(page.locator('#spielfeld').getByText('1 Schritt · Gesamt: −1 Punkt')).toBeVisible();

  await editor.getByRole('button', { name: 'Bewegung' }).press('Enter');
  await editor.getByRole('option', { name: 'Gehe nach rechts' }).press('Enter');
  await step.press('Enter');
  await expect(page.getByText('Freies Feld · Zeile 1, Spalte 3')).toBeVisible();
  expect(violations).toEqual([]);
});

test('connected moves resume at the next block and stop at the goal', async ({ page }) => {
  await page.goto(learningPaths.qLearningPractice);
  const editor = page.getByRole('group', { name: 'Blockeditor' });
  await editor.scrollIntoViewIfNeeded();
  const button = (name: string) => editor.getByRole('button', { name, exact: true });
  const board = page.locator('#spielfeld');
  await button('Bewegung').click();
  await editor
    .getByRole('option', { name: 'Gehe nach oben' })
    .click({ position: { x: 18, y: 12 } });
  for (const direction of ['rechts', 'rechts', 'rechts', 'unten', 'links']) {
    await editor.getByRole('option', { name: 'Gehe nach ' + direction }).press('Enter');
  }
  await button('Einzelschritt').press('Enter');
  await expect(board).toContainText('1 Schritt · Gesamt: −1 Punkt');
  await button('Einzelschritt').press('Enter');
  await expect(board).toContainText('2 Schritte · Gesamt: −2 Punkte');
  await button('Fortsetzen').click();
  await expect(editor.getByText('Ziel erreicht', { exact: true })).toBeVisible();
  await expect(board).toContainText('5 Schritte · Gesamt: 6 Punkte');
  await expect(board).toContainText('Nach unten · +10 Punkte');
  await button('Neuer Versuch').click();
  await expect(board).toContainText('0 Schritte · Gesamt: 0 Punkte');
  await expect(editor.locator('.robot_start .robot_move')).toHaveCount(6);
});

test('a learner can assemble the update, keep it across attempts and change the learning rate', async ({
  page,
}) => {
  await page.goto(learningPaths.qLearningPractice);
  const editor = page.getByRole('group', { name: 'Blockeditor' });
  await editor.scrollIntoViewIfNeeded();
  const click = (name: string) => editor.getByRole('button', { name, exact: true }).click();
  await click('Bewegung');
  await editor
    .getByRole('option', { name: 'Gehe nach oben' })
    .click({ position: { x: 18, y: 12 } });
  for (const name of [
    'Lernen',
    'Nimm den besten Folgewert',
    'Zukunft: Behalte 90 %',
    'Rechnen',
    'Addiere die Punkte',
    'Ziehe den alten Q-Wert ab',
    'Lernen',
    'Lernrate: Nimm 50 %',
    'Rechnen',
    'Addiere den alten Q-Wert',
    'Lernen',
    'Speichere den Q-Wert',
  ])
    if (name === 'Lernen' || name === 'Rechnen') await click(name);
    else await editor.getByRole('option', { name }).click({ position: { x: 18, y: 12 } });
  await click('Start');
  await expect(editor.getByText('Q-Wert: 0 → -0,5')).toBeVisible({ timeout: 10000 });
  await click('Neuer Versuch');
  const table = page.locator('#q-werte');
  await expect(table.getByText('-0,5', { exact: true })).toBeVisible();
  await click('Werte');
  await editor.getByRole('slider', { name: /Lernrate/ }).press('End');
  await click('Start');
  await expect(editor.getByText('Q-Wert: -0,5 → -1')).toBeVisible({ timeout: 10000 });
  await table.getByRole('button').click();
  await expect(table.getByText('Alle gelernten Felder')).toHaveCount(0);
});
