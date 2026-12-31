import * as C from './core.js';
import { esc, ring, bar, areaName, milestoneOptions, actionRow, emptyNote, habitChip } from './ui.js';

const T = () => C.todayISO();
const inYear = d => d && d.startsWith(String(C.YEAR));

function pageHead(title, sub, right = '') {
  return `<div class="pagehead"><div><h1>${esc(title)}</h1><div class="sub">${esc(sub)}</div></div><div class="row">${right}</div></div>`;
}

function quickForm(st, date, id = '', selected = '') {
  return `<form class="row" data-form="addAction" data-date="${date}" style="margin-top:8px">
    <input name="title" placeholder="Daily action…" required style="flex:1 1 130px" id="${id}">
    <select name="milestoneId" style="flex:1 1 130px">${milestoneOptions(st, selected)}</select>
    <input name="minutes" type="number" value="30" min="5" step="5" style="width:74px" aria-label="Minutes">
    <button class="btn" type="submit">Add</button>
  </form>`;
}

function weekPicker(ctx) {
  const w = C.weeks().find(x => x.week === ctx.week) || C.weeks()[0];
  return `<div class="weekbar">
    <button class="btn ghost" data-act="weekStep" data-delta="-1">‹</button>
    <span class="pill">Week <b class="goldtext">&nbsp;${w.week}&nbsp;</b> of 53</span>
    <span class="pill">${C.uk(w.start)} – ${C.uk(w.end)}${w.full ? '' : ` · ${w.days.length} days`}</span>
    <button class="btn ghost" data-act="weekStep" data-delta="1">›</button>
    <form data-form="weekJump" class="row" style="gap:6px;margin:0">
      <input name="week" type="number" min="1" max="53" value="${w.week}" style="width:74px" aria-label="Jump to week">
      <button class="btn ghost" type="submit">Go</button>
    </form>
  </div>`;
}

