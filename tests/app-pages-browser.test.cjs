const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const base = process.env.LAUNCHER_TEST_URL || 'http://127.0.0.1:8000';
let browser;
before(async () => { browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined }); });
after(async () => { await browser?.close(); });

test('all apps are discoverable and usable without JavaScript on mobile and desktop', async t => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  t.after(() => context.close());
  const page = await context.newPage();
  await page.goto(base);
  await page.getByRole('link', { name: 'Explore all apps', exact: true }).click();
  const paths = await page.locator('.app-card h2 a').evaluateAll(links => links.map(a => a.getAttribute('href')));
  assert.equal(paths.length, 20);
  assert.ok(!paths.includes("/apps/todonna/"));
  assert.equal(new Set(paths).size, 20);
  // The cards link to the same sources as the app store in the launcher.
  const sources = (links) => links.map(a => a.href);
  const store = await context.newPage();
  await store.goto(base);
  assert.deepEqual(
    await page.locator('.app-card .app-links a[target="_blank"]').evaluateAll(sources),
    await store.locator('.app-card .app-links a[target="_blank"]').evaluateAll(sources));
  assert.equal(await page.getByRole('link', { name: /^Our fork of / }).count(), paths.length);
  assert.equal(await page.getByRole('link', { name: /^Upstream source of / }).count(), paths.length);
  // Each app page lists as many storages as its card in the launcher.
  const storages = await store.locator('#store-panel .app-card').evaluateAll(cards =>
    Object.fromEntries(cards.map(card => [card.dataset.appId, card.dataset.storages.split(' ').length])));
  await store.close();
  const sitemapResponse = await context.request.get(base + '/sitemap.xml');
  assert.equal(sitemapResponse.status(), 200);
  const sitemap = await sitemapResponse.text();
  const robots = await context.request.get(base + '/robots.txt');
  assert.match(await robots.text(), /Sitemap: https:\/\/pondersource.com\/sitemap.xml/);
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ['/apps/', ...paths]) {
      assert.equal((await page.goto(base + path)).status(), 200);
      assert.equal(await page.locator('h1').count(), 1);
      assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'), 'https://pondersource.com' + path);
      assert.ok(await page.locator('meta[name="description"]').getAttribute('content'));
      assert.ok(sitemap.includes('<loc>https://pondersource.com' + path + '</loc>'));
      await page.locator('footer').scrollIntoViewIfNeeded();
      assert.ok(await page.locator('img').evaluateAll(images => images.every(i => i.complete && i.naturalWidth > 0)), 'all app icons load');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no horizontal overflow');
      if (path !== '/apps/') {
        const id = path.split('/')[2];
        assert.equal(await page.getByRole('link', { name: /^Open / }).getAttribute('href'), 'https://' + id + '.pondersource.com/');
        assert.equal(await page.locator('ul.storages li').count(), storages[id]);
      }
    }
  }
  await page.goto(base + '/index.html');
  assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'), 'https://pondersource.com/');
});

test('the launcher links to the published apps privacy notice', async t => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  t.after(() => context.close());
  const page = await context.newPage();
  await page.goto(base);

  const link = page.getByRole('link', { name: 'Apps privacy notice', exact: true });
  const [response] = await Promise.all([
    page.waitForResponse(new URL('/privacy.html', base).href),
    link.click()
  ]);
  assert.equal(response.status(), 200);
  assert.equal(await page.getByRole('heading', { level: 1 }).textContent(), 'PonderSource apps privacy notice');
});

test('the LWS help page is readable without JavaScript on mobile and desktop', async t => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  t.after(() => context.close());
  const page = await context.newPage();
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    assert.equal((await page.goto(base + '/lws/')).status(), 200);
    assert.equal(await page.getByRole('heading', { level: 1 }).textContent(), 'Get an LWS storage');
    assert.ok(await page.getByRole('link', { name: 'linkedwebstorage.com' }).isVisible());
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no horizontal overflow');
  }
  const sitemap = await (await context.request.get(base + '/sitemap.xml')).text();
  assert.ok(sitemap.includes('<loc>https://pondersource.com/lws/</loc>'));
});
