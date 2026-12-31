import assert from 'node:assert/strict';
import * as C from '../js/core.js';

let pass = 0;
const t = (name, fn) => { fn(); pass++; console.log('  ok  ' + name); };

console.log('\nOrbit core tests\n');

t('weeks() returns 53 ranges for 2027', () => {
  assert.equal(C.weeks(2027).length, 53);
});

t('week 1 = Fri 1 - Sun 3 Jan 2027', () => {
  const w = C.weeks()[0];
  assert.equal(w.start, '2027-01-01');
  assert.equal(w.end, '2027-01-03');
  assert.deepEqual(w.days, ['2027-01-01', '2027-01-02', '2027-01-03']);
  assert.equal(w.full, false);
});

t('week 53 = Mon 27 - Fri 31 Dec 2027', () => {
  const w = C.weeks()[52];
  assert.equal(w.week, 53);
  assert.equal(w.start, '2027-12-27');
  assert.equal(w.end, '2027-12-31');
  assert.equal(w.days.length, 5);
});

t('every unclipped week starts on a Monday', () => {
  for (const w of C.weeks()) if (w.full) assert.equal(C.dowIndex(w.start), 0, w.start);
  assert.equal(C.dowIndex(C.weeks()[0].start), 4); // Fri 1 Jan is the clipped start
});

t('all 365 days of 2027 covered exactly once', () => {
  const all = C.allDates();
  assert.equal(all.length, 365);
  assert.equal(new Set(all).size, 365);
  assert.ok(all.every(d => d.startsWith('2027-')));
  assert.equal(all[0], '2027-01-01');
  assert.equal(all[364], '2027-12-31');
});

t('weeks are contiguous with no gaps', () => {
  const w = C.weeks();
  for (let i = 1; i < w.length; i++)
    assert.equal(C.fromISO(w[i].start) - C.fromISO(w[i - 1].end), C.DAY);
});

t('weekOf maps edge dates correctly', () => {
  assert.equal(C.weekOf('2027-01-01'), 1);
  assert.equal(C.weekOf('2027-01-03'), 1);
  assert.equal(C.weekOf('2027-01-04'), 2);
  assert.equal(C.weekOf('2027-12-31'), 53);
});

t('UK date formatting is dd/mm/yyyy', () => {
  assert.equal(C.uk('2027-01-01'), '01/01/2027');
  assert.equal(C.uk('2027-12-31'), '31/12/2027');
});

t('goal -> milestone -> action progress', () => {
  const st = C.seedDemo();
  const g = st.goals[0];
  const p = C.goalProgress(st, g.id);
  assert.equal(p.total, 3);   // 2 early actions + year review
  assert.equal(p.done, 1);
  assert.equal(p.pct, 33);
  const m = st.milestones.find(x => x.title === 'Goal engine live');
  const mp = C.milestoneProgress(st, m.id);
  assert.equal(mp.total, 2); assert.equal(mp.done, 1); assert.equal(mp.pct, 50);
});

t('toggling flows up to milestone and goal', () => {
  const st = C.seedDemo();
  const m = st.milestones.find(x => x.title === 'Goal engine live');
  const a = st.actions.find(x => x.milestoneId === m.id && !x.done);
  C.toggleAction(st, a.id);
  assert.equal(C.milestoneProgress(st, m.id).done, 2);
  assert.equal(C.milestoneProgress(st, m.id).pct, 100);
  assert.equal(st.milestones.find(x => x.id === m.id).done, 2);
  C.toggleAction(st, a.id, false);
  assert.equal(C.milestoneProgress(st, m.id).done, 1);
});

t('weekView groups actions by ISO day and totals the week', () => {
  const st = C.seedDemo();
  const v = C.weekView(st, 1);
  assert.equal(v.days.length, 3);
  assert.equal(v.days[0].date, '2027-01-01');
  assert.equal(v.days[0].dow, 'Fri');
  assert.equal(v.stats.total, 3);
  assert.equal(v.stats.done, 1);
  assert.equal(v.stats.pct, 33);
  assert.ok(v.days.flatMap(d => d.actions).every(a => a.goalTitle));
});

t('moveAction reassigns the day', () => {
  const st = C.seedDemo();
  const a = st.actions[1];
  C.moveAction(st, a.id, '2027-03-04');
  assert.equal(C.weekOf(a.date), C.weekOf('2027-03-04'));
});

