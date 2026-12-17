/* This week (lessons as cards in columns, HubSpot style) and Planning (each unit's sequence of learning as coloured cells). */
import {S, $, esc, icon, live, on, today, addDays, monday, nice, dow, DAYS, groupOf, mine, colourOf, lessons, lessonById, myBits, seqs, saveSeq, toast, takenFor, classFor} from "./core.js?v=325";
import {subjects} from "./subjects.js?v=325";
import {go} from "./main.js?v=325";
import * as retro from "./retro.js?v=325";
/* the board is only fetched when This week is opened, so Today starts as quickly as before */
let WF = null; const sameHash = () => { const q = new URLSearchParams(location.hash.split("?")[1] || ""); go("week", "", [...q].length ? Object.fromEntries(q) : null); };
export const autoRefresh = true;

export function slotsOf(wk){ const T = live(); if(!T) return []; const bits = myBits(), out = [];
  for(let i = 0; i < 5; i++){ const d = addDays(wk, i); on(T, d).filter(mine).forEach(s => { const key = s.id + "|" + d, lid = bits.slots[key], L = lid ? lessonById(lid) : null, g = groupOf(T, s);
    const st = !L ? "need" : (d < today() || (d === today() && takenFor(T, s, d))) ? "taught" : (L.status === "draft" || L.pending) ? "draft" : "ready";
    out.push({key, s, d, g, L, st}); }); }
  return out; }
export const ST = {need: ["Needs a lesson", "#C8102E"], draft: ["Draft", "#C25E00"], ready: ["Ready", "#2F6FDB"], taught: ["Taught", "#0B8A4C"]};

