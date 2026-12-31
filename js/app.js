// Orbit 2027 — app shell: state, routing, events. No network, no deps.
import * as C from './core.js';
import * as V from './views.js';

const KEY = 'orbit.v1';
const view = document.getElementById('view');
const nav = document.getElementById('nav');
const toastEl = document.getElementById('toast');

let st = load();
let route = 'dash';
let lastRoute = null;
const ctx = { day: initDay(), week: 1, month: 0, addFor: null };
ctx.week = C.weekOf(ctx.day) || 1;
ctx.month = +ctx.day.slice(5, 7) - 1;

function initDay() {
  const t = C.todayISO();
  return t.startsWith(String(C.YEAR)) ? t : '2027-01-01';
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return C.importJSON(raw);
  } catch (e) {
    console.warn('Orbit: could not read saved data, starting fresh.', e);
  }
  const s = C.seedDemo();
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode */ }
  return s;
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(st));
  } catch (e) {
    toast('Storage full or blocked — export a backup now');
  }
}

let toastTimer = null;
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
}

/* ---------------- render ---------------- */
const VIEWS = {
  dash: V.dash, goals: V.goals, today: V.today, week: V.week,
  calendar: V.calendar, tracker: V.tracker, money: V.money,
  journal: V.journal, settings: V.settings
};

function render() {
  const keep = document.activeElement && document.activeElement.id === 'dayjump';
  const changed = route !== lastRoute;
  view.innerHTML = VIEWS[route](st, ctx);
  [...nav.children].forEach(b => b.classList.toggle('on', b.dataset.go === route));
  const sub = document.getElementById('sub');
  if (sub) sub.textContent = `${C.DOW[C.dowIndex(ctx.day)]} ${C.uk(ctx.day)}`;
  const info = document.getElementById('storeinfo');
  if (info) info.textContent = `${(new Blob([JSON.stringify(st)]).size / 1024).toFixed(1)} KB stored locally`;
  if (keep) document.getElementById('dayjump')?.focus();
  if (changed) {
    lastRoute = route;
    view.classList.add('enter');
    setTimeout(() => view.classList.remove('enter'), 750);
  }
  animateProgress(changed);
  tickTimerLabel();
}

// Rings count up on a route change; bars always ease to their new value.
function animateProgress(animateIn) {
  view.querySelectorAll('.ring[data-p]').forEach(el => {
    const target = el.dataset.p;
    if (!animateIn) { el.style.setProperty('--p', target); return; }
    el.style.setProperty('--p', '0');
    requestAnimationFrame(() => requestAnimationFrame(() => el.style.setProperty('--p', target)));
  });
  view.querySelectorAll('.bar i[data-w]').forEach(el => {
    const w = el.dataset.w + '%';
    if (!animateIn) { el.style.width = w; return; }
    el.style.width = '0%';
    requestAnimationFrame(() => requestAnimationFrame(() => { el.style.width = w; }));
  });
}

// Gold sparks from a checkbox when something gets completed.
function burst(x, y) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const layer = document.createElement('div');
  layer.className = 'burst';
  layer.style.left = x + 'px';
  layer.style.top = y + 'px';
  for (let i = 0; i < 10; i++) {
    const s = document.createElement('i');
    const a = (Math.PI * 2 * i) / 10 + Math.random() * 0.4;
    const d = 24 + Math.random() * 26;
    s.style.setProperty('--dx', `${Math.cos(a) * d}px`);
    s.style.setProperty('--dy', `${Math.sin(a) * d}px`);
    s.style.animationDelay = `${Math.random() * 60}ms`;
    layer.appendChild(s);
  }
  document.body.appendChild(layer);
  setTimeout(() => layer.remove(), 780);
}

function flashRow(actionId) {
  const btn = view.querySelector(`[data-act="toggle"][data-id="${actionId}"]`);
  const row = btn && btn.closest('.act');
  if (!row) return;
  row.classList.add('flash');
  setTimeout(() => row.classList.remove('flash'), 750);
}

function go(name) { route = name; ctx.addFor = null; render(); window.scrollTo({ top: 0, behavior: 'instant' }); }

/* ---------------- events ---------------- */
nav.addEventListener('click', e => {
  const b = e.target.closest('button[data-go]');
  if (b) go(b.dataset.go);
});

