#!/usr/bin/env node
import { mkdir, writeFile } from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(__dirname, '..');
const repoRoot = path.resolve(webRoot, '..', '..');
const defaultArtifactDir = path.join(repoRoot, 'taskplane-tasks', 'TP-020-canvas-playwright-e2e-smoke', 'artifacts');
const artifactDir = path.resolve(process.env.CANVAS_E2E_ARTIFACT_DIR ?? defaultArtifactDir);
const screenshotPath = path.join(artifactDir, 'canvas-e2e-smoke.png');
const resultPath = path.join(artifactDir, 'canvas-e2e-smoke-result.json');
const consoleLogPath = path.join(artifactDir, 'canvas-e2e-console.log');
const vitePort = process.env.CANVAS_E2E_PORT ?? '5174';
const baseUrl = process.env.CANVAS_E2E_BASE_URL ?? `http://127.0.0.1:${vitePort}`;
const pageUrl = new URL('/#/canvas', baseUrl).toString();
const viewport = { width: 1440, height: 1000 };
const maxReadyMs = 120_000;

const nowIso = () => new Date().toISOString();
const startedAt = Date.now();
const result = {
  pass: false,
  startedAt: nowIso(),
  finishedAt: '',
  durationMs: 0,
  url: pageUrl,
  viewport,
  engineStatus: '',
  objectCounts: { before: null, after: null },
  consoleErrors: [],
  pageErrors: [],
  unknownApiCalls: [],
  screenshotPath,
  consoleLogPath,
  assertions: [],
  error: null,
};

