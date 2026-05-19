const path = require('path');
const { createRequire } = require('module');

function loadPlaywright() {
  try {
    return require('playwright');
  } catch (firstError) {
    const npxBin = (process.env.PATH || '')
      .split(path.delimiter)
      .find((entry) => entry.includes('_npx') && entry.endsWith(`${path.sep}node_modules${path.sep}.bin`));
    if (npxBin) {
      const npxRequire = createRequire(path.join(npxBin, '..', 'playwright', 'package.json'));
      return npxRequire('playwright');
    }
    try {
      return require('../../apps/web/node_modules/playwright');
    } catch {
      throw firstError;
    }
  }
}

const { chromium } = loadPlaywright();

const APP_URL = process.env.APP_URL || 'http://127.0.0.1:5173';
const USERNAME = process.env.SMOKE_USERNAME || 'tp004_smoke';
const PASSWORD = process.env.SMOKE_PASSWORD || 'tp004-pass';
const MEETING_TITLE = process.env.SMOKE_MEETING_TITLE || 'TP-004 core drawing tools smoke';
const EVIDENCE_DIR = path.resolve(__dirname, '../../.planning/phases/24-core-drawing-tools/artifacts');

async function sceneForMeeting(page, meetingId) {
  const response = await page.evaluate(async (id) => {
    const res = await fetch(`/api/meetings/${id}/canvas-scene/`, { credentials: 'include' });
    if (!res.ok) throw new Error(`scene fetch ${res.status}`);
    return res.json();
  }, meetingId);
  return response;
}

function elementCount(scene) {
  return Array.isArray(scene?.scene_json?.elements) ? scene.scene_json.elements.length : 0;
}