t('removeGoal cascades to milestones and actions', () => {
  const st = C.seedDemo();
  const gid = st.goals[0].id;
  const before = st.actions.length;
  C.removeGoal(st, gid);
  assert.equal(st.milestones.filter(m => m.goalId === gid).length, 0);
  assert.ok(!st.goals.some(g => g.id === gid));
  assert.ok(st.actions.length < before);
});

t('export/import JSON round-trip is lossless', () => {
  const st = C.seedDemo();
  const back = C.importJSON(C.exportJSON(st));
  assert.equal(JSON.stringify(back), JSON.stringify(st));
});

t('import rejects junk and bad dates', () => {
  assert.throws(() => C.importJSON('nope'), /Not valid JSON/);
  assert.throws(() => C.importJSON('{"goals":[]}'), /Missing/);
  const bad = C.emptyState();
  bad.actions.push({ id: 'x1', milestoneId: 'nope', date: '01/01/2027', done: false });
  assert.throws(() => C.importJSON(JSON.stringify(bad)), /Bad action date/);
});

t('ledger totals in GBP', () => {
  const st = C.emptyState();
  C.addLedger(st, { date: '2027-01-05', desc: 'Pay', amount: 2500, kind: 'in' });
  C.addLedger(st, { date: '2027-01-06', desc: 'Rent', amount: 950 });
  const tot = C.ledgerTotals(st);
  assert.equal(tot.income, 2500); assert.equal(tot.out, 950); assert.equal(tot.net, 1550);
  assert.equal(C.gbp(1550), '£1,550.00');
});

t('habit streak counts backwards from a date', () => {
  const st = C.emptyState();
  const h = C.addHabit(st, { name: 'Water' });
  for (const d of ['2027-01-01', '2027-01-02', '2027-01-03']) C.toggleHabit(st, h.id, d);
  assert.equal(C.habitStreak(h, '2027-01-03'), 3);
  assert.equal(C.habitStreak(h, '2027-01-05'), 0);
});

t('importRoutine adds grouped items from an object', () => {
  const st = C.emptyState();
  const added = C.importRoutine(st, { groups: [{ group: 'Faith', items: ['A', 'B'] }, { group: 'Body', items: ['C'] }] });
  assert.equal(added, 3);
  assert.equal(st.habits.length, 3);
  assert.deepEqual(C.habitGroups(st), ['Faith', 'Body']);
});

t('importRoutine accepts JSON text and is idempotent', () => {
  const st = C.emptyState();
  const txt = JSON.stringify({ groups: [{ group: 'Morning', items: ['Water'] }] });
  assert.equal(C.importRoutine(st, txt), 1);
  assert.equal(C.importRoutine(st, txt), 0);
  assert.equal(st.habits.length, 1);
});

t('importRoutine rejects malformed payloads', () => {
  const st = C.emptyState();
  assert.throws(() => C.importRoutine(st, { nope: 1 }), /Expected/);
  assert.throws(() => C.importRoutine(st, 'not json'), /JSON|Unexpected/);
  assert.throws(() => C.importRoutine(st, { groups: [{ group: 'X' }] }), /items array/);
  assert.equal(st.habits.length, 0);
});

t('routine progress counts today only', () => {
  const st = C.emptyState();
  C.importRoutine(st, { groups: [{ group: 'Daily', items: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'] }] });
  st.habits.slice(0, 5).forEach(h => C.toggleHabit(st, h.id, '2027-01-11'));
  const p = C.routineProgress(st, '2027-01-11');
  assert.equal(p.total, 10);
  assert.equal(p.done, 5);
  assert.equal(p.pct, 50);
  assert.equal(C.routineProgress(st, '2027-01-12').done, 0);
});

t('demo state ships generic habits only (no private routine)', () => {
  const st = C.seedDemo();
  assert.equal(st.habits.length, 5);
  assert.ok(st.habits.every(h => /water|stretch|read|walk|lights/i.test(h.name)), st.habits.map(h => h.name).join(', '));
});

t('generic year clipping works (2028 is a leap year)', () => {
  const w = C.weekRanges(2028);
  assert.equal(w[0].start, '2028-01-01');   // Sat 1 Jan 2028
  assert.equal(w.flatMap(x => x.days).length, 366);
});

t('state is JSON-safe (no functions/dates/undefined)', () => {
  const st = C.seedDemo();
  const rt = JSON.parse(JSON.stringify(st));
  assert.deepEqual(rt, st);
});

console.log(`\n${pass} passed\n`);
