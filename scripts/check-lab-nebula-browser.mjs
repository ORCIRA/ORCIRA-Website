// Exercise the shared 3D view separately from the reduced-motion Lab suite.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { caseModel } from '../src/lib/caseInvestigations.mjs';
import { labPath } from '../src/lib/labPath.mjs';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = (process.env.TENSOR_QA_BASE || 'http://127.0.0.1:4321') + '/investigation-lab/';
const read = async (file) => JSON.parse(await readFile('public/investigations/v1/' + file, 'utf8'));
const catalog = await read('catalog.json');
const browser = await chromium.launch({ headless: true });
const issues = [];
try {
  for (const [width, height] of [
    [390, 844],
    [1440, 950],
    [320, 640],
    [768, 1024],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: width < 800,
      reducedMotion: 'no-preference',
    });
    page.setDefaultTimeout(10000);
    page.on('pageerror', (e) => issues.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') issues.push(m.text().slice(0, 200));
    });
    const button = (name) => page.getByRole('button', { name, exact: true });
    const map = page.locator('.il-path > .il-nebula[data-orbit=true]');
    const active = (step) => map.locator('[data-live=true][data-point="' + step + '"]').waitFor();
    const trace = async () =>
      map
        .locator('path[data-from]')
        .evaluateAll((paths) => paths.map((p) => [+p.dataset.from, +p.dataset.to]));
    const count = async () =>
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.goto(base);
    assert.match(await page.title(), /Investigation Lab/);
    await page.waitForSelector('.il-intro .il-nebula[data-orbit=true]');
    assert.equal(await page.locator('.il-intro .il-nebula button:visible').count(), 7);
    await button('Business').click();
    await page.locator('.il-intro .il-path-layer[data-layer=company]').waitFor();
    await button('Explore Email questions').click();
    await page.locator('.il-graph-sheet[open] .il-nebula[data-orbit=true]').waitFor();
    await button('Close graph').click();
    await page.locator('.il-case').nth(4).click();
    await active(1);
    assert.equal(await map.locator('.il-path-layer').count(), 0);
    await button('Next case step').click();
    await active(2);
    await map.locator('.il-path-layer[data-layer=vendor]').waitFor();
    assert.deepEqual(await trace(), [[1, 2]]);
    assert.equal(await map.locator('.il-path-layer[data-layer=company]').count(), 0);
    await button('Next case step').click();
    await active(3);
    await map.locator('.il-path-layer[data-layer=company]').waitFor();
    assert.deepEqual(await trace(), [
      [1, 2],
      [1, 3],
    ]);
    assert.equal(
      await map.locator('.il-spark').evaluate((el) => getComputedStyle(el).animationName),
      'il-travel',
    );
    await count();
    await button('Basic').click();
    await page.locator('.il-path > .il-network').waitFor();
    assert.equal(await page.locator('canvas').count(), 0);
    assert.equal(await page.locator('.il-trace [data-live=true]').getAttribute('data-point'), '3');
    await page.reload();
    await page.locator('.il-path > .il-network').waitFor();
    assert.equal(await button('Basic').getAttribute('aria-pressed'), 'true');
    await button('3D').click();
    await active(3);
    await button('Previous case step').click();
    await active(2);
    await map.locator('.il-path-layer[data-layer=company]').waitFor({ state: 'detached' });
    assert.deepEqual(await trace(), [[1, 2]]);
    if (width === 390) {
      for (const sample of catalog.scenarios) {
        const model = caseModel(await read(sample.bundle));
        await page.goto(base + '?case=' + sample.id);
        for (let i = 0; i < model.frames.length; i++) {
          await active(i + 1);
          const { points, edges, current } = labPath(model, i);
          assert.deepEqual(
            await trace(),
            edges.map((e) => [e.fromStep, e.to.step]),
          );
          assert.equal(await map.locator('[data-point]').count(), points.length);
          assert.equal(
            await map.locator('[data-live=true][data-point]').getAttribute('data-layer'),
            current.layerId,
          );
          if (current.revisedFrom) assert.equal(await map.locator('[data-lit=true]').count(), 0);
          await count();
          if (i + 1 < model.frames.length) await button('Next case step').click();
        }
      }
      await button('Replay').click();
      await active(1);
      await active(2);
      await button('Pause').click();
      await page.locator('.il-locator').click();
      await page.locator('.il-graph-sheet[open] [data-point="2"]').waitFor();
      await button('Close graph').click();
    }
    console.log('3D and Basic passed at ' + width + ' × ' + height);
    await page.close();
  }
  assert.deepEqual(issues, []);
} finally {
  await browser.close();
}