function recordAssertion(name, detail = '') {
  result.assertions.push({ name, detail, at: nowIso() });
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function waitForHttpReady(url, timeoutMs = maxReadyMs) {
  const deadline = Date.now() + timeoutMs;
  return new Promise((resolve, reject) => {
    const attempt = () => {
      const request = http.get(url, (response) => {
        response.resume();
        if (response.statusCode && response.statusCode < 500) {
          resolve();
          return;
        }
        retry();
      });
      request.on('error', retry);
      request.setTimeout(2_000, () => {
        request.destroy();
        retry();
      });
    };
    const retry = () => {
      if (Date.now() > deadline) {
        reject(new Error(`Timed out waiting for Vite at ${url}`));
        return;
      }
      setTimeout(attempt, 500);
    };
    attempt();
  });
}

function startViteIfNeeded() {
  if (process.env.CANVAS_E2E_BASE_URL) return null;
  const child = spawn('npm', ['run', 'dev', '--', '--host', '127.0.0.1', '--port', vitePort, '--strictPort'], {
    cwd: webRoot,
    env: { ...process.env, BROWSER: 'none' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout.pipe(createWriteStream(consoleLogPath, { flags: 'a' }));
  child.stderr.pipe(createWriteStream(consoleLogPath, { flags: 'a' }));
  child.on('exit', (code, signal) => {
    if (!result.pass) result.viteExit = { code, signal };
  });
  return child;
}

function stopChild(child) {
  if (!child || child.killed) return;
  child.kill('SIGTERM');
  setTimeout(() => {
    if (!child.killed) child.kill('SIGKILL');
  }, 2_000).unref();
}

function parseObjectCount(text) {
  const match = String(text ?? '').match(/(\d+)\s+objects?/i);
  if (!match) throw new Error(`Unable to parse canvas object count from: ${text}`);
  return Number(match[1]);
}

function mockApiPayload(url, method) {
  const parsed = new URL(url);
  const pathname = parsed.pathname;
  if (pathname === '/api/auth/csrf/') return { status: 200, body: { csrfToken: 'test' } };
  if (pathname === '/api/health/') return { status: 200, body: { service: 'canvas-e2e', status: 'ok', dependencies: {} } };
  if (pathname === '/api/auth/session/') {
    return {
      status: 200,
      body: {
        authenticated: true,
        user: { id: 1, username: 'canvas-e2e', email: 'canvas-e2e@example.test' },
        active_workspace: null,
        workspaces: [],
      },
    };
  }
  result.unknownApiCalls.push({ method, pathname, at: nowIso() });
  return { status: 200, body: {} };
}

async function saveResult() {
  result.finishedAt = nowIso();
  result.durationMs = Date.now() - startedAt;
  await mkdir(artifactDir, { recursive: true });
  await writeFile(resultPath, `${JSON.stringify(result, null, 2)}\n`);
}

async function main() {
  await mkdir(artifactDir, { recursive: true });
  await writeFile(consoleLogPath, `canvas smoke started ${nowIso()}\n`);
  const vite = startViteIfNeeded();
  let browser;
  let page;
  try {
    const serverReady = waitForHttpReady(baseUrl);
    if (vite) {
      await Promise.race([
        serverReady,
        new Promise((_, reject) => {
          vite.once('exit', (code, signal) => reject(new Error(`Vite exited before ready at ${baseUrl}: code=${code} signal=${signal}`)));
        }),
      ]);
    } else {
      await serverReady;
    }
    const launchArgs = ['--disable-gpu', '--disable-dev-shm-usage'];
    if (process.env.CI) {
      launchArgs.push('--no-sandbox', '--disable-setuid-sandbox');
    }
    browser = await chromium.launch({
      headless: true,
      args: launchArgs,
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
    });
    const context = await browser.newContext({ viewport });
    page = await context.newPage();

    page.on('console', (message) => {
      const entry = { type: message.type(), text: message.text(), at: nowIso() };
      if (message.type() === 'error') result.consoleErrors.push(entry);
    });
    page.on('pageerror', (error) => result.pageErrors.push({ message: error.message, stack: error.stack, at: nowIso() }));
    await page.route('**/api/**', async (route, request) => {
      const payload = mockApiPayload(request.url(), request.method());
      await route.fulfill({
        status: payload.status,
        contentType: 'application/json',
        body: JSON.stringify(payload.body),
      });
    });

    await page.goto(pageUrl, { waitUntil: 'domcontentloaded' });
    const host = page.locator('[data-khanect-canvas-host][data-canvas-status="ready"]');
    await host.waitFor({ state: 'visible', timeout: maxReadyMs });
    result.engineStatus = await host.getAttribute('data-canvas-status');
    assert(result.engineStatus === 'ready', `Expected ready canvas status, got ${result.engineStatus}`);
    recordAssertion('canvas ready', result.engineStatus);

    await expectAbsentText(page, 'Whiteboard engine paused');
    await expectAbsentText(page, 'Canvas unavailable');
    recordAssertion('crash fallback text absent');

    const inspector = page.locator('[aria-label="Canvas inspector placeholder"]');
    await inspector.waitFor({ state: 'visible', timeout: 30_000 });
    await inspector.getByText('Inspector').waitFor({ state: 'visible', timeout: 30_000 });
    await inspector.getByRole('button', { name: 'Open' }).waitFor({ state: 'visible', timeout: 30_000 });
    recordAssertion('inspector collapsed by default', 'Open control visible');

    await page.getByRole('button', { name: 'Board menu' }).click();
    await page.locator('#canvas-board-menu').waitFor({ state: 'visible', timeout: 30_000 });
    await page.getByRole('region', { name: 'Canvas template catalog' }).waitFor({ state: 'visible', timeout: 30_000 });
    recordAssertion('templates section reachable');

    await page.getByRole('button', { name: 'Library' }).click();
    await page.getByRole('region', { name: 'Khanect technical library' }).waitFor({ state: 'visible', timeout: 30_000 });
    recordAssertion('library section reachable');

    await page.getByRole('button', { name: 'Review' }).click();
    const reviewPanel = page.getByRole('region', { name: 'Review widgets panel' });
    await reviewPanel.waitFor({ state: 'visible', timeout: 30_000 });
    recordAssertion('review section reachable');

    const minimap = page.locator('[aria-label="Canvas minimap overview"]');
    result.objectCounts.before = parseObjectCount(await minimap.textContent());
    await reviewPanel.getByRole('button', { name: 'Add sticky note' }).click();
    await page.getByText('Added sticky note.').waitFor({ state: 'visible', timeout: 30_000 });
    await page.waitForFunction(
      ({ selector, before }) => {
        const text = document.querySelector(selector)?.textContent ?? '';
        const match = text.match(/(\d+)\s+objects?/i);
        return Boolean(match && Number(match[1]) > before);
      },
      { selector: '[aria-label="Canvas minimap overview"]', before: result.objectCounts.before },
      { timeout: 30_000 },
    );
    result.objectCounts.after = parseObjectCount(await minimap.textContent());
    assert(result.objectCounts.after > result.objectCounts.before, `Expected object count to increase (${result.objectCounts.before} -> ${result.objectCounts.after})`);
    recordAssertion('visible object creation succeeds', `${result.objectCounts.before} -> ${result.objectCounts.after}`);

    const maxDepthErrors = result.consoleErrors.filter((entry) => /maximum update depth/i.test(entry.text));
    assert(maxDepthErrors.length === 0, `Maximum update depth console error found: ${maxDepthErrors.map((entry) => entry.text).join(' | ')}`);
    assert(result.pageErrors.length === 0, `Page errors found: ${result.pageErrors.map((entry) => entry.message).join(' | ')}`);
    recordAssertion('no maximum update depth/page errors');

    await page.screenshot({ path: screenshotPath, fullPage: true });
    result.pass = true;
  } catch (error) {
    result.error = error instanceof Error ? { message: error.message, stack: error.stack } : { message: String(error) };
    if (page) await page.screenshot({ path: screenshotPath, fullPage: true }).catch(() => undefined);
    if (/Executable doesn't exist|browserType\.launch|Failed to launch|Chromium/i.test(String(error?.message ?? error))) {
      console.error('Playwright Chromium launch failed. Remediation: cd apps/web && npx playwright install chromium');
    }
    throw error;
  } finally {
    if (browser) await Promise.race([browser.close(), new Promise(r => setTimeout(r, 5_000))]);
    stopChild(vite);
    await saveResult();
  }
}

async function expectAbsentText(page, text) {
  const count = await page.getByText(text, { exact: false }).count();
  assert(count === 0, `Unexpected text present: ${text}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
