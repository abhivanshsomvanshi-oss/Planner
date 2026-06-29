// ============================================================
//  MyPlanner – app.js
// ============================================================

// ---------- STATE ----------
const STORE = 'myplanner_v2';
let S = {
  plans:       {},   // "YYYY-MM-DD": [{id,text,time,done}]
  hourly:      {},   // "YYYY-MM-DD": [{id,hour,text,done}]
  dayDone:     {},   // "YYYY-MM-DD": true
  reviews:     [],   // [{date,good,improve,focus}]
  pen:         '#ffffff',
  theme:       'dark',
};

const MONTHS  = ['January','February','March','April','May','June',
                 'July','August','September','October','November','December'];
const DAYS_SH = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const HOURS   = ['5:00','6:00','7:00','8:00','9:00','10:00','11:00','12:00',
                 '13:00','14:00','15:00','16:00','17:00','18:00',
                 '19:00','20:00','21:00','22:00','23:00'];

let curMonth = {}, curDay = new Date(), selectedDate = null;
let deferredInstall = null;

// ---------- BOOT ----------
window.addEventListener('DOMContentLoaded', () => {
  load();
  const now = new Date();
  curMonth  = { y: now.getFullYear(), m: now.getMonth() };
  curDay    = new Date(now);

  applyTheme(S.theme);
  applyPen(S.pen);
  syncSwatches(S.pen);
  syncThemeChips(S.theme);
  setHeaderDate(now);
  setTimeout(hideSplash, 1400);
  setTimeout(showDailyToast, 2000);
  if (now.getDay() === 0) setTimeout(() => el('sunday-banner').classList.remove('hidden'), 3000);
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(()=>{});
});

window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault(); deferredInstall = e;
  el('install-fab').style.display = 'flex';
});

function hideSplash() {
  const s = el('splash');
  s.classList.add('out');
  setTimeout(() => s.style.display = 'none', 500);
}

// ---------- PERSIST ----------
function load() {
  try { const d = localStorage.getItem(STORE); if (d) S = { ...S, ...JSON.parse(d) }; } catch(e){}
}
function save() { localStorage.setItem(STORE, JSON.stringify(S)); }

// ---------- UTILS ----------
function el(id)   { return document.getElementById(id); }
function key(d)   { return `${d.getFullYear()}-${p2(d.getMonth()+1)}-${p2(d.getDate())}`; }
function p2(n)    { return String(n).padStart(2,'0'); }
function dkey(y,m,d) { return `${y}-${p2(m+1)}-${p2(d)}`; }
function today()  { return key(new Date()); }

function snack(msg) {
  const s = document.createElement('div');
  s.className = 'snack'; s.textContent = msg;
  document.body.appendChild(s);
  setTimeout(() => s.remove(), 2600);
}

// ---------- HEADER ----------
function setHeaderDate(now) {
  const hr  = now.getHours();
  const greet = hr < 12 ? 'Good morning!' : hr < 17 ? 'Good afternoon!' : 'Good evening!';
  el('header-greeting').textContent = greet;
  el('header-date-label').textContent =
    `${DAYS_SH[now.getDay()]}, ${now.getDate()} ${MONTHS[now.getMonth()]}`;
}

// ---------- VIEWS ----------
const VIEWS  = ['today','monthly','daily','review'];
const BNAVS  = ['today','monthly','daily','review'];

function showView(v) {
  VIEWS.forEach(id => {
    const el2 = el('view-'+id);
    if (el2) { el2.classList.remove('active'); el2.classList.add('hidden'); }
  });
  BNAVS.forEach(id => { const b = el('bnav-'+id); if(b) b.classList.remove('active'); });

  const target = el('view-'+v);
  if (target) { target.classList.remove('hidden'); target.classList.add('active'); }
  const btn = el('bnav-'+v);
  if (btn) btn.classList.add('active');

  // close drawers
  el('settings-drawer').classList.add('hidden');
  el('color-panel').classList.add('hidden');

  if (v === 'today')    renderToday();
  if (v === 'monthly')  renderMonthly();
  if (v === 'daily')    renderDaily();
  if (v === 'review')   renderReview();
}

