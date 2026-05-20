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

const workspace = { id: 'workspace-browser-qa', name: 'Browser QA Workspace', slug: 'browser-qa', ai_provider: 'local_extractive', ai_model: '', role: 'owner', created_at: '2026-05-21T00:00:00.000Z', updated_at: '2026-05-21T00:00:00.000Z' };
await page.route('**/api/auth/csrf/', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ csrfToken: 'browser-qa' }) }));
await page.route('**/api/health/', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ service: 'khanect-command-api', status: 'ok', dependencies: {} }) }));
await page.route('**/api/auth/session/', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ authenticated: true, user: { id: 1, username: 'browser-qa', email: 'qa@example.test' }, active_workspace: workspace, workspaces: [workspace] }) }));
await page.route('**/api/meetings/', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([]) }));
await page.route('**/api/workspaces/workspace-browser-qa/ai-provider/', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ workspace, provider: 'local_extractive', model: '', openai_enabled: false, model_choices: [], credential: null }) }));

await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 30000 });
await page.waitForSelector('[data-khanect-canvas-host][data-canvas-status="ready"]', { timeout: 30000 });
await page.waitForTimeout(1000);
let body = await page.locator('body').innerText({ timeout: 5000 });
const noRecoveryContent = !/Whiteboard engine paused|Canvas unavailable/i.test(body);
const noMaxDepth = !consoleMessages.some((line) => /Maximum update depth exceeded/i.test(line));
const engineStatus = await page.locator('[data-khanect-canvas-host]').getAttribute('data-canvas-status');
if (engineStatus !== 'ready' || !noRecoveryContent || !noMaxDepth) throw new Error(`Final browser QA failed: status=${engineStatus} noRecovery=${noRecoveryContent} noMaxDepth=${noMaxDepth}`);

await page.getByRole('button', { name: /Add sticky note/i }).click();
await page.waitForFunction(() => /[1-9]\d* OBJECTS/.test(document.body.innerText) || document.body.innerText.includes('Added sticky note.'), null, { timeout: 10000 });
await page.getByRole('button', { name: /^Board menu$/i }).click();
await page.waitForSelector('#canvas-board-menu', { timeout: 10000 });
for (const section of ['Templates', 'Library', 'Review']) {
  await page.locator('#canvas-board-menu').getByRole('button', { name: section }).click();
  await page.waitForTimeout(250);
}
body = await page.locator('body').innerText({ timeout: 5000 });
const results = {
  baseUrl,
  engineStatus,
  noRecoveryContent,
  noMaxDepth,
  creationVerified: /[1-9]\d* OBJECTS/.test(body) || body.includes('Added sticky note.'),
  boardMenuSectionsReachable: body.includes('Templates') && body.includes('Library') && body.includes('Review'),
  inspectorCollapsed: body.includes('INSPECTOR') && body.includes('Open') && !body.includes('Selected object details'),
  screenshot: 'step5-browser-qa-canvas.png',
};
if (!Object.values(results).every((value) => value === true || typeof value === 'string')) throw new Error(`Final browser QA assertion failed: ${JSON.stringify(results)}`);
await page.screenshot({ path: `${artifacts}step5-browser-qa-canvas.png`, fullPage: true });
await writeFile(`${artifacts}step5-browser-qa-body.txt`, body);
await writeFile(`${artifacts}step5-browser-qa-console.txt`, consoleMessages.map((line) => line.trimEnd()).join('\n'));
await writeFile(`${artifacts}step5-browser-qa-results.json`, JSON.stringify(results, null, 2));
await browser.close();
