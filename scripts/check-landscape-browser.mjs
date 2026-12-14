import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const site = process.env.TENSOR_QA_BASE || 'http://127.0.0.1:4321';
const graph = JSON.parse(
  await readFile(new URL('../public/graphs/working/tensor.core.graph.json', import.meta.url)),
);
const browser = await chromium.launch({ headless: true });
const errors = [];
try {
  for (const [width, height] of [
    [320, 640],
    [390, 844],
    [768, 1024],
    [1440, 950],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: width < 800,
      reducedMotion: 'reduce',
    });
    page.setDefaultTimeout(7000);
    page.on('pageerror', (error) => errors.push(error.message));
    const button = (name) => page.getByRole('button', { name, exact: true });
    const inspect = page.locator('.land-inspect');
    const wait = () => page.waitForTimeout(180);
    const pixels = () =>
      page
        .locator('.land-stage canvas')
        .last()
        .evaluate((c) => c.toDataURL());
    await page.goto(site + '/');
    await page.locator('.layer-explore').click();
    await page.waitForURL('**/graphs/full/');
    assert.match(await page.title(), /Full investigation graph/);
    await page.waitForSelector('[data-node="Q4"][style]');
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.locator('.land-label:visible').count(), 7);
    const still = await pixels();
    await wait();
    assert.ok(still === (await pixels()), 'reduced motion starts still');
    await button('Play motion').click();
    await wait();
    assert.ok(still !== (await pixels()), 'lights move');
    await button('Pause motion').click();
    await button('Expand graph').click();
    await page.waitForSelector('.land[data-expanded="true"]');
    await page.keyboard.press('Escape');
    await page.waitForSelector('.land[data-expanded="false"]');
    const cloud = page.locator('[data-node="Q4"]');
    if (width < 800) await cloud.tap();
    else await cloud.click();
    assert.ok((await inspect.innerText()).includes(graph.nodes.find((q) => q.id === 'Q4').text));
    const next = graph.edges.filter((e) => e.source === 'Q4');
    assert.deepEqual(
      await inspect.locator('.land-routes button').allTextContents(),
      next.map((e) => e.decision + ' → ' + e.target),
    );
    await inspect.locator('.land-routes button').first().click();
    assert.match(await inspect.locator('a').getAttribute('href'), new RegExp('node=' + next[0].target + '$'));
    await button('Find a question').click();
    await page.getByRole('searchbox').fill('Q187');
    await page.getByRole('searchbox').press('Enter');
    await page.locator('dialog').waitFor({ state: 'hidden' });
    assert.ok((await inspect.innerText()).includes('Q187'));
    await button('Zoom in').click();
    assert.ok(await button('Zoom out').isEnabled());
    await button('Reset view').click();
    await wait();
    const before = await cloud.boundingBox();
    const box = await page.locator('.land-stage').boundingBox();
    await page.mouse.move(box.x + box.width * 0.1, box.y + box.height * 0.8);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.36, box.y + box.height * 0.7, { steps: 6 });
    await page.mouse.up();
    await wait();
    assert.notEqual((await cloud.boundingBox()).x, before.x);
    // A turn changes the projected position. Selecting at the new position
    // should still resolve the question under that label.
    const turned = await cloud.boundingBox();
    await page.mouse.click(turned.x + turned.width / 2, turned.y + turned.height + 10);
    await inspect.waitFor();
    assert.ok((await inspect.innerText()).includes('Q4'));
    await button('Clear selection').click();
    await button('Reset view').click();
    await wait();
    assert.ok(Math.abs((await cloud.boundingBox()).x - before.x) < 1);
    await button('Cloud layers').click();
    await wait();
    for (const step of [0, 1, 2]) {
      await page.locator('[data-layer="' + step + '"]').click();
      assert.equal(
        await inspect.locator('a').getAttribute('href'),
        '/investigation-lab/?case=cloud-review&step=' + step,
      );
    }
    await button('Full graph').click();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.close();
    console.log('Passed at ' + width + ' × ' + height);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
