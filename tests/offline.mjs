import { createRequire } from 'node:module';
const require = createRequire('/opt/data/node_modules/');
const { chromium } = require('/opt/data/node_modules/playwright');

const browser = await chromium.launch({ executablePath: '/opt/data/.playwright/chromium-1234/chrome-linux64/chrome', args: ['--no-sandbox'] });
const ctx = await browser.newContext();
const page = await ctx.newPage();
await page.goto('http://127.0.0.1:8099/', { waitUntil: 'networkidle' });
await page.evaluate(() => navigator.serviceWorker.ready);
const cached = await page.evaluate(async () => {
  const names = await caches.keys();
  const c = await caches.open(names[0]);
  return (await c.keys()).length;
});
console.log('service worker cached assets:', cached);

await ctx.setOffline(true);
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForSelector('.pagehead h1', { timeout: 10000 });
console.log('offline reload title:', await page.textContent('.pagehead h1'));
console.log('offline nav tabs:', await page.locator('#nav button').count());
await page.click('#nav button[data-go="week"]');
await page.waitForTimeout(200);
console.log('offline week view days:', await page.locator('.wgrid .day').count());
const errs = [];
page.on('pageerror', e => errs.push(e.message));
console.log('offline errors:', errs.length);
await browser.close();