/* ---------------- dashboard ---------------- */
export function dash(st, ctx) {
  const wk = C.weekOf(ctx.day) || 1;
  const ws = C.weekStats(st, wk);
  const dayActs = C.dayActions(st, ctx.day);
  const doneDay = dayActs.filter(a => a.done).length;
  const m = ctx.day.slice(0, 7);
  const monthTot = C.ledgerTotals(st, m + '-01', m + '-31');
  const water = st.metrics.hydration[ctx.day] || 0;
  const sleep = st.metrics.sleep[ctx.day] || '';
  const weight = (st.metrics.weight.filter(w => w.date <= ctx.day).pop() || {}).kg || '';
  const habits = st.habits.filter(h => h.log[ctx.day]).length;
  const rp = C.routineProgress(st, ctx.day);

  return pageHead(`Orbit ${C.YEAR}`, `${C.DOW[C.dowIndex(ctx.day)]} ${C.uk(ctx.day)} · week ${wk} of 53`,
      `<button class="btn ghost" data-act="go" data-view="today">Open today</button>`)
  + `<div class="grid g4">
    <div class="card gold"><div class="tiny">This week</div>
      <div class="row" style="align-items:center;gap:12px;margin-top:8px">${ring(ws.pct)}
        <div class="kpi"><b>${ws.done}/${ws.total}</b><span class="muted small">actions done</span></div></div>
      ${bar(ws.pct)}
      <p class="muted small" style="margin:8px 0 0">${C.uk(ws.start)} – ${C.uk(ws.end)} · ${Math.round(ws.minutes / 60 * 10) / 10}h logged</p>
      <button class="btn ghost" style="margin-top:10px" data-act="go" data-view="week">Weekly view</button>
    </div>
    <div class="card"><div class="tiny">Today</div>
      <div class="row" style="align-items:center;gap:12px;margin-top:8px">${ring(dayActs.length ? doneDay / dayActs.length * 100 : 0)}
        <div class="kpi"><b>${doneDay}/${dayActs.length}</b><span class="muted small">check-offs</span></div></div>
      ${bar(dayActs.length ? doneDay / dayActs.length * 100 : 0)}
      <p class="muted small" style="margin:8px 0 0">${habits}/${st.habits.length} habits · ${water} ml water</p>
    </div>
    <div class="card"><div class="tiny">Health</div>
      <div class="kpi" style="margin-top:8px"><b>${sleep || '—'}<span class="small muted"> h sleep</span></b>
      <span class="muted small">Weight ${weight ? weight + ' kg' : '—'} · Water ${water} ml</span></div>
      <div class="water">${Array.from({ length: 8 }, (_, i) => `<span class="gl ${water >= (i + 1) * 250 ? 'on' : ''}"></span>`).join('')}</div>
      <div class="row" style="margin-top:10px"><button class="btn ghost" data-act="water" data-delta="250">+250 ml</button>
      <button class="btn ghost" data-act="water" data-delta="-250">−</button></div>
    </div>
    <div class="card"><div class="tiny">Money · ${C.MONTHS[+ctx.day.slice(5, 7) - 1]}</div>
      <div class="kpi" style="margin-top:8px"><b class="${monthTot.net >= 0 ? 'pos' : 'neg'}">${C.gbp(monthTot.net)}</b>
      <span class="muted small">in ${C.gbp(monthTot.income)} · out ${C.gbp(monthTot.out)}</span></div>
      <button class="btn ghost" style="margin-top:10px" data-act="go" data-view="money">Ledger</button>
    </div>
  </div>

  <div class="grid g2" style="margin-top:14px">
    <div class="card"><h2>Today's actions</h2>
      ${dayActs.length ? dayActs.map(a => actionRow(st, a)).join('') : emptyNote('No actions scheduled today.')}
      ${quickForm(st, ctx.day, 'dash-quick')}
    </div>
    <div class="card"><h2>Goal orbits</h2>
      ${st.goals.length ? st.goals.map(g => {
        const p = C.goalProgress(st, g.id);
        const ms = st.milestones.filter(x => x.goalId === g.id);
        return `<div class="goal" style="margin-bottom:12px">${ring(p.pct, g.colour)}
          <div class="body"><h3>${esc(g.title)}</h3>
          <div class="muted small">${p.done}/${p.total} actions · ${ms.length} milestones${g.areaId ? ' · ' + esc(areaName(st, g.areaId)) : ''}</div>
          <div style="margin-top:6px">${bar(p.pct)}</div></div></div>`;
      }).join('') : emptyNote('No goals yet — add one on the Goals tab.')}
    </div>
  </div>

  <div class="grid g2" style="margin-top:14px">
    <div class="card"><h2>Daily routine</h2>
      <div class="row" style="align-items:center;gap:12px;margin-bottom:8px">
        ${ring(rp.pct, 'var(--gold)', 'sm')}
        <div class="kpi"><b>${rp.done}/${rp.total}</b><span class="muted small">done today</span></div>
      </div>
      <div class="hgroups">${C.habitGroups(st).map(g => `<div class="hgroup">
        <div class="tiny">${esc(g)}</div>
        <div class="chips">${st.habits.filter(h => (h.group || 'Other') === g).map(h => habitChip(h, ctx.day, 0)).join('')}</div>
      </div>`).join('') || '<span class="muted small">No habits yet.</span>'}</div>
    </div>
    <div class="card gold"><h2>Focus timer</h2>
      <div class="row" style="justify-content:space-between;align-items:center">
        <div class="timer" id="timertext">25:00</div>
        <div class="row">
          <button class="btn" data-act="timer" data-mode="start">Start</button>
          <button class="btn ghost" data-act="timer" data-mode="pause">Pause</button>
          <button class="btn ghost" data-act="timer" data-mode="reset">Reset</button>
        </div>
      </div>
      <p class="muted small" style="margin:8px 0 0">Sessions today: ${st.focus.filter(f => f.date === ctx.day).length} · logged locally only.</p>
    </div>
  </div>`;
}

