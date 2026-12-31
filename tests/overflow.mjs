import { createRequire } from 'node:module';
const require = createRequire('/opt/data/node_modules/');
const { chromium } = require('/opt/data/node_modules/playwright');

const browser = await chromium.launch({ executablePath: '/opt/data/.playwright/chromium-1234/chrome-linux64/chrome', args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.goto('http://127.0.0.1:8099/', { waitUntil: 'networkidle' });

for (const v of ['dash', 'goals', 'today', 'week', 'money']) {
  await page.click(`#nav button[data-go="${v}"]`);
  await page.waitForTimeout(200);
  const out = await page.evaluate(() => {
    const w = window.innerWidth;
    const bad = [];
    document.querySelectorAll('main *').forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.right > w + 1 && r.width > 0) {
        bad.push({ tag: el.tagName, cls: el.className && String(el.className).slice(0, 40), right: Math.round(r.right), w: Math.round(r.width) });
      }
    });
    return { scrollW: document.documentElement.scrollWidth, w, worst: bad.slice(0, 8) };
  });
  console.log('\n##', v, 'scrollWidth', out.scrollW, 'vw', out.w);
  out.worst.forEach(b => console.log('   ', b.tag, '.' + b.cls, 'right=' + b.right, 'width=' + b.w));
}
await browser.close();