document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;
  if (el.tagName === 'INPUT' || el.tagName === 'SELECT') return;

  if (act === 'toggle') {
    const target = st.actions.find(x => x.id === el.dataset.id);
    const wasDone = !!(target && target.done);
    const box = el.getBoundingClientRect();
    C.toggleAction(st, el.dataset.id);
    save(); render();
    if (!wasDone) {
      burst(box.left + box.width / 2, box.top + box.height / 2);
      flashRow(el.dataset.id);
    }
  } else if (act === 'delAction') {
    C.removeAction(st, el.dataset.id); save(); render(); toast('Action removed');
  } else if (act === 'delGoal') {
    if (confirm('Delete this goal with its milestones and actions?')) {
      C.removeGoal(st, el.dataset.id); save(); render(); toast('Goal deleted');
    }
  } else if (act === 'delMilestone') {
    st.actions = st.actions.filter(a => a.milestoneId !== el.dataset.id);
    st.milestones = st.milestones.filter(m => m.id !== el.dataset.id);
    save(); render(); toast('Milestone deleted');
  } else if (act === 'delLedger') {
    st.ledger = st.ledger.filter(x => x.id !== el.dataset.id); save(); render();
  } else if (act === 'delJournal') {
    st.journal = st.journal.filter(x => x.id !== el.dataset.id); save(); render();
  } else if (act === 'delHabit') {
    st.habits = st.habits.filter(x => x.id !== el.dataset.id); save(); render();
  } else if (act === 'delKeyDate') {
    st.keyDates = st.keyDates.filter(x => x.id !== el.dataset.id); save(); render();
  } else if (act === 'delVision') {
    st.vision = st.vision.filter(x => x.id !== el.dataset.id); save(); render();
  } else if (act === 'habit') {
    const date = el.dataset.date || ctx.day;
    const h = st.habits.find(x => x.id === el.dataset.id);
    const wasOn = !!(h && h.log[date]);
    const box = el.getBoundingClientRect();
    C.toggleHabit(st, el.dataset.id, date); save(); render();
    if (!wasOn) burst(box.left + box.width / 2, box.top + box.height / 2);
  } else if (act === 'addFor') {
    ctx.addFor = ctx.addFor === el.dataset.date ? null : el.dataset.date; render();
    document.getElementById('wk-quick')?.focus();
  } else if (act === 'water') {
    const cur = st.metrics.hydration[ctx.day] || 0;
    C.logMetric(st, 'hydration', ctx.day, Math.max(0, cur + (+el.dataset.delta)));
    save(); render();
  } else if (act === 'weekStep') {
    ctx.week = Math.min(53, Math.max(1, ctx.week + (+el.dataset.delta))); render();
  } else if (act === 'dayStep') {
    const t = C.fromISO(ctx.day) + (+el.dataset.delta) * C.DAY;
    const d = C.iso(t);
    ctx.day = d;
    if (d.startsWith('2027')) { ctx.week = C.weekOf(d) || 1; ctx.month = +d.slice(5, 7) - 1; }
    render();
  } else if (act === 'monthStep') {
    ctx.month = (ctx.month + (+el.dataset.delta) + 12) % 12; render();
  } else if (act === 'pickDay') {
    ctx.day = el.dataset.date;
    ctx.week = C.weekOf(ctx.day) || 1;
    ctx.month = +ctx.day.slice(5, 7) - 1;
    go('today');
  } else if (act === 'gotoWeek') {
    ctx.week = +el.dataset.week; go('week');
  } else if (act === 'timer') {
    timerAction(el.dataset.mode);
  } else if (act === 'export') {
    exportBackup();
  } else if (act === 'seed') {
    if (confirm('Replace current data with demo data?')) { st = C.seedDemo(); save(); render(); toast('Demo data loaded'); }
  } else if (act === 'reset') {
    if (confirm('Erase all Orbit data in this browser? Export a backup first if unsure.')) {
      st = C.emptyState(); save(); render(); toast('Everything erased');
    }
  }
});

document.addEventListener('change', e => {
  const el = e.target;
  if (el.dataset.act === 'dayJump' && /^\d{4}-\d{2}-\d{2}$/.test(el.value)) {
    ctx.day = el.value;
    ctx.week = C.weekOf(ctx.day) || 1;
    ctx.month = +ctx.day.slice(5, 7) - 1;
    render();
  }
  if (el.dataset.act === 'import') {
    const f = el.files && el.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        st = C.importJSON(String(r.result));
        save(); render(); toast('Backup restored');
      } catch (err) {
        toast('Restore failed: ' + err.message);
      }
    };
    r.readAsText(f);
  }
});