/* ---------------- goals ---------------- */
export function goals(st, ctx) {
  const areaOpts = st.areas.map(a => `<option value="${a.id}">${esc(a.name)}</option>`).join('');
  const upcoming = st.actions.filter(a => !a.done).sort((a, b) => (a.date < b.date ? -1 : 1)).slice(0, 6);

  return pageHead('Goals', `${st.goals.length} goals · ${st.milestones.length} milestones · ${st.actions.length} scheduled actions`)
  + `<div class="card gold" style="margin-bottom:14px"><h2>New 2027 goal</h2>
      <form data-form="addGoal" class="grid g4" style="gap:10px">
        <label class="fld"><span>Goal</span><input name="title" placeholder="e.g. Run a half marathon" required></label>
        <label class="fld"><span>Life area</span><select name="areaId">${areaOpts}</select></label>
        <label class="fld"><span>Colour</span><select name="colour">
          <option value="#d4af37">Gold</option><option value="#57c0a4">Green</option>
          <option value="#5b8def">Blue</option><option value="#c47ce0">Purple</option></select></label>
        <label class="fld"><span>Why</span><input name="why" placeholder="Optional"></label>
        <div class="row" style="grid-column:1/-1"><button class="btn" type="submit">Add goal</button></div>
      </form></div>

  ${st.goals.map(g => {
    const p = C.goalProgress(st, g.id);
    const ms = st.milestones.filter(m => m.goalId === g.id);
    return `<div class="card" style="margin-bottom:14px">
      <div class="goal">
        ${ring(p.pct, g.colour)}
        <div class="body">
          <div class="row" style="justify-content:space-between">
            <h2 style="margin:0">${esc(g.title)}</h2>
            <button class="btn danger" data-act="delGoal" data-id="${g.id}">Delete</button>
          </div>
          <div class="muted small">${esc(g.why || '')}${g.areaId ? ' · ' + esc(areaName(st, g.areaId)) : ''} · ${p.done}/${p.total} actions · ${Math.round(p.minutes / 6) / 10}h</div>
          <div style="margin-top:8px">${bar(p.pct)}</div>
        </div>
      </div>
      <ul class="mstones">${ms.map(m => {
        const mp = C.milestoneProgress(st, m.id);
        const acts = st.actions.filter(a => a.milestoneId === m.id).sort((a, b) => (a.date < b.date ? -1 : 1));
        return `<li>
          <div class="mh"><div><b>${esc(m.title)}</b>
            <span class="muted small">${m.due ? ' · due ' + C.uk(m.due) : ''}</span></div>
            <div class="row"><span class="pill">${mp.done}/${mp.total}</span>
            <button class="cb" data-act="delMilestone" data-id="${m.id}" style="border-color:rgba(224,112,138,.4);color:#f2a7ba">×</button></div></div>
          <div style="margin:6px 0">${bar(mp.pct)}</div>
          <ul class="acts">${acts.map(a => `<li>${actionRow(st, a)}<span class="tiny" style="padding-left:34px">${C.DOW[C.dowIndex(a.date)]} ${C.uk(a.date)}</span></li>`).join('')}
          </ul>
          ${quickForm(st, ctx.day, '', m.id)}
        </li>`;
      }).join('') || '<li class="muted small">No milestones yet.</li>'}</ul>
      <form data-form="addMilestone" data-goal="${g.id}" class="row" style="margin-top:10px">
        <input name="title" placeholder="New milestone…" required style="flex:1 1 160px">
        <input name="due" type="date" min="2027-01-01" max="2027-12-31" style="width:150px" aria-label="Due date">
        <button class="btn ghost" type="submit">Add milestone</button>
      </form>
    </div>`;
  }).join('') || emptyNote('No goals yet.')}

  <div class="card" style="margin-top:6px"><h2>Next actions</h2>
    ${upcoming.length ? upcoming.map(a => `<div class="row" style="justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--line)">
      <span>${esc(a.title || 'Untitled')} <span class="muted small">· ${esc((st.goals.find(g => g.id === (st.milestones.find(m => m.id === a.milestoneId) || {}).goalId) || {}).title || '')}</span></span>
      <span class="pill nowrap">${C.uk(a.date)}</span></div>`).join('') : emptyNote('Nothing scheduled.')}
  </div>`;
}

