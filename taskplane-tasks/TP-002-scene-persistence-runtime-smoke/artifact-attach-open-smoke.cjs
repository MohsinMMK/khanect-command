const { chromium } = require('../../apps/web/node_modules/playwright');

const APP_URL = process.env.APP_URL || 'http://127.0.0.1:5173';
const USERNAME = process.env.SMOKE_USERNAME || 'tp002_smoke';
const PASSWORD = process.env.SMOKE_PASSWORD || 'tp002-pass';
const MEETING_TITLE = process.env.SMOKE_MEETING_TITLE || 'TP-002 refresh persistence smoke';
const ARTIFACT_TITLE = process.env.SMOKE_ARTIFACT_TITLE || 'TP-002 artifact attach smoke';
const evidenceDir = '../../taskplane-tasks/TP-002-scene-persistence-runtime-smoke';

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  try {
    await page.goto(APP_URL, { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: /PRIVATE BETA SIGN IN/i }).click();
    await page.getByLabel('Username').fill(USERNAME);
    await page.getByLabel('Password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.getByText(USERNAME).waitFor({ timeout: 30000 });

    await page.getByRole('button', { name: /Meetings/ }).first().click();
    await page.getByText(MEETING_TITLE).first().waitFor({ timeout: 30000 });
    await page.getByText(ARTIFACT_TITLE).waitFor({ timeout: 30000 });
    await page.screenshot({ path: `${evidenceDir}/artifact-before-attach.png`, fullPage: true });

    const attach = page.getByRole('button', { name: 'Attach current canvas scene' }).first();
    await attach.waitFor({ timeout: 30000 });
    await attach.click();
    await page.getByRole('button', { name: 'Open attached canvas scene' }).first().waitFor({ timeout: 30000 });

    const artifactAfterAttach = await page.evaluate(async (title) => {
      const response = await fetch('/api/artifacts/', { credentials: 'include' });
      if (!response.ok) throw new Error(`artifacts fetch ${response.status}`);
      const artifacts = await response.json();
      return artifacts.find((artifact) => artifact.title === title);
    }, ARTIFACT_TITLE);
    if (!artifactAfterAttach?.canvas_scene) throw new Error('Artifact did not expose attached canvas_scene after attach');
    await page.screenshot({ path: `${evidenceDir}/artifact-after-attach.png`, fullPage: true });

    await page.getByRole('button', { name: 'Open attached canvas scene' }).first().click();
    await page.getByLabel('Khanect Canvas workspace').waitFor({ timeout: 30000 });
    await page.getByText(`Opened from ${MEETING_TITLE}`).waitFor({ timeout: 30000 });
    await page.getByText('Scene saved').first().waitFor({ timeout: 30000 });
    await page.screenshot({ path: `${evidenceDir}/artifact-open-attached-scene.png`, fullPage: true });

    console.log(JSON.stringify({
      result: 'pass',
      appUrl: APP_URL,
      meetingTitle: MEETING_TITLE,
      artifactId: artifactAfterAttach.id,
      artifactTitle: artifactAfterAttach.title,
      attachedSceneId: artifactAfterAttach.canvas_scene,
      screenshots: ['artifact-before-attach.png', 'artifact-after-attach.png', 'artifact-open-attached-scene.png'],
    }, null, 2));
  } finally {
    await browser.close();
  }
})();
