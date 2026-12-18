/* Today: what's on, which registers need taking, and anything that needs you. */
import {S, esc, icon, live, on, today, addDays, nice, groupOf, staffName, mine, stateOf, STATE, classFor, classes, stats, colourOf, isLead, meEmail, mins, nowMins, dow, DAYS, craftiSvg, lessons, book, myBits, saveBits, toast, $, monday, seqs} from "./core.js?v=326";
import {slotsOf} from "./week.js?v=326";
import * as MT from "./meetings.js?v=326";
import {mkBooks, mkDates, mkDays, glMine} from "./vtcore.js?v=326";
import {go} from "./main.js?v=326";
import {changedHtml} from "./ttx.js?v=326";
import {nudge as suNudge, nudgeWire} from "./words.js?v=326";
import * as FL from "./flow.js?v=326";
export const autoRefresh = true;

const hello = () => { const h = new Date().getHours(); return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"; };

export function needs(){ const T = live(), out = [], t = today();
  try{ MT.myActions().forEach(a => out.push({kind: "act", id: a.meeting.id, text: `Action: ${a.text}`, sub: `${a.meeting.title}${a.due ? (a.due < t ? ", overdue since " : ", by ") + nice(a.due) : ""}`})); }catch{}
  if(T){
  for(let i = 7; i >= 0; i--){ const d = addDays(t, -i); if(dow(d) > 4) continue; on(T, d).filter(mine).forEach(s => { if(stateOf(T, s, d) === "miss") out.push({kind: "miss", s, d, text: `Register missed: ${groupOf(T, s)}`, sub: `${nice(d)}, ${s.start}`}); }); }
  if(isLead()) for(let i = 0; i < 7; i++){ const d = addDays(t, i); if(dow(d) > 4) continue; on(T, d).filter(s => s.away && !s.cov).forEach(s => out.push({kind: "cover", s, d, text: `Needs cover: ${groupOf(T, s)}`, sub: `${nice(d)}, ${s.start}, ${staffName(T, s.staff)} is away`})); }
  }
  if(isLead()) Object.keys(S.docs).filter(p => /^lessons\/[^/]+$/.test(p) && S.docs[p].pending).forEach(p => out.push({kind: "sign", id: p.slice(8), text: `Waiting for sign-off: ${S.docs[p].title || "a lesson"}`, sub: "A teacher changed a department lesson"}));
  classes().forEach(c => stats(c).filter(x => x.run >= 3).forEach(x => out.push({kind: "flag", c, l: x.l, text: `${x.l.name} absent ${x.run} in a row`, sub: c.name})));
  return out; }

export function render(){ const T = live(), t = today(), m = S.me || {}, first = String(m.name || "").split(" ")[0];
  const list = T ? on(T, t).filter(s => mine(s) || (isLead() && s.away && !s.cov)) : [], need = needs(); S.need = need.length;
  const done = list.filter(s => stateOf(T, s, t) === "done").length, flagged = classes().reduce((n, c) => n + stats(c).filter(x => x.flag).length, 0);
  const now = nowMins();
  const next = list.find(s => mins(s.end) > now && !(s.away && !s.cov));
  const current = next && mins(next.start) <= now;
  const group = next && groupOf(T, next);
  const groupId = next && classFor(T, next)?.id;
  const params = next && new URLSearchParams({d:t, t:next.start, g:group || ""});
  const register = next ? "#registers/" + encodeURIComponent(groupId || "") + "?" + params : "#registers";
  const taken = next && stateOf(T, next, t) === "done";
  const hrefOf = x => x.kind === "miss" ? `#registers/${encodeURIComponent((classFor(T, x.s) || {}).id || "")}?d=${x.d}&t=${x.s.start}&g=${encodeURIComponent(groupOf(T, x.s))}` : x.kind === "cover" ? `#timetable?w=${x.d}` : x.kind === "sign" ? `#approve/${encodeURIComponent(x.id)}` : x.kind === "act" ? `#meetings/${encodeURIComponent(x.id)}` : `#learners/${encodeURIComponent(x.c.id)}?l=${encodeURIComponent(x.l.id)}`;
  S.need = FL.needShown(need).length;
  /* 3.17: what's on now, a day you can swipe through, and rows you swipe to do or put off (flow.js) */
  const extra = more(T, t); return FL.todayTop(hello()) + suNudge() + changedHtml() + extra.top + `<div class="grid2"><div class="stack">${FL.dayHtml()}${extra.left}</div>
    <div class="stack">${FL.needHtml(need, hrefOf)}${extra.side}</div></div>`;
}
/* the rest of the Start page from before, in this page's look */
const dnice = d => nice(d, {weekday: "short", day: "numeric", month: "short"});
function more(T, t){ const bits = myBits(), todo = bits.todo || [];
  /* registers not taken in the last 7 days */
  const late = []; if(T) for(let i = 1; i <= 7; i++){ const d = addDays(t, -i); if(dow(d) > 4) continue; on(T, d).filter(mine).forEach(s => { if(stateOf(T, s, d) === "miss") late.push({s, d}); }); }
  /* meetings booked from registers */
  const meets = []; classes().forEach(c => ((book(c.id).log) || []).forEach(x => { if(x && x.kind === "meeting" && String(x.when || "") >= t){ const l = c.learners.find(y => y.id === x.lid); if(l) meets.push({c, l, x}); } }));
  meets.sort((a, b) => String(a.x.when).localeCompare(String(b.x.when)));
  /* assessment dates from markbooks */
  let dates = []; try{ mkBooks().filter(glMine).forEach(b => mkDates(b).forEach(d => { const n = mkDays(d.date); if(n >= 0 && n <= 42) dates.push({b, d, n}); })); }catch{} dates.sort((a, b) => a.n - b.n);
  const recent = lessons().slice(0, 5);
  let teach = ""; try{ const mine2 = slotsOf(monday(t)).filter(x => x.d === t && x.L); if(mine2.length) teach = `<div class="card"><div class="card-h"><h2>Teaching today</h2></div>${mine2.map(x => `<div class="need tdteach"><span class="dot" style="background:${colourOf(x.g)}"></span><div><b>${esc(x.L.title)}</b><span>${esc(x.s.start)} · ${esc(x.g)}</span></div><span class="tdt-b"><a class="btn sm pri" href="#board/${encodeURIComponent(x.L.id)}">${icon("play", 13)} Teach</a><a class="btn sm" href="#board/${encodeURIComponent(x.L.id)}?live=1" title="Go live: their pages follow the slide and task you're showing">Send to their screens</a></span></div>`).join("")}</div>`; }catch{}
  /* getting started: ticks itself off */
  const steps = [["Add your groups and learners", "#learners", classes().length > 0], ["Say what you teach", "#settings", !!S.ep], ["Build your first lesson", "#build", lessons().length > 0], ["Take a register", "#registers", classes().some(c => Object.keys((book(c.id).sessions) || {}).length)], ["Plan a unit", "#planning", (() => { try{ return Object.values(seqs() || {}).some(s => s && (s.rows || []).length); }catch{ return false; } })()]];
  const left = steps.filter(x => !x[2]).length, showQs = !bits.qsHide && left > 1;
  const compose = `<div class="card tcomp" style="margin-top:0"><div class="card-h"><h2>What are you teaching?</h2><a class="btn sm" href="#tools">Or pick an AI tool</a></div><form id="tdCompose" class="tcomp-b"><textarea class="in" id="tdAim" rows="2" placeholder="Describe the lesson in your own words. For example: a practical lesson where pairs shoutcast a 2 minute match clip"></textarea><button class="btn pri">${icon("lessons", 15)} Build it</button></form>
    <div class="tcomp-s">${["A practical lesson where pairs shoutcast a 2 minute match clip", "How esports teams and players make their money", "Assignment workshop to get everyone started on Task 1"].map(x => `<button type="button" class="chipb" data-aim="${esc(x)}">${esc(x)}</button>`).join("")}</div></div>`;
  const qs = showQs ? `<div class="card qs"><div class="card-h"><h2>Get started</h2><span class="pill">${steps.length - left} of ${steps.length} done</span><button class="btn sm ghost" data-qshide style="margin-left:auto">Hide</button></div><div class="qs-b">${steps.map(([n, h, ok], i) => `<a class="qs-s ${ok ? "ok" : ""}" href="${h}"><span>${ok ? "✓" : i + 1}</span>${esc(n)}</a>`).join("")}</div></div>` : "";
  const datesHtml = dates.length ? `<div class="tdates"><b>Assessment dates coming up</b>${dates.slice(0, 6).map(x => `<a class="tdate ${x.n <= 14 ? "hot" : ""}" href="#vt/${encodeURIComponent(x.b.id)}"><b>${esc(x.d.name)}</b> ${esc(x.b.name)} · ${esc(dnice(x.d.date))}${x.n === 0 ? ", today" : `, in ${x.n} day${x.n === 1 ? "" : "s"}`}</a>`).join("")}</div>` : "";
  const top = datesHtml + qs;
  const lateHtml = `<div class="card"><div class="card-h"><h2>Registers not taken</h2><span class="small muted">Last 7 days</span>${late.length ? `<span class="pill red" style="margin-left:auto">${late.length}</span>` : ""}</div>${late.length ? late.slice(0, 8).map(({s, d}) => { const g = groupOf(T, s), c = classFor(T, s); return `<a class="need" style="text-decoration:none;color:inherit" href="#registers/${encodeURIComponent(c ? c.id : "")}?d=${d}&t=${s.start}&g=${encodeURIComponent(g)}"><span class="dot" style="background:var(--red)"></span><div><b>${esc(g)}</b><span>${esc(dnice(d))}, ${esc(s.start)}</span></div>${icon("next", 16)}</a>`; }).join("") : `<div class="empty" style="padding:18px"><b>All taken</b>Every register in the last week is done.</div>`}</div>`;
  const meetHtml = meets.length ? `<div class="card"><div class="card-h"><h2>Meetings coming up</h2></div>${meets.slice(0, 6).map(m => `<a class="need" style="text-decoration:none;color:inherit" href="#learners/${encodeURIComponent(m.c.id)}?l=${encodeURIComponent(m.l.id)}"><span class="dot" style="background:var(--purple)"></span><div><b>${esc(m.l.name)}</b><span>${esc(dnice(String(m.x.when).slice(0, 10)))}${String(m.x.when).slice(11) ? " at " + esc(String(m.x.when).slice(11)) : ""}${m.x.who ? ", with " + esc(m.x.who) : ""}${m.x.place ? ", " + esc(m.x.place) : ""}</span></div></a>`).join("")}</div>` : "";
  const todoHtml = `<div class="card"><div class="card-h"><h2>Your to-do list</h2>${todo.filter(x => !x.done).length ? `<span class="pill">${todo.filter(x => !x.done).length}</span>` : ""}</div><div class="tdo">${todo.map((x, i) => `<label class="chk"><input type="checkbox" data-todo="${i}" ${x.done ? "checked" : ""}><span ${x.done ? 'style="text-decoration:line-through;color:var(--muted)"' : ""}>${esc(x.t)}</span><button type="button" class="tdx" data-todox="${i}" aria-label="Remove">×</button></label>`).join("")}
    <form id="todoAdd" class="chk-add"><input class="in" id="todoT" placeholder="Add a job, for example: chase Unit 4 hand-ins" autocomplete="off"><button class="btn sm">Add</button></form>${todo.some(x => x.done) ? `<button class="btn sm ghost" data-todoclear style="margin-top:6px">Clear done</button>` : ""}</div></div>`;
  const recentHtml = recent.length ? `<div class="card"><div class="card-h"><h2>Carry on where you left off</h2><a class="btn sm" href="#library">Library</a></div>${recent.map(l => `<a class="need" style="text-decoration:none;color:inherit" href="#lesson/${encodeURIComponent(l.id)}"><span class="dot" style="background:${l.status === "draft" ? "var(--orange)" : "var(--green)"}"></span><div><b>${esc(l.title)}</b><span>${esc([l.level, String(l.unit).replace(/^Unit (\d+):.*/, "Unit $1")].filter(Boolean).join(" · "))}${l.status === "draft" ? " · Draft" : ""}</span></div>${icon("next", 16)}</a>`).join("")}</div>` : "";
  const bring = `<div class="card bring"><div><b>Already got lessons? Bring them in.</b><span>Word, PowerPoint or PDF. Crafticulum AI checks them against the criteria, fills the gaps and adds them to your library.</span></div><button class="btn dark" data-bring>Bring lessons in</button></div>`;
  return {top, left: teach + compose + recentHtml + bring, side: lateHtml + meetHtml + todoHtml}; }
export function after(){ const main = $("#main"); FL.todayAfter(main); nudgeWire(main);
  const save = async m => { try{ await saveBits(m); }catch{ toast("Couldn't save that.", true); } go("today"); };
  main.onsubmit = e => { if(e.target.id === "todoAdd"){ e.preventDefault(); const v = $("#todoT").value.trim(); if(!v) return; const m = myBits(); (m.todo = m.todo || []).push({t: v.slice(0, 160), done: false, at: Date.now()}); return save(m); }
    if(e.target.id === "tdCompose"){ e.preventDefault(); const v = $("#tdAim").value.trim(); go("build", "", v ? {aim: v} : null); } };
  main.addEventListener("change", e => { const x = e.target; if(x.dataset.todo == null) return; const m = myBits(), it = (m.todo || [])[+x.dataset.todo]; if(it){ it.done = x.checked; save(m); } });
  main.addEventListener("click", e => { const x = e.target.closest("[data-todox],[data-todoclear],[data-qshide],[data-aim],[data-bring]"); if(!x) return; const m = myBits();
    if(x.dataset.todox != null){ e.preventDefault(); m.todo.splice(+x.dataset.todox, 1); return save(m); }
    if(x.dataset.todoclear != null){ m.todo = (m.todo || []).filter(y => !y.done); return save(m); }
    if(x.dataset.qshide != null){ m.qsHide = true; return save(m); }
    if(x.dataset.aim){ const a = $("#tdAim"); if(a){ a.value = x.dataset.aim; a.focus(); } return; }
    if(x.dataset.bring != null) return go("import"); });
}

/* bringing lessons in: the importer from before, in a window over the page */
function bringIn(){ if($("#bringWin")) return; document.body.insertAdjacentHTML("beforeend", `<div class="bwin" id="bringWin" role="dialog" aria-modal="true" aria-label="Bring your lessons in"><div class="bwin-in"><div class="bwin-h"><b>Bring your lessons in</b><button class="btn sm ghost" id="bringX" aria-label="Close">×</button></div><iframe src="../app.html?tool=view&v=home&do=import" title="Bring your lessons in"></iframe></div></div>`);
  const shut = () => { const w = $("#bringWin"); if(w) w.remove(); window.removeEventListener("message", on); };
  const on = e => { if(e.origin !== location.origin || !e.data || !e.data.ccPlan) return; const d = e.data; if(d.ccPlan === "go" || d.ccPlan === "lesson"){ shut(); import("./core.js?v=326").then(c => c.loadAll()).catch(() => {}).finally(() => { if(d.ccPlan === "lesson") go("lesson", d.id); else go("library"); }); } if(d.ccPlan === "closed") shut(); };
  window.addEventListener("message", on); $("#bringX").onclick = shut; }

export function leave(){ FL.todayLeave(); }
