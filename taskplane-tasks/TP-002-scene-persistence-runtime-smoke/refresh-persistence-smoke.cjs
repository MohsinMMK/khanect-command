const { chromium } = require('../../apps/web/node_modules/playwright');

const APP_URL = process.env.APP_URL || 'http://127.0.0.1:5173';
const USERNAME = process.env.SMOKE_USERNAME || 'tp002_smoke';
const PASSWORD = process.env.SMOKE_PASSWORD || 'tp002-pass';
const MEETING_TITLE = process.env.SMOKE_MEETING_TITLE || 'TP-002 refresh persistence smoke';

async function sceneForMeeting(page, meetingId) {
  return page.evaluate(async (id) => {
    const response = await fetch(`/api/meetings/${id}/canvas-scene/`, { credentials: 'include' });
    if (!response.ok) throw new Error(`scene fetch ${response.status}`);
    return response.json();
  }, meetingId);
}

function elementCount(scene) {
  return Array.isArray(scene?.scene_json?.elements) ? scene.scene_json.elements.length : 0;
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const evidenceDir = '../../taskplane-tasks/TP-002-scene-persistence-runtime-smoke';
  try {
    await page.goto(APP_URL, { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: /PRIVATE BETA SIGN IN/i }).click();
    await page.getByLabel('Username').fill(USERNAME);
    await page.getByLabel('Password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.getByText(USERNAME).waitFor({ timeout: 30000 });

    const meetings = await page.evaluate(async () => {
      const response = await fetch('/api/meetings/', { credentials: 'include' });
      if (!response.ok) throw new Error(`meetings fetch ${response.status}`);
      return response.json();
    });
    const meeting = meetings.find((item) => item.title === MEETING_TITLE) || meetings[0];
    if (!meeting) throw new Error('No meeting available for smoke');

    await page.getByRole('button', { name: /Canvas/ }).first().click();
    await page.getByLabel('Khanect Canvas workspace').waitFor({ timeout: 30000 });
    await page.getByText(`Opened from ${meeting.title}`).waitFor({ timeout: 30000 });
    await page.getByText('Canvas ready').waitFor({ timeout: 30000 });

    const before = await sceneForMeeting(page, meeting.id);
    const host = page.locator('[data-khanect-canvas-host]');
    await host.waitFor({ timeout: 30000 });
    const box = await host.boundingBox();
    if (!box) throw new Error('Canvas host bounding box unavailable');

    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await page.keyboard.press('2');
    await page.mouse.move(box.x + 360, box.y + 260);
    await page.mouse.down();
    await page.mouse.move(box.x + 560, box.y + 420, { steps: 12 });
    await page.mouse.up();

    await page.waitForFunction(
      async ({ id, previousCount }) => {
        const response = await fetch(`/api/meetings/${id}/canvas-scene/`, { credentials: 'include' });
        if (!response.ok) return false;
        const scene = await response.json();
        return Array.isArray(scene.scene_json?.elements) && scene.scene_json.elements.length > previousCount;
      },
      { id: meeting.id, previousCount: elementCount(before) },
      { timeout: 20000 },
    );

    await page.getByText('Scene saved').first().waitFor({ timeout: 30000 });
    const saved = await sceneForMeeting(page, meeting.id);
    await page.screenshot({ path: `${evidenceDir}/refresh-persistence-before-reload.png`, fullPage: true });

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByLabel('Khanect Canvas workspace').waitFor({ timeout: 30000 });
    await page.getByText(`Opened from ${meeting.title}`).waitFor({ timeout: 30000 });
    await page.getByText('Scene saved').first().waitFor({ timeout: 30000 });
    const after = await sceneForMeeting(page, meeting.id);
    await page.screenshot({ path: `${evidenceDir}/refresh-persistence-after-reload.png`, fullPage: true });

    const savedCount = elementCount(saved);
    const afterCount = elementCount(after);
    if (savedCount < 1 || afterCount !== savedCount || after.id !== saved.id) {
      throw new Error(`Persistence mismatch saved=${savedCount} after=${afterCount} savedId=${saved.id} afterId=${after.id}`);
    }

    console.log(JSON.stringify({
      result: 'pass',
      appUrl: APP_URL,
      meetingId: meeting.id,
      meetingTitle: meeting.title,
      sceneId: saved.id,
      savedVersion: saved.version,
      afterReloadVersion: after.version,
      elementCount: afterCount,
      screenshots: ['refresh-persistence-before-reload.png', 'refresh-persistence-after-reload.png'],
    }, null, 2));
  } finally {
    await browser.close();
  }
})();