async function getOrCreateMeeting(page) {
  const meetings = await page.evaluate(async () => {
    const response = await fetch('/api/meetings/', { credentials: 'include' });
    if (!response.ok) throw new Error(`meetings fetch ${response.status}`);
    return response.json();
  });
  const existing = meetings.find((item) => item.title === MEETING_TITLE);
  if (existing) return existing;

  return page.evaluate(async (title) => {
    const token = document.cookie.match(/(?:^|; )csrftoken=([^;]+)/)?.[1] || '';
    const response = await fetch('/api/meetings/', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRFToken': decodeURIComponent(token),
        'Idempotency-Key': `tp004-${Date.now()}`,
      },
      body: JSON.stringify({ title }),
    });
    if (!response.ok) throw new Error(`meeting create ${response.status}`);
    return response.json();
  }, MEETING_TITLE);
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
  const downloads = [];
  const consoleMessages = [];
  const pageErrors = [];
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) consoleMessages.push(`${message.type()}: ${message.text()}`);
  });
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('download', async (download) => {
    downloads.push(download.suggestedFilename());
    await download.cancel().catch(() => {});
  });

  try {
    await page.goto(APP_URL, { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: /PRIVATE BETA SIGN IN/i }).click();
    await page.getByLabel('Username').fill(USERNAME);
    await page.getByLabel('Password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.getByText(USERNAME).waitFor({ timeout: 30000 });

    const meeting = await getOrCreateMeeting(page);
    await page.goto(`${APP_URL}/#/canvas`, { waitUntil: 'domcontentloaded' });
    await page.getByLabel('Khanect Canvas workspace').waitFor({ timeout: 30000 });

    // Open from meeting context.
    await page.getByRole('button', { name: 'Open Meetings' }).click();
    await page.getByRole('button', { name: `${meeting.title} active` }).click();
    await page.getByRole('button', { name: /Open Khanect Canvas/i }).click();
    await page.getByText(`Opened from ${meeting.title}`).waitFor({ timeout: 30000 });

    const host = page.locator('[data-khanect-canvas-host]');
    await host.waitFor({ timeout: 30000 });
    await page.waitForFunction(() => {
      const node = document.querySelector('[data-khanect-canvas-host]');
      return node?.getAttribute('data-canvas-status') !== 'loading';
    }, null, { timeout: 30000 });
    await host.evaluate((node, diagnostics) => {
      if (node.getAttribute('data-canvas-status') !== 'ready') {
        throw new Error(`canvas status ${node.getAttribute('data-canvas-status')}; body=${document.body.innerText.slice(0, 1000)}; console=${diagnostics.consoleMessages.join(' | ')}; pageErrors=${diagnostics.pageErrors.join(' | ')}`);
      }
      if (node.textContent?.includes('Canvas engine failed to load') || document.body.innerText.includes('Canvas unavailable')) {
        throw new Error(`canvas engine unavailable banner visible; body=${document.body.innerText.slice(0, 1000)}; console=${diagnostics.consoleMessages.join(' | ')}; pageErrors=${diagnostics.pageErrors.join(' | ')}`);
      }
    }, { consoleMessages, pageErrors });
    await page.getByText('Canvas ready').waitFor({ timeout: 30000 });
    await page.locator('canvas').first().waitFor({ timeout: 30000 });
    const box = await page.evaluate(() => {
      const canvases = Array.from(document.querySelectorAll('canvas'));
      const largest = canvases
        .map((canvas) => canvas.getBoundingClientRect())
        .sort((a, b) => (b.width * b.height) - (a.width * a.height))[0];
      if (!largest) return null;
      return { x: largest.x, y: largest.y, width: largest.width, height: largest.height };
    });
    if (!box) throw new Error('Canvas drawing surface bounding box unavailable');

    const drawShape = async (buttonName, startX, startY, endX, endY) => {
      await page.getByRole('button', { name: buttonName }).click();
      await page.mouse.move(box.x + startX, box.y + startY);
      await page.mouse.down();
      await page.mouse.move(box.x + endX, box.y + endY, { steps: 12 });
      await page.mouse.up();
      await page.waitForTimeout(250);
    };

    await drawShape(/Rect/, 260, 320, 420, 420);
    await drawShape(/Diamond/, 460, 320, 600, 430);
    await drawShape(/Ellipse/, 640, 320, 800, 430);
    await drawShape(/Line/, 280, 520, 460, 600);
    await drawShape(/Arrow/, 500, 520, 700, 600);
    await page.getByRole('button', { name: /Text/ }).click();
    await page.mouse.click(box.x + 840, box.y + 380);
    await page.keyboard.type('TP-004');
    await page.keyboard.press('Escape');
    await drawShape(/Draw/, 820, 520, 980, 600);
    await page.getByRole('button', { name: /Select/ }).click();
    await page.mouse.click(box.x + 340, box.y + 370);
    await page.keyboard.press('Delete');
    await page.keyboard.press('Control+Z');
    await page.keyboard.press('Control+Shift+Z');
    await page.getByRole('button', { name: /Eraser/ }).click();
    await page.mouse.click(box.x + 900, box.y + 560);

    await page.waitForTimeout(1500);
    const drawnScene = await sceneForMeeting(page, meeting.id);
    const drawnElementCount = elementCount(drawnScene);
    if (drawnElementCount < 3) {
      throw new Error(`expected drawn scene elements, got ${drawnElementCount}; console=${consoleMessages.join(' | ')}; pageErrors=${pageErrors.join(' | ')}`);
    }
    await page.screenshot({ path: `${EVIDENCE_DIR}/browser-qa-tools.png`, fullPage: true });

    await page.getByRole('button', { name: 'PNG' }).click();
    await page.getByLabel('Canvas editor shell').getByText(/PNG export started|PNG export failed/i).waitFor({ timeout: 30000 });
    if (await page.getByLabel('Canvas editor shell').getByText(/Draw something before exporting/i).isVisible().catch(() => false)) {
      throw new Error('PNG export reported empty-canvas fallback despite drawn scene');
    }
    await page.getByRole('button', { name: 'SVG' }).click();
    await page.getByLabel('Canvas editor shell').getByText(/SVG export started|SVG export failed/i).waitFor({ timeout: 30000 });
    if (await page.getByLabel('Canvas editor shell').getByText(/Draw something before exporting/i).isVisible().catch(() => false)) {
      throw new Error('SVG export reported empty-canvas fallback despite drawn scene');
    }
    await page.screenshot({ path: `${EVIDENCE_DIR}/browser-qa-export.png`, fullPage: true });

    const beforeClear = await sceneForMeeting(page, meeting.id);
    const beforeClearElements = elementCount(beforeClear);
    if (beforeClearElements < 3) throw new Error(`expected non-empty scene before clear, got ${beforeClearElements}`);

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByText(`Opened from ${meeting.title}`).waitFor({ timeout: 30000 });
    await page.getByText('Canvas ready').waitFor({ timeout: 30000 });
    await page.waitForTimeout(1500);
    const afterReload = await sceneForMeeting(page, meeting.id);
    const afterReloadElements = elementCount(afterReload);
    if (afterReloadElements < 3) throw new Error(`expected persisted scene after reload, got ${afterReloadElements}`);
    await page.screenshot({ path: `${EVIDENCE_DIR}/browser-qa-refresh-persistence.png`, fullPage: true });

    page.once('dialog', (dialog) => dialog.dismiss());
    await page.getByRole('button', { name: 'Clear' }).click({ force: true });
    await page.waitForTimeout(1000);
    const afterDismissClear = await sceneForMeeting(page, meeting.id);
    const afterDismissClearElements = elementCount(afterDismissClear);
    if (afterDismissClearElements < 3) throw new Error(`clear dismiss removed elements, got ${afterDismissClearElements}`);

    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: 'Clear' }).click({ force: true });
    await page.waitForTimeout(1500);
    const afterAcceptClear = await sceneForMeeting(page, meeting.id);
    const afterAcceptClearElements = elementCount(afterAcceptClear);
    if (afterAcceptClearElements !== 0) throw new Error(`clear accept should remove elements, got ${afterAcceptClearElements}`);
    await page.screenshot({ path: `${EVIDENCE_DIR}/browser-qa-clear-confirm.png`, fullPage: true });

    console.log(JSON.stringify({
      result: 'pass',
      appUrl: APP_URL,
      meetingId: meeting.id,
      meetingTitle: meeting.title,
      drawnElementCount,
      beforeClearElements,
      afterReloadElements,
      afterDismissClearElements,
      afterAcceptClearElements,
      downloads,
      consoleMessages,
      pageErrors,
      screenshots: [
        'browser-qa-tools.png',
        'browser-qa-export.png',
        'browser-qa-clear-confirm.png',
        'browser-qa-refresh-persistence.png',
      ],
    }, null, 2));
  } catch (error) {
    await page.screenshot({ path: `${EVIDENCE_DIR}/browser-qa-failure.png`, fullPage: true }).catch(() => {});
    console.error(JSON.stringify({
      result: 'fail',
      appUrl: APP_URL,
      error: error instanceof Error ? error.message : String(error),
      consoleMessages,
      pageErrors,
    }, null, 2));
    throw error;
  } finally {
    await browser.close();
  }
})();
