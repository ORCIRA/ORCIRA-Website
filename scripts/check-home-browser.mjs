// Run against a built preview with PLAYWRIGHT_MODULE and TENSOR_QA_BASE as in check-design-browser.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.TENSOR_QA_BASE || 'http://127.0.0.1:4321';
const output = process.env.TENSOR_DESIGN_OUTPUT;
if (output) await mkdir(output, {recursive:true});
const browser = await chromium.launch({headless:true});
const issues = [];
try {
  for (const [width,height] of [[1440,950],[390,844]]) {
    const page = await browser.newPage({viewport:{width,height},reducedMotion:'no-preference'});
    page.setDefaultTimeout(10000);
    page.on('pageerror', error => issues.push(error.message));
    page.on('console', message => {
      if (['error','warning'].includes(message.type())) issues.push(message.text());
    });
    async function checkPage(location, title, shot) {
      assert.equal(new URL(page.url()).pathname, location);
      assert.match(await page.title(), title);
      assert.equal(await page.locator('footer .name-spelling').textContent(), 'O-R-C-I-R-A');
      assert.equal(await page.locator('footer .name-sound').textContent(), 'or-SEER-uh');
      assert.ok((await page.locator('main').innerText()).length > 100);
      assert.equal(await page.locator('astro-error-overlay, vite-error-overlay').count(),0);
      await page.evaluate(() => document.fonts.ready);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      if (output && shot) await page.screenshot({path:path.join(output,shot + '-' + width + '.png')});
    }

    const mediaRequests = [];
    page.on('request', req => {
      if (req.resourceType() === 'media') mediaRequests.push(new URL(req.url()).pathname);
    });
    await page.goto(base + '/');
    const art = page.locator('.layer-art');
    const button = art.locator('button');
    await art.locator('img').evaluate(image => image.decode());
    await button.waitFor();
    await checkPage('/', /ORCIRA/, 'home');
    assert.equal(await art.getAttribute('data-ambient-motion'),'running');
    const terrain = art.locator('.terrain');
    const loop = terrain.locator('video');
    const movie = page.locator('#case-film video');
    const watch = page.locator('.watch-film');
    const expectedLoop = width <= 800 ? '/assets/motion/layers-768.mp4' : '/assets/motion/layers-1152.mp4';
    assert.deepEqual([...new Set(mediaRequests)],[expectedLoop]);
    const pronunciation = page.locator('.hero-text .name-play');
    await pronunciation.press('Space');
    await page.locator('.hero-text .name-play.is-playing').waitFor();
    await page.waitForFunction(() => performance.getEntriesByType('resource').some(entry => entry.name.endsWith('/assets/audio/orcira.mp3')));
    assert.ok(mediaRequests.includes('/assets/audio/orcira.mp3'));
    await pronunciation.click();
    await page.locator('.hero-text .name-play.is-playing').waitFor({state:'hidden'});
    assert.equal(await page.locator('.hero-text [role="status"]').textContent(), '');
    assert.equal(await watch.getAttribute('href'), '/assets/motion/how-orcira-works.mp4');
    assert.ok(await loop.evaluate(v => v.muted && v.loop && !v.paused && v.duration === 14));
    // Chrome can round a composited color channel by one level on a still image.
    async function changedSince(previous) {
      const current = await terrain.screenshot();
      return page.evaluate(async frames => {
        const [a,b] = await Promise.all(frames.map(async frame => {
          const image = await createImageBitmap(new Blob([frame],{type:'image/png'}));
          const canvas = new OffscreenCanvas(image.width,image.height);
          const ctx = canvas.getContext('2d');
          ctx.drawImage(image,0,0);
          return ctx.getImageData(0,0,image.width,image.height).data;
        }));
        return a.length !== b.length || a.some((channel,i) => Math.abs(channel - b[i]) > 1);
      }, [new Uint8Array(previous), new Uint8Array(current)]);
    }
    const first = await terrain.screenshot();
    await page.waitForTimeout(400);
    assert.ok(await changedSince(first), 'the illustration changes over time');
    await button.click();
    assert.equal(await button.getAttribute('aria-label'),'Resume background motion');
    await page.mouse.move(0,0);
    await page.waitForFunction(() => document.querySelector('.terrain video').paused);
    const frozen = await loop.evaluate(v => v.currentTime);
    const paused = await terrain.screenshot();
    await page.waitForTimeout(450);
    assert.equal(await changedSince(paused),false,'the illustration stays still when paused');
    assert.equal(await loop.evaluate(v => v.currentTime),frozen);
    await button.click();
    assert.equal(await art.getAttribute('data-ambient-motion'),'running');
    await watch.click();
    await page.waitForFunction(() => document.querySelector('#case-film video').currentTime > .1);
    assert.ok(await movie.evaluate(v => v.muted && v.controls && v.duration === 50));
    assert.match(await watch.innerText(), /See how it works/);
    assert.equal(await page.locator('#case-film .case-link').getAttribute('href'), '/investigation-lab/?case=cloud-review&step=2');
    assert.ok(await loop.evaluate(v => v.paused));
    await page.locator('#case-film summary').click();
    assert.ok(await page.locator('#film-description').isVisible());
    await page.keyboard.press('Escape');
    await page.locator('#case-film').waitFor({state:'hidden'});
    await page.waitForFunction(() => document.querySelector('#case-film video').paused, null, {timeout:1000});
    assert.ok(await watch.evaluate(a => document.activeElement === a));
    await page.waitForFunction(() => !document.querySelector('.terrain video').paused);
    await page.evaluate(() => window.scrollTo(0,document.body.scrollHeight));
    await page.waitForFunction(() => document.querySelector('.terrain video').paused);
    await page.evaluate(() => window.scrollTo(0,0));
    await page.waitForFunction(() => !document.querySelector('.terrain video').paused);
    await page.emulateMedia({reducedMotion:'reduce'});
    await button.waitFor({state:'hidden'});
    assert.equal(await art.getAttribute('data-ambient-motion'),'paused');
    assert.ok(await loop.evaluate(v => v.paused && getComputedStyle(v).opacity === '0'));
    mediaRequests.length = 0;
    await page.reload();
    await page.waitForSelector('.layer-art.show-still');
    assert.equal(await button.isVisible(),false);
    assert.deepEqual(mediaRequests,[]);
    await page.emulateMedia({reducedMotion:'no-preference'});

    for (const [layer,answer] of [['public','yes'],['vendor','yes'],['company','unknown']]) {
      await page.locator('.key-' + layer).click();
      await page.waitForURL(base + '/#case-' + layer);
      const current = page.locator('.case-thread details[open]');
      assert.equal(await current.count(),1);
      assert.equal(await current.getAttribute('id'),'case-' + layer);
      assert.equal(await current.locator('[data-answer]').innerText().then(text=>text.toLowerCase()),answer);
    }
    await page.waitForTimeout(850);
    await checkPage('/', /ORCIRA/, 'case');
    await page.locator('#case-company a').click();
    await page.locator('[data-case-ready=true][data-case-step="2"]').waitFor();
    await page.locator('.il-fold > summary').filter({hasText:'Question source'}).click();
    assert.match(await page.locator('.case-source').innerText(),/Q9002/);
    await checkPage('/investigation-lab/', /Investigation Lab/);

    await page.goto(base + '/investigations/');
    await checkPage('/investigations/', /Reference cases/, 'library');
    const field = page.getByRole('searchbox',{name:'Search cases'});
    const rows = page.locator('.case-list li:visible');
    await field.fill('suspicious login');
    assert.equal(await rows.count(),1);
    assert.match(await rows.innerText(),/mailbox forwarding/);
    await page.getByLabel('Investigation domain').selectOption('Cloud');
    assert.equal(await rows.count(),0);
    await page.getByRole('button',{name:'Clear filters'}).click();
    assert.equal(await rows.count(),5);
    await page.goto(base + '/docs/');
    await checkPage('/docs/', /Resources/, 'resources');
    const more = page.locator('#reference-search-more');
    const query = page.locator('#reference-query');
    assert.ok(await more.isHidden());
    await query.fill('evidence');
    await more.click();
    assert.ok(await page.locator('#reference-search-results li').count() > 8);
    await query.clear();
    assert.ok(await more.isHidden());
    await query.fill('suspicious login');
    await page.locator('#reference-search-results a[href="/investigations/soc-signin/"]').waitFor();
    await page.close();
  }
  assert.deepEqual(issues,[]);
  console.log('Home, motion preferences, layer selection, Lab handoff, cases and resources passed at desktop and mobile widths.');
} finally {
  await browser.close();
}