// ---------- TODAY ----------
function renderToday() {
  const dk    = today();
  const plans = S.plans[dk] || [];
  const done  = plans.filter(p=>p.done).length;
  const total = plans.length;
  const pct   = total ? Math.round(done/total*100) : 0;

  // ring
  const circ = 314;
  el('ring-fill').style.strokeDashoffset = circ - (circ * pct / 100);
  el('ring-pct').textContent = pct + '%';
  el('done-count').textContent = done;
  el('left-count').textContent = total - done;

  // day complete btn
  const dcb = el('day-complete-btn');
  if (S.dayDone[dk]) { dcb.textContent = '✅ Day Complete!'; dcb.classList.add('done'); }
  else               { dcb.textContent = 'Mark Day Complete ✓'; dcb.classList.remove('done'); }

  // tasks list
  const list = el('today-tasks-list');
  list.innerHTML = '';
  if (!plans.length) {
    list.innerHTML = `<div class="empty-state"><div class="es-icon">📝</div>आज कोई plan नहीं<br><small>+ बटन से add करो</small></div>`;
  } else {
    plans.forEach((p,i) => {
      const card = mkTaskCard(p, ()=>{ S.plans[dk][i].done = !S.plans[dk][i].done; save(); renderToday(); },
        ()=>{ S.plans[dk].splice(i,1); save(); renderToday(); });
      list.appendChild(card);
    });
  }

  // upcoming strip
  renderUpcoming();
}

function mkTaskCard(p, onCheck, onDel) {
  const div = document.createElement('div');
  div.className = 'task-card' + (p.done ? ' done' : '');

  const chk = document.createElement('button');
  chk.className = 'task-check'; chk.innerHTML = p.done ? '✓' : '';
  chk.onclick = onCheck;

  const body = document.createElement('div');
  body.className = 'task-body';
  const txt = document.createElement('div');
  txt.className = 'task-text'; txt.style.color = S.pen; txt.textContent = p.text;
  const meta = document.createElement('div');
  meta.className = 'task-meta';
  if (p.time) meta.textContent = '⏰ ' + p.time;
  body.appendChild(txt); body.appendChild(meta);

  const del = document.createElement('button');
  del.className = 'task-del'; del.textContent = '🗑'; del.onclick = onDel;

  div.appendChild(chk); div.appendChild(body); div.appendChild(del);
  return div;
}

function renderUpcoming() {
  const strip = el('upcoming-strip');
  strip.innerHTML = '';
  const now = new Date();
  let found = false;
  for (let i = 1; i <= 7; i++) {
    const d = new Date(now); d.setDate(d.getDate() + i);
    const dk = key(d);
    const plans = S.plans[dk] || [];
    if (!plans.length) continue;
    found = true;
    const chip = document.createElement('div');
    chip.className = 'up-chip has-items';
    chip.innerHTML = `<div class="up-chip-date">${DAYS_SH[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()].slice(0,3)}</div>
      <div class="up-chip-count">${plans.filter(p=>!p.done).length} tasks</div>
      <div class="up-chip-sub">${plans.length} total</div>`;
    chip.onclick = () => { selectedDate = dk; showView('monthly'); selectDate(dk); };
    strip.appendChild(chip);
  }
  if (!found) strip.innerHTML = '<div class="up-empty">अगले 7 दिनों में कोई plan नहीं 🎉</div>';
}

function toggleDayComplete() {
  const dk = today();
  S.dayDone[dk] = !S.dayDone[dk];
  save();
  snack(S.dayDone[dk] ? '🎉 Day complete mark हो गया!' : 'Day complete हटाया');
  renderToday();
  renderMonthly();
}

