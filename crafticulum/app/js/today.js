/* Today: what's on, which registers need taking, and anything that needs you. */
import {S, esc, icon, live, on, today, addDays, nice, groupOf, staffName, mine, stateOf, STATE, classFor, classes, stats, colourOf, isLead, meEmail, mins, nowMins, dow, DAYS, craftiSvg, lessons, book, myBits, saveBits, toast, $, monday, seqs} from "./core.js?v=250";
import {slotsOf} from "./week.js?v=250";
import * as MT from "./meetings.js?v=250";
import {mkBooks, mkDates, mkDays, glMine} from "./vtcore.js?v=250";
import {go} from "./main.js?v=250";
import {changedHtml} from "./ttx.js?v=250";
export const autoRefresh = true;

const hello = () => { const h = new Date().getHours(); return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"; };

export function needs(){ const T = live(), out = [], t = today();
  try{ MT.myActions().forEach(a => out.push({kind: "act", id: a.meeting.id, text: `Action: ${a.text}`, sub: `${a.meeting.title}${a.due ? (a.due < t ? ", overdue since " : ", by ") + nice(a.due) : ""}`})); }catch{}
  if(!T) return out;
  for(let i = 7; i >= 0; i--){ const d = addDays(t, -i); if(dow(d) > 4) continue; on(T, d).filter(mine).forEach(s => { if(stateOf(T, s, d) === "miss") out.push({kind: "miss", s, d, text: `Register missed: ${groupOf(T, s)}`, sub: `${nice(d)}, ${s.start}`}); }); }
  if(isLead()) for(let i = 0; i < 7; i++){ const d = addDays(t, i); if(dow(d) > 4) continue; on(T, d).filter(s => s.away && !s.cov).forEach(s => out.push({kind: "cover", s, d, text: `Needs cover: ${groupOf(T, s)}`, sub: `${nice(d)}, ${s.start}, ${staffName(T, s.staff)} is away`})); }
  if(isLead()) Object.keys(S.docs).filter(p => /^lessons\/[^/]+$/.test(p) && S.docs[p].pending).forEach(p => out.push({kind: "sign", id: p.slice(8), text: `Waiting for sign-off: ${S.docs[p].title || "a lesson"}`, sub: "A teacher changed a department lesson"}));
  classes().forEach(c => stats(c).filter(x => x.run >= 3).forEach(x => out.push({kind: "flag", c, l: x.l, text: `${x.l.name} absent ${x.run} in a row`, sub: c.name})));
  return out; }

const QUOTES = [
  ["Education is not the filling of a pail, but the lighting of a fire.", "After Plutarch"],
  ["It always seems impossible until it's done.", "Nelson Mandela"],
  ["The expert in anything was once a beginner.", "Helen Hayes"],
  ["What we learn with pleasure we never forget.", "Alfred Mercier"],
  ["Tell me and I forget, teach me and I may remember, involve me and I learn.", "After Xunzi"],
  ["The beautiful thing about learning is that nobody can take it away from you.", "B.B. King"],
  ["Well done is better than well said.", "Benjamin Franklin"],
  ["We are what we repeatedly do.", "After Aristotle"],
  ["Start where you are. Use what you have. Do what you can.", "Arthur Ashe"],
  ["Education is the most powerful weapon which you can use to change the world.", "Nelson Mandela"],
  ["The best way to predict the future is to create it.", "Peter Drucker"],
  ["A journey of a thousand miles begins with a single step.", "Lao Tzu"],
  ["Live as if you were to die tomorrow. Learn as if you were to live forever.", "Attributed to Gandhi"],
  ["Every expert was a learner who didn't quit.", "Crafti"],
  ["One good lesson can change somebody's whole year.", "Crafti"],
  ["Progress beats perfect. Ship the lesson, then polish it.", "Crafti"],
  ["The learner who's quietest today might need you the most.", "Crafti"],
  ["Small wins stack up. Count them.", "Crafti"],
  ["You don't have to be brilliant every lesson. Just be there, and be kind.", "Crafti"],
  ["Feedback is a gift. Wrap it nicely.", "Crafti"],
  ["Plan the lesson, then leave room for the magic.", "Crafti"],
  ["Mistakes are proof someone's trying.", "Crafti"],
  ["Curiosity is the best behaviour policy.", "Crafti"],
  ["Take the register, then take a breath.", "Crafti"],
  ["Make it clear, make it fun, make it stick.", "Crafti"],
  ["Every learner is one great teacher away from flying.", "Crafti"],
  ["Rest is part of the plan too.", "Crafti"],
  ["Ask one more question than you think you need to.", "Crafti"],
  ["Celebrate effort as loudly as you celebrate results.", "Crafti"],
  ["Today's distinction starts with today's pass.", "Crafti"],
  ["Done is a great feeling. Go and get some.", "Crafti"]
];
const quoteFor = (n) => { const d = new Date(), y = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5); return QUOTES[(y + n) % QUOTES.length]; };
const VIBE = ["Sunday reset", "Fresh week, fresh start", "Tuesday, let's go", "Halfway there", "Nearly Friday", "Friday feeling", "Weekend mode"];
let qShift = 0;
export function render(){ const T = live(), t = today(), m = S.me || {}, first = String(m.name || "").split(" ")[0];
  const list = T ? on(T, t).filter(s => mine(s) || (isLead() && s.away && !s.cov)) : [], need = needs(); S.need = need.length;
  const done = list.filter(s => stateOf(T, s, t) === "done").length, flagged = classes().reduce((n, c) => n + stats(c).filter(x => x.flag).length, 0);
  const [q, who] = quoteFor(qShift), wd = new Date().getDay();
  const head = `<section class="thero">
    <span class="hb h1"></span><span class="hb h2"></span><span class="hb h3"></span><span class="hs s1">✦</span><span class="hs s2">✦</span><span class="hs s3">●</span>
    <svg class="hsq" viewBox="0 0 120 30" aria-hidden="true"><path d="M2 20 Q17 2 32 16 T62 16 T92 16 T118 10" fill="none" stroke="#FFC94D" stroke-width="5" stroke-linecap="round"/></svg>
    <div class="thero-l"><span class="hvibe">${VIBE[wd]}</span><h1>${hello()}${first ? ", " + esc(first) : ""}!</h1>
      <div class="hprops"><span>${esc(nice(t, {weekday: "long", day: "numeric", month: "long"}))}</span>${m.deptName ? `<span>${esc(m.deptName)}</span>` : ""}<span>${list.length} lesson${list.length === 1 ? "" : "s"} today</span></div>
      <div class="hbtns"><a class="btn hbtn" href="#registers">${icon("register", 15)} Take a register</a><a class="btn hbtn2" href="#build">${icon("lessons", 15)} Build a lesson</a></div></div>
    <div class="thero-r"><figure class="hquote"><blockquote>${esc(q)}</blockquote><figcaption>${esc(who)}<button class="hnext" data-qnext title="Another one">↻</button></figcaption></figure><a class="hcr" href="#crafti" title="Chat with Crafti" aria-label="Chat with Crafti">${craftiSvg(104, true)}</a></div>
  </section>`;
  const kpis = `<div class="kpis fun"><div class="kpi"><b>${list.length}</b><span>Lessons today</span></div><div class="kpi"><b>${done}/${list.length}</b><span>Registers taken</span></div>
    <div class="kpi"><b style="color:${need.filter(x => x.kind === "miss").length ? "var(--red)" : "inherit"}">${need.filter(x => x.kind === "miss").length}</b><span>Missed this week</span></div><div class="kpi"><b>${flagged}</b><span>Learners flagged</span></div></div>`;
  let table;
  if(!T) table = `<div class="empty"><b>No timetable yet</b>Once your department's timetable is published, your day shows here. You can still take a register for any group.<p><a class="btn" href="#registers">Open registers</a></p></div>`;
  else if(!list.length) table = `<div class="empty"><b>Nothing on today</b>${dow(t) > 4 ? "Enjoy the weekend." : "You've no lessons on the timetable today."}</div>`;
  else table = `<div class="tblwrap"><table class="tbl"><thead><tr><th>Time</th><th>Group</th><th class="hide-sm">Room</th><th class="hide-sm">Teacher</th><th style="width:180px">Register</th></tr></thead><tbody>${list.map(s => {
    const g = groupOf(T, s), st = s.away && !s.cov ? "cover" : stateOf(T, s, t), c = classFor(T, s), live = mins(s.start) <= nowMins() && nowMins() < mins(s.end);
    const href = st === "cover" ? "#timetable" : `#registers/${encodeURIComponent(c ? c.id : "")}?d=${t}&t=${s.start}&g=${encodeURIComponent(g)}`;
    return `<tr><td><b>${esc(s.start)}</b><div class="small muted">${esc(s.end)}</div></td><td><div class="grp"><span class="strip" style="background:${colourOf(g)}"></span><span>${esc(g)}${live ? ' <span class="pill red">Now</span>' : ""}<small>${esc(c ? c.learners.length + " learners" : "No class list yet")}</small></span></div></td>
      <td class="hide-sm">${esc(s.room || "")}</td><td class="hide-sm">${esc(s.cov ? staffName(T, s.cov) + " (cover)" : staffName(T, s.staff))}</td><td><a class="st ${STATE[st][1]}" href="${href}">${STATE[st][0]}</a></td></tr>`; }).join("")}</tbody></table></div>`;
  const dot = {miss: "var(--red)", cover: "var(--purple)", flag: "var(--orange)", sign: "var(--green)"};
  const needHtml = need.length ? need.slice(0, 12).map(x => { const href = x.kind === "miss" ? `#registers/${encodeURIComponent((classFor(T, x.s) || {}).id || "")}?d=${x.d}&t=${x.s.start}&g=${encodeURIComponent(groupOf(T, x.s))}` : x.kind === "cover" ? `#timetable?w=${x.d}` : x.kind === "sign" ? `#approve/${encodeURIComponent(x.id)}` : x.kind === "act" ? `#meetings/${encodeURIComponent(x.id)}` : `#learners/${encodeURIComponent(x.c.id)}?l=${encodeURIComponent(x.l.id)}`;
    return `<a class="need" href="${href}" style="text-decoration:none;color:inherit"><span class="dot" style="background:${dot[x.kind]}"></span><div><b>${esc(x.text)}</b><span>${esc(x.sub)}</span></div>${icon("next", 16)}</a>`; }).join("") : `<div class="empty"><b>All clear</b>Nothing needs you right now.</div>`;
  const week = T ? [0, 1, 2, 3, 4].map(i => { const d = addDays(t, i); return d; }).filter(d => dow(d) <= 4).slice(0, 4).map(d => { const n = on(T, d).filter(mine).length; return `<div class="need"><span class="dot" style="background:${d === t ? "var(--coral)" : "var(--chip)"}"></span><div><b>${esc(d === t ? "Today" : DAYS[dow(d)])}</b><span>${n} lesson${n === 1 ? "" : "s"}</span></div></div>`; }).join("") : "";
  const extra = more(T, t); return head + changedHtml() + kpis + extra.top + `<div class="grid2"><div class="stack"><div class="card"><div class="card-h"><h2>Your day</h2><a class="btn sm" href="#timetable">Whole week</a></div>${table}</div>${extra.left}</div>
    <div class="stack"><div class="card"><div class="card-h"><h2>Needs you</h2>${need.length ? `<span class="pill red">${need.length}</span>` : ""}</div>${needHtml}</div>${week ? `<div class="card"><div class="card-h"><h2>Coming up</h2></div>${week}</div>` : ""}${extra.side}</div></div>`;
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
export function after(){ const main = $("#main");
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
  const b = document.querySelector("[data-qnext]"); if(!b) return;
  b.addEventListener("click", () => { qShift++; const [q, who] = quoteFor(qShift), f = b.closest(".hquote"); f.classList.remove("pop"); void f.offsetWidth; f.classList.add("pop");
    f.querySelector("blockquote").textContent = q; f.querySelector("figcaption").firstChild.textContent = who; }); }

/* bringing lessons in: the importer from before, in a window over the page */
function bringIn(){ if($("#bringWin")) return; document.body.insertAdjacentHTML("beforeend", `<div class="bwin" id="bringWin" role="dialog" aria-modal="true" aria-label="Bring your lessons in"><div class="bwin-in"><div class="bwin-h"><b>Bring your lessons in</b><button class="btn sm ghost" id="bringX" aria-label="Close">×</button></div><iframe src="../app.html?tool=view&v=home&do=import" title="Bring your lessons in"></iframe></div></div>`);
  const shut = () => { const w = $("#bringWin"); if(w) w.remove(); window.removeEventListener("message", on); };
  const on = e => { if(e.origin !== location.origin || !e.data || !e.data.ccPlan) return; const d = e.data; if(d.ccPlan === "go" || d.ccPlan === "lesson"){ shut(); import("./core.js?v=250").then(c => c.loadAll()).catch(() => {}).finally(() => { if(d.ccPlan === "lesson") go("lesson", d.id); else go("library"); }); } if(d.ccPlan === "closed") shut(); };
  window.addEventListener("message", on); $("#bringX").onclick = shut; }
