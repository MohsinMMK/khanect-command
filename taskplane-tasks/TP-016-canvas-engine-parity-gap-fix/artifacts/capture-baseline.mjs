import { writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

const require = createRequire('/tmp/tp015-playwright/package.json');
const { chromium } = require('playwright');
const artifacts = new URL('./', import.meta.url).pathname;
const origin = process.env.TP016_ORIGIN ?? 'http://localhost:5173';
const baseUrl = process.env.TP016_BASE_URL ?? `${origin}/#/canvas`;
const sessionid = process.env.TP016_SESSION_ID;
const username = process.env.TP016_USERNAME;
const password = process.env.TP016_PASSWORD;

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
if (sessionid) {
  await context.addCookies([{ name: 'sessionid', value: sessionid, domain: new URL(baseUrl).hostname, path: '/', httpOnly: true, sameSite: 'Lax' }]);
}
const page = await context.newPage();
const consoleMessages = [];
page.on('console', (message) => consoleMessages.push(`${message.type()}: ${message.text()}`));
page.on('pageerror', (error) => consoleMessages.push(`pageerror: ${error.stack || error.message}`));
await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 30000 });
await page.waitForFunction(() => document.body.innerText.includes('Khanect Canvas') || document.body.innerText.includes('Sign in'), null, { timeout: 15000 }).catch(() => {});
if (username && password && (await page.getByRole('button', { name: 'Sign in', exact: true }).count())) {
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.waitForFunction(() => document.body.innerText.includes('Khanect Canvas'), null, { timeout: 15000 }).catch(() => {});
  await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 30000 });
}
await page.waitForFunction(() => document.body.innerText.includes('Board menu') || document.body.innerText.includes('Canvas unavailable'), null, { timeout: 15000 }).catch(() => {});
await page.waitForTimeout(3000);
await page.screenshot({ path: `${artifacts}baseline-canvas.png`, fullPage: true });
await writeFile(`${artifacts}baseline-body.txt`, await page.locator('body').innerText({ timeout: 5000 }));
await writeFile(`${artifacts}baseline-console.log`, consoleMessages.join('\n'));
await browser.close();