// ---------- QUICK ADD ----------
function quickAddTask() {
  el('quick-modal').classList.remove('hidden');
  const now = new Date();
  el('qm-date').value = key(now);
  el('qm-time').value = '';
  el('qm-input').value = '';
  setTimeout(() => el('qm-input').focus(), 150);
}
function closeQuickModal() { el('quick-modal').classList.add('hidden'); }
function saveQuickTask() {
  const text = el('qm-input').value.trim();
  if (!text) return;
  const date = el('qm-date').value || today();
  const time = el('qm-time').value || '';
  if (!S.plans[date]) S.plans[date] = [];
  const task = { id: Date.now(), text, time, done: false };
  S.plans[date].push(task);
  // also sync to hourly if time given
  if (time) {
    const hr = time.slice(0,5);
    if (!S.hourly[date]) S.hourly[date] = [];
    S.hourly[date].push({ id: Date.now()+1, hour: hr, text, done: false });
  }
  save();
  closeQuickModal();
  snack('✅ Task add हो गया!');
  renderToday();
  renderMonthly();
}

// enter key in quick modal
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && !el('quick-modal').classList.contains('hidden')) saveQuickTask();
  if (e.key === 'Enter' && !el('sunday-modal').classList.contains('hidden')) {}
  if (e.key === 'Enter' && el('dp-input') === document.activeElement) addPlanFromPanel();
});

// ---------- MONTHLY ----------
function renderMonthly() {
  el('cal-nav-title').textContent = `${MONTHS[curMonth.m]} ${curMonth.y}`;
  const grid = el('month-grid');
  grid.innerHTML = '';

  const first = new Date(curMonth.y, curMonth.m, 1).getDay();
  const total = new Date(curMonth.y, curMonth.m+1, 0).getDate();
  const now   = new Date();

  for (let i = 0; i < first; i++) {
    const e = document.createElement('div'); e.className = 'mc empty'; grid.appendChild(e);
  }
  for (let d = 1; d <= total; d++) {
    const dk     = dkey(curMonth.y, curMonth.m, d);
    const plans  = S.plans[dk] || [];
    const isDone = !!S.dayDone[dk];
    const isToday= now.getFullYear()===curMonth.y && now.getMonth()===curMonth.m && now.getDate()===d;
    const isSel  = selectedDate === dk;

    const cell = document.createElement('div');
    cell.className = 'mc' +
      (isToday ? ' today' : '') +
      (plans.length ? ' has-plans' : '') +
      (isDone ? ' completed' : '') +
      (isSel ? ' selected' : '');
    cell.onclick = () => selectDate(dk);

    const num = document.createElement('div');
    num.className = 'mc-num'; num.textContent = d;
    cell.appendChild(num);

    if (plans.length) {
      const dots = document.createElement('div');
      dots.className = 'mc-dots';
      plans.slice(0,3).forEach(p => {
        const dot = document.createElement('div');
        dot.className = 'mc-dot' + (p.done ? ' done' : '');
        dots.appendChild(dot);
      });
      cell.appendChild(dots);
    }
    if (isDone) {
      const badge = document.createElement('div');
      badge.className = 'mc-done-badge'; badge.textContent = '✓';
      cell.appendChild(badge);
    }
    grid.appendChild(cell);
  }

  if (selectedDate) renderDatePanel(selectedDate);
}

function selectDate(dk) {
  selectedDate = dk;
  renderMonthly();
  renderDatePanel(dk);
}

function renderDatePanel(dk) {
  const [y,m,d] = dk.split('-');
  const date  = new Date(+y, +m-1, +d);
  el('dp-title').textContent = `${DAYS_SH[date.getDay()]}, ${+d} ${MONTHS[date.getMonth()].slice(0,3)} ${y}`;
  el('dp-input').value = '';

  const list  = el('dp-tasks');
  list.innerHTML = '';
  const plans = S.plans[dk] || [];
  if (!plans.length) {
    list.innerHTML = `<div style="color:var(--text3);font-size:12px;padding:8px 0;text-align:center">
      कोई plan नहीं – नीचे add करो</div>`;
  } else {
    plans.forEach((p,i) => {
      const row  = document.createElement('div');
      row.className = 'dp-task-row' + (p.done ? ' done' : '');

      const chk  = document.createElement('button');
      chk.className = 'dp-task-check';
      chk.innerHTML = p.done ? '✓' : '';
      chk.onclick = () => { S.plans[dk][i].done = !S.plans[dk][i].done; save(); renderDatePanel(dk); renderToday(); };

      const txt  = document.createElement('div');
      txt.className = 'dp-task-text'; txt.style.color = S.pen; txt.textContent = p.text;

      const del  = document.createElement('button');
      del.className = 'dp-task-del'; del.textContent = '✕';
      del.onclick = () => { S.plans[dk].splice(i,1); save(); renderDatePanel(dk); renderToday(); renderMonthly(); };

      row.appendChild(chk); row.appendChild(txt); row.appendChild(del);
      list.appendChild(row);
    });
  }
}

