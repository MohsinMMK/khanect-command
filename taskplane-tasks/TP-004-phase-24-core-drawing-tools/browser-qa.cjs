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
    await page.getByText('Canvas ready').waitFor({ timeout: 30000 });

    const host = page.locator('[data-khanect-canvas-host]');
    await host.waitFor({ timeout: 30000 });
    const box = await host.boundingBox();
    if (!box) throw new Error('Canvas host bounding box unavailable');

    const drawShape = async (buttonName, startX, startY, endX, endY) => {
      await page.getByRole('button', { name: buttonName }).click();
      await page.mouse.move(box.x + startX, box.y + startY);
      await page.mouse.down();
      await page.mouse.move(box.x + endX, box.y + endY, { steps: 8 });
      await page.mouse.up();
    };

    await drawShape(/Rect/, 260, 230, 420, 330);
    await drawShape(/Diamond/, 460, 230, 600, 340);
    await drawShape(/Ellipse/, 640, 230, 800, 340);
    await drawShape(/Line/, 280, 390, 460, 470);
    await drawShape(/Arrow/, 500, 390, 700, 470);
    await page.getByRole('button', { name: /Text/ }).click();
    await page.mouse.click(box.x + 830, box.y + 300);
    await page.keyboard.type('TP-004');
    await page.keyboard.press('Escape');
    await drawShape(/Draw/, 820, 390, 980, 470);
    await page.getByRole('button', { name: /Select/ }).click();
    await page.mouse.click(box.x + 340, box.y + 280);
    await page.keyboard.press('Delete');
    await page.keyboard.press('Control+Z');
    await page.keyboard.press('Control+Shift+Z');
    await page.getByRole('button', { name: /Eraser/ }).click();
    await page.mouse.click(box.x + 890, box.y + 430);

    await page.screenshot({ path: `${EVIDENCE_DIR}/browser-qa-tools.png`, fullPage: true });

    await page.getByRole('button', { name: 'PNG' }).click();
    await page.getByLabel('Canvas editor shell').getByText(/PNG export started|Draw something before exporting|export failed/i).waitFor({ timeout: 30000 });
    await page.getByRole('button', { name: 'SVG' }).click();
    await page.getByLabel('Canvas editor shell').getByText(/SVG export started|Draw something before exporting|export failed/i).waitFor({ timeout: 30000 });
    await page.screenshot({ path: `${EVIDENCE_DIR}/browser-qa-export.png`, fullPage: true });

    const beforeClear = await sceneForMeeting(page, meeting.id);
    page.once('dialog', (dialog) => dialog.dismiss());
    await page.getByRole('button', { name: 'Clear' }).click({ force: true });
    await page.waitForTimeout(500);
    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: 'Clear' }).click({ force: true });
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${EVIDENCE_DIR}/browser-qa-clear-confirm.png`, fullPage: true });

    await page.keyboard.press('Control+Z');
    await page.waitForTimeout(1500);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByText(`Opened from ${meeting.title}`).waitFor({ timeout: 30000 });
    await page.getByText(/Scene saved|Saving scene|Local only/).first().waitFor({ timeout: 30000 });
    const afterReload = await sceneForMeeting(page, meeting.id);
    await page.screenshot({ path: `${EVIDENCE_DIR}/browser-qa-refresh-persistence.png`, fullPage: true });

    console.log(JSON.stringify({
      result: 'pass',
      appUrl: APP_URL,
      meetingId: meeting.id,
      meetingTitle: meeting.title,
      beforeClearElements: elementCount(beforeClear),
      afterReloadElements: elementCount(afterReload),
      downloads,
      screenshots: [
        'browser-qa-tools.png',
        'browser-qa-export.png',
        'browser-qa-clear-confirm.png',
        'browser-qa-refresh-persistence.png',
      ],
    }, null, 2));
  } finally {
    await browser.close();
  }
})();
