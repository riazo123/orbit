// Verifies the sanitised build still renders and that importing the private routine works.
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire('/opt/data/node_modules/');
const { chromium } = require('/opt/data/node_modules/playwright');

const routine = fs.readFileSync('/opt/data/orbit-private/routine.json', 'utf8');
const b = await chromium.launch({
  executablePath: '/opt/data/.playwright/chromium-1234/chrome-linux64/chrome', args: ['--no-sandbox']
});
const p = await b.newPage({ viewport: { width: 1280, height: 1000 } });
await p.goto('http://127.0.0.1:8099/', { waitUntil: 'networkidle' });
await p.waitForSelector('.pagehead h1');

const before = (await p.evaluate(() => JSON.parse(localStorage.getItem('orbit.v1')))).habits.length;
await p.click('#nav button[data-go="tracker"]');
await p.click('details summary');           // open the routine import panel
await p.waitForTimeout(150);
await p.fill('form[data-form="importRoutine"] textarea[name="json"]', routine);
await p.click('form[data-form="importRoutine"] button[type="submit"]');
await p.waitForTimeout(400);

const s = await p.evaluate(() => JSON.parse(localStorage.getItem('orbit.v1')));
console.log('demo habits before:', before, '| after import:', s.habits.length);
console.log('groups:', [...new Set(s.habits.map(h => h.group))].join(' / '));
console.log('toast:', (await p.textContent('#toast')).trim());
await p.click('#nav button[data-go="dash"]');
await p.waitForTimeout(500);
await p.screenshot({ path: '/opt/data/orbit/shots/16-imported-routine.png', fullPage: true });
await b.close();