function addPlanFromPanel() {
  const text = el('dp-input').value.trim();
  if (!text || !selectedDate) return;
  if (!S.plans[selectedDate]) S.plans[selectedDate] = [];
  const task = { id: Date.now(), text, time:'', done: false };
  S.plans[selectedDate].push(task);
  // auto-sync to daily unscheduled
  if (!S.hourly[selectedDate]) S.hourly[selectedDate] = [];
  const exists = S.hourly[selectedDate].find(h => h.text === text && h.hour === 'Plan');
  if (!exists) S.hourly[selectedDate].push({ id: Date.now()+2, hour:'Plan', text, done:false });
  save();
  el('dp-input').value = '';
  renderDatePanel(selectedDate);
  renderMonthly();
  renderToday();
  snack('📅 Plan add हो गया!');
}

function goToDayView() {
  if (!selectedDate) return;
  const [y,m,d] = selectedDate.split('-');
  curDay = new Date(+y, +m-1, +d);
  showView('daily');
}

function changeMonth(dir) {
  curMonth.m += dir;
  if (curMonth.m > 11) { curMonth.m = 0; curMonth.y++; }
  if (curMonth.m <  0) { curMonth.m = 11; curMonth.y--; }
  renderMonthly();
}

// ---------- DAILY HOURLY ----------
function renderDaily() {
  const dk  = key(curDay);
  const dName = `${DAYS_SH[curDay.getDay()]}, ${curDay.getDate()} ${MONTHS[curDay.getMonth()]}`;
  el('day-nav-title').textContent = dName;
  el('day-nav-sub').textContent   = curDay.getFullYear();

  // Sync monthly plans to hourly
  (S.plans[dk]||[]).forEach(p => {
    if (!S.hourly[dk]) S.hourly[dk] = [];
    const ex = S.hourly[dk].find(h => h.text === p.text && h.hour === 'Plan');
    if (!ex) S.hourly[dk].push({ id: Date.now()+Math.random(), hour:'Plan', text:p.text, done:p.done });
  });

  // Ensure default hours
  if (!S.hourly[dk]) S.hourly[dk] = [];
  HOURS.forEach(h => {
    if (!S.hourly[dk].find(s => s.hour === h))
      S.hourly[dk].push({ id: Date.now()+Math.random(), hour:h, text:'', done:false });
  });
  save();

  // Sort
  S.hourly[dk].sort((a,b) => {
    if (a.hour==='Plan') return -1;
    if (b.hour==='Plan') return 1;
    return parseInt(a.hour) - parseInt(b.hour);
  });

  // Render day complete btn
  const dcb = el('day-complete-btn');
  if (S.dayDone[dk]) { dcb.textContent='✅ Day Complete!'; dcb.classList.add('done'); }
  else               { dcb.textContent='Mark Day Complete ✓'; dcb.classList.remove('done'); }

  const tl = el('timeline');
  tl.innerHTML = `<svg width="0" height="0"><defs>
    <linearGradient id="ringGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="var(--accent)"/>
      <stop offset="100%" stop-color="var(--accent2)"/>
    </linearGradient></defs></svg>`;

  S.hourly[dk].forEach((slot, i) => {
    const row = document.createElement('div');
    row.className = 'tl-row' + (slot.text ? ' filled':'') + (slot.done ? ' done-row':'');

    const timeDiv = document.createElement('div');
    timeDiv.className = 'tl-time';
    timeDiv.textContent = slot.hour === 'Plan' ? '📌' : slot.hour;

    const lineWrap = document.createElement('div');
    lineWrap.className = 'tl-line-wrap';
    const dot  = document.createElement('div'); dot.className = 'tl-dot';
    const line = document.createElement('div'); line.className = 'tl-line';
    lineWrap.appendChild(dot); lineWrap.appendChild(line);

    const card = document.createElement('div');
    card.className = 'tl-card';

    const inp = document.createElement('input');
    inp.type = 'text'; inp.className = 'tl-input';
    inp.value = slot.text;
    inp.placeholder = slot.hour === 'Plan' ? 'Monthly plan task...' : `${slot.hour} का task...`;
    inp.style.color = S.pen;
    inp.addEventListener('input', () => {
      S.hourly[dk][i].text = inp.value;
      row.classList.toggle('filled', !!inp.value);
      save();
    });

    const actions = document.createElement('div');
    actions.className = 'tl-actions';

    const chkBtn = document.createElement('button');
    chkBtn.className = 'tl-check-btn';
    chkBtn.textContent = slot.done ? '✅ Done' : 'Mark Done';
    chkBtn.onclick = () => { S.hourly[dk][i].done = !S.hourly[dk][i].done; save(); renderDaily(); };

    const delBtn = document.createElement('button');
    delBtn.className = 'tl-del'; delBtn.textContent = '✕';
    delBtn.onclick = () => { S.hourly[dk].splice(i,1); save(); renderDaily(); };

    actions.appendChild(chkBtn); actions.appendChild(delBtn);
    card.appendChild(inp); card.appendChild(actions);
    row.appendChild(timeDiv); row.appendChild(lineWrap); row.appendChild(card);
    tl.appendChild(row);
  });
}

