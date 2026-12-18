/* Planning, rebuilt in the app's look: pick a unit, see its whole sequence of learning week by week, build the lessons,
   tick off what's taught for each group, and see where every unit sits in the year. The sequence is stored exactly as
   before (data/users/<me>/seqs), so nothing is lost. The Word downloads, lesson pack, student pages and end of unit
   assessment still use the tried and tested code from before, run out of sight and shown in this page's own panels. */
import {isLead, S, $, $$, esc, icon, seqs, saveSeq, lessons, toast, classes, ai, json, rawDoc, myBits, saveBits, loadAll} from "./core.js?v=329";
import {subjects, assignmentsFor, asgOv, saveAsgOv} from "./subjects.js?v=329";
import {buildRow} from "./build.js?v=329";
import {runQuiet, shareBridge} from "./full.js?v=329";
import * as extras from "./extras.js?v=329";
import {go} from "./main.js?v=329";

const KINDS = ["Teaching new content", "Assignment workshop", "Practical", "Revision / catch-up"];
const KCOL = {"Teaching new content": "#2F6FDB", "Assignment workshop": "#C25E00", "Practical": "#0B8A4C", "Revision / catch-up": "#7E3FBF"};
const PRESETS = {2026: {start: "2026-09-07", hols: ["2026-10-19", "2026-10-26", "2026-12-21", "2026-12-28", "2027-02-15", "2027-03-29", "2027-04-05", "2027-05-31"]}};
const UI = {edit: false, busy: "", queue: [], done: 0, arm: "", open: null, msg: ""};

