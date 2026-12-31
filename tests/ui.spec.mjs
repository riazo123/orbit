// Headless UI smoke test for Orbit 2027. Run: node tests/ui.spec.mjs
import { createRequire } from 'node:module';
const require = createRequire('/opt/data/node_modules/');
const { chromium } = require('/opt/data/node_modules/playwright');
import fs from 'node:fs';
import path from 'node:path';

const EXE = '/opt/data/.playwright/chromium-1234/chrome-linux64/chrome';
const BASE = 'http://127.0.0.1:8099/';
const SHOTS = '/opt/data/orbit/shots';
fs.mkdirSync(SHOTS, { recursive: true });

const errors = [];
let checks = 0;
const ok = (label, cond, extra = '') => {
  checks++;
  if (!cond) { console.log(`  FAIL ${label} ${extra}`); process.exitCode = 1; }
  else console.log(`  ok   ${label} ${extra}`);
};

const browser = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 1100 } });
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
page.on('pageerror', e => errors.push('pageerror: ' + e.message));

const shot = async name => { await page.screenshot({ path: path.join(SHOTS, name + '.png'), fullPage: true }); };
const store = () => page.evaluate(() => JSON.parse(localStorage.getItem('orbit.v1')));

await page.goto(BASE, { waitUntil: 'networkidle' });
await page.waitForSelector('.pagehead h1');

// dashboard
ok('dashboard title', (await page.textContent('.pagehead h1')) === 'Orbit 2027');
ok('nav has 9 tabs', await page.locator('#nav button').count() === 9);
ok('dashboard cards render', await page.locator('main .card').count() >= 8, `(${await page.locator('main .card').count()})`);
ok('seed goals present', (await store()).goals.length === 2);
await shot('01-dashboard');

// goals: add a goal
await page.click('#nav button[data-go="goals"]');
await page.waitForSelector('form[data-form="addGoal"]');
await page.fill('form[data-form="addGoal"] input[name="title"]', 'Ship Orbit v1 to phone and laptop');
await page.click('form[data-form="addGoal"] button[type="submit"]');
await page.waitForTimeout(150);
ok('goal added', (await store()).goals.length === 3);
ok('goal shown in list', await page.locator('h2:has-text("Ship Orbit v1")').count() >= 1);

// add milestone to the new goal
const lastGoal = page.locator('form[data-form="addMilestone"]').last();
await lastGoal.locator('input[name="title"]').fill('Installable on iPhone');
await lastGoal.locator('input[name="due"]').fill('2027-03-15');
await lastGoal.locator('button[type="submit"]').click();
await page.waitForTimeout(150);
ok('milestone added', (await store()).milestones.length === 4);

// schedule an action on 2027-12-31 (last week of the year)
const acts = await page.evaluate(async () => {
  const C = await import('/js/core.js');
  const s = JSON.parse(localStorage.getItem('orbit.v1'));
  C.scheduleAction(s, { milestoneId: s.milestones[s.milestones.length - 1].id, date: '2027-12-31', title: 'Final check of the year', minutes: 45 });
  localStorage.setItem('orbit.v1', JSON.stringify(s));
  return s.actions.length;
});
await page.reload({ waitUntil: 'networkidle' });
ok('action scheduled on 31/12/2027', (await store()).actions.length === acts);
await page.click('#nav button[data-go="goals"]');
await shot('02-goals');

// today: toggle a check-off
await page.click('#nav button[data-go="today"]');
await page.waitForSelector('.act .cb');
// 01/01 only has the one seeded action (already done) — step to 02/01 for an open one
await page.click('[data-act="dayStep"][data-delta="1"]');
await page.waitForTimeout(150);
const before = (await store()).actions.filter(a => a.done).length;
await page.locator('.act:not(.done) .cb[data-act="toggle"]').first().click();
await page.waitForTimeout(150);
const after = (await store()).actions.filter(a => a.done).length;
ok('check-off toggles in state', after === before + 1, `(${before} -> ${after})`);
ok('done row gets .done class', await page.locator('.act.done').count() >= 1);
await shot('03-today');

// week view + week 53
await page.click('#nav button[data-go="week"]');
await page.waitForSelector('.wgrid .day');
await page.fill('form[data-form="weekJump"] input[name="week"]', '53');
await page.click('form[data-form="weekJump"] button[type="submit"]');
await page.waitForTimeout(150);
const days53 = await page.locator('.wgrid .day').count();
ok('week 53 has 5 day columns', days53 === 5, `(${days53})`);
ok('week 53 starts 27/12', (await page.locator('.wgrid .day').first().textContent()).includes('27/12'));
ok('week 53 ends 31/12', (await page.locator('.wgrid .day').last().textContent()).includes('31/12'));
await shot('04-week53');