function changeDay(dir) {
  curDay.setDate(curDay.getDate() + dir);
  renderDaily();
}

function addCustomSlot() {
  const hr = prompt('Time slot add करो (जैसे: 23:00, 0:30, Custom)');
  if (!hr) return;
  const dk = key(curDay);
  if (!S.hourly[dk]) S.hourly[dk] = [];
  S.hourly[dk].push({ id: Date.now(), hour: hr.trim(), text:'', done:false });
  save(); renderDaily();
}

// ---------- REVIEW ----------
function renderReview() {
  const allPlans = Object.values(S.plans).flat();
  const donePlans = allPlans.filter(p=>p.done);
  const allDays   = Object.keys(S.dayDone).filter(k=>S.dayDone[k]);
  const allSlots  = Object.values(S.hourly).flat();
  const doneSlots = allSlots.filter(s=>s.done && s.text.trim());
  const pct = allPlans.length ? Math.round(donePlans.length/allPlans.length*100) : 0;

  // streak
  let streak = 0;
  const d = new Date();
  while(true) {
    const k2 = key(d);
    if (S.dayDone[k2]) { streak++; d.setDate(d.getDate()-1); }
    else break;
    if (streak > 365) break;
  }

  const sr = el('stats-row');
  sr.innerHTML = '';
  [
    [allDays.length, 'Days Complete'],
    [allPlans.length, 'Total Plans'],
    [donePlans.length, 'Plans Done'],
    [pct+'%', 'Completion Rate'],
    [doneSlots.length, 'Hourly Done'],
    [S.reviews.length, 'Reviews'],
  ].forEach(([n,l]) => {
    const c = document.createElement('div');
    c.className = 'stat-card';
    c.innerHTML = `<div class="stat-num">${n}</div><div class="stat-lbl">${l}</div>`;
    sr.appendChild(c);
  });

  el('streak-card').innerHTML = `
    <div class="streak-flame">🔥</div>
    <div class="streak-info">
      <div class="streak-count">${streak}</div>
      <div class="streak-lbl">दिन की streak</div>
    </div>`;

  const rv = el('reviews-section');
  rv.innerHTML = '';
  if (S.reviews.length) {
    const h = document.createElement('div');
    h.style.cssText = 'font-size:14px;font-weight:700;color:var(--text2);margin-bottom:10px';
    h.textContent = '📝 Sunday Reviews';
    rv.appendChild(h);
    [...S.reviews].reverse().forEach(r => {
      const c = document.createElement('div');
      c.className = 'rv-card';
      c.innerHTML = `<div class="rv-card-date">📅 ${r.date}</div>
        ${r.good    ? `<div class="rv-row"><strong>✅ अच्छा:</strong> ${r.good}</div>`    : ''}
        ${r.improve ? `<div class="rv-row"><strong>🔧 Improve:</strong> ${r.improve}</div>` : ''}
        ${r.focus   ? `<div class="rv-row"><strong>🎯 Focus:</strong> ${r.focus}</div>`   : ''}`;
      rv.appendChild(c);
    });
  }
}

