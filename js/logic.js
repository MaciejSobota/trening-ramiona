import { DAYS, ex } from './plan.js';

// ---------- daty (lokalne, bez stref) ----------
export const pad = (n) => String(n).padStart(2, '0');
export const fmt = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => fmt(new Date());
export function parse(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
export function addDays(s, n) { const d = parse(s); d.setDate(d.getDate() + n); return fmt(d); }
export function diffDays(a, b) {
  const [ya, ma, da] = a.split('-').map(Number), [yb, mb, db] = b.split('-').map(Number);
  return Math.round((Date.UTC(yb, mb - 1, db) - Date.UTC(ya, ma - 1, da)) / 86400000);
}
export const dow = (s) => parse(s).getDay();
// Plan idzie według dnia tygodnia (od 16.12.2026 bez przesunięcia): pn = poniedziałek z planu. planKey = numer dnia w DAYS.
export const planKey = (s) => dow(s);
export const planDay = (s) => DAYS[planKey(s)];
export const WEEKDAYS = ['Niedziela', 'Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota'];
const plDate = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'long' });
const plShort = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'short' });
export const niceDate = (s) => plDate.format(parse(s));
export const shortDate = (s) => plShort.format(parse(s));

// ---------- tygodnie programu ----------
const BASE = [2, 3, 4, 4];
export function weekInfo(date, st) {
  const d = diffDays(st.start, date);
  if (d < 0) return { week: 0, armSets: 2, label: 'przed startem planu' };
  const week = Math.floor(d / 7) + 1;
  if (week <= 4) return { week, armSets: BASE[week - 1], label: `tydzień ${week}` };
  if (st.after4 === 'restart') {
    const pos = (week - 1) % 4;
    return { week, armSets: BASE[pos], label: `tydzień ${week} · cykl ${Math.floor((week - 1) / 4) + 1}, tydz. ${pos + 1}` };
  }
  if (st.after4 === 'deload') {
    const pos = (week - 1) % 5;
    if (pos === 4) return { week, armSets: 2, deload: true, label: `tydzień ${week} · deload` };
    return { week, armSets: BASE[pos], label: `tydzień ${week} · cykl ${Math.floor((week - 1) / 5) + 1}, tydz. ${pos + 1}` };
  }
  return { week, armSets: 4, label: `tydzień ${week}` };
}
export const setsFor = (item, wi) => (item.sets === 'arm' ? wi.armSets : item.sets);

// ---------- liczenie ----------
export const e1rm = (kg, reps) => (kg > 0 && reps > 0 ? kg * (1 + reps / 30) : 0);
export const num = (v) => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : 0; };
export const kgStr = (n) => (Math.round(n * 100) / 100).toString().replace('.', ',');

export const doneSets = (exRec) => (exRec?.sets || []).filter((s) => s.done);
export const isDone = (w) => !!w && Object.values(w.ex || {}).some((e) => doneSets(e).length);

// workouts: tablica posortowana malejąco po dacie
export function previous(workouts, exId, lo, hi, before) {
  for (const w of workouts) {
    if (w.date >= before) continue;
    const e = w.ex?.[exId];
    if (e && e.lo === lo && e.hi === hi && doneSets(e).length) return { date: w.date, sets: doneSets(e) };
  }
  return null;
}

export function suggestion(prev, item, step, exId = item.ex) {
  const bw = ex(exId).bw;
  const { lo, hi } = item;
  if (!prev) return { kg: bw ? 0 : '', text: bw ? `Pierwszy raz: masa ciała, celuj w ${lo}–${hi} powt.` : `Pierwszy raz: dobierz ciężar na ${lo}–${hi} powt., 1–2 w zapasie.` };
  const sets = prev.sets;
  const kg = Math.max(...sets.map((s) => num(s.kg)));
  const allTop = sets.every((s) => num(s.reps) >= hi);
  const anyLow = sets.some((s) => num(s.reps) < lo);
  if (allTop) {
    if (bw) return { kg, up: true, text: `Ostatnio wszystkie serie na ${hi}+. Dodaj obciążenie (pas lub plecak) albo utrudnij.` };
    return { kg: kg + step, up: true, text: `Ostatnio wszystkie serie na ${hi}+. Dziś +${kgStr(step)} kg → ${kgStr(kg + step)} kg.` };
  }
  if (anyLow) return { kg, text: `Zostań przy ${bw && !kg ? 'masie ciała' : kgStr(kg) + ' kg'}, dobij każdą serię do ${lo}.` };
  return { kg, text: `Zostań przy ${bw && !kg ? 'masie ciała' : kgStr(kg) + ' kg'}, celuj w więcej powtórzeń (do ${hi}).` };
}

export function volume(w) {
  let v = 0;
  for (const e of Object.values(w.ex || {})) for (const s of doneSets(e)) v += num(s.kg) * num(s.reps);
  return v;
}
export const setCount = (w) => Object.values(w.ex || {}).reduce((a, e) => a + doneSets(e).length, 0);

// najlepszy wynik serii dla ćwiczenia: e1RM albo (dla masy ciała bez obciążenia) powtórzenia
export function bestOf(exId, sets) {
  const bw = ex(exId).bw;
  let best = 0;
  for (const s of sets) {
    const kg = num(s.kg), r = num(s.reps);
    const v = bw && kg === 0 ? r : e1rm(kg, r);
    best = Math.max(best, v);
  }
  return best;
}

export function bestBefore(workouts, exId, before) {
  let best = 0;
  for (const w of workouts) if (w.date < before && w.ex?.[exId]) best = Math.max(best, bestOf(exId, doneSets(w.ex[exId])));
  return best;
}

export function streak(byDate) {
  let d = today();
  if (!isDone(byDate.get(d))) d = addDays(d, -1);
  let n = 0;
  while (isDone(byDate.get(d))) { n++; d = addDays(d, -1); }
  return n;
}

// Rekord kopiuje strukturę dnia z planu dla danej daty.
// w.swap: {ćwiczenie z planu: ćwiczenie faktycznie robione}; perm: zamiany na stałe {"dzień:ćwiczenie": zamiennik}.
export function ensureWorkout(w, date, wi, perm = {}) {
  const day = planDay(date), key = planKey(date);
  w = w || { date, ex: {} };
  w.dow = dow(date);
  w.week = wi.week;
  w.swap ||= {};
  for (const it of day.items) {
    if (!w.swap[it.ex]) w.swap[it.ex] = w.ex[it.ex] ? it.ex : perm[`${key}:${it.ex}`] || it.ex;
    const e = (w.ex[w.swap[it.ex]] ||= { lo: it.lo, hi: it.hi, sets: [] });
    const n = setsFor(it, wi);
    while (e.sets.length < n) e.sets.push({ kg: '', reps: '', done: false });
  }
  return w;
}