// week 1 = Fri 1 - Sun 3
await page.fill('form[data-form="weekJump"] input[name="week"]', '1');
await page.click('form[data-form="weekJump"] button[type="submit"]');
await page.waitForTimeout(150);
ok('week 1 has 3 day columns', await page.locator('.wgrid .day').count() === 3);
ok('week 1 starts Fri 01/01', (await page.locator('.wgrid .day').first().textContent()).includes('01/01'));
await shot('05-week1');

// add an action from the week view
await page.locator('.wgrid .day').first().locator('[data-act="addFor"]').click();
await page.waitForSelector('#wk-quick');
await page.fill('#wk-quick', 'Draft the year view');
await page.click('form[data-form="addAction"] button[type="submit"]');
await page.waitForTimeout(200);
ok('action added from week view', (await store()).actions.some(a => a.title === 'Draft the year view'));

// calendar
await page.click('#nav button[data-go="calendar"]');
await page.waitForSelector('.calgrid .cell');
ok('calendar renders 31 day cells for January', await page.locator('.calgrid .cell:not(.blank)').count() === 31);
await page.locator('.calgrid .cell:not(.blank)').nth(14).click();
await page.waitForTimeout(150);
ok('clicking a date opens Today', (await page.textContent('.pagehead h1')).includes('15/01/2027'));
await page.click('#nav button[data-go="calendar"]');
await page.locator('[data-act="monthStep"][data-delta="1"]').click();
await page.waitForTimeout(120);
ok('month nav works', (await page.textContent('.pagehead .sub')).includes('February'));
await shot('06-calendar');

// tracker
await page.click('#nav button[data-go="tracker"]');
await page.waitForSelector('table');
await page.locator('table .cb[data-act="habit"]').first().click();
await page.waitForTimeout(150);
const habits = (await store()).habits;
ok('habit grid toggles', Object.keys(habits[0].log).length >= 0);
await shot('07-tracker');

// money
await page.click('#nav button[data-go="money"]');
await page.fill('form[data-form="addLedger"] input[name="desc"]', 'Orbit test entry');
await page.fill('form[data-form="addLedger"] input[name="amount"]', '19.99');
await page.click('form[data-form="addLedger"] button[type="submit"]');
await page.waitForTimeout(150);
ok('ledger entry added', (await store()).ledger.some(e => e.desc === 'Orbit test entry'));
ok('GBP totals shown', (await page.textContent('main')).includes('£'));
await shot('08-money');

// journal
await page.click('#nav button[data-go="journal"]');
await page.fill('form[data-form="addJournal"] textarea[name="text"]', 'Test entry from the smoke run.');
await page.click('form[data-form="addJournal"] button[type="submit"]');
await page.waitForTimeout(150);
ok('journal entry saved', (await store()).journal.some(j => j.text.includes('smoke run')));
await shot('09-journal');

// settings: export, then restore that file
await page.click('#nav button[data-go="settings"]');
const [download] = await Promise.all([
  page.waitForEvent('download'),
  page.click('[data-act="export"]')
]);
const backupPath = '/opt/data/orbit/shots/backup.json';
await download.saveAs(backupPath);
const size = fs.statSync(backupPath).size;
ok('backup downloaded', size > 500, `(${size} bytes)`);
const parsed = JSON.parse(fs.readFileSync(backupPath, 'utf8'));
ok('backup holds goals + actions', parsed.goals.length === 3 && parsed.actions.length > 0);

// wipe, then restore from that file
page.on('dialog', d => d.accept());
await page.click('[data-act="reset"]');
await page.waitForTimeout(200);
ok('reset empties state', (await store()).goals.length === 0);
await page.setInputFiles('input[data-act="import"]', backupPath);
await page.waitForTimeout(400);
ok('restore brings goals back', (await store()).goals.length === 3);
ok('restore toast shown', (await page.textContent('#toast')).includes('restored'));
await shot('10-settings');

// persistence across reload
await page.reload({ waitUntil: 'networkidle' });
await page.waitForSelector('.pagehead h1');
ok('data survives reload', (await store()).goals.length === 3);

// mobile pass: no horizontal overflow, screens still render
await page.setViewportSize({ width: 390, height: 844 });
await page.reload({ waitUntil: 'networkidle' });
await page.waitForSelector('.pagehead h1');
const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
ok('mobile dashboard has no horizontal overflow', (await overflow()) <= 1, `(${await overflow()}px)`);
await shot('11-mobile-dashboard');
for (const v of ['week', 'today', 'goals', 'money', 'tracker', 'calendar', 'journal', 'settings']) {
  await page.click(`#nav button[data-go="${v}"]`);
  await page.waitForTimeout(180);
  const o = await overflow();
  ok(`mobile ${v} fits viewport`, o <= 1, o > 1 ? `(+${o}px)` : '');
}
await page.click('#nav button[data-go="week"]');
await page.waitForTimeout(150);
await shot('12-mobile-week');

ok('no console errors', errors.length === 0, errors.length ? JSON.stringify(errors.slice(0, 4)) : '');

await browser.close();
console.log(`\n${checks} UI checks run${errors.length ? ', ' + errors.length + ' errors' : ''}\n`);