// ---------- SUNDAY REVIEW ----------
function openSundayModal()  { el('sunday-modal').classList.remove('hidden'); }
function closeSundayModal() { el('sunday-modal').classList.add('hidden'); }
function saveSundayReview() {
  const good    = el('rv-good').value.trim();
  const improve = el('rv-improve').value.trim();
  const focus   = el('rv-focus').value.trim();
  if (!good && !improve && !focus) return;
  const now = new Date();
  S.reviews.push({ date:`${now.getDate()}/${now.getMonth()+1}/${now.getFullYear()}`, good, improve, focus });
  save();
  el('rv-good').value = ''; el('rv-improve').value = ''; el('rv-focus').value = '';
  closeSundayModal();
  el('sunday-banner').classList.add('hidden');
  snack('✅ Review save हो गई!');
}

// ---------- DAILY TOAST ----------
function showDailyToast() {
  const dk    = today();
  const plans = S.plans[dk] || [];
  if (!plans.length) return;
  const pending = plans.filter(p=>!p.done);
  const now     = new Date();
  el('toast-date-label').textContent = `${DAYS_SH[now.getDay()]}, ${now.getDate()} ${MONTHS[now.getMonth()]}`;
  const body = el('toast-body');
  if (pending.length === 0) {
    body.innerHTML = '🎉 आज के <strong>सभी plans complete</strong> हो गए! शाबाश!';
  } else {
    body.innerHTML = `आज <strong>${pending.length} plan</strong> pending हैं:<br>` +
      pending.slice(0,3).map(p=>`• ${p.text}`).join('<br>') +
      (pending.length > 3 ? `<br><small>...और ${pending.length-3} और</small>` : '');
  }
  el('daily-toast').classList.remove('hidden');
  setTimeout(() => el('daily-toast').classList.add('hidden'), 10000);
}
function closeToast() { el('daily-toast').classList.add('hidden'); }

// ---------- SETTINGS ----------
function toggleSettings() {
  el('settings-drawer').classList.toggle('hidden');
  el('color-panel').classList.add('hidden');
}
function openColorPanel() {
  el('color-panel').classList.toggle('hidden');
  el('settings-drawer').classList.add('hidden');
}
function closeColorPanel() { el('color-panel').classList.add('hidden'); }

// ---------- THEME ----------
function setTheme(t, btn) {
  S.theme = t; save(); applyTheme(t); syncThemeChips(t);
}
function applyTheme(t) {
  document.body.className = t === 'dark' ? '' : t;
}
function syncThemeChips(t) {
  document.querySelectorAll('.theme-chip').forEach(b =>
    b.classList.toggle('active', b.dataset.t === t));
}

// ---------- PEN COLOR ----------
function setPen(swatch) {
  const c = swatch.dataset.c;
  S.pen = c; save(); applyPen(c); syncSwatches(c);
  // re-render current view text
  document.querySelectorAll('.tl-input,.task-text,.dp-task-text').forEach(el2 => el2.style.color = c);
}
function applyPen(c) { document.documentElement.style.setProperty('--pen', c); }
function syncSwatches(c) {
  document.querySelectorAll('.cp-swatch').forEach(s =>
    s.classList.toggle('active', s.dataset.c === c));
}

// ---------- INSTALL ----------
function showInstallTip() {
  if (deferredInstall) {
    deferredInstall.prompt();
    deferredInstall.userChoice.then(() => { deferredInstall = null; el('install-fab').style.display='none'; });
  } else {
    snack('Browser settings → Add to Home Screen');
  }
}

// Close modals on overlay click
document.addEventListener('click', e => {
  if (e.target.id === 'quick-modal')  closeQuickModal();
  if (e.target.id === 'sunday-modal') closeSundayModal();
});

// Initial render
showView('today');
