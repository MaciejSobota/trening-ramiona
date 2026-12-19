import { DAYS, EXERCISES, START_DEFAULT, ALTS, CUSTOM, PLAN_IDS, ex as exOf } from './plan.js';
import * as db from './db.js';
import {
  today, fmt, parse, addDays, diffDays, dow, niceDate, shortDate, weekInfo, setsFor, num, kgStr,
  planDay, planKey, WEEKDAYS, doneSets, isDone, previous, suggestion, volume, setCount, bestOf, bestBefore, streak, ensureWorkout, pad,
} from './logic.js';
import { lineChart } from './chart.js';

const $ = (s, el = document) => el.querySelector(s);
const main = $('#main');
const S = { start: START_DEFAULT, after4: 'stay', step: 2.5, rest: 120, lastBackup: null, custom: {}, swaps: {}, alias: {}, prog: {} };
let byDate = new Map();
let list = []; // treningi malejąco po dacie
let cur = null; // edytowany trening
const canon = (id) => S.alias[id] || id;
const GROUP_LABEL = { biceps: 'Biceps', triceps: 'Triceps', inne: 'Reszta' };
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

// ---------- cofnięcie zmiany z 15.12.2026 ----------
// Przywraca wpisy z kopii zrobionej przed przeniesieniem (ustawienie migrBackup) i start planu 8.12.
// Stan sprzed przywrócenia zostaje w ustawieniu migrAfter.
async function restoreOldPlan() {
  if (await db.getSetting('restore1215', false)) return;
  const bk = await db.getSetting('migrBackup', null);
  if (bk) {
    const now = await db.all('workouts');
    await db.setSetting('migrAfter', now);
    const keep = new Set(bk.workouts.map((w) => w.date));
    for (const w of now) if ((w.date === '2026-12-14' || w.date === '2026-12-15') && !keep.has(w.date)) await db.del('workouts', w.date);
    for (const w of bk.workouts) await db.put('workouts', w);
    await db.setSetting('start', '2026-12-08');
  }
  await db.setSetting('restore1215', true);
}

// ---------- przesunięcie planu z 16.12.2026 ----------
// Tydzień 1 od poniedziałku 14.12, plan bez przesunięcia dni. Maciek wskazał: wpis z 15.12 (trening górny)
// ma być pod 14.12, wpis z 9.12 (dzisiejszy, plan wtorkowy) pod 15.12. Pozostałe wpisy lecą o dzień wstecz,
// bo przy starym przesunięciu data d miała plan dnia d-1, więc plan zostaje ten sam.
// Kopia wszystkich wpisów sprzed zmiany: ustawienie migrBackup2.
async function movePlan() {
  if (await db.getSetting('migr1216', false)) return;
  const ws = await db.all('workouts');
  await db.setSetting('migrBackup2', { workouts: ws, start: await db.getSetting('start', null) });
  const target = (d) => (d === '2026-12-15' ? '2026-12-14' : d === '2026-12-09' ? '2026-12-15' : addDays(d, -1));
  const out = new Map();
  for (const w of [...ws].sort((a, b) => (a.date === '2026-12-15' || a.date === '2026-12-09' ? -1 : 0) - (b.date === '2026-12-15' || b.date === '2026-12-09' ? -1 : 0))) {
    const to = target(w.date);
    const n = { ...w, date: to, dow: dow(to) };
    const prev = out.get(to);
    out.set(to, prev ? { ...n, ...prev, ex: { ...n.ex, ...prev.ex }, swap: { ...n.swap, ...prev.swap } } : n);
  }
  await db.clear('workouts');
  for (const w of out.values()) { w.week = weekInfo(w.date, { start: '2026-12-14', after4: 'stay' }).week; await db.put('workouts', w); }
  await db.setSetting('start', '2026-12-14');
  await db.setSetting('migr1216', true);
}

// ---------- scalanie własnych ćwiczeń z gotowymi ----------
// Własne ćwiczenie o nazwie takiej samej (albo z literówką) jak ćwiczenie z listy staje się tym ćwiczeniem,
// żeby historia i wykres w Progresie były wspólne. Kopia przed zmianą: ustawienie migBackup3.
const lev = (a, b) => { const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length]; };
async function mergeCustomDuplicates() {
  const map = {};
  for (const [cid, c] of Object.entries(S.custom || {})) {
    const n = norm(c.name);
    const hit = Object.entries(EXERCISES).find(([, e]) => norm(e.name) === n) || (n.length >= 6 ? Object.entries(EXERCISES).find(([, e]) => lev(norm(e.name), n) <= 1) : null);
    if (hit) map[cid] = hit[0];
  }
  await applyMerge(map);
}

// map: {własne ćwiczenie: ćwiczenie, do którego trafia cała jego historia}
async function applyMerge(map) {
  if (!Object.keys(map).length) return;
  const ws = await db.all('workouts');
  await db.setSetting('migBackup3', { workouts: ws, custom: S.custom, swaps: S.swaps });
  for (const w of ws) {
    let ch = false;
    for (const [cid, bid] of Object.entries(map)) {
      if (w.ex?.[cid]) { if (w.ex[bid]) w.ex[bid].sets.push(...w.ex[cid].sets); else w.ex[bid] = w.ex[cid]; delete w.ex[cid]; ch = true; }
      for (const k of Object.keys(w.swap || {})) if (w.swap[k] === cid) { w.swap[k] = bid; ch = true; }
    }
    if (ch) await db.put('workouts', w);
  }
  const swaps = { ...S.swaps };
  for (const k of Object.keys(swaps)) if (map[swaps[k]]) swaps[k] = map[swaps[k]];
  const custom = { ...S.custom };
  const alias = { ...S.alias };
  for (const cid of Object.keys(map)) { if (CUSTOM[cid]) { delete custom[cid]; delete CUSTOM[cid]; } else alias[cid] = map[cid]; }
  for (const k of Object.keys(alias)) if (map[alias[k]]) alias[k] = map[alias[k]];
  await saveSetting('swaps', swaps); await saveSetting('custom', custom); await saveSetting('alias', alias);
  byDate = new Map((await db.all('workouts')).map((w) => [w.date, w])); resort();
}

