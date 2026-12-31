// Animation behaviour checks.
import { createRequire } from 'node:module';
const require = createRequire('/opt/data/node_modules/');
const { chromium } = require('/opt/data/node_modules/playwright');

let n = 0;
const ok = (label, cond, extra = '') => { n++; console.log(`  ${cond ? 'ok  ' : 'FAIL'} ${label} ${extra}`); if (!cond) process.exitCode = 1; };

const b = await chromium.launch({ executablePath: '/opt/data/.playwright/chromium-1234/chrome-linux64/chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1280, height: 1000 } });
const errs = [];
p.on('pageerror', e => errs.push(e.message));
p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto('http://127.0.0.1:8099/', { waitUntil: 'networkidle' });
await p.waitForSelector('.pagehead h1');

// route transition class
await p.click('#nav button[data-go="goals"]');
await p.waitForTimeout(60);
ok('route change adds .enter', await p.locator('main.enter').count() === 1);
await p.waitForTimeout(900);
ok('enter class cleans up', await p.locator('main.enter').count() === 0);

// rings animate from zero
await p.click('#nav button[data-go="dash"]');
const early = await p.evaluate(() => new Promise(r => {
  requestAnimationFrame(() => r(getComputedStyle(document.querySelector('.ring')).getPropertyValue('--p').trim()));
}));
await p.waitForTimeout(1200);
const late = await p.evaluate(() => getComputedStyle(document.querySelector('.ring')).getPropertyValue('--p').trim());
ok('ring starts near 0 then reaches target', Number(early) < Number(late || 0), `(${early} -> ${late})`);

// progress bar eases to its value
const barW = await p.evaluate(() => document.querySelector('.bar i').style.width);
ok('bar set to its target width', /%$/.test(barW), `(${barW})`);

// completion sparks + row flash
await p.click('#nav button[data-go="today"]');
await p.waitForTimeout(300);
await p.click('[data-act="dayStep"][data-delta="1"]');
await p.waitForTimeout(250);
await p.locator('.act:not(.done) .cb[data-act="toggle"]').first().click();
await p.waitForTimeout(120);
ok('completion spawns spark burst', await p.locator('.burst').count() >= 1);
ok('completed row flashes', await p.locator('.act.flash').count() >= 1);
await p.waitForTimeout(900);
ok('burst cleans itself up', await p.locator('.burst').count() === 0);

// habit chip ticks + sparks
await p.click('#nav button[data-go="dash"]');
await p.waitForTimeout(400);
const chip = p.locator('.chip:not(.on)').first();
const label = await chip.textContent();
await chip.click();
await p.waitForTimeout(150);
ok('habit chip toggles to .on', await p.locator('.chip.on').count() >= 1, label.trim().slice(0, 24));
ok('habit chip shows a tick', (await p.locator('.chip.on .tick').first().textContent()).includes('✓'));

// timer pulse while running
await p.click('[data-act="timer"][data-mode="start"]');
await p.waitForTimeout(300);
ok('timer gets .run while counting', await p.locator('#timertext.run').count() === 1);
await p.click('[data-act="timer"][data-mode="pause"]');
await p.waitForTimeout(150);
ok('timer stops pulsing on pause', await p.locator('#timertext.run').count() === 0);

// reduced motion is respected
const ctx2 = await b.newContext({ reducedMotion: 'reduce', viewport: { width: 1280, height: 900 } });
const p2 = await ctx2.newPage();
await p2.goto('http://127.0.0.1:8099/', { waitUntil: 'networkidle' });
const dur = await p2.evaluate(() => getComputedStyle(document.querySelector('.card')).animationDuration);
ok('reduced-motion kills animation duration', parseFloat(dur) < 0.01, `(${dur})`);

ok('no console errors', errs.length === 0, errs.slice(0, 3).join(' | '));
await b.close();
console.log(`\n${n} animation checks run\n`);