/* ---------- dates ---------- */
const pad = n => String(n).padStart(2, "0"), iso = d => d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate());
const add = (s, n) => { const d = new Date(s + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
const monday = s => { const d = new Date(s + "T00:00:00Z"); if(isNaN(d)) return ""; d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7); return iso(d); };
const todayIso = () => { const n = new Date(); return n.getFullYear() + "-" + pad(n.getMonth() + 1) + "-" + pad(n.getDate()); };
const fmt = s => s ? new Date(s + "T00:00:00Z").toLocaleDateString("en-GB", {day: "numeric", month: "short", timeZone: "UTC"}) : "";
const acYear = () => { const n = new Date(); return n.getMonth() >= 7 ? n.getFullYear() : n.getFullYear() - 1; };
/* a holiday is either a week's Monday (how the classic app kept them) or {name, from, to} from Settings: a week is skipped when three or more of its weekdays are in the holiday */
function holSet(list){ const out = new Set(); (list || []).forEach(h => { if(typeof h === "string") return out.add(h); if(!h || !h.from || !h.to) return; for(let m = monday(h.from), k = 0; m && m <= h.to && k < 60; m = add(m, 7), k++){ let n = 0; for(let d = 0; d < 5; d++){ const x = add(m, d); if(x >= h.from && x <= h.to) n++; } if(n >= 3) out.add(m); } }); return out; }
function cal(){ const c = rawDoc("calendar") || {}, own = c.custom && c.start && c.start >= acYear() + "-07-15", mine = own || !!(c.custom && (c.hols || []).some(h => String((h && h.to) || h || "") >= acYear() + "-08-01")), p = PRESETS[acYear()];
  let start = own ? c.start : p ? p.start : ""; if(!start){ const d = new Date(Date.UTC(acYear(), 8, 1)); while(d.getUTCDay() !== 1) d.setUTCDate(d.getUTCDate() + 1); start = iso(d); }
  return {start, hols: holSet(mine ? c.hols : p ? p.hols : [])}; }
function weeks(n){ const c = cal(), out = []; let d = c.start; for(let g = 0; out.length < n && g < 400; g++){ if(!c.hols.has(d)) out.push(d); d = add(d, 7); } return out; }
const yearEnd = () => add(cal().start, 41 * 7);

/* ---------- the unit and its sequence ---------- */
const aimLetters = code => String(code).split(".")[0].replace(/\d/g, "").split("");
const gradeOf = code => (String(code).split(".")[1] || "").charAt(0).toLowerCase();
const keyOf = (L, u) => [L.s, L.l, u.t].join("|");
function autoSeq(L, u){ const aims = Object.keys(u.a || {}), by = {}, rows = [], covered = new Set(), tasks = [];
  u.c.forEach(c => { const a = aimLetters(c[0]).slice().reverse().find(x => aims.includes(x)) || aims[0] || "?"; (by[a] = by[a] || []).push(c); });
  assignmentsFor(L, u).forEach(b => Object.entries(b.tasks || {}).forEach(([task, codes]) => tasks.push({b, task, codes, done: false})));
  const flush = () => tasks.forEach(t => { if(t.done || !t.codes.every(c => covered.has(c))) return; t.done = true;
    rows.push({title: `Assignment workshop: ${t.b.t}, ${t.task}`, focus: `Learners make progress on ${t.task} of ${t.b.a} using what they have been taught.`, criteria: t.codes.filter(c => u.c.some(x => x[0] === c)), kind: "Assignment workshop", activity: `Independent work on ${t.task} with one-to-one feedback`, check: "Progress checked against the task checklist", briefId: t.b.id, task: t.task}); });
  const short = s => { s = String(s); return s.length > 64 ? s.slice(0, 61).replace(/\s+\S*$/, "") + "..." : s; };
  const push = (g, stretch) => { rows.push({title: (stretch ? "Stretch: " : "") + short(g[0][1]), focus: g.map(c => c[1]).join("; "), criteria: g.map(c => c[0]), kind: stretch ? "Practical" : "Teaching new content", activity: "", check: ""}); g.forEach(c => covered.add(c[0])); };
  Object.keys(by).sort((a, b) => aims.indexOf(a) - aims.indexOf(b)).forEach(a => { const P = by[a].filter(c => !/[md]/.test(gradeOf(c[0]))), MD = by[a].filter(c => /[md]/.test(gradeOf(c[0])));
    for(let i = 0; i < P.length; i += 2) push(P.slice(i, i + 2)); for(let i = 0; i < MD.length; i += 3) push(MD.slice(i, i + 3), true); flush(); });
  tasks.forEach(t => { if(!t.done) t.codes.forEach(c => covered.add(c)); }); flush();
  if(rows.length) rows.push({title: "Review, catch-up and resubmission", focus: "Learners close gaps, act on feedback and finish outstanding evidence for the unit.", criteria: [], kind: "Revision / catch-up", activity: "Targeted catch-up from the gaps on the tracker", check: "Tracker updated for every learner"});
  return {key: keyOf(L, u), course: L.s, level: L.l, unit: u.t, perWeek: 1, rows, auto: true}; }
const seqFor = (L, u) => seqs()[keyOf(L, u)] || autoSeq(L, u);
const gOf = (s, g) => g ? ((s.g || {})[g] || {}) : s;
function gSet(s, g, k, v){ if(g){ s.g = s.g || {}; s.g[g] = s.g[g] || {}; s.g[g][k] = v; } else s[k] = v; }
const taughtOf = (s, g) => { const t = gOf(s, g).taught; return new Set(Array.isArray(t) ? t : t && typeof t === "object" ? Object.keys(t).filter(k => t[k]) : []); };
function autoStart(s, L, u){ const dues = assignmentsFor(L, u).filter(x => x.due).sort((a, b) => a.due.localeCompare(b.due)); if(!dues.length) return 1;
  const pw = s.perWeek || 1, last = monday(dues[dues.length - 1].due); let idx = -1; weeks(80).forEach((d, i) => { if(d <= last) idx = i; }); if(idx < 0) return 1;
  let ws = -1; s.rows.forEach((r, i) => { if(r.kind === "Assignment workshop") ws = i; }); return Math.max(1, idx + 1 - (ws >= 0 ? Math.floor(ws / pw) : Math.ceil(s.rows.length / pw) - 1)); }
const startOf = (s, g, L, u) => Math.max(1, gOf(s, g).startWeek || s.startWeek || autoStart(s, L, u));
function builtMap(s){ const have = new Set(lessons().map(l => l.id)), m = {}; s.rows.forEach((r, i) => { if(r.lessonId && have.has(r.lessonId)) m[i] = r.lessonId; });
  lessons().forEach(l => { if(l.course && l.course !== s.course) return; const L = l.get(), q = L && L.meta && L.meta.seq; if(q && q.key === s.key && q.i != null && !m[q.i]) m[q.i] = l.id; }); return m; }
async function ensure(s){ if(!s.auto && seqs()[s.key]) return s; delete s.auto; await saveSeq(s); return s; }
const groupsList = () => { const g = rawDoc("groups"), names = (g && Array.isArray(g.names) ? g.names : []); return [...new Set([...classes().map(c => c.name), ...names])].filter(Boolean); };

/* ---------- fix the dates: assignment workshops that sit outside their assignment's dates, and hand-out or hand-in dates that land in a holiday ---------- */
function dateIssues(s, L, u, g){ const asg = assignmentsFor(L, u), pw = s.perWeek || 1, sw = startOf(s, g, L, u), all = weeks(sw - 1 + 120), hol = cal().hols;
  const wkOf = (d, after) => { const m = monday(d); let k = -1; if(after) k = all.findIndex(x => x >= m); else all.forEach((x, i) => { if(x <= m) k = i; }); return k < 0 ? null : k - (sw - 1); };
  const briefOf = r => { if(r.kind !== "Assignment workshop") return null; const byId = r.briefId && asg.find(a => a.id === r.briefId); if(byId) return byId; let best = null, n = 0; asg.forEach(a => { const k = (r.criteria || []).filter(c => (a.codes || []).includes(c)).length; if(k > n){ n = k; best = a; } }); return best; };
  const rows = []; s.rows.forEach((r, i) => { const a = briefOf(r); if(!a) return; const ow = a.out ? wkOf(a.out, true) : null, dw = a.due ? wkOf(a.due, false) : null, w = Math.floor(i / pw), lo = ow == null ? 0 : Math.max(0, ow), hi = dw == null ? Infinity : dw; if(ow != null && w < ow) rows.push({i, row: r, lo, hi, why: "early"}); else if(dw != null && w > dw && dw >= 0) rows.push({i, row: r, lo, hi, why: "late"}); });
  const dates = []; asg.forEach(a => { if(!a.id) return; ["out", "due"].forEach(k => { if(a[k] && hol.has(monday(a[k]))) dates.push({a, k}); }); });
  return {rows, dates}; }
function datesHtml(s, L, u, g){ const di = dateIssues(s, L, u, g), nE = di.rows.filter(x => x.why === "early").length, nL = di.rows.length - nE, nD = di.dates.length, bits = [nE ? `${nE} assignment workshop${nE === 1 ? " comes" : "s come"} before the hand-out` : "", nL ? `${nL} assignment workshop${nL === 1 ? " comes" : "s come"} after the hand-in` : "", nD ? `${nD} hand-out or hand-in date${nD === 1 ? " lands" : "s land"} in a holiday` : ""].filter(Boolean);
  if(bits.length) return `<div class="callout" id="plDates" style="margin:12px 0 0"><span>📅</span><div><b>The dates don't line up.</b> ${bits.join(", ")}.<p style="margin-top:8px"><button class="btn sm pri" data-fixdates ${UI.busy ? "disabled" : ""}>Fix the dates</button> <span class="small">Workshops move into the weeks between hand-out and hand-in. A date in a holiday moves to the nearest teaching week.</span></p></div></div>`;
  return UI.undoDates && UI.undoDates.key === s.key ? `<div class="callout green" id="plDates" style="margin:12px 0 0"><span>✅</span><div>${esc(UI.undoDates.say)} <button class="btn sm" data-undodates>Undo</button></div></div>` : ""; }
async function fixDates(o){ const {L, u, g} = o, s = seqFor(L, u), before = {rows: s.rows.slice(), ov: JSON.parse(JSON.stringify(asgOv()))}, first = dateIssues(s, L, u, g), nR = first.rows.length, nD = first.dates.length; if(!nR && !nD) return;
  try{ if(nD){ const ov = asgOv(), all = weeks(160); first.dates.forEach(({a, k}) => { const m = monday(a[k]), to = k === "due" ? (() => { const p = all.filter(x => x < m).pop(); return p ? add(p, 4) : ""; })() : (all.find(x => x > m) || ""); if(to) ov[a.id] = {...(ov[a.id] || {}), [k]: to}; }); await saveAsgOv(ov); }
    const pw = s.perWeek || 1; for(let pass = 0; pass < 5; pass++){ const is = dateIssues(s, L, u, g).rows; if(!is.length) break; const mv = new Set(is.map(x => x.row)), rest = s.rows.filter(r => !mv.has(r)), want = [], used = new Set();
      is.forEach(x => { const loP = Math.max(0, x.lo * pw), hiP = Number.isFinite(x.hi) ? Math.max(loP, x.hi * pw + pw - 1) : loP; let p = x.why === "early" ? loP : hiP; while(used.has(p) && (x.why === "early" ? p < hiP : p > loP)) p += x.why === "early" ? 1 : -1; used.add(p); want.push([p, x.row]); });
      want.sort((a, b) => a[0] - b[0]).forEach(([p, r]) => rest.splice(Math.min(p, rest.length), 0, r)); s.rows = rest; }
    if(nR){ s.edited = true; await ensure(s); await saveSeq(s); }
    const left = dateIssues(s, L, u, g).rows.length; UI.undoDates = {key: s.key, ...before, say: [nR - left > 0 ? `Moved ${nR - left} workshop${nR - left === 1 ? "" : "s"} into the weeks between hand-out and hand-in.` : "", nD ? `Moved ${nD} date${nD === 1 ? "" : "s"} out of the holidays.` : ""].filter(Boolean).join(" ") || "Dates checked."};
    toast(left ? `Moved what fits. ${left} workshop${left === 1 ? "" : "s"} still sit${left === 1 ? "s" : ""} outside the dates: change Starts or the lessons a week, or move ${left === 1 ? "it" : "them"} in Edit the sequence.` : "Dates fixed.", !!left); }
  catch{ toast("Couldn't fix the dates. Only people who can change assignment dates can move them.", true); }
  redraw(); }
async function undoDates(o){ const s = seqFor(o.L, o.u), b = UI.undoDates; if(!b || b.key !== s.key) return; UI.undoDates = null; try{ s.rows = b.rows; await ensure(s); await saveSeq(s); await saveAsgOv(b.ov); toast("Put back as it was."); }catch{ toast("Couldn't undo that.", true); } redraw(); }
/* ---------- where we are ---------- */
function pick(r){ const all = subjects(), bits = myBits(), last = bits.plan || {}; const courses = [...new Set(all.map(L => L.s))];
  const c = r.q.get("c") || last.c || courses[0] || "", lv = all.filter(L => L.s === c), l = r.q.get("l") || (lv.some(L => L.l === last.l) && last.c === c ? last.l : (lv[0] || {}).l), L = lv.find(x => x.l === l) || lv[0];
  const ui = L ? Math.min(L.u.length - 1, Math.max(0, +(r.q.get("u") ?? (last.c === c && last.l === (L && L.l) ? last.u || 0 : 0)) || 0)) : 0, u = L ? L.u[ui] : null;
  const g = r.q.has("g") ? r.q.get("g") : (last.g || ""); return {courses, c, lv, L, ui, u, g}; }
const href = (o, extra) => "#planning?" + new URLSearchParams({c: o.c, l: o.L ? o.L.l : "", u: String(o.ui), g: o.g || "", ...(extra || {})});

export function render(r){ const o = pick(r); const head = `<div class="cover teal"><div class="pgicon" style="background:#0F7C86">${icon("planning", 28, "#fff")}</div></div>
  <div class="ph"><div><h1>Planning</h1><div class="props"><span class="prop"><i style="background:#0F7C86"></i>Each unit's sequence of learning, week by week</span><span class="prop">Build, teach and tick off</span></div></div><a class="btn" href="#week">This week</a></div>`;
  if(!o.L || !o.u) return head + `<div class="card"><div class="empty"><b>No subjects yet</b>Add your subjects and their units in Subjects, then plan them here.<p><a class="btn pri" href="#subjects">Subjects</a></p></div></div>`;
  const {L, u, g} = o, s = seqFor(L, u), pw = s.perWeek || 1, nW = Math.ceil(s.rows.length / pw), sw = startOf(s, g, L, u), tw = weeks(sw - 1 + Math.max(nW, 1) + 2), wDate = w => tw[sw - 1 + w] || "";
  const b = builtMap(s), nBuilt = Object.keys(b).length, taught = taughtOf(s, g), nTaught = s.rows.filter(x => x.id && taught.has(x.id)).length, asg = assignmentsFor(L, u);
  const missing = u.c.map(c => c[0]).filter(c => !s.rows.some(x => (x.criteria || []).includes(c))), thisMon = monday(todayIso()), curW = Array.from({length: nW}, (_, w) => w).find(w => wDate(w) === thisMon);
  if(!UI.open || UI.open.key !== s.key + "|" + g){ const todo = s.rows.findIndex((x, i) => !b[i]); UI.open = {key: s.key + "|" + g, set: new Set([curW != null ? curW : todo >= 0 ? Math.floor(todo / pw) : 0])}; }
  const over = Array.from({length: nW}, (_, w) => wDate(w)).filter(d => d && d > yearEnd()).length, left = s.rows.length - nBuilt;

  const picker = `<div class="card plpick"><div class="seg pl-course" role="group" aria-label="Course">${o.courses.map(c => `<a class="segb" href="${href({...o, c, L: null, ui: 0})}" aria-pressed="${c === o.c}">${esc(c)}</a>`).join("")}</div>
    <label class="lf"><span>Level</span><select class="in" data-pl="l">${o.lv.map(x => `<option ${x.l === L.l ? "selected" : ""}>${esc(x.l)}</option>`).join("")}</select></label>
    <label class="lf grow"><span>Unit <small class="muted">${o.ui + 1} of ${L.u.length}</small></span><span class="plstep">${o.ui > 0 ? `<a class="btn" href="${href({...o, ui: o.ui - 1})}" aria-label="The unit before" title="${esc(L.u[o.ui - 1].t)}">${icon("back", 15)}</a>` : `<span class="btn" aria-disabled="true">${icon("back", 15)}</span>`}<select class="in" data-pl="u">${L.u.map((x, i) => `<option value="${i}" ${i === o.ui ? "selected" : ""}>${esc(x.t)}</option>`).join("")}</select>${o.ui < L.u.length - 1 ? `<a class="btn" href="${href({...o, ui: o.ui + 1})}" aria-label="The next unit" title="${esc(L.u[o.ui + 1].t)}">${icon("next", 15)}</a>` : `<span class="btn" aria-disabled="true">${icon("next", 15)}</span>`}</span></label>
    <label class="lf"><span>Group</span><select class="in" data-pl="g"><option value="">All groups</option>${groupsList().map(x => `<option ${x === g ? "selected" : ""}>${esc(x)}</option>`).join("")}</select></label></div>`;

  /* 3.26: what to do next for this unit, so the main action is always at the top */
  const nT = s.rows.findIndex((x, i) => b[i] && !(x.id && taught.has(x.id))), nB = s.rows.findIndex((x, i) => !b[i]), short = x => esc(x.title.length > 60 ? x.title.slice(0, 58) + "…" : x.title);
  const nextUp = s.rows.length ? `<div class="plnext">${nT >= 0 ? `<div class="pln"><small>Teach next · lesson ${nT + 1}</small><b>${short(s.rows[nT])}</b><span><a class="btn sm pri" href="#board/${encodeURIComponent(b[nT])}">${icon("play", 13)} Teach</a><button class="btn sm" data-taught="${nT}">Mark taught</button></span></div>` : ""}
    ${nB >= 0 ? `<div class="pln"><small>Build next · lesson ${nB + 1}</small><b>${short(s.rows[nB])}</b><span><button class="btn sm pri" data-build="${nB}">Build lesson</button></span></div>` : `<div class="pln done"><small>Every lesson is built</small><b>${nTaught === s.rows.length ? "And every one is taught. Unit finished." : `${s.rows.length - nTaught} still to teach`}</b></div>`}
    ${curW != null ? `<button class="btn sm pln-j" data-jumpwk="${curW}">Jump to this week</button>` : ""}</div>` : "";
  const pct = s.rows.length ? Math.round(nBuilt / s.rows.length * 100) : 0, tpct = s.rows.length ? Math.round(nTaught / s.rows.length * 100) : 0;
  const hero = `<section class="plhero"><div class="plh-top"><div><small>${esc(L.s)} · ${esc(L.l)}${g ? " · " + esc(g) : ""}</small><h2>${esc(u.t)}</h2>
      <p>${s.rows.length} lessons over ${nW} week${nW === 1 ? "" : "s"} · ${s.auto ? "a starter sequence made from the criteria and briefs" : "your sequence"}${s.author && s.author.name ? ", written by " + esc(s.author.name) : ""}${wDate(0) ? ` · starts w/c ${esc(fmt(wDate(0)))}` : ""}</p></div>
      <div class="plh-rings"><div class="ring" style="--p:${pct};--c:#0B8A4C"><b>${nBuilt}</b><small>built</small></div><div class="ring" style="--p:${tpct};--c:#2F6FDB"><b>${nTaught}</b><small>taught</small></div></div></div>
    ${nextUp}
    <div class="plh-crit">${u.c.map(([c, d]) => `<span class="cc ${missing.includes(c) ? "miss" : ""}" title="${esc(d)}">${esc(c)}</span>`).join("")}${missing.length ? `<span class="small" style="color:#B4410E;font-weight:700">${missing.length} not in the sequence yet</span>` : `<span class="small" style="color:var(--green);font-weight:700">Every criterion is covered</span>`}</div>
    ${asg.length ? `<div class="plh-asg">${asg.map(a => `<div class="asgc"><b>${esc(a.a)}</b><span>${esc(a.t)}</span><small>${esc(a.codes.join(", "))}</small><small class="d">${a.out ? "Out " + esc(fmt(a.out)) : ""}${a.out && a.due ? " · " : ""}${a.due ? "Due " + esc(fmt(a.due)) : ""}${!a.out && !a.due ? "No dates yet" : ""}</small><a class="btn sm" href="#marking">Mark work</a></div>`).join("")}</div>` : ""}
    ${over ? `<div class="callout" style="margin:12px 0 0"><span>⚠️</span><div>${over} week${over === 1 ? "" : "s"} of this run past the end of the year. Start earlier, teach more lessons a week, or ask Crafticulum AI for fewer weeks.</div></div>` : ""}${datesHtml(s, L, u, g)}</section>`;

  const yw = weeks(42).filter(d => d <= yearEnd()), N = yw.length, nowCol = yw.indexOf(thisMon);
  const planner = `<div class="card ypl"><div class="card-h"><h2>The year for ${esc(L.l)}</h2><span class="small muted">Each bar is a unit. Green fills as lessons are built.</span></div><div class="ypl-in"><div class="yp2" style="--n:${N}">
    <div class="yr head"><span class="yl"></span>${yw.map((d, k) => `<span class="yc ${k === nowCol ? "now" : ""}" title="Week ${k + 1}, w/c ${fmt(d)}">${k === 0 || d.slice(5, 7) !== yw[k - 1].slice(5, 7) ? new Date(d + "T00:00:00Z").toLocaleDateString("en-GB", {month: "short", timeZone: "UTC"}) : ""}</span>`).join("")}</div>
    ${L.u.map((x, i) => { const q = seqFor(L, x), st = startOf(q, g, L, x), wk = Math.ceil(q.rows.length / (q.perWeek || 1)), bm = Object.keys(builtMap(q)).length;
      return `<div class="yr ${i === o.ui ? "cur" : ""}"><a class="yl" href="${href({...o, ui: i})}" title="${esc(x.t)}">${esc(x.t.replace(/^Unit (\d+):\s*/, "U$1 "))}<small>${bm}/${q.rows.length}</small></a>${nowCol >= 0 ? `<i class="ynow" style="grid-column:${nowCol + 2}"></i>` : ""}${wk && st <= N ? `<span class="ybar" style="grid-column:${st + 1} / span ${Math.max(1, Math.min(wk, N - st + 1))};--c:${["#2F6FDB", "#0F7C86", "#7E3FBF", "#C25E00", "#D4461E", "#0B8A4C"][i % 6]}"><i style="width:${q.rows.length ? Math.round(bm / q.rows.length * 100) : 0}%"></i></span>` : ""}${assignmentsFor(L, x).flatMap(a => [[a.out, "out"], [a.due, "due"]]).filter(z => z[0]).map(([d, k]) => { const c = yw.findIndex((w, j) => w <= monday(d) && (!yw[j + 1] || yw[j + 1] > monday(d))); return c >= 0 ? `<b class="y${k}" style="grid-column:${c + 2}" title="${k === "due" ? "Hand-in" : "Hand-out"} ${fmt(d)}"></b>` : ""; }).join("")}</div>`; }).join("")}</div></div>
    <div class="props" style="padding:0 16px 14px;margin:0"><span class="prop"><i style="background:#0B8A4C"></i>Built</span><span class="prop"><i style="background:#FFC94D"></i>Hand-out</span><span class="prop"><i style="background:#C8102E"></i>Hand-in</span><span class="prop"><i style="background:#D4461E"></i>This week</span></div>${levelActs(L, g)}</div>`;

  const q = UI.queue, busyRow = i => q.length && q[0].key === s.key && q[0].i === i, queued = i => q.some(j => j.key === s.key && j.i === i);
  const notes = gOf(s, g).notes || {};
  const rowHtml = (x, i) => { const lid = b[i], isT = !!(x.id && taught.has(x.id)), ed = UI.edit;
    if(ed) return `<div class="sqrow edit" data-row="${i}"><span class="sgrip" data-grip aria-hidden="true" title="Drag to move">⋮⋮</span><span class="snum">${i + 1}</span><div class="sbody">
      <input class="in" data-se="title" data-i="${i}" value="${esc(x.title)}" aria-label="Lesson title"><input class="in" data-se="focus" data-i="${i}" value="${esc(x.focus || "")}" placeholder="What learners will be able to do" aria-label="Focus" style="margin-top:6px">
      <div class="sqrow-ed"><select class="in" data-se="kind" data-i="${i}" aria-label="Kind">${KINDS.map(k => `<option ${k === x.kind ? "selected" : ""}>${k}</option>`).join("")}</select><div class="ccs">${u.c.map(([c, d]) => `<button class="cc tg" data-crit="${esc(c)}" data-i="${i}" aria-pressed="${(x.criteria || []).includes(c)}" title="${esc(d)}">${esc(c)}</button>`).join("")}</div></div></div>
      <div class="sact"><button class="btn sm" data-mv="-1" data-i="${i}" ${i ? "" : "disabled"} aria-label="Move earlier">↑</button><button class="btn sm" data-mv="1" data-i="${i}" ${i < s.rows.length - 1 ? "" : "disabled"} aria-label="Move later">↓</button><button class="btn sm" data-del="${i}" style="color:var(--red)">${UI.arm === "del" + i ? "Remove?" : "Remove"}</button></div></div>`;
    return `<div class="sqrow ${lid ? "built" : ""} ${isT ? "taught" : ""}"><span class="snum">${i + 1}</span><div class="sbody"><div class="st1"><b>${esc(x.title)}</b><span class="kpill" style="--k:${KCOL[x.kind] || "#676E7E"}">${esc(x.kind || "Lesson")}</span></div>
      ${x.focus && x.focus !== x.title ? `<p>${esc(x.focus)}</p>` : ""}${(x.criteria || []).length ? `<div class="ccs">${x.criteria.map(c => `<span class="cc">${esc(c)}</span>`).join("")}</div>` : ""}
      ${x.activity || x.check ? `<div class="sline">${x.activity ? `<span><i>Main activity</i>${esc(x.activity)}</span>` : ""}${x.check ? `<span><i>Check</i>${esc(x.check)}</span>` : ""}</div>` : ""}
      ${isT ? `<label class="snote"><span>Note for the next lesson</span><input class="in" data-note="${esc(x.id)}" value="${esc(notes[x.id] || "")}" placeholder="For example: fire drill, finish Task 2 next time"></label>` : ""}</div>
      <div class="sact">${busyRow(i) ? `<span class="small"><span class="spin"></span> Building</span>` : queued(i) ? `<span class="small muted">Queued</span>` : lid ? `<a class="btn sm" href="#lesson/${encodeURIComponent(lid)}">Open</a><a class="btn sm pri" href="#board/${encodeURIComponent(lid)}">${icon("play", 13)} Teach</a>` : `<button class="btn sm pri" data-build="${i}">Build lesson</button>`}
        <button class="tick ${isT ? "on" : ""}" data-taught="${i}" aria-pressed="${isT}">${isT ? "✓ Taught" : "Mark taught"}</button></div></div>`; };
  const wk = Array.from({length: nW}, (_, w) => w).map(w => { const rows = s.rows.slice(w * pw, w * pw + pw), d = wDate(w), nb = rows.filter((x, k) => b[w * pw + k]).length, nt = rows.filter(x => x.id && taught.has(x.id)).length, open = UI.edit || UI.open.set.has(w);
    return `<details class="swk ${w === curW ? "now" : ""}" data-w="${w}" ${open ? "open" : ""}><summary><b>Week ${w + 1}</b><span class="muted">${d ? "w/c " + esc(fmt(d)) : ""}</span>${w === curW ? `<span class="pill red">This week</span>` : ""}<span class="swk-r">${nt === rows.length && rows.length ? `<span class="pill blue">Taught</span>` : nb === rows.length ? `<span class="pill green">Built</span>` : `<span class="pill">${nb} of ${rows.length} built</span>`}</span></summary>${rows.map((x, k) => rowHtml(x, w * pw + k)).join("")}</details>`; }).join("");

  const menu = (label, items) => `<details class="pmenu"><summary class="btn">${label} ▾</summary><div class="pm-list">${items.map(([k, n, h, dis]) => `<button data-cl="${k}" ${dis ? "disabled" : ""}><b>${n}</b><small>${h}</small></button>`).join("")}</div></details>`;
  const controls = `<div class="card plctl"><div class="plctl-f">
      <label class="lf"><span>Lessons a week</span><select class="in" data-set="pw">${[1, 2, 3, 4, 5].map(n => `<option ${n === pw ? "selected" : ""}>${n}</option>`).join("")}</select></label>
      <label class="lf"><span>Starts${g ? " for " + esc(g) : ""}</span><select class="in" data-set="start">${weeks(42).filter(d => d <= yearEnd()).map((d, k) => `<option value="${k + 1}" ${k + 1 === sw ? "selected" : ""}>Week ${k + 1} · ${fmt(d)}</option>`).join("")}</select></label>
      <label class="lf"><span>Weeks for Crafticulum AI</span><select class="in" id="plWeeks">${Array.from({length: 39}, (_, k) => k + 2).map(n => `<option ${n === (s.weeks || nW) ? "selected" : ""}>${n}</option>`).join("")}</select></label>
      <label class="lf grow"><span>Steer <small class="muted">(optional)</small></span><input class="in" id="plSteer" value="${esc(s.steer || "")}" placeholder="For example: more practical lessons, trip in week 4"></label></div>
    <div class="plctl-b"><button class="btn pri" data-write ${UI.busy ? "disabled" : ""}>${UI.busy === "write" ? `<span class="spin"></span> Writing…` : UI.arm === "write" ? "Replace this sequence?" : s.auto ? "Write it with Crafticulum AI" : "Rewrite with Crafticulum AI"}</button>
      ${q.length ? `<button class="btn" data-stop>Stop building (${UI.done} done, ${q.length} to go)</button>` : left ? `<button class="btn" data-buildall>Build ${left === s.rows.length ? "all " + left : "the other " + left} lesson${left === 1 ? "" : "s"}</button>` : `<span class="pill green" style="align-self:center">All lessons built</span>`}
      <button class="btn ${UI.edit ? "dark" : ""}" data-edit>${UI.edit ? "Done editing" : "Edit the sequence"}</button>
      ${menu("Download", [["sol", "Sequence of learning", left ? `Build ${left} more lesson${left === 1 ? "" : "s"} to unlock it` : "On the institution's template", !!left], ["solOwn", "Fill in my own master document", "Pick your course's Word file and its weekly table is filled in", !!left], ["pack", "Lesson pack", "A PowerPoint and worksheet for every built lesson", !nBuilt], ["plan", "Assessment plan", "Every assignment in " + esc(L.l) + ", with hand-ins and the lessons that teach it"], ["copy", "Copy the sequence as text", "To paste anywhere"]])}
      ${menu("Share with students", [["shareUnit", "Unit page", nBuilt ? "Every built lesson and its tasks, by week" : "Build a lesson first", !nBuilt], ["shareTest", "End of unit assessment", "Questions on every lesson, marked straight away"]])}
      ${menu("More", [["asg", "Assignment dates", "Change hand-out and hand-in dates, add resubmissions"], ["quiz", "Quiz results", "Class scores for this unit"], ["terms", "Term dates", "In Settings, for every unit"], ["unitOut", "Save the unit as a file", "To send to a colleague, with its built lessons"], ["unitIn", "Copy a colleague's unit", "From a unit file they send you"], ["reset", "Back to the starter sequence", "Your built lessons stay in the library", s.auto]])}</div>
    ${q.length ? `<p class="small muted" style="margin:10px 0 0">Keep this page open while the lessons build. Each one takes about a minute.</p>` : ""}${UI.msg ? `<p class="small" style="margin:10px 0 0">${esc(UI.msg)}</p>` : ""}</div>`;

  const weeksHtml = `<div class="sec"><span style="background:#0F7C86"></span><h2>Week by week</h2><p>${nBuilt} of ${s.rows.length} built · ${nTaught} taught</p><button class="btn sm" data-openall style="margin-left:auto">${UI.open.set.size >= nW ? "Close all" : "Open all"}</button></div>
    <div class="swks">${wk}</div>${UI.edit ? `<button class="btn" data-addrow style="margin-top:10px">${icon("plus", 14)} Add a lesson</button>` : ""}`;
  return head + picker + hero + controls + weeksHtml + extras.card(s) + planner;
}

/* ---------- doing things ---------- */
const cur = () => pick({q: new URLSearchParams(location.hash.split("?")[1] || "")});
const redraw = () => { if(location.hash.startsWith("#planning")){ const y = scrollY; $("#main").innerHTML = render({q: new URLSearchParams(location.hash.split("?")[1] || "")}); scrollTo(0, y); } };
async function remember(o){ const m = myBits(); m.plan = {c: o.c, l: o.L ? o.L.l : "", u: o.ui, g: o.g || ""}; try{ await saveBits(m); }catch{} }
function arm(k){ if(UI.arm === k){ UI.arm = ""; return true; } UI.arm = k; redraw(); setTimeout(() => { if(UI.arm === k){ UI.arm = ""; redraw(); } }, 4000); return false; }
async function write(o){ const {L, u, g} = o, s0 = seqFor(L, u), nW = +($("#plWeeks") || {}).value || Math.ceil(s0.rows.length / (s0.perWeek || 1)), pw = s0.perWeek || 1, steer = (($("#plSteer") || {}).value || "").trim();
  if(Object.keys(builtMap(s0)).length && !arm("write")) return; UI.busy = "write"; UI.msg = `Writing ${nW * pw} lessons across ${nW} weeks. This can take a minute or two.`; redraw();
  try{ const asg = assignmentsFor(L, u), tw = weeks(startOf(s0, g, L, u) - 1 + nW).slice(startOf(s0, g, L, u) - 1), wkOf = d => { const m = monday(d); let k = -1; if(m) tw.forEach((x, i) => { if(x <= m) k = i; }); return k; };
    const dueLines = asg.map(x => { const a = wkOf(x.out), k = wkOf(x.due); return a >= 0 || k >= 0 ? `- "${x.a}: ${x.t}"${a >= 0 ? ` is handed out in week ${a + 1}` : ""}${a >= 0 && k >= 0 ? " and" : ""}${k >= 0 ? ` is handed in during week ${k + 1}` : ""}` : ""; }).filter(Boolean).join("\n");
    const briefs = asg.map(x => `- "${x.a}: ${x.t}": ${Object.entries(x.tasks || {}).map(([t, c]) => `${t} assesses ${c.join(", ")}`).join("; ")}`).join("\n"), len = s0.length || (myBits().defaults || {}).length || "1.5 hours";
    const p = `You are an experienced UK Further Education lecturer writing the sequence of learning (scheme of work) for one unit of a ${L.l} ${L.s} course.

Unit: ${u.t}
Learning aims:
${Object.entries(u.a || {}).map(([k, v]) => `${k}: ${v}`).join("\n") || "(not listed)"}
Criteria (use these codes exactly, and every code must appear in at least one lesson):
${u.c.map(([c, d]) => c + " " + d).join("\n")}
Assignment briefs for this unit:
${briefs || "(none listed)"}

${dueLines ? "Assignment weeks (teach an assignment's content before it is handed out where you can, then put its workshops between the hand-out week and the hand-in week):\n" + dueLines + "\n" : ""}
There are ${nW} weeks with ${pw} lesson${pw === 1 ? "" : "s"} a week, so write exactly ${nW * pw} lessons. Each lesson is ${len}.
${steer ? "Teacher's steer: " + steer : ""}

Rules:
- Put the lessons in teaching order so knowledge builds. Teach Pass content before Merit and Distinction.
- Teach the content for a criterion before the assignment workshop that assesses it. Include a workshop lesson for each brief task once its content has been taught.
- Finish with a review and catch-up lesson.
- Keep it realistic for an FE classroom with PCs${L.s === "Esports" ? " and gaming kit" : ""}. UK spelling. Plain language. No em dashes.

Reply with only this JSON:
{"lessons": [{"title": string (max 9 words), "focus": string (one sentence: what learners will know or be able to do by the end), "criteria": [criteria codes from the list above], "kind": "Teaching new content" | "Assignment workshop" | "Practical" | "Revision / catch-up", "activity": string (the main activity, max 18 words), "check": string (how learning is checked, or the evidence produced, max 14 words)}]}`;
    const r = json(await ai(p, {tool: "sequence", mins: 30})), valid = new Set(u.c.map(c => c[0])), str = v => String(v ?? "").trim();
    const rows = ((Array.isArray(r) ? r : r && r.lessons) || []).filter(x => x && x.title).map(x => ({title: str(x.title), focus: str(x.focus), criteria: (Array.isArray(x.criteria) ? x.criteria : []).map(str).filter(c => valid.has(c)), kind: KINDS.includes(x.kind) ? x.kind : KINDS[0], activity: str(x.activity), check: str(x.check)})).slice(0, 120);
    if(!rows.length) throw new Error("Crafticulum AI's sequence came back empty. Try again.");
    const s = {...s0, rows, weeks: nW, steer, auto: false, author: {name: (S.me && S.me.name) || "", email: (S.me && S.me.email) || ""}}; delete s.auto; s.edited = false; await saveSeq(s); UI.msg = `Written: ${rows.length} lessons. Build them one at a time, or all at once.`; }
  catch(e){ UI.msg = e.message || "Couldn't write the sequence. Try again."; toast(UI.msg, true); }
  UI.busy = ""; redraw(); }
/* 2.63: the whole level at once. Build what is missing, or write every lesson again. A rebuilt lesson is a new one: the sequence points at it and the one from before stays in the Library, so nothing edited is lost. */
function levelActs(L){ let tot = 0, built = 0; L.u.forEach(x => { const q = seqFor(L, x); tot += q.rows.length; built += Object.keys(builtMap(q)).length; }); const miss = tot - built, n = UI.queue.length; if(!tot) return "";
  return `<div class="ypl-acts">${n ? `<span class="small"><span class="spin"></span> Building ${esc(L.l)}: ${UI.done} done, ${n} to go</span><button class="btn sm" data-stop>Stop after this one</button>` : `${miss ? `<button class="btn sm pri" data-lvbuild ${UI.busy ? "disabled" : ""}>Build the ${miss === tot ? "" : "other "}${miss} lesson${miss === 1 ? "" : "s"} in ${esc(L.l)}</button>` : ""}${built ? `<button class="btn sm ${UI.arm === "lvre" ? "danger" : ""}" data-lvrebuild ${UI.busy ? "disabled" : ""}>${UI.arm === "lvre" ? `Rebuild all ${tot}? That asks Crafticulum AI ${tot} times${UI.keepOld ? "" : " and removes the old ones"}` : `Rebuild every lesson in ${esc(L.l)}`}</button><button class="btn sm" data-keepold aria-pressed="${!!UI.keepOld}" ${UI.busy ? "disabled" : ""}>${UI.keepOld ? "Old lessons: kept in the Library" : "Old lessons: removed"}</button>` : ""}`}<span class="small muted">${n ? "You can carry on working. Stay on Crafticulum until it finishes." : built ? (UI.keepOld ? "Rebuilding writes each lesson fresh from its sequence. The lessons you have now stay in your Library." : "Rebuilding writes each lesson fresh from its sequence and removes the one it replaces, so the Library doesn't fill up with old copies. Removed lessons wait in the Bin for 30 days.") : "Builds every lesson in every unit, one after another."}${!n && built && isLead() ? ` <a href="#library?t=bin">${UI.binned ? `Open the Bin (${UI.binned} just removed)` : "Open the Bin"}</a>` : !n && built && UI.binned ? " A head of department can put one back." : ""}</span></div>`; }
/* 3.08: rebuilding a level removes the lesson each new one replaces (the server keeps it in the department's bin), unless Keep the old lessons is on.
   Left alone: a lesson another sequence row still points at, and everything once the server says no (a delete password, or no permission). */
async function dropOld(id){ if(UI.noDrop) return; if(Object.values(seqs()).some(q => (q.rows || []).some(r => r.lessonId === id))) return; const {store} = await import("./core.js?v=329");
  try{ await store("del", {path: "lessons/" + id}); delete S.docs["lessons/" + id]; UI.dropped = (UI.dropped || 0) + 1; }
  catch(e){ UI.noDrop = true; toast(e && e.code === "delpass" ? "Your department has a delete password, so the old lessons are staying in the Library." : "The old lessons couldn't be removed, so they're staying in the Library.", true); } }
async function levelBuild(o, again){ UI.noDrop = false; UI.dropped = 0; const jobs = []; for(const x of o.L.u){ const q = seqFor(o.L, x); if(!q.rows.length) continue; await ensure(q); const b = again ? {} : builtMap(q), len = q.length || (myBits().defaults || {}).length || "1.5 hours"; const had = again && !UI.keepOld ? builtMap(q) : {}; q.rows.forEach((r, i) => { if(!b[i]) jobs.push({key: q.key, i, len, old: had[i] || ""}); }); }
  if(!jobs.length) return toast("Every lesson in this level is built."); UI.queue = jobs; UI.done = 0; toast(`${again ? "Rebuilding" : "Building"} ${jobs.length} lesson${jobs.length === 1 ? "" : "s"}. This takes a while.`); return runQueue(); }
async function runQueue(){ if(UI.running) return; UI.running = true;
  while(UI.queue.length){ const j = UI.queue[0]; redraw();
    try{ const L = await buildRow(j.key, j.i, j.len); const s = seqs()[j.key]; if(s && s.rows[j.i]){ s.rows[j.i].lessonId = L.id; await saveSeq(s); } if(j.old && j.old !== L.id) await dropOld(j.old); UI.done++; UI.fails = 0; }
    catch(e){ UI.fails = (UI.fails || 0) + 1; toast(`Lesson ${j.i + 1} didn't build: ${e.message || e}`, true); if(UI.fails >= 3 || UI.queue.length < 2){ UI.queue = []; break; } } UI.queue.shift(); }
  UI.running = false; if(UI.fails >= 3) toast("Stopped after three lessons in a row didn't build. Try again later.", true); UI.fails = 0; if(UI.done) toast(`${UI.done} lesson${UI.done === 1 ? "" : "s"} built.${UI.dropped ? ` ${UI.dropped} old one${UI.dropped === 1 ? " is" : "s are"} in the Bin for 30 days.` : ""}`); UI.binned = (UI.binned || 0) + (UI.dropped || 0); UI.dropped = 0; UI.done = 0; redraw(); }
function classic(o, act){ const p = new URLSearchParams({tool: "planning", sq: act, course: o.L.s, level: o.L.l, unit: o.u.t, group: o.g || ""});
  const names = {sol: "Sequence of learning", solOwn: "Fill in my own master document", pack: "Lesson pack", plan: "Assessment plan", shareUnit: "Unit page for students", shareTest: "End of unit assessment", asg: "Assignment dates", quiz: "Quiz results"};
  if(act === "quiz") return go("results", "", {v: "quiz", c: o.L.s, l: o.L.l});
  if(["sol", "pack", "plan"].includes(act)) return runQuiet("../app.html?" + p, "Making the " + (names[act] || "file").toLowerCase());
  if(act === "solOwn"){ const i = document.createElement("input"); i.type = "file"; i.accept = ".docx"; i.onchange = () => { const f = i.files[0]; if(f) runQuiet("../app.html?" + p, "Filling in your document", {file: f}); }; i.click(); return; }
  if(act === "asg") return asgPanel(o);
  if(act === "shareUnit" || act === "shareTest") return sharePanel(o, act, "../app.html?" + p); }

/* ---- a side panel for the parts below ---- */
function sheet(title, label){ if(!$("#plPanel")) document.body.insertAdjacentHTML("beforeend", `<div class="scrim" id="plScrim"></div><aside class="panel" id="plPanel" aria-hidden="true"></aside>`);
  const p = $("#plPanel"), sc = $("#plScrim"); p.setAttribute("aria-label", label || title); p.innerHTML = `<div class="panel-h"><h2>${esc(title)}</h2><button class="btn sm ghost" data-close aria-label="Close">${icon("x", 16)}</button></div><div class="panel-b" id="plPanelB"></div>`;
  const shut = () => { p.classList.remove("on"); sc.classList.remove("on"); p.setAttribute("aria-hidden", "true"); if(p._onClose) p._onClose(); p._onClose = null; };
  p.querySelector("[data-close]").onclick = shut; sc.onclick = shut; p.classList.add("on"); sc.classList.add("on"); p.setAttribute("aria-hidden", "false"); return {body: $("#plPanelB"), panel: p, shut}; }

/* ---- assignment dates: hand-out, hand-in and resubmission, your own dates over the brief's ---- */
function asgPanel(o){ const sh = sheet("Assignment dates");
  const draw = () => { const list = assignmentsFor(o.L, o.u);
    sh.body.innerHTML = `<p class="muted small" style="margin-top:0">${esc(o.u.t)}. The brief's dates come first. Change any of them for your groups, and add a resubmission date. They show in the weeks, the year planner, the board and students' pages.</p>
    ${list.length ? list.map(b => `<div class="card card-b asgc" style="margin-bottom:10px"><div style="display:flex;justify-content:space-between;gap:8px;align-items:start"><div><b>${esc(b.a)}</b>${b.t ? `<div class="small muted">${esc(b.t)}</div>` : ""}<div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:6px">${b.codes.map(c => `<span class="pill">${esc(c)}</span>`).join("")}</div></div>${b.moved || b.resub ? `<button class="btn sm ghost" data-asgreset="${esc(b.id)}">Back to the brief</button>` : ""}</div>
      <div class="pform" style="grid-template-columns:repeat(auto-fill,minmax(130px,1fr));margin-top:10px"><label class="field">Hand-out<input class="in" type="date" data-asg="out" data-id="${esc(b.id)}" value="${esc(b.out || "")}"></label><label class="field">Hand-in<input class="in" type="date" data-asg="due" data-id="${esc(b.id)}" value="${esc(b.due || "")}"></label><label class="field">Resubmission<input class="in" type="date" data-asg="resub" data-id="${esc(b.id)}" value="${esc(b.resub || "")}"></label></div>
      ${b.moved ? `<p class="small muted" style="margin:6px 0 0">The brief says ${esc([b.out0 && "out " + b.out0, b.due0 && "due " + b.due0].filter(Boolean).join(", ") || "no dates")}.</p>` : ""}</div>`).join("") : `<div class="empty"><b>No assignments for this unit</b>Add your department's own briefs under Subjects.</div>`}`; };
  draw();
  sh.body.onchange = async e => { const x = e.target; if(!x.dataset.asg) return; const ov = asgOv(), b = assignmentsFor(o.L, o.u).find(z => z.id === x.dataset.id), r = ov[x.dataset.id] = ov[x.dataset.id] || {};
    if(x.value && !(x.dataset.asg !== "resub" && b && x.value === b[x.dataset.asg + "0"])) r[x.dataset.asg] = x.value; else delete r[x.dataset.asg]; if(!Object.keys(r).length) delete ov[x.dataset.id];
    if(r.due && r.out && r.out > r.due) toast("Hand-out is after hand-in. Worth a check.", true);
    try{ await saveAsgOv(ov); toast("Saved"); }catch{ toast("Couldn't save that.", true); } draw(); };
  sh.body.onclick = async e => { const b = e.target.closest("[data-asgreset]"); if(!b) return; const ov = asgOv(); delete ov[b.dataset.asgreset]; try{ await saveAsgOv(ov); toast("Back to the brief's dates"); }catch{} draw(); };
  sh.panel._onClose = () => redraw(); }

/* ---- share the unit, or its end of unit assessment, with students ---- */
function sharePanel(o, act, src){ const unit = act === "shareUnit", sh = sheet(unit ? "Student page for the unit" : "End of unit assessment"); let st = null, fail = "";
  sh.body.innerHTML = `<p class="muted"><span class="spin"></span> Getting the link ready…</p>`;
  const br = shareBridge(src, x => { if(x && x.fail){ fail = x.fail; } else st = x; draw(); });
  sh.panel._onClose = () => br.stop();
  const pc = (s, of) => Math.round(s / (of || 1) * 100);
  function draw(){ if(fail && !st) return sh.body.innerHTML = `<div class="empty"><b>${esc(fail)}</b></div>`; if(!st) return;
    const msg = st.msg ? `<div class="callout" style="background:${st.bad ? "#FBEBDB" : "#EEF3FC"};margin:0 0 12px"><span>${st.busy ? `<span class="spin"></span>` : st.bad ? "⚠️" : "ℹ️"}</span><div>${esc(st.msg)}</div></div>` : "";
    const what = unit ? `One link with every built lesson in this unit, week by week, each with its PowerPoint, tasks and worksheets. New lessons you build are added.` : `Students type their name, answer every question and hand in. It's marked straight away and the results show here.`;
    if(st.needQs){ sh.body.innerHTML = `<p class="muted small" style="margin-top:0">${what}</p>${msg}<div class="card card-b"><label class="field">How many questions<select class="in" id="shN">${[10, 15, 20, 25, 30].map(n => `<option ${n === st.n ? "selected" : ""}>${n}</option>`).join("")}</select></label><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn pri" data-sha="write" ${st.busy ? "disabled" : ""}>${st.busy ? "Writing the questions…" : "Write the assessment"}</button><button class="btn" data-sha="fromQuiz" ${st.busy ? "disabled" : ""}>Use the exit quiz questions</button></div><p class="small muted" style="margin:8px 0 0">Crafticulum AI writes fresh questions from the lessons in this unit. It can take a minute.</p></div>`; return; }
    const ppl = st.people || [], avg = ppl.length ? Math.round(ppl.reduce((a, r) => a + r.score / (r.of || 1), 0) / ppl.length * 100) : 0, hard = (st.perQ || []).map((p, i) => [p, i]).filter(z => z[0] != null).sort((a, b) => a[0] - b[0]).slice(0, 3);
    sh.body.innerHTML = `<p class="muted small" style="margin-top:0">${what}</p>${msg}
    ${st.url ? `<div class="card card-b"><label class="field">Link<input class="in" id="shUrl" readonly value="${esc(st.url)}"></label><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn pri" id="shCopy">Copy link</button><button class="btn" id="shMsg">Copy a message</button><a class="btn" href="${esc(st.url)}" target="_blank" rel="noopener">Open it</a><button class="btn" data-sha="update" ${st.busy ? "disabled" : ""}>${st.busy ? "Updating…" : "Update now"}</button></div><div class="shqr" id="shQr" aria-label="QR code for the link"></div></div>` : `<p class="muted">${st.busy ? "Making the link…" : "No link yet."}</p>`}
    ${!unit && st.url ? `<div class="card card-b" style="margin-top:12px"><label class="switch" style="border:0;padding:0"><input type="checkbox" data-sht="open" ${st.open ? "checked" : ""}><i></i> Taking answers</label><label class="switch" style="border:0;padding:0;margin-top:8px"><input type="checkbox" data-sht="showA" ${st.showA ? "checked" : ""}><i></i> Show the right answers after they hand in</label><p class="small muted" style="margin:6px 0 0">Keep answers hidden until everyone has done it.</p></div>
      <div class="sec"><span style="background:#0B8A4C"></span><h2>Results${ppl.length ? ` · ${ppl.length}, average ${avg}%` : ""}</h2></div><div style="display:flex;gap:8px;margin-bottom:8px;flex-wrap:wrap"><button class="btn sm" data-sha="refresh">Refresh</button>${st.total ? `<button class="btn sm" data-sha="csv">Download (CSV)</button><button class="btn sm ghost" data-sha="clear">${st.arm === "clear" ? "Delete every result?" : "Clear results"}</button>` : ""}</div>
      ${ppl.length ? `${hard.length ? `<p class="small"><b>Found hardest:</b> ${hard.map(([p, i]) => `Q${i + 1} (${p}% right)`).join(", ")}</p>` : ""}<div class="card tblwrap"><table class="tbl"><thead><tr><th>Name</th><th>Score</th><th>%</th></tr></thead><tbody>${ppl.map(r => `<tr><td>${esc(r.name)}</td><td>${r.score}/${r.of}</td><td><b style="color:${pc(r.score, r.of) >= 70 ? "var(--green)" : pc(r.score, r.of) >= 50 ? "var(--orange)" : "var(--red)"}">${pc(r.score, r.of)}%</b></td></tr>`).join("")}</tbody></table></div>` : `<p class="small muted">No one has handed in yet. Press Refresh once they have.</p>`}
      <details class="card card-b" style="margin-top:12px"><summary><b>The ${st.qs.length} questions</b></summary><ol class="small">${st.qs.map(q => `<li style="margin:6px 0"><b>${esc(q.q)}</b>${q.criteria ? ` <span class="pill">${esc(q.criteria)}</span>` : ""}<br><span class="muted">Answer: ${esc(q.answer)}</span></li>`).join("")}</ol><button class="btn sm" data-sha="rewrite">${st.arm === "rewrite" ? "Replace the questions?" : "Write new questions"}</button></details>` : ""}
    ${st.url ? `<p style="margin-top:16px"><button class="btn sm ghost" data-sha="stop" style="color:var(--red)">${st.arm === "stop" ? "Stop sharing? The link stops working" + (unit ? "" : " and results are deleted") : "Stop sharing"}</button></p>` : ""}`;
    const qr = $("#shQr"); if(qr && st.url) import("./lntools.js?v=329").then(m => m.qr && m.qr(qr, st.url)).catch(() => {}); }
  sh.body.onclick = async e => { const b = e.target.closest("button"); if(!b) return;
    if(b.dataset.sha){ if(b.dataset.sha === "write"){ const n = $("#shN"); if(n) br.send({ccSh: "n", n: +n.value}); } return br.send({ccSh: "act", a: b.dataset.sha}); }
    if(b.id === "shCopy" || b.id === "shMsg"){ const t = b.id === "shCopy" ? st.url : `${unit ? "Here's the page for " + o.u.t : "Here's the end of unit assessment for " + o.u.t}: ${st.url}`; try{ await navigator.clipboard.writeText(t); toast("Copied"); }catch{ const i = $("#shUrl"); i.select(); toast("Selected. Press Ctrl+C to copy."); } } };
  sh.body.onchange = e => { const x = e.target; if(x.dataset.sht) br.send({ccSh: "toggle", id: x.dataset.sht, on: x.checked}); }; }

let exWired = null;
export function after(){ const main = $("#main"), o = cur(); remember(o); dragWire(main); if(exWired !== main || !main.dataset.wiredx){ exWired = main; main.dataset.wiredx = "1"; extras.wire(main, () => { const c = cur(); return {...c, s: seqFor(c.L, c.u)}; }, ensure, redraw); }
  main.onchange = async e => { const x = e.target, o = cur();
    if(x.dataset.pl === "l"){ return go("planning", "", {c: o.c, l: x.value, u: "0", g: o.g}); }
    if(x.dataset.pl === "u"){ return go("planning", "", {c: o.c, l: o.L.l, u: x.value, g: o.g}); }
    if(x.dataset.pl === "g"){ return go("planning", "", {c: o.c, l: o.L.l, u: String(o.ui), g: x.value}); }
    const s = seqFor(o.L, o.u);
    if(x.dataset.set === "pw"){ s.perWeek = +x.value; await ensure(s); await saveSeq(s); return redraw(); }
    if(x.dataset.set === "start"){ gSet(s, o.g, "startWeek", +x.value); await ensure(s); await saveSeq(s); return redraw(); }
    if(x.dataset.se){ const r = s.rows[+x.dataset.i]; if(r){ r[x.dataset.se] = x.value; s.edited = true; await ensure(s); await saveSeq(s); } return; }
    if(x.dataset.note){ const gs = gOf(s, o.g), n = {...(gs.notes || {})}; if(x.value.trim()) n[x.dataset.note] = x.value.trim().slice(0, 200); else delete n[x.dataset.note]; gSet(s, o.g, "notes", n); await ensure(s); await saveSeq(s); toast("Note saved"); }
    if(x.id === "plSteer"){ s.steer = x.value.trim().slice(0, 300); if(!s.auto) await saveSeq(s); } };
  main.addEventListener("toggle", e => { const d = e.target; if(!d.classList || !d.classList.contains("swk") || !UI.open) return; const w = +d.dataset.w; if(d.open) UI.open.set.add(w); else UI.open.set.delete(w); }, true);
  main.onclick = async e => { const x = e.target.closest("button"); if(!x) return; const o = cur(); if(!o.L) return; const s = seqFor(o.L, o.u);
    if(x.dataset.cl){ x.closest("details").removeAttribute("open"); const k = x.dataset.cl;
      if(k === "copy"){ const pw = s.perWeek || 1, sw = startOf(s, o.g, o.L, o.u), tw = weeks(sw - 1 + Math.ceil(s.rows.length / pw));
        const t = [`SEQUENCE OF LEARNING: ${s.unit}`, `${s.course} · ${s.level}`, "", ...s.rows.map((r, i) => `${i % pw === 0 ? `${i ? "\n" : ""}WEEK ${i / pw + 1}${tw[sw - 1 + i / pw] ? " (w/c " + fmt(tw[sw - 1 + i / pw]) + ")" : ""}\n` : ""}${i + 1}. ${r.title} [${(r.criteria || []).join(", ") || "review"}] (${r.kind})${r.focus ? "\n   " + r.focus : ""}${r.activity ? "\n   Main activity: " + r.activity : ""}${r.check ? "\n   Check: " + r.check : ""}`)].join("\n");
        try{ await navigator.clipboard.writeText(t); toast("Copied the sequence"); }catch{ toast("Copying is blocked here.", true); } return; }
      if(k === "terms") return go("settings", "teaching"); if(k === "unitOut" || k === "unitIn"){ const m = await import("./unitfile.js?v=329"); return k === "unitOut" ? m.exportUnit(o.L, o.u, s) : m.importOpen(); }
      if(k === "reset"){ if(!arm("reset")) return; toast("Back to the starter sequence."); const p = Object.keys(S.docs).find(z => new RegExp("/seqs/").test(z) && (() => { try{ return JSON.parse(S.docs[z].json).key === s.key; }catch{ return false; } })()); if(p){ const {store} = await import("./core.js?v=329"); await store("del", {path: p}).catch(() => {}); delete S.docs[p]; } return redraw(); }
      await ensure(s); return classic(o, k); }
    if(x.dataset.lvbuild != null) return levelBuild(o, false); if(x.dataset.keepold != null){ UI.keepOld = !UI.keepOld; UI.arm = ""; return redraw(); } if(x.dataset.lvrebuild != null){ if(!arm("lvre")) return; return levelBuild(o, true); } if(x.dataset.fixdates != null) return fixDates(o); if(x.dataset.undodates != null) return undoDates(o); if(x.dataset.write != null) return write(o);
    if(x.dataset.edit != null){ UI.edit = !UI.edit; if(!UI.edit) toast("Sequence saved"); return redraw(); }
    if(x.dataset.jumpwk != null){ UI.open.set.add(+x.dataset.jumpwk); redraw(); const d = $(`.swk[data-w="${x.dataset.jumpwk}"]`); if(d) d.scrollIntoView({block: "start", behavior: "smooth"}); return; }
    if(x.dataset.openall != null){ const nW = Math.ceil(s.rows.length / (s.perWeek || 1)); UI.open.set = UI.open.set.size >= nW ? new Set() : new Set(Array.from({length: nW}, (_, w) => w)); return redraw(); }
    if(x.dataset.build){ await ensure(s); return go("build", "", {seq: s.key, i: x.dataset.build}); }
    if(x.dataset.buildall != null){ await ensure(s); const b = builtMap(s), len = s.length || (myBits().defaults || {}).length || "1.5 hours"; UI.queue = s.rows.map((r, i) => b[i] ? null : {key: s.key, i, len}).filter(Boolean); UI.done = 0; return runQueue(); }
    if(x.dataset.stop != null){ UI.queue = UI.queue.slice(0, 1); toast("Stopping after this lesson."); return redraw(); }
    if(x.dataset.taught){ const r = s.rows[+x.dataset.taught]; await ensure(s); if(!r.id) await saveSeq(s); const t = taughtOf(s, o.g); if(t.has(r.id)) t.delete(r.id); else t.add(r.id); gSet(s, o.g, "taught", [...t]); await saveSeq(s); return redraw(); }
    if(x.dataset.crit){ const r = s.rows[+x.dataset.i], c = x.dataset.crit; r.criteria = (r.criteria || []).includes(c) ? r.criteria.filter(z => z !== c) : [...(r.criteria || []), c]; s.edited = true; await ensure(s); await saveSeq(s); return redraw(); }
    if(x.dataset.mv){ const i = +x.dataset.i, j = i + +x.dataset.mv; if(j < 0 || j >= s.rows.length) return; [s.rows[i], s.rows[j]] = [s.rows[j], s.rows[i]]; s.edited = true; await ensure(s); await saveSeq(s); return redraw(); }
    if(x.dataset.del){ const i = +x.dataset.del; if(!arm("del" + i)) return; s.rows.splice(i, 1); s.edited = true; await ensure(s); await saveSeq(s); return redraw(); }
    if(x.dataset.addrow != null){ s.rows.push({title: "New lesson", focus: "", criteria: [], kind: KINDS[0], activity: "", check: ""}); s.edited = true; await ensure(s); await saveSeq(s); return redraw(); } };
}
/* 3.26: while editing, drag a lesson by its grip to another place in the sequence */
function dragWire(main){ if(main._pld) return; main._pld = true; let from = -1; const rowOf = t => t.closest ? t.closest(".sqrow.edit") : null, clear = () => document.querySelectorAll(".sq-over").forEach(x => x.classList.remove("sq-over"));
  main.addEventListener("pointerdown", e => { const g = e.target.closest && e.target.closest("[data-grip]"); document.querySelectorAll(".sqrow.edit[draggable]").forEach(r => r.removeAttribute("draggable")); if(g){ const r = rowOf(g); if(r) r.setAttribute("draggable", "true"); } });
  main.addEventListener("dragstart", e => { const r = rowOf(e.target); if(!r || !r.hasAttribute("draggable")) return; from = +r.dataset.row; r.classList.add("sq-drag"); try{ e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", String(from)); }catch{} });
  main.addEventListener("dragover", e => { if(from < 0) return; const r = rowOf(e.target); if(!r) return; e.preventDefault(); if(!r.classList.contains("sq-over")){ clear(); if(+r.dataset.row !== from) r.classList.add("sq-over"); } });
  main.addEventListener("drop", async e => { if(from < 0) return; const r = rowOf(e.target), i = from; from = -1; clear(); if(!r) return; e.preventDefault(); const j = +r.dataset.row; if(i === j) return; const o = cur(), s = seqFor(o.L, o.u); if(!s.rows[i]) return;
    const [row] = s.rows.splice(i, 1); s.rows.splice(j, 0, row); s.edited = true; try{ await ensure(s); await saveSeq(s); }catch{ toast("Couldn't save the new order.", true); } redraw(); });
  main.addEventListener("dragend", () => { from = -1; clear(); document.querySelectorAll(".sq-drag").forEach(x => x.classList.remove("sq-drag")); document.querySelectorAll(".sqrow.edit[draggable]").forEach(x => x.removeAttribute("draggable")); }); }
export function leave(){ UI.edit = false; UI.arm = ""; UI.msg = ""; }
