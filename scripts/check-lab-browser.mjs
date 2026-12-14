// Run against the production build. Set TENSOR_LAB_OUTPUT for optional screenshots.
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { caseModel } from '../src/lib/caseInvestigations.mjs';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.TENSOR_QA_BASE || 'http://127.0.0.1:4321';
const output = process.env.TENSOR_LAB_OUTPUT;
const catalog = JSON.parse(await readFile('public/investigations/v1/catalog.json', 'utf8'));
const browser = await chromium.launch({ headless: true });
const issues = [];
try {
  if (output) await mkdir(output, { recursive: true });
  for (const [width, height] of [
    [320, 640],
    [390, 844],
    [768, 1024],
    [1024, 900],
    [1440, 950],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      reducedMotion: 'reduce',
      hasTouch: width < 1100,
    });
    page.setDefaultTimeout(8000);
    page.on('pageerror', (error) => issues.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') issues.push(message.text());
    });
    page.on('request', (request) => {
      if (!['GET', 'HEAD'].includes(request.method())) issues.push('Unexpected upload');
    });
    const button = (name) => page.getByRole('button', { name, exact: true });
    const shot = async (name) => {
      await page.evaluate(() => document.fonts.ready);
      assert.equal(await page.locator('astro-error-overlay, vite-error-overlay').count(), 0);
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        width + ' ' + name,
      );
      if (output) await page.screenshot({ path: output + '/' + name + '-' + width + '.png' });
    };
    await page.goto(base + '/investigation-lab/');
    await page.locator('.il-case').first().waitFor();
    assert.equal(await page.locator('.il-case').count(), 7);
    const intro = page.locator('.il-intro');
    await intro.locator('.il-nebula[data-orbit=true]').waitFor();
    assert.equal(await button('3D').getAttribute('aria-pressed'), 'true');
    await button('Vendor').click();
    const spark = intro.locator('.il-nebula .il-spark');
    await spark.waitFor({ state: 'attached' });
    assert.equal(await spark.evaluate((el) => getComputedStyle(el).animationName), 'none');
    await button('Investigation').click();
    await button('Basic').click();
    await intro.locator('.il-network').waitFor();
    await shot('library');
    const sheet = page.locator('.il-graph-sheet[open]');
    assert.equal(await intro.locator('.il-network button:visible').count(), 7);
    assert.match(await intro.locator('.il-stats').first().innerText(), /609 questions .*1,743 routes/);
    await button('Vendor').click();
    assert.match(await intro.locator('.il-extensions').innerText(), /Q9001/);
    await button('Business').click();
    assert.equal(await intro.locator('.il-extensions span').count(), 2);
    assert.match(await intro.locator('.il-layer-detail a').getAttribute('href'), /cloud-review&step=2/);
    const business = await intro.locator('.il-extensions span').last().boundingBox();
    assert.ok(business.height < 60 && business.y > 68, 'Business layer is visible and readable');
    await shot('business');
    await button('Explore Email questions').click();
    assert.equal(await sheet.locator('a.il-row').count(), 3);
    assert.match(await sheet.locator('a.il-row').nth(1).getAttribute('href'), /attachment-host-tool&step=0/);
    await shot('shared');
    await button('File · Q7').click();
    assert.match(await sheet.innerText(), /Cases that reference Q7/);
    await button('Close graph').click();
    await button('Investigation').click();
    await page.locator('.il-case').first().click();
    await page.locator('.il-question').waitFor();
    assert.ok((await page.locator('.il-question').boundingBox()).y < height * 0.6);
    assert.equal(await page.locator('canvas').count(), 0);
    await shot('guide');
    assert.equal(await page.locator('.il-trace [data-point]').count(), 1);
    assert.equal(await page.locator('.il-path-layer').count(), 0);
    if (width === 390) {
      await button('Play path').click();
      await page.locator('.il-guide[data-case-step="1"]').waitFor();
      await button('Pause').click();
      assert.equal(await page.locator('.il-trace path[data-lit=true]').count(), 1);
      assert.equal(
        await page.locator('.il-ripple').evaluate((el) => getComputedStyle(el).animationName),
        'none',
      );
      await button('Previous case step').click();
      assert.equal(await page.locator('.il-trace path').count(), 0);
    }
    await page.locator('.il-locator').click();
    assert.match(await sheet.innerText(), /Related to Q1, Q589/);
    await button('Close graph').click();
    if (width < 760) {
      await button('Steps').click();
      await shot('steps');
      await page
        .getByRole('dialog')
        .getByRole('button', { name: /Keep the controller/ })
        .click();
    } else {
      await button('Steps').click();
      assert.equal(await page.locator('.il-rail').isVisible(), false);
      await button('Steps').click();
      await page
        .locator('.il-rail')
        .getByRole('button', { name: /Keep the controller/ })
        .click();
    }
    await page.locator('[data-answer=unknown]').waitFor();
    await page.locator('.il-fold > summary').first().click();
    await button('Inspect this assessment and its inputs').click();
    await page.locator('.il-entry').waitFor();
    await shot('entry');
    await page.locator('.il-inspection-trail button').click();
    await page.locator('[data-case-step="1"]').waitFor();
    assert.ok(
      await button('Inspect this assessment and its inputs').isVisible(),
      'Return to expanded evidence',
    );
    await button('Map').click();
    await page.locator('[data-graph-ready=true]').waitFor();
    if (width <= 600) {
      await page.waitForFunction(() => {
        const zoom = document.querySelector('.atlas-overview-toggle')?.textContent.match(/(\d+)%/);
        return zoom && Number(zoom[1]) >= 95;
      });
    }
    await shot('map');
    if (width <= 600) {
      await button('Fit all').click();
      await page.waitForFunction(() => {
        const zoom = document.querySelector('.atlas-overview-toggle')?.textContent.match(/(\d+)%/);
        return zoom && Number(zoom[1]) < 75;
      });
    }
    await page.locator('.case-controls').getByRole('button', { name: 'Next case step' }).click();
    await button('Case walkthrough').click();
    await page.locator('.il-guide[data-case-step="2"]').waitFor();
    await page.reload();
    await page.locator('.il-guide[data-case-step="2"]').waitFor();
    await button('Record').click();
    await shot('record');
    if (width < 760) await page.locator('.il-picker').selectOption('EvidenceReference');
    else await page.getByRole('button', { name: /^Evidence\s*\d+$/ }).click();
    await page.locator('.il-entry').first().waitFor();
    await shot('evidence');
    await page.locator('.il-modes button').filter({ hasText: 'Checks' }).click();
    await shot('checks');
    await button('Cases').click();
    await button('Import JSON').click();
    await page.locator('#il-json-paste').fill('not json');
    await button('Open pasted bundle').click();
    await page.getByRole('dialog').getByRole('alert').waitFor();
    await shot('import');
    await button('Close import').click();
    await page.getByRole('button', { name: /Resume Suspicious/ }).click();
    await button('Case walkthrough').click();
    await page.locator('.il-guide[data-case-step="2"]').waitFor();
    await button('Cases').click();
    await button('Import JSON').click();
    const data = await readFile('public/investigations/v1/soc-signin.bundle.json', 'utf8');
    const chooser = page.waitForEvent('filechooser');
    await button('Choose file').click();
    await (
      await chooser
    ).setFiles({ name: 'private.json', mimeType: 'application/json', buffer: Buffer.from(data) });
    await page.locator('.il-workspace-bar h2').filter({ hasText: 'private.json' }).waitFor();
    await button('Case walkthrough').click();
    await button('Next case step').click();
    assert.equal(await page.locator('.il-locator').count(), 0);
    assert.equal(new URL(page.url()).search, '');
    assert.equal(await page.getByRole('link', { name: /Open this step in the graph/ }).count(), 0);
    assert.equal(await page.evaluate(() => history.state), null);
    if (width === 390) {
      await button('Cases').click();
      await button('Import JSON').click();
      await page.locator('#il-json-paste').fill(data);
      await button('Open pasted bundle').click();
      await page.locator('.il-workspace-bar h2').filter({ hasText: 'Pasted bundle' }).waitFor();
      assert.equal(new URL(page.url()).search, '');
      for (const sample of catalog.scenarios) {
        const model = caseModel(
          JSON.parse(await readFile('public/investigations/v1/' + sample.bundle, 'utf8')),
        );
        await page.goto(base + '/investigation-lab/?case=' + sample.id);
        for (const [i, frame] of model.frames.entries()) {
          await page.locator('.il-guide[data-case-step="' + i + '"]').waitFor();
          const visits = model.frames.slice(0, i + 1);
          const layers = new Set(visits.map((f) => f.node.layerId));
          assert.equal(await page.locator('.il-path').getAttribute('data-current-layer'), frame.node.layerId);
          assert.equal(
            await page.locator('.il-trace [data-point]').count(),
            new Set(visits.map((f) => f.instance.id)).size,
          );
          assert.equal(
            await page.locator('.il-trace [data-live=true]').getAttribute('data-point'),
            String(i + 1),
          );
          for (const layer of ['vendor', 'company']) {
            assert.equal(
              await page.locator('.il-path-layer[data-layer=' + layer + ']').count(),
              Number(layers.has(layer)),
            );
          }
          assert.equal(await page.locator('.il-question').textContent(), frame.node.question.prompt);
          assert.equal(
            await page.locator('.il-answer').getAttribute('data-answer'),
            frame.assessment.outcome,
          );
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
          const next = button(i + 1 === model.frames.length ? 'Review checks' : 'Next case step');
          const bounds = await next.boundingBox();
          assert.ok(bounds.y >= 0 && bounds.y + bounds.height <= height + 1, sample.id + ' ' + i);
          await next.click();
        }
        await page.locator('.il-validation').waitFor();
      }
    }
    await page.close();
    console.log('Passed at ' + width + ' × ' + height);
  }
  assert.deepEqual(issues, []);
} finally {
  await browser.close();
}