document.addEventListener('submit', e => {
  const f = e.target.closest('form[data-form]');
  if (!f) return;
  e.preventDefault();
  const d = Object.fromEntries(new FormData(f).entries());
  const kind = f.dataset.form;

  if (kind === 'addGoal') {
    if (!d.title.trim()) return;
    C.addGoal(st, { title: d.title, areaId: d.areaId || null, why: d.why || '', colour: d.colour || '#d4af37' });
    save(); render(); toast('Goal added');
  } else if (kind === 'addMilestone') {
    if (!d.title.trim()) return;
    C.addMilestone(st, { goalId: f.dataset.goal, title: d.title, due: d.due || null });
    save(); render(); toast('Milestone added');
  } else if (kind === 'addAction') {
    if (!d.title.trim() || !d.milestoneId) { toast('Add a goal and milestone first'); return; }
    C.scheduleAction(st, { milestoneId: d.milestoneId, date: f.dataset.date, title: d.title, minutes: +d.minutes || 30 });
    ctx.addFor = null;
    save(); render(); toast('Scheduled ' + C.uk(f.dataset.date));
  } else if (kind === 'weekJump') {
    ctx.week = Math.min(53, Math.max(1, +d.week || 1)); render();
  } else if (kind === 'addHabit') {
    if (!d.name.trim()) return;
    C.addHabit(st, { name: d.name, group: d.group || 'Other' }); save(); render(); toast('Habit added');
  } else if (kind === 'importRoutine') {
    try {
      const added = C.importRoutine(st, d.json);
      save(); render();
      toast(added ? `${added} routine items imported` : 'Those items are already in your routine');
    } catch (err) {
      toast('Import failed: ' + err.message);
    }
  } else if (kind === 'metrics') {
    if (d.weight !== '' && d.weight !== undefined) C.logMetric(st, 'weight', ctx.day, d.weight);
    if (!d.onlyWeight) {
      if (d.sleep !== '') C.logMetric(st, 'sleep', ctx.day, d.sleep);
      if (d.nutrition !== '') C.logMetric(st, 'nutrition', ctx.day, d.nutrition);
    }
    save(); render(); toast('Saved');
  } else if (kind === 'addLedger') {
    C.addLedger(st, { date: d.date, desc: d.desc, amount: d.amount, category: d.category || 'Personal', kind: d.kind });
    save(); render(); toast('Entry added');
  } else if (kind === 'addJournal') {
    const date = d.date || f.dataset.date || ctx.day;
    if (!d.text.trim()) return;
    st.journal = st.journal.filter(j => j.date !== date);
    st.journal.push({ id: C.uid('j'), date, mood: +d.mood || 3, text: d.text.trim() });
    save(); render(); toast('Entry saved');
  } else if (kind === 'addKeyDate') {
    st.keyDates.push({ id: C.uid('k'), date: d.date, label: d.label.trim() });
    save(); render(); toast('Key date added');
  } else if (kind === 'addVision') {
    st.vision.push({ id: C.uid('v'), area: d.area || 'Life', text: d.text.trim() });
    save(); render();
  } else if (kind === 'addArea') {
    st.areas.push({ id: C.uid('a'), name: d.name.trim(), colour: '#d9c07a' });
    save(); render();
  }
});

/* ---------------- focus timer ---------------- */
const timer = { secs: 0, id: null };
const pad = n => String(n).padStart(2, '0');
const label = () => `${pad(Math.floor(timer.secs / 60))}:${pad(timer.secs % 60)}`;

function tickTimerLabel() {
  const el = document.getElementById('timertext');
  if (el) {
    el.textContent = label();
    el.classList.toggle('run', !!timer.id);
  }
}

function timerAction(mode) {
  if (mode === 'start') {
    if (!timer.id) timer.id = setInterval(() => { timer.secs++; tickTimerLabel(); }, 1000);
    tickTimerLabel();
  } else if (mode === 'pause') {
    clearInterval(timer.id); timer.id = null;
    tickTimerLabel();
  } else if (mode === 'reset') {
    clearInterval(timer.id); timer.id = null;
    if (timer.secs >= 60) {
      st.focus.push({ id: C.uid('f'), date: ctx.day, minutes: Math.round(timer.secs / 60) });
      save();
      toast(`Logged ${Math.round(timer.secs / 60)} focus minutes`);
    }
    timer.secs = 0;
    render();
  }
}

/* ---------------- backup ---------------- */
function exportBackup() {
  const blob = new Blob([C.exportJSON(st)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `orbit-2027-backup-${C.todayISO()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast('Backup downloaded');
}

/* ---------------- boot ---------------- */
render();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
