// Small shared render helpers.
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const clamp = n => Math.max(0, Math.min(100, Math.round(n || 0)));

// Rings and bars render at zero and are animated up to their value by animate() in app.js.
export const ring = (pct, colour = 'var(--gold)', cls = '') =>
  `<div class="ring ${cls}" style="--p:0;--c:${colour}" data-p="${clamp(pct)}"><b>${clamp(pct)}%</b></div>`;

export const bar = pct =>
  `<div class="bar"><i style="width:0" data-w="${clamp(pct)}"></i></div>`;

export const areaName = (st, id) => (st.areas.find(a => a.id === id) || {}).name || '';

export const areaColour = (st, id) => (st.areas.find(a => a.id === id) || {}).colour || 'var(--gold)';

export function milestoneOptions(st, selected = '') {
  const opts = st.milestones.map(m => {
    const g = st.goals.find(x => x.id === m.goalId) || {};
    return `<option value="${m.id}"${m.id === selected ? ' selected' : ''}>${esc(g.title || '—')} › ${esc(m.title)}</option>`;
  });
  return opts.length ? opts.join('') : '<option value="">— add a milestone first —</option>';
}

export function actionRow(st, a, opts = {}) {
  const d = opts.decorated ? a : null;
  const goalTitle = d ? d.goalTitle : (st.goals.find(g => g.id === (st.milestones.find(m => m.id === a.milestoneId) || {}).goalId) || {}).title || '';
  return `<div class="act ${a.done ? 'done' : ''}">
    <button class="cb ${a.done ? 'on' : ''}" data-act="toggle" data-id="${a.id}" aria-label="Toggle">✓</button>
    <span class="t">${esc(a.title || 'Untitled')}</span>
    <span class="tag">${esc(goalTitle)}</span>
    <span class="tiny nowrap">${a.minutes || 0}m</span>
    <button class="cb" data-act="delAction" data-id="${a.id}" aria-label="Delete" style="border-color:rgba(224,112,138,.4);color:#f2a7ba">×</button>
  </div>`;
}

// Habit chip: toggles a single habit on a given date.
export function habitChip(h, date, streak) {
  const on = !!h.log[date];
  return `<button class="chip ${on ? 'on' : ''}" data-act="habit" data-id="${h.id}" data-date="${date}">
    <span class="tick">${on ? '✓' : ''}</span><span>${esc(h.name)}</span>${streak ? `<em>${streak}d</em>` : ''}
  </button>`;
}

export function emptyNote(text) {
  return `<p class="muted small" style="margin:8px 0 0">${esc(text)}</p>`;
}