export function render(r){ if(location.hash.startsWith("#planning")) return `<div class="cover teal"><div class="pgicon" style="background:#0F7C86">${icon("planning", 28, "#fff")}</div></div><div class="ph"><div><h1>Planning</h1><div class="props"><span class="prop"><i style="background:#0F7C86"></i>Each unit's sequence of learning</span><span class="prop">Green is built, blue is taught</span></div></div><a class="btn" href="#week">This week</a></div>` + planning();
  if(!WF){ import("./weekflow.js?v=325").then(m => { WF = m; if(location.hash.startsWith("#week")) sameHash(); }).catch(() => {}); return `<div class="empty"><span class="spin"></span> Loading…</div>`; }
  const wk = monday(r.q.get("w") || today()), slots = slotsOf(wk), view = WF.viewGet(), thisWk = wk === monday(today());
  /* 3.21: the week is a board of days you drag lessons onto (weekflow.js). The old columns by status are still a tap away */
  const head = `<div class="cover teal"><div class="pgicon" style="background:#0F7C86">${icon("week", 28, "#fff")}</div></div>
  <div class="ph wk-ph"><div><h1>${thisWk ? "This week" : "Week of " + esc(nice(wk, {day: "numeric", month: "long"}))}</h1><div class="props"><span class="prop"><i style="background:#0F7C86"></i>${esc(nice(wk, {day: "numeric", month: "long"}))} to ${esc(nice(addDays(wk, 4), {day: "numeric", month: "long"}))}</span></div></div>
  <a class="btn pri" href="#build">${icon("plus", 15)} Build a lesson</a></div>
  <div class="wkbar"><div class="wknav"><a class="btn" href="#week?w=${addDays(wk, -7)}" aria-label="The week before">${icon("back", 15)}</a><a class="btn${thisWk ? " on" : ""}" href="#week">This week</a><a class="btn" href="#week?w=${addDays(wk, 7)}" aria-label="The week after">${icon("next", 15)}</a></div>
    <div class="seg" role="group" aria-label="How to see the week"><button type="button" data-wkview="days" aria-pressed="${view === "days"}">Days</button><button type="button" data-wkview="status" aria-pressed="${view === "status"}">By status</button></div>
    <details class="ddm"><summary class="btn">More ▾</summary><div class="ddm-p lnmenu"><button class="btn" id="wkPlan">${icon("download", 15)} Weekly plan</button><button class="btn" id="wkIcs">${icon("week", 15)} Add to my calendar</button><a class="btn" href="#planning">${icon("planning", 15)} Unit planning</a></div></details></div>`;
  const pipe = () => `<div class="pipe">${["need", "draft", "ready", "taught"].map(k => { const list = slots.filter(x => x.st === k);
      return `<section class="pcol" aria-label="${ST[k][0]}"><div class="pcol-h" style="border-top-color:${ST[k][1]}">${ST[k][0]}<span>${list.length}</span></div>${list.map(x => card(x)).join("") || `<p class="small muted" style="margin:4px">None</p>`}</section>`; }).join("")}</div>`;
  const board = !live() ? `<div class="card"><div class="empty"><b>No timetable yet</b>Once your department's timetable is published, your week's lessons show here as cards. Planning still works.</div></div>` : view === "status" ? pipe() : WF.boardHtml(wk, slots, ST);
  return head + board + retro.card();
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

let wired = null;
export function after(){ const main = $("#main"); if(wired !== main || !main.dataset.wiredr){ wired = main; main.dataset.wiredr = "1"; retro.wire(main); }
  if(WF && location.hash.startsWith("#week")){ const q = new URLSearchParams(location.hash.split("?")[1] || ""), wk = monday(q.get("w") || today()); WF.wire(main, {wk, ST, get: () => slotsOf(wk)}); }
  main.onclick = async e => { const b = e.target.closest("button"); if(!b) return;
    if(b.dataset.wkview && WF){ WF.viewSet(b.dataset.wkview); return sameHash(); }
    if(b.dataset.seq){ const s = seqs()[b.dataset.seq], i = +b.dataset.i, l = built(s.key)[i]; return l ? go("lesson", l.id) : go("build", "", {seq: s.key, i}); }
    if(b.id === "newSeq"){ const us = []; subjects().forEach((L, li) => L.u.forEach((u, ui) => us.push({L, u, id: li + ":" + ui})));
      const have = seqs(), box = document.createElement("div"); box.className = "card"; box.style.cssText = "padding:16px;margin-top:12px";
      box.innerHTML = `<label class="field">Which unit?<select class="in" id="seqU">${us.map(x => `<option value="${x.id}" ${have[[x.L.s, x.L.l, x.u.t].join("|")] ? "disabled" : ""}>${esc(x.L.s + " " + x.L.l + " · " + x.u.t)}</option>`).join("")}</select></label><button class="btn pri" id="seqGo">Plan it</button>`;
      b.closest(".sec").after(box); b.disabled = true; return; }
    if(b.id === "seqGo"){ const [li, ui] = $("#seqU").value.split(":").map(Number), L = subjects()[li], u = L && L.u[ui]; if(!u) return; b.disabled = true;
      try{ await saveSeq(autoSeq(L, u)); toast("Unit planned"); go(location.hash.startsWith("#planning") ? "planning" : "week"); }catch{ toast("Couldn't save the plan. Check your connection.", true); b.disabled = false; } } };
}

/* ---------- weekly plan (print, PDF or Word) and the week as a calendar file ---------- */
const aimOf = L => { try{ const x = L.get ? L.get() : L; return (x && (x.aim || (x.meta && x.meta.aim) || (x.objectives || [])[0])) || ""; }catch{ return ""; } };
const critOf = L => { try{ const x = L.get ? L.get() : L; return ((x && (x.criteria || (x.meta && x.meta.criteria))) || []).join(", "); }catch{ return ""; } };
function planHtml(weeks){ const T = live();
  return weeks.map((wk, n) => { const sl = slotsOf(wk).sort((a, b) => a.d.localeCompare(b.d) || a.s.start.localeCompare(b.s.start));
    return `<section style="${n ? "page-break-before:always;" : ""}"><h1>Week of ${esc(nice(wk, {day: "numeric", month: "long", year: "numeric"}))}</h1><p class="sub">${esc((S.me || {}).name || "")}</p>${sl.length ? `<table><thead><tr><th>Day</th><th>Time</th><th>Group</th><th>Room</th><th>Lesson</th><th>Aim and criteria</th><th>Ready?</th></tr></thead><tbody>${sl.map(x => `<tr><td>${esc(DAYS[dow(x.d)])}<br><small>${esc(nice(x.d, {day: "numeric", month: "short"}))}</small></td><td>${esc(x.s.start)}–${esc(x.s.end)}</td><td>${esc(x.g)}</td><td>${esc(x.s.room || "")}</td><td><b>${esc(x.L ? x.L.title : "No lesson yet")}</b></td><td>${esc(x.L ? aimOf(x.L) : "")}${x.L && critOf(x.L) ? `<br><small>${esc(critOf(x.L))}</small>` : ""}</td><td>${esc(ST[x.st][0])}</td></tr>`).join("")}</tbody></table>` : `<p>${T ? "Nothing on the timetable this week." : "No timetable published yet."}</p>`}<p class="notes"><b>Notes for cover</b><br><br><br></p></section>`; }).join(""); }
const PLAN_CSS = `body{font:12px/1.45 Arial,sans-serif;margin:24px;color:#1F2330}h1{font-size:20px;margin:0 0 2px}.sub{color:#666;margin:0 0 12px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #bbb;padding:6px;text-align:left;vertical-align:top}th{background:#DEEAF6}.notes{border:1px solid #bbb;padding:8px;margin-top:12px;min-height:80px}@page{size:A4 landscape;margin:12mm}`;
function planMenu(wk){ if(!$("#panel")) $("#main").insertAdjacentHTML("beforeend", `<div class="scrim" id="scrim"></div><aside class="panel" id="panel" aria-label="Weekly plan" aria-hidden="true"></aside>`);
  const p = $("#panel"); $("#scrim").onclick = () => { p.classList.remove("on"); p.setAttribute("aria-hidden", "true"); $("#scrim").classList.remove("on"); }; p.innerHTML = `<div class="panel-h"><h2>Weekly plan</h2><button class="btn sm ghost" data-close aria-label="Close">${icon("x", 16)}</button></div><div class="panel-b"><p class="muted">One page for each week: every lesson, its group, room, aim and criteria, and space for cover notes.</p>
  <label class="field">Which weeks<select class="in" id="wpN"><option value="1">This week</option><option value="2">This week and next</option><option value="7">The next 7 weeks (half term)</option></select></label>
  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn pri" data-wp="print">Print or save as PDF</button><button class="btn" data-wp="word">Download for Word</button></div></div>`;
  p.classList.add("on"); p.setAttribute("aria-hidden", "false"); $("#scrim").classList.add("on");
  p.onclick = e => { if(e.target.closest("[data-close]")){ p.classList.remove("on"); $("#scrim").classList.remove("on"); return; } const b = e.target.closest("[data-wp]"); if(!b) return; const n = +$("#wpN").value, weeks = Array.from({length: n}, (_, i) => addDays(wk, i * 7)), html = planHtml(weeks);
    if(b.dataset.wp === "print"){ const w = open("", "_blank"); if(!w) return toast("Let pop-ups through to print.", true); w.document.write(`<!doctype html><title>Weekly plan</title><style>${PLAN_CSS}</style>${html}`); w.document.close(); w.focus(); setTimeout(() => w.print(), 200); }
    else { const doc = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>Weekly plan</title><style>${PLAN_CSS}</style></head><body>${html}</body></html>`, a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["﻿" + doc], {type: "application/msword"})); a.download = `weekly-plan-${wk}.doc`; document.body.appendChild(a); a.click(); a.remove(); toast("Downloaded"); } }; }
export function icsFor(wk){ const sl = slotsOf(wk), f = (d, t) => d.replace(/-/g, "") + "T" + t.replace(":", "") + "00", q = v => String(v || "").replace(/[\;,]/g, m => "\\" + m).replace(/\n/g, "\\n"), stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Crafticulum//Week//EN", "CALSCALE:GREGORIAN", ...sl.map(x => ["BEGIN:VEVENT", "UID:" + x.s.id + x.d + "@crafticulum", "DTSTAMP:" + stamp, "DTSTART:" + f(x.d, x.s.start), "DTEND:" + f(x.d, x.s.end), "SUMMARY:" + q(x.g + (x.L ? ": " + x.L.title : "")), x.s.room ? "LOCATION:" + q(x.s.room) : "", x.L ? "DESCRIPTION:" + q(aimOf(x.L)) : "", "END:VEVENT"].filter(Boolean).join("\r\n")), "END:VCALENDAR"].join("\r\n"); }
export function downloadIcs(wk){ if(!slotsOf(wk).length) return toast("Nothing on your timetable that week.", true); const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([icsFor(wk)], {type: "text/calendar"})); a.download = `my-week-${wk}.ics`; document.body.appendChild(a); a.click(); a.remove(); toast("Open the file to add your week to your calendar."); }
document.addEventListener("click", e => { const t = e.target.closest && e.target.closest("#wkPlan,#wkIcs,#ttIcs"); if(!t) return; const q = new URLSearchParams((location.hash.split("?")[1] || "")), wk = monday(q.get("w") || today()); if(t.id === "wkPlan") planMenu(wk); else downloadIcs(wk); });
export function leave(){ if(WF) WF.leave(); }
