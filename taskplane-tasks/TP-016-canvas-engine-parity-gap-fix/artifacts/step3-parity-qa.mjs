import { writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

const require = createRequire('/tmp/tp015-playwright/package.json');
const { chromium } = require('playwright');

const artifacts = new URL('./', import.meta.url).pathname;
const origin = process.env.TP016_ORIGIN ?? 'http://127.0.0.1:5174';
const baseUrl = process.env.TP016_BASE_URL ?? `${origin}/#/canvas`;

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
const page = await context.newPage();
const consoleMessages = [];
page.on('console', (message) => consoleMessages.push(`${message.type()}: ${message.text()}`));
page.on('pageerror', (error) => consoleMessages.push(`pageerror: ${error.stack || error.message}`));

const workspace = {
  id: 'workspace-browser-qa',
  name: 'Browser QA Workspace',
  slug: 'browser-qa',
  ai_provider: 'local_extractive',
  ai_model: '',
  role: 'owner',
  created_at: '2026-05-21T00:00:00.000Z',
  updated_at: '2026-05-21T00:00:00.000Z',
};
await page.route('**/api/auth/csrf/', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ csrfToken: 'browser-qa' }) }));
await page.route('**/api/health/', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ service: 'khanect-command-api', status: 'ok', dependencies: {} }) }));
await page.route('**/api/auth/session/', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ authenticated: true, user: { id: 1, username: 'browser-qa', email: 'qa@example.test' }, active_workspace: workspace, workspaces: [workspace] }) }));
await page.route('**/api/meetings/', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([]) }));
await page.route('**/api/workspaces/workspace-browser-qa/ai-provider/', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ workspace, provider: 'local_extractive', model: '', openai_enabled: false, model_choices: [], credential: null }) }));

await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 30000 });
await page.waitForSelector('[data-khanect-canvas-host][data-canvas-status="ready"]', { timeout: 30000 });
await page.waitForTimeout(1000);

const initialBody = await page.locator('body').innerText({ timeout: 5000 });
const noRecoveryContent = !/Whiteboard engine paused|Canvas unavailable/i.test(initialBody);
const engineStatus = await page.locator('[data-khanect-canvas-host]').getAttribute('data-canvas-status');
if (!noRecoveryContent || engineStatus !== 'ready') {
  throw new Error(`Canvas recovery content present or engine not ready: status=${engineStatus}`);
}

await page.getByRole('button', { name: /Add sticky note/i }).click();
await page.waitForFunction(() => /[1-9]\d* OBJECTS/.test(document.body.innerText) || document.body.innerText.includes('Added sticky note.'), null, { timeout: 10000 });
const afterCreateBody = await page.locator('body').innerText({ timeout: 5000 });
const creationVerified = /[1-9]\d* OBJECTS/.test(afterCreateBody) || afterCreateBody.includes('Added sticky note.');
if (!creationVerified) {
  throw new Error('Sticky-note creation path did not update object count or status text.');
}

await page.getByRole('button', { name: /^Board menu$/i }).click();
await page.waitForSelector('#canvas-board-menu', { timeout: 10000 });
const sections = ['Templates', 'Library', 'Review'];
const sectionResults = {};
for (const section of sections) {
  await page.locator('#canvas-board-menu').getByRole('button', { name: section }).click();
  await page.waitForTimeout(250);
  const text = await page.locator('#canvas-board-menu').innerText({ timeout: 5000 });
  sectionResults[section] = text.includes(section) || (section === 'Review' && text.includes('Review widgets'));
  if (!sectionResults[section]) {
    throw new Error(`Board menu section not reachable: ${section}`);
  }
}

const inspectorText = await page.locator('body').innerText({ timeout: 5000 });
const inspectorCollapsed = inspectorText.includes('INSPECTOR') && inspectorText.includes('Open') && !inspectorText.includes('Selected object details');
if (!inspectorCollapsed) {
  throw new Error('Inspector not collapsed by default.');
}

await page.screenshot({ path: `${artifacts}step3-after-canvas.png`, fullPage: true });
await writeFile(`${artifacts}step3-after-body.txt`, await page.locator('body').innerText({ timeout: 5000 }));
await writeFile(`${artifacts}step3-console.txt`, consoleMessages.map((line) => line.trimEnd()).join('\n'));
await writeFile(`${artifacts}step3-results.json`, JSON.stringify({
  baseUrl,
  engineStatus,
  noRecoveryContent,
  creationVerified,
  boardMenuSectionsReachable: sectionResults,
  inspectorCollapsed,
  screenshot: 'step3-after-canvas.png',
}, null, 2));

await browser.close();