// ---------- start ----------
async function init() {
  await restoreOldPlan();
  await movePlan();
  for (const k of Object.keys(S)) S[k] = await db.getSetting(k, S[k]);
  await mergeCustomDuplicates();
  Object.assign(CUSTOM, S.custom);
  const ws = await db.all('workouts');
  byDate = new Map(ws.map((w) => [w.date, w]));
  resort();
  if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
  window.addEventListener('hashchange', route);
  route();
  if ('serviceWorker' in navigator) {
    // nowa wersja apki: przeładuj raz, żeby od razu było widać zmiany
    if (navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
  }
}
const resort = () => { list = [...byDate.values()].sort((a, b) => (a.date < b.date ? 1 : -1)); };
async function saveSetting(k, v) { S[k] = v; await db.setSetting(k, v); }

function route() {
  const [tab = 'dzis', arg] = location.hash.slice(1).split('/');
  document.querySelectorAll('.tabbar a').forEach((a) => a.classList.toggle('on', a.dataset.tab === tab));
  window.scrollTo(0, 0);
  ({ dzis: viewToday, kalendarz: viewCalendar, progres: viewProgress, cialo: viewBody, ustawienia: viewSettings }[tab] || viewToday)(arg);
}

// ---------- DZIŚ ----------
function viewToday(date = today()) {
  const wi = weekInfo(date, S);
  const day = planDay(date);
  cur = ensureWorkout(structuredClone(byDate.get(date)) || null, date, wi, S.swaps);
  const isToday = date === today();
  const needBackup = list.length && (!S.lastBackup || diffDays(S.lastBackup.slice(0, 10), today()) >= 7);

  const cards = day.items.map((it) => {
    const id = cur.swap[it.ex];
    const ex = exOf(id);
    const e = cur.ex[id];
    const prev = previous(list, id, it.lo, it.hi, date);
    const sug = suggestion(prev, it, S.step, id);
    const n = setsFor(it, wi);
    const rows = e.sets.map((s, idx) => {
      const ps = prev ? prev.sets[idx] || prev.sets[prev.sets.length - 1] : null;
      const kgPh = sug.kg !== '' ? kgStr(sug.kg) : '';
      const extra = idx >= n ? ' extra' : '';
      return `<div class="row${s.done ? ' done' : ''}${extra}" data-i="${idx}">
        <span class="sn">${idx + 1}</span>
        <span class="prev">${ps ? `${kgStr(num(ps.kg))} × ${ps.reps}` : '–'}</span>
        <input class="kg" inputmode="decimal" placeholder="${kgPh}" value="${s.kg}" aria-label="kg">
        <input class="reps" inputmode="decimal" placeholder="${ps ? ps.reps : `${it.lo}–${it.hi}`}" value="${s.reps}" aria-label="powtórzenia">
        <button class="chk" aria-label="seria zrobiona">✓</button>
      </div>`;
    }).join('');
    const perm = S.swaps[`${planKey(date)}:${it.ex}`] === id;
    const notes = [ex.cable ? '<span class="cab">wyciąg</span>' : '', id !== it.ex ? `zamiast ${exOf(it.ex).name}${perm ? ' (na stałe)' : ''}` : '', ex.note || ''].filter(Boolean).join(' ');
    return `<section class="card" data-ex="${id}" data-orig="${it.ex}">
      <div class="card-h">
        <span class="tag ${ex.group}">${GROUP_LABEL[ex.group]}</span>
        <h3><a href="#progres/${id}">${ex.name}</a></h3>
        <span class="range">${n} × ${it.lo}–${it.hi}</span>
        <button class="swap" aria-label="zamień ćwiczenie">⇄</button>
      </div>
      ${notes ? `<div class="note">${notes}</div>` : ''}
      <div class="sug${sug.up ? ' up' : ''}">${sug.text}</div>
      <div class="rows">
        <div class="row head"><span>Seria</span><span>Poprzednio</span><span>${ex.bw ? '+kg' : 'kg'}</span><span>Powt.</span><span></span></div>
        ${rows}
      </div>
    </section>`;
  }).join('');

  main.innerHTML = `
    <header class="top">
      ${isToday ? '' : `<a class="back" href="#dzis">← Dziś</a>`}
      <div class="sub">${niceDate(date)} · ${wi.label}</div>
      <h1>${WEEKDAYS[dow(date)]}</h1>
      <div class="sub">Plan: ${day.name} · ${day.focus} · <b>${wi.armSets} serie</b> na ramiona${wi.deload ? ' · lżej niż zwykle' : ''}</div>
    </header>
    ${needBackup ? `<a class="banner" href="#ustawienia">${S.lastBackup ? `Ostatnia kopia danych: ${shortDate(S.lastBackup.slice(0, 10))}` : 'Nie masz jeszcze kopii danych'}. Zrób kopię →</a>` : ''}
    ${cards}
    <button class="btn primary wide" id="finish">${cur.finishedAt ? 'Pokaż podsumowanie' : 'Zakończ trening'}</button>
  `;

  main.oninput = (ev) => {
    const row = ev.target.closest('.row'); if (!row) return;
    const s = cur.ex[ev.target.closest('.card').dataset.ex].sets[+row.dataset.i];
    s[ev.target.classList.contains('kg') ? 'kg' : 'reps'] = ev.target.value.trim();
    if (s.done || byDate.has(cur.date)) saveCur();
  };
  main.onclick = (ev) => {
    const chk = ev.target.closest('.chk');
    if (chk) return toggleSet(chk.closest('.row'), chk.closest('.card').dataset.ex);
    const sw = ev.target.closest('.swap');
    if (sw) return openSwap(sw.closest('.card').dataset.orig, date);
    if (ev.target.id === 'finish') finish();
  };
}

// ---------- zamiana ćwiczenia ----------
const norm = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');

function openSwap(orig, date) {
  const key = `${planKey(date)}:${orig}`;
  const curId = cur.swap[orig];
  const taken = new Set(Object.values(cur.swap).filter((x) => x !== curId));
  const group = exOf(orig).group;
  const known = () => Object.entries({ ...EXERCISES, ...CUSTOM }).filter(([id]) => !S.alias[id] || id === orig);
  const suggested = [orig, ...(ALTS[orig] || []), ...Object.keys(CUSTOM).filter((c) => CUSTOM[c].group === group)]
    .filter((x, i, a) => a.indexOf(x) === i && !taken.has(x) && (!S.alias[x] || x === orig));
  const btn = (id) => `<button class="opt${id === curId ? ' on' : ''}" data-pick="${id}">
      <span>${exOf(id).name}${id === orig ? ' <small>(z planu)</small>' : ''}</span>${exOf(id).cable ? '<span class="cab">wyciąg</span>' : ''}</button>`;
  const el = openSheet(`
    <h2>Zamień: ${exOf(orig).name}</h2>
    <div class="seg"><label><input type="radio" name="mode" value="dzis" ${S.swaps[key] ? '' : 'checked'}> Tylko dziś</label><label><input type="radio" name="mode" value="stale" ${S.swaps[key] ? 'checked' : ''}> Na stałe w tym dniu</label></div>
    <div class="form" style="margin-top:12px"><label>Szukaj wśród swoich ćwiczeń albo wpisz nowe<input id="q" type="search" placeholder="np. pec deck" autocomplete="off"></label></div>
    <div class="opts" id="res"></div>
    <p class="muted">Zrobione już serie przechodzą na wybrane ćwiczenie. Ćwiczenie, które już robiłeś (też z innego dnia), ma wspólną historię i wykres. Żeby wrócić do planu na stałe: „Na stałe” i ćwiczenie z planu.</p>
    <button class="btn wide" data-close>Anuluj</button>`);
  const mode = () => el.querySelector('input[name=mode]:checked').value === 'stale';
  const res = el.querySelector('#res');
  const draw = () => {
    const q = el.querySelector('#q').value.trim().replace(/[<>"&]/g, '');
    let html;
    if (!q) html = suggested.map(btn).join('');
    else {
      const toks = q.split(/\s+/).map(norm).filter(Boolean);
      const hits = known().filter(([id, e]) => !taken.has(id) && toks.every((t) => norm(e.name).includes(t)))
        .sort((a, b) => (b[1].group === group) - (a[1].group === group) || a[1].name.length - b[1].name.length).slice(0, 30).map(([id]) => id);
      const exact = known().some(([, e]) => norm(e.name) === norm(q));
      html = hits.map(btn).join('') + (exact ? '' : `<button class="opt add" data-new="${q}"><span>Dodaj nowe: „${q}”</span></button>`);
    }
    res.innerHTML = html;
    res.querySelectorAll('[data-pick]').forEach((b) => b.onclick = () => applySwap(orig, b.dataset.pick, mode(), key));
    const nb = res.querySelector('[data-new]');
    if (nb) nb.onclick = async () => {
      const name = nb.dataset.new, id = 'c_' + Date.now().toString(36);
      CUSTOM[id] = { name, group, cable: /cable|wyci|lin/i.test(name) };
      await saveSetting('custom', { ...CUSTOM });
      applySwap(orig, id, mode(), key);
    };
  };
  el.querySelector('#q').oninput = draw;
  draw();
}

async function applySwap(orig, id, permanent, key) {
  id = canon(id);
  const old = cur.swap[orig];
  if (id !== old) {
    const data = cur.ex[old];
    delete cur.ex[old];
    if (!cur.ex[id] || !doneSets(cur.ex[id]).length) cur.ex[id] = data;
    cur.swap[orig] = id;
  }
  await saveCur();
  if (permanent) {
    const swaps = { ...S.swaps };
    if (id === orig) delete swaps[key]; else swaps[key] = id;
    await saveSetting('swaps', swaps);
  }
  $('#sheet').hidden = true;
  viewToday(cur.date);
}

async function saveCur() {
  await db.put('workouts', cur);
  byDate.set(cur.date, structuredClone(cur));
  resort();
}

function toggleSet(row, exId) {
  const s = cur.ex[exId].sets[+row.dataset.i];
  if (s.done) {
    s.done = false;
  } else {
    const kgIn = $('.kg', row), repsIn = $('.reps', row);
    const before = cur.ex[exId].sets.slice(0, +row.dataset.i).filter((x) => x.done && x.kg !== '');
    if (s.kg === '') s.kg = before.length ? before[before.length - 1].kg : kgIn.placeholder || '';
    if (s.reps === '' && /^\d+([.,]\d+)?$/.test(repsIn.placeholder)) s.reps = repsIn.placeholder;
    if (s.reps === '' || num(s.reps) <= 0) { repsIn.focus(); row.classList.add('shake'); setTimeout(() => row.classList.remove('shake'), 400); return; }
    if (s.kg === '' && exOf(exId).bw) s.kg = '0';
    if (s.kg === '') { kgIn.focus(); row.classList.add('shake'); setTimeout(() => row.classList.remove('shake'), 400); return; }
    kgIn.value = s.kg; repsIn.value = s.reps;
    s.done = true;
    cur.startedAt ||= Date.now();
    startTimer(S.rest);
    keepAwake();
  }
  row.classList.toggle('done', s.done);
  saveCur();
}

async function finish() {
  if (!isDone(cur)) { alert('Nie ma jeszcze żadnej zrobionej serii.'); return; }
  cur.finishedAt ||= Date.now();
  await saveCur();
  stopTimer();
  showSummary(cur);
  $('#finish').textContent = 'Pokaż podsumowanie';
}

function showSummary(w) {
  const mins = w.startedAt ? Math.max(1, Math.round((w.finishedAt - w.startedAt) / 60000)) : null;
  const vol = volume(w);
  const prs = [];
  for (const [exId, e] of Object.entries(w.ex)) {
    const now = bestOf(exId, doneSets(e)), before = bestBefore(list, exId, w.date);
    if (now > 0 && before > 0 && now > before + 0.01) prs.push(exOf(exId).name);
  }
  const prevSame = list.find((x) => x.date < w.date && x.dow === w.dow && isDone(x));
  let cmp = '<p class="muted">Pierwszy taki dzień w apce, porównanie będzie za tydzień.</p>';
  if (prevSame) {
    const dv = vol - volume(prevSame), ds = setCount(w) - setCount(prevSame);
    cmp = `<p>Względem ${shortDate(prevSame.date)}: objętość <b class="${dv >= 0 ? 'pos' : 'neg'}">${dv >= 0 ? '+' : ''}${kgStr(Math.round(dv))} kg</b>, serie <b>${ds >= 0 ? '+' : ''}${ds}</b>.</p>`;
  }
  openSheet(`
    <h2>Trening zrobiony 💪</h2>
    <div class="stats">
      <div><b>${mins ?? '–'}</b><span>min</span></div>
      <div><b>${setCount(w)}</b><span>serii</span></div>
      <div><b>${kgStr(Math.round(vol))}</b><span>kg objętości</span></div>
    </div>
    ${prs.length ? `<div class="prs"><b>Rekordy:</b> ${prs.join(', ')}</div>` : ''}
    ${cmp}
    <p class="muted">Seria dni z rzędu: <b>${streak(byDate)}</b></p>
    <button class="btn primary wide" data-close>OK</button>`);
}

function openSheet(html) {
  const el = $('#sheet');
  el.innerHTML = `<div class="sheet-body">${html}</div>`;
  el.hidden = false;
  el.onclick = (ev) => { if (ev.target === el || ev.target.closest('[data-close]')) el.hidden = true; };
  return el;
}

// ---------- timer przerwy ----------
let tEnd = 0, tTotal = 0, tInt = null, actx = null;
function startTimer(sec) {
  try { actx ||= new (window.AudioContext || window.webkitAudioContext)(); actx.resume(); } catch {}
  tTotal = sec; tEnd = Date.now() + sec * 1000;
  clearInterval(tInt); tInt = setInterval(tick, 250); tick();
}
function stopTimer() { clearInterval(tInt); tInt = null; $('#timer').hidden = true; }
function tick() {
  const left = Math.max(0, Math.round((tEnd - Date.now()) / 1000));
  const el = $('#timer');
  el.hidden = false;
  el.innerHTML = `<div class="bar" style="width:${(left / tTotal) * 100}%"></div>
    <button data-t="-15">−15</button><span class="tt">${Math.floor(left / 60)}:${pad(left % 60)}</span><button data-t="15">+15</button><button data-t="x">Pomiń</button>`;
  if (left === 0) { stopTimer(); beep(); }
}
$('#timer').addEventListener('click', (ev) => {
  const t = ev.target.dataset.t; if (!t) return;
  if (t === 'x') return stopTimer();
  tEnd += +t * 1000; tTotal = Math.max(tTotal, Math.round((tEnd - Date.now()) / 1000)); tick();
});
function beep() {
  navigator.vibrate?.([200, 100, 200]);
  if (!actx) return;
  [0, 0.25, 0.5].forEach((d) => {
    const o = actx.createOscillator(), g = actx.createGain();
    o.frequency.value = 880; o.connect(g); g.connect(actx.destination);
    g.gain.setValueAtTime(0.25, actx.currentTime + d); g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + d + 0.2);
    o.start(actx.currentTime + d); o.stop(actx.currentTime + d + 0.21);
  });
}
let wake = null;
async function keepAwake() { try { if (!wake && navigator.wakeLock) { wake = await navigator.wakeLock.request('screen'); wake.onrelease = () => { wake = null; }; } } catch {} }

// ---------- KALENDARZ ----------
function viewCalendar(ym) {
  const t = today();
  ym ||= t.slice(0, 7);
  const [y, m] = ym.split('-').map(Number);
  const first = new Date(y, m - 1, 1);
  const lead = (first.getDay() + 6) % 7;
  const days = new Date(y, m, 0).getDate();
  const prevYm = fmt(new Date(y, m - 2, 1)).slice(0, 7), nextYm = fmt(new Date(y, m, 1)).slice(0, 7);
  let cells = '<span></span>'.repeat(lead);
  let doneM = 0;
  for (let d = 1; d <= days; d++) {
    const ds = `${ym}-${pad(d)}`;
    const done = isDone(byDate.get(ds));
    if (done) doneM++;
    const missed = !done && ds < t && ds >= S.start;
    cells += `<a href="#dzis/${ds}" class="day${done ? ' done' : ''}${missed ? ' missed' : ''}${ds === t ? ' today' : ''}">${d}</a>`;
  }
  const monthName = new Intl.DateTimeFormat('pl-PL', { month: 'long', year: 'numeric' }).format(first);
  main.innerHTML = `
    <header class="top"><h1>Kalendarz</h1></header>
    <div class="stats card">
      <div><b>${streak(byDate)}</b><span>dni z rzędu</span></div>
      <div><b>${doneM}</b><span>w tym miesiącu</span></div>
      <div><b>${list.filter(isDone).length}</b><span>razem</span></div>
    </div>
    <section class="card">
      <div class="cal-h"><a href="#kalendarz/${prevYm}">‹</a><b>${monthName}</b><a href="#kalendarz/${nextYm}">›</a></div>
      <div class="cal">${['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So', 'Nd'].map((x) => `<span class="dh">${x}</span>`).join('')}${cells}</div>
      <div class="legend"><span class="day done">●</span> zrobiony <span class="day missed">●</span> pominięty</div>
    </section>
    <p class="muted center">Kliknij dzień, żeby zobaczyć albo uzupełnić trening.</p>`;
}

// ---------- PROGRES ----------
// historia jednego ćwiczenia: lista sesji od najstarszej
function sessionsOf(id) {
  return [...list].reverse().filter((w) => w.ex?.[id] && doneSets(w.ex[id]).length).map((w) => {
    const sets = doneSets(w.ex[id]);
    return { date: w.date, sets, kg: Math.max(...sets.map((x) => num(x.kg))), reps: Math.max(...sets.map((x) => num(x.reps))),
      e1: bestOf(id, sets), vol: sets.reduce((a, x) => a + num(x.kg) * num(x.reps), 0) };
  });
}
const METRICS = {
  kg: { label: 'Ciężar', unit: 'kg', get: (x) => x.kg, hint: 'najcięższa seria' },
  e1: { label: '1RM', unit: 'kg', get: (x) => x.e1, hint: 'szacowany max' },
  reps: { label: 'Powt.', unit: 'powt.', get: (x) => x.reps, hint: 'najwięcej w serii' },
  vol: { label: 'Objętość', unit: 'kg', get: (x) => x.vol, hint: 'kg × powt. w sesji' },
};
const spark = (vals) => {
  if (vals.length < 2) return '';
  const mn = Math.min(...vals), mx = Math.max(...vals), r = mx - mn || 1;
  const pts = vals.map((v, i) => `${(i / (vals.length - 1)) * 56 + 2},${18 - ((v - mn) / r) * 16}`).join(' ');
  return `<svg class="spark" viewBox="0 0 60 20"><polyline points="${pts}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
};

function viewProgress(exId) {
  if (exId && S.alias[exId]) exId = S.alias[exId];
  if (exId && (EXERCISES[exId] || CUSTOM[exId])) return viewExercise(exId);
  const t = today();

  // ćwiczenia z historią
  const items = Object.entries({ ...EXERCISES, ...CUSTOM }).filter(([id]) => !S.alias[id])
    .map(([id, e]) => ({ id, e, ses: sessionsOf(id) })).filter((x) => x.ses.length);
  items.sort((a, b) => (a.ses[a.ses.length - 1].date < b.ses[b.ses.length - 1].date ? 1 : -1));

  // możliwe duplikaty
  const gear = new Set(['cable', 'db', 'ez', 'machine', 'smith', 'single', 'arm', 'seated', 'standing', 'lying', 'barbell']);
  const core = (n) => n.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w && !gear.has(w)).join('');
  const pairs = [];
  for (let a = 0; a < items.length; a++) for (let b = a + 1; b < items.length; b++)
    if (core(items[a].e.name) && core(items[a].e.name) === core(items[b].e.name)) pairs.push([items[a], items[b]]);
  const dupHtml = pairs.length ? `<section class="card list"><h3>Możliwe duplikaty</h3><p class="muted">To samo ćwiczenie pod różnymi nazwami? Połącz, a historia i wykres będą wspólne.</p>${pairs.map(([x, y]) => {
    const to = PLAN_IDS.has(y.id) && !PLAN_IDS.has(x.id) ? y : PLAN_IDS.has(x.id) && !PLAN_IDS.has(y.id) ? x : (y.ses.length > x.ses.length ? y : x), from = to === x ? y : x;
    return `<div class="li"><span>${x.e.name} (${x.ses.length}×) ≈ ${y.e.name} (${y.ses.length}×)</span><button class="btn small" data-from="${from.id}" data-to="${to.id}">Połącz w „${to.e.name}”</button></div>`; }).join('')}</section>` : '';

  if (!items.length) {
    main.innerHTML = `<header class="top"><h1>Progres</h1></header>${dupHtml}<section class="card"><div class="empty">Po pierwszym zakończonym treningu pojawi się tu wykres ciężaru, rekordy i zmiana od startu.</div></section>`;
    return;
  }

  // ustawienia wykresu
  const P = S.prog || {};
  const pick = items.find((x) => x.id === P.ex) || items.find((x) => x.e.group !== 'inne') || items[0];
  const bwFree = pick.e.bw && pick.ses.every((x) => x.kg === 0);
  let metric = METRICS[P.metric] ? P.metric : 'kg';
  if (bwFree && (metric === 'kg' || metric === 'e1')) metric = 'reps';
  const range = P.range || 'all';
  const cut = range === 'all' ? '0000-00-00' : addDays(t, range === '4' ? -28 : -84);
  const m = METRICS[metric];
  const pts = pick.ses.filter((x) => x.date >= cut).map((x) => ({ x: x.date, y: m.get(x) }));
  const first = pts[0]?.y, lastV = pts[pts.length - 1]?.y, rec = pts.length ? Math.max(...pts.map((p) => p.y)) : 0;
  const diff = pts.length > 1 ? lastV - first : 0;
  const fmtV = (v) => kgStr(Math.round(v * 10) / 10);
  const opts = ['biceps', 'triceps', 'inne'].map((g) => {
    const os = items.filter((x) => x.e.group === g).map((x) => `<option value="${x.id}"${x.id === pick.id ? ' selected' : ''}>${x.e.name}</option>`).join('');
    return os ? `<optgroup label="${GROUP_LABEL[g]}">${os}</optgroup>` : '';
  }).join('');
  const chartCard = `<section class="card">
    <div class="form"><select id="pEx" aria-label="ćwiczenie">${opts}</select></div>
    <div class="pills">${Object.entries(METRICS).filter(([k]) => !(bwFree && (k === 'kg' || k === 'e1'))).map(([k, v]) => `<button class="pill${k === metric ? ' on' : ''}" data-metric="${k}">${v.label}</button>`).join('')}</div>
    <div class="pills">${[['4', '4 tyg.'], ['12', '12 tyg.'], ['all', 'Wszystko']].map(([k, l]) => `<button class="pill${k === range ? ' on' : ''}" data-range="${k}">${l}</button>`).join('')}</div>
    <div class="chartbox">${lineChart(pts, { unit: m.unit })}</div>
    <div class="stats"><div><b>${pts.length ? fmtV(first) : '–'}</b><span>start</span></div><div><b>${pts.length ? fmtV(lastV) : '–'}</b><span>teraz</span></div>
      <div><b class="${diff > 0 ? 'pos' : diff < 0 ? 'neg' : ''}">${diff > 0 ? '+' : ''}${fmtV(diff)}</b><span>zmiana</span></div><div><b>${pts.length ? fmtV(rec) : '–'}</b><span>rekord</span></div></div>
    <p class="muted center">${m.hint} · ${pick.ses.length} ${pick.ses.length === 1 ? 'trening' : 'treningów'} · <a href="#progres/${pick.id}">szczegóły</a></p>
  </section>`;

  // zmiana od pierwszego treningu
  const gains = items.filter((x) => x.ses.length >= 2).map((x) => {
    const f = x.ses[0], l = x.ses[x.ses.length - 1];
    const free = x.e.bw && x.ses.every((y) => y.kg === 0);
    const a = free ? f.reps : f.e1, b = free ? l.reps : l.e1;
    return { x, free, f, l, pct: a ? ((b - a) / a) * 100 : 0 };
  }).sort((p, q) => q.pct - p.pct);
  const gainHtml = gains.length ? `<section class="card list"><h3>Zmiana od pierwszego treningu</h3>${gains.map(({ x, free, f, l, pct }) => `<a class="li row2" href="#progres/${x.id}">
      <span>${x.e.name}<small>${free ? `${f.reps} → ${l.reps} powt.` : `${fmtV(f.kg)} → ${fmtV(l.kg)} kg`} · ${x.ses.length}×</small></span>
      <span class="${pct > 0.5 ? 'pos' : pct < -0.5 ? 'neg' : ''}">${spark(x.ses.map((y) => (free ? y.reps : y.e1)))} ${pct > 0 ? '+' : ''}${Math.round(pct)}%</span></a>`).join('')}</section>` : '';

  // rekordy
  const prs = [];
  for (const x of items) {
    let best = 0;
    x.ses.forEach((y, i) => { const v = x.e.bw && y.kg === 0 ? y.reps : y.e1; if (i > 0 && v > best * 1.001) prs.push({ date: y.date, name: x.e.name, v, kg: y.kg, reps: y.reps, free: x.e.bw && y.kg === 0 }); best = Math.max(best, v); });
  }
  prs.sort((a, b) => (a.date < b.date ? 1 : -1));
  const prHtml = prs.length ? `<section class="card list"><h3>Ostatnie rekordy</h3>${prs.slice(0, 8).map((r) => `<div class="li row2"><span>${r.name}<small>${shortDate(r.date)}</small></span><span>🏆 ${r.free ? r.reps + ' powt.' : fmtV(r.kg) + ' kg × ' + r.reps}</span></div>`).join('')}</section>` : '';

  // stoi w miejscu
  const stuck = items.filter((x) => x.ses.length >= 4).map((x) => {
    const v = x.ses.map((y) => (x.e.bw && y.kg === 0 ? y.reps : y.e1));
    const before = Math.max(...v.slice(0, -3)), recent = Math.max(...v.slice(-3));
    return { x, stuck: recent <= before * 1.001 };
  }).filter((r) => r.stuck);
  const stuckHtml = stuck.length ? `<section class="card list"><h3>Bez rekordu od 3 treningów</h3><p class="muted">Rozważ więcej powtórzeń przy tym samym ciężarze, dłuższą przerwę albo zmianę ćwiczenia.</p>${stuck.map((r) => `<a class="li" href="#progres/${r.x.id}"><span>${r.x.e.name}</span></a>`).join('')}</section>` : '';

  // ostatnie treningi: sprawdzenie, co faktycznie zostało zapisane
  const recent = list.filter(isDone).slice(0, 7);
  const recHtml = `<section class="card list"><h3>Ostatnie treningi</h3><p class="muted">Co dokładnie zapisałeś. Dotknij dzień, żeby poprawić.</p>${recent.map((w) => `<a class="li" href="#dzis/${w.date}"><span><b>${WEEKDAYS[dow(w.date)]} ${shortDate(w.date)}</b></span>${
    Object.entries(w.ex).filter(([, e]) => doneSets(e).length).map(([id, e]) => `<small>${exOf(id).name}: ${doneSets(e).map((x) => `${kgStr(num(x.kg))}×${x.reps}`).join(', ')}</small>`).join('')}</a>`).join('')}</section>`;

  main.innerHTML = `<header class="top"><h1>Progres</h1></header>${dupHtml}${chartCard}${gainHtml}${prHtml}${stuckHtml}${recHtml}`;

  const setP = async (patch) => { await saveSetting('prog', { ...S.prog, ...patch }); viewProgress(); };
  $('#pEx').onchange = (e) => setP({ ex: e.target.value });
  main.querySelectorAll('[data-metric]').forEach((b) => b.onclick = () => setP({ metric: b.dataset.metric }));
  main.querySelectorAll('[data-range]').forEach((b) => b.onclick = () => setP({ range: b.dataset.range }));
  main.querySelectorAll('[data-from]').forEach((b) => b.onclick = async () => {
    const f = b.dataset.from, to = b.dataset.to;
    if (!confirm(`Połączyć „${exOf(f).name}” z „${exOf(to).name}”? Cała historia pierwszego przejdzie do drugiego.`)) return;
    await applyMerge({ [f]: to });
    viewProgress();
  });
}

function viewExercise(id) {
  const ex = exOf(id);
  const hist = list.filter((w) => w.ex?.[id] && doneSets(w.ex[id]).length).reverse();
  const unweightedBw = ex.bw && hist.every((w) => doneSets(w.ex[id]).every((s) => num(s.kg) === 0));
  const best = [], maxKg = [];
  let rBest = { v: 0 }, rKg = { v: 0 }, rReps = { v: 0 };
  for (const w of hist) {
    const sets = doneSets(w.ex[id]);
    const b = bestOf(id, sets); best.push({ x: w.date, y: b });
    const mk = Math.max(...sets.map((s) => num(s.kg))); maxKg.push({ x: w.date, y: mk });
    if (b > rBest.v) rBest = { v: b, d: w.date };
    if (mk > rKg.v) rKg = { v: mk, d: w.date };
    for (const s of sets) if (num(s.reps) > rReps.v) rReps = { v: num(s.reps), d: w.date, kg: num(s.kg) };
  }
  const rec = (label, r, unit) => `<div><b>${r.v ? kgStr(Math.round(r.v * 10) / 10) + unit : '–'}</b><span>${label}${r.d ? '<br>' + shortDate(r.d) : ''}</span></div>`;
  const histHtml = [...hist].reverse().slice(0, 20).map((w) =>
    `<a class="li" href="#dzis/${w.date}"><span>${shortDate(w.date)} · ${w.ex[id].lo}–${w.ex[id].hi}</span><small>${doneSets(w.ex[id]).map((s) => `${kgStr(num(s.kg))}×${s.reps}`).join(', ')}</small></a>`).join('');
  main.innerHTML = `
    <header class="top"><a class="back" href="#progres">← Progres</a><h1>${ex.name}</h1><div class="sub"><span class="tag ${ex.group}">${GROUP_LABEL[ex.group]}</span></div></header>
    <div class="stats card">
      ${unweightedBw ? rec('najwięcej powt.', rReps, '') : rec('szac. 1RM', rBest, ' kg') + rec('najcięższa seria', rKg, ' kg')}
      ${unweightedBw ? '' : rec('najwięcej powt.', rReps, '')}
    </div>
    <section class="card"><h3>${unweightedBw ? 'Najlepsza seria (powtórzenia)' : 'Szacowany 1RM'}</h3>${lineChart(best, { unit: unweightedBw ? 'powt.' : 'kg' })}</section>
    ${unweightedBw ? '' : `<section class="card"><h3>Najcięższa seria (kg)</h3>${lineChart(maxKg, { unit: 'kg', color: 'var(--accent2)' })}</section>`}
    ${hist.length ? `<button class="btn wide" id="mergeBtn">To samo ćwiczenie co inne? Połącz</button>` : ''}
    <section class="card list"><h3>Historia</h3>${histHtml || '<div class="empty">Jeszcze nie robione.</div>'}</section>`;
  $('#mergeBtn')?.addEventListener('click', () => openMerge(id));
}

function openMerge(cid) {
  const el = openSheet(`
    <h2>Połącz: ${exOf(cid).name}</h2>
    <p class="muted">Wybierz ćwiczenie, z którym to jest to samo. Cała historia „${exOf(cid).name}” przejdzie do niego i zniknie to osobne ćwiczenie.</p>
    <div class="form"><label>Szukaj<input id="mq" type="search" placeholder="np. pec deck" autocomplete="off"></label></div>
    <div class="opts" id="mres"></div>
    <button class="btn wide" data-close>Anuluj</button>`);
  const draw = () => {
    const toks = el.querySelector('#mq').value.trim().split(/\s+/).map(norm).filter(Boolean);
    const hits = Object.entries({ ...EXERCISES, ...CUSTOM }).filter(([id, e]) => id !== cid && !S.alias[id] && toks.every((t) => norm(e.name).includes(t))).slice(0, 30);
    el.querySelector('#mres').innerHTML = hits.map(([id, e]) => `<button class="opt" data-into="${id}"><span>${e.name}</span></button>`).join('') || '<div class="empty">Nic nie pasuje.</div>';
    el.querySelectorAll('[data-into]').forEach((b) => b.onclick = async () => {
      const to = b.dataset.into;
      if (!confirm(`Połączyć „${exOf(cid).name}” z „${exOf(to).name}”?`)) return;
      await applyMerge({ [cid]: to });
      el.hidden = true;
      location.hash = '#progres/' + to;
      route();
    });
  };
  el.querySelector('#mq').oninput = draw;
  draw();
}

// ---------- CIAŁO ----------
let urls = [];
async function viewBody() {
  const ms = (await db.all('measurements')).sort((a, b) => (a.date < b.date ? -1 : 1));
  const photos = (await db.all('photos')).sort((a, b) => (a.date < b.date ? 1 : -1));
  urls.forEach(URL.revokeObjectURL); urls = [];
  const wPts = ms.filter((m) => m.weight).map((m) => ({ x: m.date, y: m.weight }));
  const aPts = ms.filter((m) => m.arm).map((m) => ({ x: m.date, y: m.arm }));
  const last = ms[ms.length - 1];
  const grid = photos.map((p) => { const u = URL.createObjectURL(p.blob); urls.push(u); return `<button class="ph" data-id="${p.id}"><img src="${u}" alt=""><span>${shortDate(p.date)}</span></button>`; }).join('');
  main.innerHTML = `
    <header class="top"><h1>Ciało</h1></header>
    <section class="card">
      <h3>Nowy pomiar</h3>
      <form id="mform" class="form">
        <label>Data<input type="date" name="date" value="${today()}" required></label>
        <label>Waga (kg)<input name="weight" inputmode="decimal" placeholder="${last?.weight ? kgStr(last.weight) : ''}"></label>
        <label>Obwód ramienia (cm)<input name="arm" inputmode="decimal" placeholder="${last?.arm ? kgStr(last.arm) : ''}"></label>
        <button class="btn primary">Zapisz</button>
      </form>
      <p class="muted">Obwód mierz rano, ramię napięte, w najszerszym miejscu, zawsze tą samą ręką.</p>
    </section>
    <section class="card"><h3>Obwód ramienia (cm)</h3>${lineChart(aPts, { unit: 'cm', color: 'var(--biceps)' })}</section>
    <section class="card"><h3>Waga (kg)</h3>${lineChart(wPts, { unit: 'kg' })}</section>
    <section class="card">
      <div class="row-h"><h3>Zdjęcia</h3><label class="btn small">+ Dodaj<input type="file" accept="image/*" id="photoIn" hidden></label></div>
      ${photos.length > 1 ? '<p class="muted">Dotknij dwa zdjęcia, żeby je porównać.</p>' : ''}
      <div class="photos">${grid || '<div class="empty">Brak zdjęć.</div>'}</div>
    </section>
    ${ms.length ? `<section class="card list"><h3>Pomiary</h3>${[...ms].reverse().map((m) => `<div class="li"><span>${shortDate(m.date)}</span><small>${m.weight ? kgStr(m.weight) + ' kg' : ''} ${m.arm ? '· ' + kgStr(m.arm) + ' cm' : ''} <button class="link danger" data-delm="${m.date}">usuń</button></small></div>`).join('')}</section>` : ''}`;

  $('#mform').onsubmit = async (ev) => {
    ev.preventDefault();
    const f = new FormData(ev.target);
    const old = (await db.get('measurements', f.get('date'))) || { date: f.get('date') };
    const w = num(f.get('weight')), a = num(f.get('arm'));
    if (!w && !a) return;
    if (w) old.weight = w; if (a) old.arm = a;
    await db.put('measurements', old);
    viewBody();
  };
  $('#photoIn').onchange = async (ev) => {
    const file = ev.target.files[0]; if (!file) return;
    const blob = await shrink(file, 1080);
    await db.put('photos', { date: today(), blob });
    viewBody();
  };
  let picked = [];
  main.onclick = async (ev) => {
    const dm = ev.target.dataset.delm;
    if (dm && confirm(`Usunąć pomiar z ${shortDate(dm)}?`)) { await db.del('measurements', dm); return viewBody(); }
    const ph = ev.target.closest('.ph'); if (!ph) return;
    ph.classList.toggle('sel');
    picked = [...main.querySelectorAll('.ph.sel')];
    if (picked.length === 1 && photos.length === 1) showPhoto(photos[0]);
    if (picked.length === 2) {
      const [a, b] = picked.map((p) => photos.find((x) => x.id === +p.dataset.id)).sort((x, y) => (x.date < y.date ? -1 : 1));
      picked.forEach((p) => p.classList.remove('sel'));
      openSheet(`<div class="compare">${[a, b].map((p) => `<figure><img src="${urls[photos.indexOf(p)]}"><figcaption>${shortDate(p.date)}</figcaption></figure>`).join('')}</div>
        <div class="row-h"><button class="link danger" data-delp="${a.id}">usuń ${shortDate(a.date)}</button><button class="link danger" data-delp="${b.id}">usuń ${shortDate(b.date)}</button></div>
        <button class="btn primary wide" data-close>Zamknij</button>`);
      bindPhotoDelete();
    }
  };
  function showPhoto(p) {
    main.querySelector('.ph.sel')?.classList.remove('sel');
    openSheet(`<figure class="one"><img src="${urls[photos.indexOf(p)]}"><figcaption>${shortDate(p.date)}</figcaption></figure>
      <button class="link danger" data-delp="${p.id}">usuń zdjęcie</button><button class="btn primary wide" data-close>Zamknij</button>`);
    bindPhotoDelete();
  }
  function bindPhotoDelete() {
    $('#sheet').querySelectorAll('[data-delp]').forEach((b) => b.onclick = async () => {
      if (!confirm('Usunąć to zdjęcie?')) return;
      await db.del('photos', +b.dataset.delp); $('#sheet').hidden = true; viewBody();
    });
  }
}

async function shrink(file, max) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((r) => c.toBlob(r, 'image/jpeg', 0.82));
}

// ---------- USTAWIENIA ----------
function viewSettings() {
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  main.innerHTML = `
    <header class="top"><h1>Ustawienia</h1></header>
    ${standalone ? '' : `<section class="card hint"><b>Zainstaluj na iPhonie:</b> w Safari przycisk Udostępnij → „Do ekranu początkowego”. Wtedy apka otwiera się na pełnym ekranie i działa bez internetu.</section>`}
    <section class="card form">
      <label>Start planu (tydzień 1)<input type="date" id="sStart" value="${S.start}"></label>
      <label>Po 4. tygodniu
        <select id="sAfter">
          <option value="stay"${S.after4 === 'stay' ? ' selected' : ''}>zostaje 4 serie</option>
          <option value="deload"${S.after4 === 'deload' ? ' selected' : ''}>tydzień deloadu (2 serie), potem od nowa</option>
          <option value="restart"${S.after4 === 'restart' ? ' selected' : ''}>od nowa od tygodnia 1</option>
        </select></label>
      <label>Krok ciężaru (kg)<input id="sStep" inputmode="decimal" value="${kgStr(S.step)}"></label>
      <label>Przerwa między seriami (s)<input id="sRest" inputmode="numeric" value="${S.rest}"></label>
    </section>
    <section class="card">
      <h3>Kopia danych</h3>
      <p class="muted">Dane są tylko w tym telefonie. iPhone potrafi je wyczyścić, więc raz w tygodniu zapisz kopię w Plikach albo iCloud.<br>Ostatnia kopia: <b>${S.lastBackup ? niceDate(S.lastBackup.slice(0, 10)) : 'nigdy'}</b></p>
      <button class="btn primary wide" id="exp">Zrób kopię</button>
      <label class="btn wide">Wczytaj kopię<input type="file" accept="application/json,.json" id="imp" hidden></label>
    </section>
    <p class="muted center">Plan: Jeff Nippard, Daily Arm Training Program.</p>`;
  const save = (k, v) => saveSetting(k, v);
  $('#sStart').onchange = (e) => e.target.value && save('start', e.target.value);
  $('#sAfter').onchange = (e) => save('after4', e.target.value);
  $('#sStep').onchange = (e) => num(e.target.value) > 0 && save('step', num(e.target.value));
  $('#sRest').onchange = (e) => num(e.target.value) > 0 && save('rest', Math.round(num(e.target.value)));
  $('#exp').onclick = exportData;
  $('#imp').onchange = importData;
}

const toDataUrl = (blob) => new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(blob); });

async function exportData() {
  const photos = await Promise.all((await db.all('photos')).map(async (p) => ({ id: p.id, date: p.date, data: await toDataUrl(p.blob) })));
  const data = { app: 'trening-ramiona', version: 1, exportedAt: new Date().toISOString(), settings: S,
    workouts: await db.all('workouts'), measurements: await db.all('measurements'), photos };
  const name = `trening-kopia-${today()}.json`;
  const file = new File([JSON.stringify(data)], name, { type: 'application/json' });
  try {
    if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: name });
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click(); }
  } catch (e) { if (e.name === 'AbortError') return; alert('Nie udało się zapisać kopii: ' + e.message); return; }
  await saveSetting('lastBackup', new Date().toISOString());
  viewSettings();
}

async function importData(ev) {
  const file = ev.target.files[0]; if (!file) return;
  let data;
  try { data = JSON.parse(await file.text()); } catch { return alert('To nie jest plik kopii.'); }
  if (data.app !== 'trening-ramiona') return alert('To nie jest plik kopii tej apki.');
  if (!confirm(`Wczytać kopię z ${niceDate(data.exportedAt.slice(0, 10))}? Obecne dane zostaną zastąpione (${data.workouts.length} treningów, ${data.photos.length} zdjęć).`)) return;
  for (const s of ['workouts', 'measurements', 'photos']) await db.clear(s);
  for (const w of data.workouts) await db.put('workouts', w);
  for (const m of data.measurements) await db.put('measurements', m);
  for (const p of data.photos) await db.put('photos', { id: p.id, date: p.date, blob: await (await fetch(p.data)).blob() });
  for (const [k, v] of Object.entries(data.settings || {})) await saveSetting(k, v);
  Object.assign(CUSTOM, S.custom);
  const ws = await db.all('workouts');
  byDate = new Map(ws.map((w) => [w.date, w])); resort();
  alert('Kopia wczytana.');
  location.hash = '#dzis';
}

init();