/* ---------------- today ---------------- */
export function today(st, ctx) {
  const d = ctx.day;
  const acts = C.dayActions(st, d);
  const wk = C.weekOf(d) || 1;
  const water = st.metrics.hydration[d] || 0;
  const sleep = st.metrics.sleep[d] ?? '';
  const kcal = st.metrics.nutrition[d] ?? '';
  const weight = (st.metrics.weight.filter(w => w.date === d)[0] || {}).kg ?? '';
  const note = st.journal.filter(j => j.date === d)[0];
  const kd = st.keyDates.filter(k => k.date === d);

  return pageHead(C.DOW[C.dowIndex(d)] + ' ' + C.uk(d), `Week ${wk} of 53${inYear(d) ? '' : ' · outside 2027'}`,
    `<button class="btn ghost" data-act="dayStep" data-delta="-1">‹ Prev</button>
     <input type="date" id="dayjump" value="${d}" min="2027-01-01" max="2027-12-31" data-act="dayJump" style="width:150px">
     <button class="btn ghost" data-act="dayStep" data-delta="1">Next ›</button>`)
  + `<div class="grid g2">
    <div class="card"><h2>Actions</h2>
      ${acts.length ? acts.map(a => actionRow(st, a)).join('') : emptyNote('Nothing scheduled.')}
      ${quickForm(st, d, 'today-quick')}
      ${kd.length ? `<div class="hr"></div><div class="tiny">Key date</div>` + kd.map(k => `<div class="pill" style="margin-top:6px">★ ${esc(k.label)}</div>`).join('') : ''}
    </div>
    <div class="card"><h2>Body</h2>
      <div class="tiny">Water</div>
      <div class="water">${Array.from({ length: 8 }, (_, i) => `<span class="gl ${water >= (i + 1) * 250 ? 'on' : ''}"></span>`).join('')}</div>
      <div class="row" style="margin-top:8px"><button class="btn ghost" data-act="water" data-delta="250">+250 ml</button>
        <button class="btn ghost" data-act="water" data-delta="-250">−250 ml</button>
        <span class="pill">${water} ml</span></div>
      <div class="hr"></div>
      <form data-form="metrics" class="grid g3" style="gap:10px">
        <label class="fld"><span>Sleep (h)</span><input name="sleep" type="number" step="0.25" min="0" max="16" value="${sleep}" placeholder="7.5"></label>
        <label class="fld"><span>Weight (kg)</span><input name="weight" type="number" step="0.1" min="0" value="${weight}" placeholder="82.4"></label>
        <label class="fld"><span>Nutrition (kcal)</span><input name="nutrition" type="number" step="10" min="0" value="${kcal}" placeholder="2100"></label>
        <div class="row" style="grid-column:1/-1"><button class="btn" type="submit">Save</button></div>
      </form>
      <div class="hr"></div>
      <div class="tiny">Daily routine · ${C.routineProgress(st, d).done}/${st.habits.length}</div>
      <div class="hgroups" style="margin-top:6px">${C.habitGroups(st).map(g => `<div class="hgroup">
        <div class="tiny">${esc(g)}</div>
        <div class="chips">${st.habits.filter(h => (h.group || 'Other') === g).map(h => habitChip(h, d, C.habitStreak(h, d))).join('')}</div>
      </div>`).join('') || '<span class="muted small">None yet — add on Tracker.</span>'}</div>
    </div>
  </div>
  <div class="card" style="margin-top:14px"><h2>Journal · ${C.uk(d)}</h2>
    <form data-form="addJournal" data-date="${d}">
      <textarea name="text" rows="3" placeholder="What happened, what matters, what's next…">${esc(note ? note.text : '')}</textarea>
      <div class="row" style="margin-top:8px">
        <select name="mood" style="width:130px">${[1, 2, 3, 4, 5].map(n => `<option value="${n}"${note && note.mood === n ? ' selected' : ''}>${'★'.repeat(n)}</option>`).join('')}</select>
        <button class="btn" type="submit">Save entry</button>
        ${note ? `<button class="btn danger" type="button" data-act="delJournal" data-id="${note.id}">Delete</button>` : ''}
      </div>
    </form>
  </div>`;
}

/* ---------------- week ---------------- */
export function week(st, ctx) {
  const v = C.weekView(st, ctx.week) || C.weekView(st, 1);
  return pageHead('My Week', `${C.uk(v.start)} – ${C.uk(v.end)} · ${v.stats.done}/${v.stats.total} done · ${v.stats.pct}%`)
  + weekPicker(ctx)
  + `<div class="wgrid" style="--cols:${v.days.length}">${v.days.map(day => {
    const isToday = day.date === ctx.day;
    return `<div class="day ${isToday ? 'today' : ''}">
      <div class="dh"><b>${day.dow}</b><span>${C.ukShort(day.date)}</span></div>
      ${day.actions.length ? day.actions.map(a => actionRow(st, a, { decorated: true })).join('') : '<div class="empty">Free</div>'}
      ${ctx.addFor === day.date ? quickForm(st, day.date, 'wk-quick')
        : `<button class="btn ghost" style="width:100%;margin-top:8px;font-size:12px;padding:6px" data-act="addFor" data-date="${day.date}">+ action</button>`}
    </div>`;
  }).join('')}</div>
  <div class="card" style="margin-top:14px"><h2>Weekly goals</h2>
    ${v.goals.length ? v.goals.map(g => `<div style="margin-bottom:10px">
      <div class="row" style="justify-content:space-between"><span>${esc(g.title)}</span>
      <span class="muted small">${g.done}/${g.total} actions</span></div>${bar(g.pct)}</div>`).join('') : emptyNote('No goals yet.')}
  </div>`;
}

