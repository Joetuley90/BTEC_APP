/* This week (lessons as cards in columns, HubSpot style) and Planning (each unit's sequence of learning as coloured cells). */
import {S, $, esc, icon, live, on, today, addDays, monday, nice, dow, DAYS, groupOf, mine, colourOf, lessons, lessonById, myBits, seqs, saveSeq, toast, takenFor, classFor} from "./core.js?v=237";
import {subjects} from "./subjects.js?v=237";
import {go} from "./main.js?v=237";
export const autoRefresh = true;

export function slotsOf(wk){ const T = live(); if(!T) return []; const bits = myBits(), out = [];
  for(let i = 0; i < 5; i++){ const d = addDays(wk, i); on(T, d).filter(mine).forEach(s => { const key = s.id + "|" + d, lid = bits.slots[key], L = lid ? lessonById(lid) : null, g = groupOf(T, s);
    const st = !L ? "need" : (d < today() || (d === today() && takenFor(T, s, d))) ? "taught" : (L.status === "draft" || L.pending) ? "draft" : "ready";
    out.push({key, s, d, g, L, st}); }); }
  return out; }
export const ST = {need: ["Needs a lesson", "#C8102E"], draft: ["Draft", "#C25E00"], ready: ["Ready", "#2F6FDB"], taught: ["Taught", "#0B8A4C"]};

export function render(r){ if(location.hash.startsWith("#planning")) return `<div class="cover teal"><div class="pgicon" style="background:#0F7C86">${icon("planning", 28, "#fff")}</div></div><div class="ph"><div><h1>Planning</h1><div class="props"><span class="prop"><i style="background:#0F7C86"></i>Each unit's sequence of learning</span><span class="prop">Green is built, blue is taught</span></div></div><a class="btn" href="#week">This week</a></div>` + planning();
  const wk = monday(r.q.get("w") || today()), slots = slotsOf(wk), n = k => slots.filter(x => x.st === k).length;
  const head = `<div class="cover teal"><div class="pgicon" style="background:#0F7C86">${icon("week", 28, "#fff")}</div></div>
  <div class="ph"><div><h1>This week</h1><div class="props"><span class="prop"><i style="background:#0F7C86"></i>${esc(nice(wk, {day: "numeric", month: "long"}))} to ${esc(nice(addDays(wk, 4), {day: "numeric", month: "long"}))}</span></div></div>
  <div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn" href="#week?w=${addDays(wk, -7)}" aria-label="Last week">${icon("back", 15)}</a><a class="btn" href="#week">This week</a><a class="btn" href="#week?w=${addDays(wk, 7)}" aria-label="Next week">${icon("next", 15)}</a><a class="btn pri" href="#build">${icon("plus", 15)} Build a lesson</a></div></div>`;
  const kpis = `<div class="kpis"><div class="kpi"><b>${slots.length}</b><span>Lessons this week</span></div><div class="kpi"><b style="color:var(--green)">${n("ready") + n("taught")} of ${slots.length}</b><span>Ready or taught</span></div><div class="kpi"><b style="color:${n("need") ? "var(--red)" : "inherit"}">${n("need")}</b><span>Need a lesson</span></div><div class="kpi"><b style="color:var(--orange)">${n("draft")}</b><span>Drafts</span></div></div>`;
  const board = !live() ? `<div class="card"><div class="empty"><b>No timetable yet</b>Once your department's timetable is published, your week's lessons show here as cards. Planning still works below.</div></div>`
    : `<div class="pipe">${["need", "draft", "ready", "taught"].map(k => { const list = slots.filter(x => x.st === k);
      return `<section class="pcol" aria-label="${ST[k][0]}"><div class="pcol-h" style="border-top-color:${ST[k][1]}">${ST[k][0]}<span>${list.length}</span></div>${list.map(x => card(x)).join("") || `<p class="small muted" style="margin:4px">None</p>`}</section>`; }).join("")}</div>`;
  return head + kpis + board + `<p class="small muted" style="margin:16px 0 0">Each unit's sequence of learning is in <a href="#planning">Planning</a>.</p>`;
}
function card(x){ const href = x.L ? `#lesson/${encodeURIComponent(x.L.id)}` : `#build?slot=${encodeURIComponent(x.key)}&g=${encodeURIComponent(x.g)}&d=${x.d}`;
  return `<a class="pcard" href="${href}"><b>${esc(x.L ? x.L.title : x.g)}</b><span><i style="background:${colourOf(x.g)}"></i>${esc(x.L ? x.g + " · " : "")}${esc(DAYS[dow(x.d)].slice(0, 3))} ${esc(x.s.start)}</span>${x.st === "need" ? `<em>+ Build with Crafticulum AI</em>` : ""}</a>`; }

