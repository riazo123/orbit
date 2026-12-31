// Orbit 2027 — core logic. No deps, no I/O. All state JSON-safe.
export const DAY = 864e5;
export const YEAR = 2027;
export const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'];

export const iso = t => new Date(t).toISOString().slice(0, 10);
export const fromISO = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
// UK display: dd/mm/yyyy
export const uk = s => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : '');
export const ukShort = s => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}` : '');
export const dowIndex = s => (new Date(fromISO(s)).getUTCDay() + 6) % 7; // 0 = Monday

// ---- 2027 weekly ranges: Monday-Sunday, clipped to the calendar year ----
export function weekRanges(year = YEAR) {
  const jan1 = Date.UTC(year, 0, 1);
  const dec31 = Date.UTC(year, 11, 31);
  let start = jan1 - ((new Date(jan1).getUTCDay() + 6) % 7) * DAY;
  const out = [];
  let n = 1;
  for (; start <= dec31; start += 7 * DAY) {
    const from = Math.max(start, jan1);
    const to = Math.min(start + 6 * DAY, dec31);
    const days = [];
    for (let t = from; t <= to; t += DAY) days.push(iso(t));
    out.push({ week: n++, start: iso(from), end: iso(to), days, full: days.length === 7 });
  }
  return out;
}

const CACHE = new Map();
export function weeks(year = YEAR) {
  if (!CACHE.has(year)) CACHE.set(year, weekRanges(year));
  return CACHE.get(year);
}

export function weekOf(dateISO, year = YEAR) {
  return (weeks(year).find(w => dateISO >= w.start && dateISO <= w.end) || {}).week || null;
}

export function allDates(year = YEAR) {
  return weeks(year).flatMap(w => w.days);
}

export const todayISO = () => iso(Date.now());

// ---- state ----
export const uid = p => `${p}-${Math.random().toString(36).slice(2, 9)}`;

export function emptyState() {
  return {
    v: 1, year: YEAR, currency: 'GBP', locale: 'en-GB',
    goals: [], milestones: [], actions: [],
    areas: [{ id: 'a-faith', name: 'Faith', colour: '#d4af37' },
            { id: 'a-study', name: 'Study', colour: '#5b8def' },
            { id: 'a-home', name: 'Home', colour: '#57c0a4' },
            { id: 'a-travel', name: 'Travel', colour: '#c47ce0' }],
    habits: [], habitGroupOrder: [], metrics: { weight: [], hydration: {}, sleep: {}, nutrition: {} },
    ledger: [], journal: [], vision: [], keyDates: [], focus: [],
    weekFocus: {}
  };
}

// ---- goals / milestones / actions ----
export function addGoal(st, { title, areaId = null, why = '', colour = '#d4af37' }) {
  const g = { id: uid('g'), title: title.trim(), areaId, why, colour, created: todayISO() };
  st.goals.push(g);
  return g;
}

export function removeGoal(st, goalId) {
  const ms = st.milestones.filter(m => m.goalId === goalId).map(m => m.id);
  st.milestones = st.milestones.filter(m => m.goalId !== goalId);
  st.actions = st.actions.filter(a => !ms.includes(a.milestoneId));
  st.goals = st.goals.filter(g => g.id !== goalId);
  return st;
}

export function addMilestone(st, { goalId, title, due = null, target = 1 }) {
  const m = { id: uid('m'), goalId, title: title.trim(), due, target: Math.max(1, +target || 1), done: 0 };
  st.milestones.push(m);
  return m;
}

export function scheduleAction(st, { milestoneId, date, title = '', minutes = 30 }) {
  const a = { id: uid('x'), milestoneId, date, title: title.trim(), minutes, done: false };
  st.actions.push(a);
  return a;
}

export function toggleAction(st, actionId, done) {
  const a = st.actions.find(x => x.id === actionId);
  if (a) a.done = done === undefined ? !a.done : !!done;
  syncMilestones(st);
  return st;
}

export function moveAction(st, actionId, date) {
  const a = st.actions.find(x => x.id === actionId);
  if (a) a.date = date;
  return st;
}

export function removeAction(st, actionId) {
  st.actions = st.actions.filter(a => a.id !== actionId);
  syncMilestones(st);
  return st;
}

function syncMilestones(st) {
  for (const m of st.milestones) m.done = st.actions.filter(a => a.milestoneId === m.id && a.done).length;
}

const pct = (d, t) => (t ? Math.round((d / t) * 100) : 0);

export function milestoneProgress(st, milestoneId) {
  const m = st.milestones.find(x => x.id === milestoneId);
  const as = st.actions.filter(a => a.milestoneId === milestoneId);
  const done = as.filter(a => a.done).length;
  return { total: as.length, done, pct: pct(done, as.length), target: m ? m.target : 0 };
}

export function goalProgress(st, goalId) {
  const ids = st.milestones.filter(m => m.goalId === goalId).map(m => m.id);
  const as = st.actions.filter(a => ids.includes(a.milestoneId));
  const done = as.filter(a => a.done).length;
  const mins = as.filter(a => a.done).reduce((s, a) => s + (a.minutes || 0), 0);
  return { total: as.length, done, pct: pct(done, as.length), minutes: mins };
}

export function dayActions(st, date) {
  return st.actions.filter(a => a.date === date);
}

export function weekStats(st, weekNo) {
  const w = weeks().find(x => x.week === weekNo);
  if (!w) return { week: weekNo, total: 0, done: 0, pct: 0, minutes: 0 };
  const as = st.actions.filter(a => a.date >= w.start && a.date <= w.end);
  const done = as.filter(a => a.done);
  return {
    week: weekNo, start: w.start, end: w.end, total: as.length, done: done.length,
    pct: pct(done.length, as.length),
    minutes: done.reduce((s, a) => s + (a.minutes || 0), 0)
  };
}

export function weekView(st, weekNo) {
  const w = weeks().find(x => x.week === weekNo);
  if (!w) return null;
  const map = new Map(w.days.map(d => [d, []]));
  for (const a of st.actions) if (map.has(a.date)) map.get(a.date).push(decorate(st, a));
  return {
    ...w,
    days: w.days.map(d => ({ date: d, dow: DOW[dowIndex(d)], actions: map.get(d) })),
    goals: st.goals.map(g => ({ id: g.id, title: g.title, colour: g.colour, ...goalProgress(st, g.id) })),
    stats: weekStats(st, weekNo)
  };
}

export function decorate(st, a) {
  const m = st.milestones.find(x => x.id === a.milestoneId) || {};
  const g = st.goals.find(x => x.id === m.goalId) || {};
  return { ...a, milestoneTitle: m.title || '', goalTitle: g.title || '', colour: g.colour || '#d4af37' };
}

// ---- trackers ----
// Nothing personal ships in this file: routines are imported at runtime (see importRoutine)
// and stored only in this browser's localStorage.
export function addHabit(st, { name, areaId = null, group = 'Other' }) {
  const g = group || 'Other';
  const h = { id: uid('h'), name: name.trim(), areaId, group: g, log: {} };
  st.habits.push(h);
  if (!Array.isArray(st.habitGroupOrder)) st.habitGroupOrder = [];
  if (g !== 'Other' && !st.habitGroupOrder.includes(g)) st.habitGroupOrder.push(g);
  return h;
}

// Import a private routine: { groups: [{ group: 'Faith', items: ['…'] }, …] }
// Accepts an object or JSON text. Adds missing items only; never deletes or edits.
export function importRoutine(st, input) {
  const data = typeof input === 'string' ? JSON.parse(input) : input;
  const groups = Array.isArray(data) ? data : data && data.groups;
  if (!Array.isArray(groups)) throw new Error('Expected { groups: [ { group, items } ] }');
  let added = 0;
  for (const section of groups) {
    if (!section || typeof section.group !== 'string' || !Array.isArray(section.items))
      throw new Error('Each group needs a name and an items array');
    const group = section.group.trim().slice(0, 60) || 'Other';
    for (const raw of section.items) {
      const name = String(raw || '').trim().slice(0, 80);
      if (!name) continue;
      const exists = st.habits.some(h => h.name.trim().toLowerCase() === name.toLowerCase());
      if (!exists) { addHabit(st, { name, group }); added++; }
    }
  }
  return added;
}

export function routineProgress(st, date) {
  const total = st.habits.length;
  const done = st.habits.filter(h => h.log[date]).length;
  return { total, done, pct: total ? Math.round((done / total) * 100) : 0 };
}

export function habitGroups(st) {
  const seen = [...new Set(st.habits.map(h => h.group || 'Other'))];
  const stored = (st.habitGroupOrder || []).filter(g => seen.includes(g));
  const rest = seen.filter(g => !stored.includes(g));
  return [...stored, ...rest.sort((a, b) => (a === 'Other' ? 1 : b === 'Other' ? -1 : 0))];
}

export function clearHabits(st) {
  st.habits = [];
  st.habitGroupOrder = [];
  return st;
}
export function toggleHabit(st, habitId, date) {
  const h = st.habits.find(x => x.id === habitId);
  if (h) { h.log[date] = !h.log[date]; if (!h.log[date]) delete h.log[date]; }
  return st;
}
export function habitStreak(h, from = todayISO()) {
  let n = 0;
  let t = fromISO(from);
  for (;;) {
    const d = iso(t);
    if (h.log[d]) { n++; t -= DAY; } else break;
  }
  return n;
}
export function logMetric(st, kind, date, value) {
  if (kind === 'weight') {
    st.metrics.weight = st.metrics.weight.filter(w => w.date !== date);
    if (value !== '' && value !== null) st.metrics.weight.push({ date, kg: +value });
    st.metrics.weight.sort((a, b) => (a.date < b.date ? -1 : 1));
  } else {
    if (value === '' || value === null) delete st.metrics[kind][date];
    else st.metrics[kind][date] = +value;
  }
  return st;
}

export function addLedger(st, { date, desc, amount, category = 'Personal', kind = 'out' }) {
  const e = { id: uid('e'), date, desc: desc.trim(), amount: Math.round(Math.abs(+amount) * 100) / 100, category, kind };
  st.ledger.push(e);
  st.ledger.sort((a, b) => (a.date < b.date ? 1 : -1));
  return e;
}
export function ledgerTotals(st, from = null, to = null) {
  const rows = st.ledger.filter(e => (!from || e.date >= from) && (!to || e.date <= to));
  const sum = k => rows.filter(e => e.kind === k).reduce((s, e) => s + e.amount, 0);
  const income = sum('in'); const out = sum('out');
  return { income, out, net: Math.round((income - out) * 100) / 100 };
}
export const gbp = n => new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' }).format(n || 0);

// ---- backup / restore ----
export function exportJSON(st) { return JSON.stringify(st, null, 2); }

export function importJSON(text) {
  let d;
  try { d = JSON.parse(text); } catch { throw new Error('Not valid JSON'); }
  if (!d || typeof d !== 'object' || !Array.isArray(d.goals) || !Array.isArray(d.actions) || !Array.isArray(d.milestones))
    throw new Error('Missing goals / milestones / actions');
  const base = emptyState();
  const out = { ...base, ...d };
  out.metrics = { ...base.metrics, ...(d.metrics || {}) };
  out.habits = (out.habits || []).map(h => ({ ...h, group: h.group || 'Other', log: h.log || {} }));
  if (!Array.isArray(out.habitGroupOrder)) out.habitGroupOrder = [...new Set(out.habits.map(h => h.group).filter(g => g !== 'Other'))];
  if (!Array.isArray(out.focus)) out.focus = [];
  for (const a of out.actions) { if (!/^\d{4}-\d{2}-\d{2}$/.test(a.date)) throw new Error('Bad action date: ' + a.date); a.done = !!a.done; }
  for (const m of out.milestones) if (!out.goals.some(g => g.id === m.goalId)) throw new Error('Orphan milestone: ' + m.id);
  return out;
}

export function seedDemo() {
  const st = emptyState();
  const g1 = addGoal(st, { title: 'Build Orbit and ship v1', areaId: 'a-study', why: 'Own my planning system', colour: '#d4af37' });
  const g2 = addGoal(st, { title: 'Train 3x per week all year', areaId: null, why: 'Strength + energy', colour: '#57c0a4' });
  const m1 = addMilestone(st, { goalId: g1.id, title: 'Goal engine live', due: '2027-02-28' });
  const m2 = addMilestone(st, { goalId: g1.id, title: 'Weekly review habit', due: '2027-06-30' });
  const m3 = addMilestone(st, { goalId: g2.id, title: 'Q1 gym block', due: '2027-03-31' });
  const w1 = weeks()[0];
  scheduleAction(st, { milestoneId: m1.id, date: w1.days[0], title: 'Draft goal schema', minutes: 60 });
  scheduleAction(st, { milestoneId: m1.id, date: w1.days[1], title: 'Build weekly view', minutes: 90 });
  scheduleAction(st, { milestoneId: m3.id, date: w1.days[2], title: 'Gym — push', minutes: 60 });
  scheduleAction(st, { milestoneId: m2.id, date: '2027-12-27', title: 'Year in review', minutes: 120 });
  toggleAction(st, st.actions[0].id, true);
  // Generic demo habits only — a real routine is imported privately, never shipped.
  for (const [group, items] of [['Morning', ['Drink 2L water', '10 min stretch', 'Read 20 pages']],
                                ['Evening', ['20 min walk', 'Lights out by 11pm']]]) {
    for (const name of items) addHabit(st, { name, group });
  }
  logMetric(st, 'weight', '2027-01-01', 82.5);
  logMetric(st, 'hydration', '2027-01-01', 1800);
  logMetric(st, 'sleep', '2027-01-01', 7.5);
  addLedger(st, { date: '2027-01-01', desc: 'January budget', amount: 1200, kind: 'in', category: 'Income' });
  addLedger(st, { date: '2027-01-01', desc: 'Gym membership', amount: 32.99, category: 'Health' });
  st.journal.push({ id: uid('j'), date: '2027-01-01', mood: 4, text: 'Year begins. One week at a time.' });
  st.keyDates.push({ id: uid('k'), date: '2027-01-01', label: 'Orbit starts' });
  st.vision.push({ id: uid('v'), area: 'Life', text: 'Calm, strong, ahead of the week.' });
  return st;
}