/* ---------------- calendar ---------------- */
export function calendar(st, ctx) {
  const y = C.YEAR, mo = ctx.month;
  const first = Date.UTC(y, mo, 1);
  const daysInMonth = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();
  const lead = (new Date(first).getUTCDay() + 6) % 7;
  const cells = [];
  for (let i = 0; i < lead; i++) cells.push('<div class="cell blank"></div>');
  for (let d = 1; d <= daysInMonth; d++) {
    const ds = `${y}-${String(mo + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const acts = C.dayActions(st, ds);
    const kd = st.keyDates.filter(k => k.date === ds);
    cells.push(`<div class="cell ${ds === ctx.day ? 'today' : ''}" data-act="pickDay" data-date="${ds}">
      <span class="n">${d}</span>
      <span class="dots">${acts.slice(0, 5).map(a => `<i class="dot ${a.done ? 'alt' : ''}"></i>`).join('')}${kd.map(() => '<i class="dot kd"></i>').join('')}</span>
    </div>`);
  }
  const monthActs = st.actions.filter(a => a.date.startsWith(`${y}-${String(mo + 1).padStart(2, '0')}`));
  const monthKD = st.keyDates.filter(k => k.date.startsWith(`${y}-${String(mo + 1).padStart(2, '0')}`));

  return pageHead('Calendar', `${C.MONTHS[mo]} ${y} · ${monthActs.length} actions · ${monthKD.length} key dates`,
    `<button class="btn ghost" data-act="monthStep" data-delta="-1">‹</button>
     <span class="pill">${C.MONTHS[mo]}</span>
     <button class="btn ghost" data-act="monthStep" data-delta="1">›</button>`)
  + `<div class="card"><div class="calhead">${C.DOW.map(d => `<div>${d}</div>`).join('')}</div>
     <div class="calgrid">${cells.join('')}</div></div>
  <div class="grid g2" style="margin-top:14px">
    <div class="card"><h2>Key dates</h2>
      ${st.keyDates.length ? st.keyDates.slice().sort((a, b) => (a.date < b.date ? -1 : 1)).map(k => `<div class="row" style="justify-content:space-between;padding:5px 0;border-bottom:1px solid var(--line)">
        <span>★ ${esc(k.label)}</span><span class="row"><span class="pill">${C.uk(k.date)}</span>
        <button class="cb" data-act="delKeyDate" data-id="${k.id}" style="border-color:rgba(224,112,138,.4);color:#f2a7ba">×</button></span></div>`).join('') : emptyNote('No key dates yet.')}
      <form data-form="addKeyDate" class="row" style="margin-top:10px">
        <input name="label" placeholder="Key date…" required style="flex:1 1 150px">
        <input name="date" type="date" min="2027-01-01" max="2027-12-31" required style="width:150px">
        <button class="btn" type="submit">Add</button>
      </form>
    </div>
    <div class="card"><h2>Week map</h2>
      <div class="chips">${C.weeks().filter(w => `${C.YEAR}-${String(mo + 1).padStart(2, '0')}` >= w.start.slice(0, 7) && `${C.YEAR}-${String(mo + 1).padStart(2, '0')}` <= w.end.slice(0, 7)).map(w => {
        const s = C.weekStats(st, w.week);
        return `<button data-act="gotoWeek" data-week="${w.week}" class="${s.pct === 100 && s.total ? 'on' : ''}">W${w.week} · ${s.done}/${s.total}</button>`;
      }).join('')}</div>
    </div>
  </div>`;
}

/* ---------------- tracker ---------------- */
export function tracker(st, ctx) {
  const last14 = Array.from({ length: 14 }, (_, i) => C.iso(C.fromISO(ctx.day) - (13 - i) * C.DAY));
  const weights = st.metrics.weight.slice(-30);
  let spark = '';
  if (weights.length > 1) {
    const vals = weights.map(w => w.kg);
    const lo = Math.min(...vals), hi = Math.max(...vals);
    const span = hi - lo || 1;
    const pts = weights.map((w, i) => `${(i / (weights.length - 1)) * 100},${28 - ((w.kg - lo) / span) * 24}`).join(' ');
    spark = `<svg viewBox="0 0 100 30" preserveAspectRatio="none" style="width:100%;height:70px">
      <polyline points="${pts}" fill="none" stroke="var(--gold)" stroke-width="1.4" vector-effect="non-scaling-stroke"/></svg>`;
  }
  const sleepAvg = (() => {
    const v = Object.entries(st.metrics.sleep).filter(([d]) => d >= last14[0]).map(([, x]) => x);
    return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length * 10) / 10 : 0;
  })();
  const waterAvg = (() => {
    const v = Object.entries(st.metrics.hydration).filter(([d]) => d >= last14[0]).map(([, x]) => x);
    return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : 0;
  })();

  return pageHead('Tracker', `Habits, gym, hydration, sleep and nutrition · last 14 days`)
  + `<div class="grid g3">
    <div class="card"><div class="tiny">Sleep avg (14d)</div><div class="kpi"><b>${sleepAvg || '—'}<span class="small muted"> h</span></b></div></div>
    <div class="card"><div class="tiny">Water avg (14d)</div><div class="kpi"><b>${waterAvg || '—'}<span class="small muted"> ml</span></b></div></div>
    <div class="card"><div class="tiny">Weight (last)</div><div class="kpi"><b>${weights.length ? weights[weights.length - 1].kg : '—'}<span class="small muted"> kg</span></b></div></div>
  </div>

  <div class="card" style="margin-top:14px"><h2>Daily routine · ${C.routineProgress(st, ctx.day).done}/${st.habits.length} today</h2>
    ${C.habitGroups(st).map(g => `<div class="hgroup" style="margin-bottom:10px">
      <div class="tiny">${esc(g)}</div>
      <div class="scrollx"><table>
        <tr><th>Habit</th>${last14.map(d => `<th class="num">${d.slice(8)}</th>`).join('')}<th class="num">Streak</th><th></th></tr>
        ${st.habits.filter(h => (h.group || 'Other') === g).map(h => `<tr><td>${esc(h.name)}</td>${last14.map(d => `<td class="num"><button class="cb ${h.log[d] ? 'on' : ''}" data-act="habit" data-id="${h.id}" data-date="${d}">✓</button></td>`).join('')}
          <td class="num">${C.habitStreak(h, ctx.day)}</td>
          <td class="num"><button class="cb" data-act="delHabit" data-id="${h.id}" style="border-color:rgba(224,112,138,.4);color:#f2a7ba">×</button></td></tr>`).join('')}
      </table></div>
    </div>`).join('') || '<p class="muted small">No habits yet.</p>'}
    <form data-form="addHabit" class="row" style="margin-top:10px">
      <input name="name" placeholder="Add a habit…" required style="flex:1 1 200px">
      <select name="group" style="width:190px">${C.habitGroups(st).map(g => `<option>${esc(g)}</option>`).join('')}</select>
      <button class="btn" type="submit">Add habit</button>
    </form>
    <details style="margin-top:10px">
      <summary class="btn ghost" style="display:inline-block">Import my routine (stays on this device)</summary>
      <form data-form="importRoutine" style="margin-top:10px">
        <textarea name="json" rows="6" placeholder='{ "groups": [ { "group": "Morning", "items": ["Drink 2L water", "Read 20 pages"] } ] }'></textarea>
        <div class="row" style="margin-top:8px">
          <button class="btn" type="submit">Import routine</button>
          <span class="muted small">adds missing items only — never deletes or edits your habits</span>
        </div>
      </form>
    </details>
  </div>

  <div class="grid g2" style="margin-top:14px">
    <div class="card"><h2>Gym / weight</h2>
      ${spark || emptyNote('Log weight on the Today tab to see the trend.')}
      <form data-form="metrics" class="row" style="margin-top:8px">
        <input type="hidden" name="onlyWeight" value="1">
        <input name="weight" type="number" step="0.1" placeholder="kg today" style="width:120px">
        <button class="btn ghost" type="submit">Log</button>
        <span class="muted small">${weights.length ? weights.length + ' entries' : ''}</span>
      </form>
    </div>
    <div class="card"><h2>Hydration · last 14</h2>
      <div class="chips">${last14.map(d => `<span class="pill">${d.slice(8)}/${d.slice(5, 7)} · ${st.metrics.hydration[d] || 0}ml</span>`).join('')}</div>
    </div>
  </div>

  <div class="card" style="margin-top:14px"><h2>Nutrition · kcal by day</h2>
    <div class="chips">${last14.map(d => `<span class="pill">${d.slice(8)}/${d.slice(5, 7)} · ${st.metrics.nutrition[d] || 0}</span>`).join('')}</div>
  </div>`;
}

/* ---------------- money ---------------- */
export function money(st, ctx) {
  const m = ctx.day.slice(0, 7);
  const monthTot = C.ledgerTotals(st, m + '-01', m + '-31');
  const yearTot = C.ledgerTotals(st, '2027-01-01', '2027-12-31');
  const rows = st.ledger.slice().sort((a, b) => (a.date < b.date ? 1 : -1));
  return pageHead('Personal ledger', `GBP · ${rows.length} entries · ${C.MONTHS[+m.slice(5, 7) - 1]}`)
  + `<div class="grid g4">
    <div class="card"><div class="tiny">Month net</div><div class="kpi"><b class="${monthTot.net >= 0 ? 'pos' : 'neg'}">${C.gbp(monthTot.net)}</b></div></div>
    <div class="card"><div class="tiny">Month in</div><div class="kpi"><b class="pos">${C.gbp(monthTot.income)}</b></div></div>
    <div class="card"><div class="tiny">Month out</div><div class="kpi"><b class="neg">${C.gbp(monthTot.out)}</b></div></div>
    <div class="card gold"><div class="tiny">Year net</div><div class="kpi"><b>${C.gbp(yearTot.net)}</b></div></div>
  </div>

  <div class="card" style="margin-top:14px"><h2>Add entry</h2>
    <form data-form="addLedger" class="grid g4" style="gap:10px">
      <label class="fld"><span>Date</span><input name="date" type="date" value="${ctx.day}" min="2027-01-01" max="2027-12-31" required></label>
      <label class="fld"><span>Description</span><input name="desc" placeholder="e.g. Train fare" required></label>
      <label class="fld"><span>Amount (£)</span><input name="amount" type="number" step="0.01" min="0" placeholder="12.50" required></label>
      <label class="fld"><span>Type</span><select name="kind"><option value="out">Out</option><option value="in">In</option></select></label>
      <label class="fld"><span>Category</span><input name="category" placeholder="Personal" value="Personal"></label>
      <div class="row" style="grid-column:1/-1"><button class="btn" type="submit">Add entry</button></div>
    </form>
  </div>

  <div class="card" style="margin-top:14px"><h2>Ledger</h2>
    <div class="scrollx"><table><tr><th>Date</th><th>Description</th><th>Category</th><th class="num">Amount</th><th></th></tr>
    ${rows.map(e => `<tr><td class="nowrap">${C.uk(e.date)}</td><td>${esc(e.desc)}</td><td class="muted">${esc(e.category)}</td>
      <td class="num ${e.kind === 'in' ? 'pos' : ''}">${e.kind === 'in' ? '+' : '−'}${C.gbp(e.amount)}</td>
      <td class="num"><button class="cb" data-act="delLedger" data-id="${e.id}" style="border-color:rgba(224,112,138,.4);color:#f2a7ba">×</button></td></tr>`).join('')
      || '<tr><td colspan="5" class="muted small">No entries yet.</td></tr>'}
    </table></div>
  </div>`;
}

/* ---------------- journal ---------------- */
export function journal(st, ctx) {
  const entries = st.journal.slice().sort((a, b) => (a.date < b.date ? 1 : -1));
  return pageHead('Journal & vision', `${entries.length} entries · ${st.vision.length} vision notes`)
  + `<div class="grid g2">
    <div class="card"><h2>New entry</h2>
      <form data-form="addJournal" data-date="${ctx.day}">
        <label class="fld"><span>Date</span><input name="date" type="date" value="${ctx.day}" min="2027-01-01" max="2027-12-31"></label>
        <label class="fld"><span>Mood</span><select name="mood">${[1, 2, 3, 4, 5].map(n => `<option value="${n}"${n === 4 ? ' selected' : ''}>${'★'.repeat(n)}</option>`).join('')}</select></label>
        <label class="fld"><span>Entry</span><textarea name="text" rows="5" placeholder="Reflection, gratitude, plan…" required></textarea></label>
        <button class="btn" type="submit">Save</button>
      </form>
    </div>
    <div class="card gold"><h2>Vision board</h2>
      <div class="chips" style="margin-bottom:10px">${st.vision.map(v => `<span class="pill">${esc(v.area)}: ${esc(v.text)}
        <button class="cb" data-act="delVision" data-id="${v.id}" style="width:15px;height:15px;font-size:10px;border-color:rgba(224,112,138,.4);color:#f2a7ba">×</button></span>`).join('') || '<span class="muted small">Nothing yet.</span>'}</div>
      <form data-form="addVision" class="row">
        <input name="area" placeholder="Area" style="width:110px">
        <input name="text" placeholder="One line of the life you're building" required style="flex:1 1 160px">
        <button class="btn" type="submit">Add</button>
      </form>
      <div class="hr"></div>
      <div class="tiny">Life areas</div>
      <div class="chips" style="margin-top:6px">${st.areas.map(a => `<span class="pill">${esc(a.name)}</span>`).join('')}</div>
      <form data-form="addArea" class="row" style="margin-top:8px">
        <input name="name" placeholder="New area (Faith, Study, Home, Travel…)" required style="flex:1 1 160px">
        <button class="btn ghost" type="submit">Add area</button>
      </form>
    </div>
  </div>
  <div class="card" style="margin-top:14px"><h2>Entries</h2>
    ${entries.length ? entries.map(e => `<div style="padding:10px 0;border-bottom:1px solid var(--line)">
      <div class="row" style="justify-content:space-between"><b>${C.uk(e.date)}</b>
        <span class="row"><span class="pill">${'★'.repeat(e.mood || 0)}</span>
        <button class="cb" data-act="delJournal" data-id="${e.id}" style="border-color:rgba(224,112,138,.4);color:#f2a7ba">×</button></span></div>
      <p style="margin:6px 0 0;white-space:pre-wrap">${esc(e.text)}</p></div>`).join('') : emptyNote('No entries yet.')}
  </div>`;
}

/* ---------------- settings ---------------- */
export function settings(st, ctx) {
  const bytes = new Blob([JSON.stringify(st)]).size;
  return pageHead('Settings', `Version 1.0 · data stored in this browser only`)
  + `<div class="grid g2">
    <div class="card gold"><h2>Backup & restore</h2>
      <p class="muted small">One JSON file holds everything: goals, milestones, actions, habits, metrics, ledger, journal, vision, key dates.</p>
      <div class="row"><button class="btn" data-act="export">Download backup</button>
        <label class="btn ghost" style="cursor:pointer">Restore from file
          <input type="file" accept="application/json,.json" data-act="import" style="display:none">
        </label></div>
      <div class="hr"></div>
      <div class="tiny">Storage</div>
      <p class="small" style="margin:4px 0 0">${(bytes / 1024).toFixed(1)} KB · ${st.goals.length} goals · ${st.actions.length} actions · ${st.ledger.length} ledger rows</p>
      <div class="hr"></div>
      <div class="row"><button class="btn ghost" data-act="seed">Load demo data</button>
        <button class="btn danger" data-act="reset">Erase everything</button></div>
    </div>
    <div class="card"><h2>How Orbit works</h2>
      <p class="small muted">Yearly goal → milestones → dated actions. Checking an action updates its milestone and goal progress immediately.</p>
      <ul class="small muted" style="margin:8px 0 0;padding-left:18px">
        <li>53 clipped Monday–Sunday weeks for 2027: Fri 1–Sun 3 Jan through Mon 27–Fri 31 Dec.</li>
        <li>Dates are ISO keys internally, shown as dd/mm/yyyy.</li>
        <li>Money in GBP. No account, no AI, no network calls.</li>
        <li>Install it from your browser menu to run offline on phone and laptop.</li>
        <li>Sync is optional and manual: restore the backup file on the other device.</li>
      </ul>
      <div class="hr"></div>
      <p class="tiny">Privacy</p>
      <p class="small muted" style="margin:4px 0 0">The app ships with no personal content — routines and habits are imported locally and stored only in this browser. Nothing is uploaded anywhere.</p>
      <div class="hr"></div>
      <p class="tiny">Licence</p>
      <p class="small muted" style="margin:4px 0 0">Orbit — MIT. Informed by Synapse OS (MIT) and Super Productivity (MIT); no code copied, notices honoured in CREDITS.md.</p>
    </div>
  </div>`;
}