/* ---------- planning ---------- */
function built(key){ const m = {}; lessons().forEach(l => { const L = l.get(), q = L && L.meta && L.meta.seq; if(q && q.key === key && q.i != null) m[q.i] = l; }); return m; }
function planning(){ const all = Object.values(seqs()).filter(s => s.rows.length).sort((a, b) => (a.course + a.level + a.unit).localeCompare(b.course + b.level + b.unit, undefined, {numeric: true}));
  const head = `<div class="sec"><span style="background:#0F7C86"></span><h2>Planning</h2><p>Each unit's sequence of learning. Click a lesson to build or open it.</p><button class="btn sm" id="newSeq" style="margin-left:auto">${icon("plus", 14)} Plan a unit</button></div>`;
  if(!all.length) return head + `<div class="card"><div class="empty"><b>No units planned yet</b>Plan a unit and Crafticulum sets out its lessons from the criteria, in a sensible order.</div></div>`;
  return head + `<div class="card" style="padding:14px"><div class="plan">${all.map(s => { const b = built(s.key), taught = s.taught || {};
    return `<div class="plan-row"><div class="plan-u"><span class="strip" style="background:${colourOf(s.unit)}"></span><span><b>${esc(s.unit.replace(/^Unit (\d+):\s*/, "U$1 "))}</b><small>${esc(s.course + " " + s.level)}</small></span></div><div class="plan-cells">${s.rows.map((row, i) => { const l = b[i], st = row.id && taught[row.id] ? "taught" : l ? "ready" : "none";
      return `<button class="pc ${st}" data-seq="${esc(s.key)}" data-i="${i}" title="${esc(row.title)}"><small>${i + 1}</small>${esc(row.title)}</button>`; }).join("")}</div></div>`; }).join("")}</div>
    <div class="props" style="margin:12px 0 0"><span class="prop"><i style="background:var(--green)"></i>Lesson built</span><span class="prop"><i style="background:var(--blue)"></i>Taught</span><span class="prop"><i style="background:#B4B9C6"></i>Not built yet</span></div></div>`; }

/* a starting sequence from the criteria: Pass criteria two at a time, then Merit and Distinction together, then review */
function autoSeq(L, u){ const rows = [], P = u.c.filter(c => !/[MD]\d/.test(c[0])), MD = u.c.filter(c => /[MD]\d/.test(c[0])), short = s => s.length > 64 ? s.slice(0, 61).replace(/\s+\S*$/, "") + "..." : s;
  for(let i = 0; i < P.length; i += 2){ const g = P.slice(i, i + 2); rows.push({title: short(g[0][1]), focus: g.map(c => c[1]).join("; "), criteria: g.map(c => c[0]), kind: "Teaching new content", activity: "", check: ""}); }
  for(let i = 0; i < MD.length; i += 3){ const g = MD.slice(i, i + 3); rows.push({title: "Stretch: " + short(g[0][1]), focus: g.map(c => c[1]).join("; "), criteria: g.map(c => c[0]), kind: "Practical", activity: "", check: ""}); }
  rows.push({title: "Review, catch-up and resubmission", focus: "Learners close gaps, act on feedback and finish outstanding evidence for the unit.", criteria: [], kind: "Revision / catch-up", activity: "", check: ""});
  return {key: [L.s, L.l, u.t].join("|"), course: L.s, level: L.l, unit: u.t, perWeek: 1, rows, auto: true}; }

export function after(){ const main = $("#main");
  main.onclick = async e => { const b = e.target.closest("button"); if(!b) return;
    if(b.dataset.seq){ const s = seqs()[b.dataset.seq], i = +b.dataset.i, l = built(s.key)[i]; return l ? go("lesson", l.id) : go("build", "", {seq: s.key, i}); }
    if(b.id === "newSeq"){ const us = []; subjects().forEach((L, li) => L.u.forEach((u, ui) => us.push({L, u, id: li + ":" + ui})));
      const have = seqs(), box = document.createElement("div"); box.className = "card"; box.style.cssText = "padding:16px;margin-top:12px";
      box.innerHTML = `<label class="field">Which unit?<select class="in" id="seqU">${us.map(x => `<option value="${x.id}" ${have[[x.L.s, x.L.l, x.u.t].join("|")] ? "disabled" : ""}>${esc(x.L.s + " " + x.L.l + " · " + x.u.t)}</option>`).join("")}</select></label><button class="btn pri" id="seqGo">Plan it</button>`;
      b.closest(".sec").after(box); b.disabled = true; return; }
    if(b.id === "seqGo"){ const [li, ui] = $("#seqU").value.split(":").map(Number), L = subjects()[li], u = L && L.u[ui]; if(!u) return; b.disabled = true;
      try{ await saveSeq(autoSeq(L, u)); toast("Unit planned"); go(location.hash.startsWith("#planning") ? "planning" : "week"); }catch{ toast("Couldn't save the plan. Check your connection.", true); b.disabled = false; } } };
}
