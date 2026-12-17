/* Registers: take one in a few taps, see the history for a group. Same records as the classic app. */
import {S, $, $$, esc, icon, ini, AV, live, on, today, nice, groupOf, mine, classFor, classes, book, saveBook, BASE, MARK, MORE, stats, colourOf, meEmail, keyOf, mins, nowMins, toast} from "./core.js?v=322";
import {go} from "./main.js?v=322";
import * as RF from "./regflow.js?v=322";

let tab = "take", openRow = "", filt = "", find = "", view = RF.viewGet(), callAt = "";
/* 3.18 undo: the register as it was before each change, newest last */
const U = [];
const snap = (c, d, t) => { const key = d + "|" + t; U.push({id: c.id, key, v: JSON.stringify(book(c.id).sessions[key] || null)}); if(U.length > 40) U.shift(); };
const canUndo = (c, d, t) => U.length && U[U.length - 1].id === c.id && U[U.length - 1].key === d + "|" + t;
const REASONS = ["Medical appointment", "Illness", "Hospital stay or visit", "Counselling", "Driving test", "Job interview", "Exam elsewhere", "University or college visit", "Work placement or trip", "Significant outside activity", "Religious holiday", "Funeral", "Compassionate reasons", "Personal or family problems", "Meeting with a social worker", "Meeting with a solicitor", "Court attendance", "Jury service", "Probation meeting", "Severe transport disruption", "Suspension", "Other (see note)"];
const MAIN = [["p", "Present", "P"], ["l", "Late", "L"], ["a", "Absent", "A"], ["x", "Authorised", "AA"]];
const sess = (c, d, t) => { const b = book(c.id), key = d + "|" + t; return {b, s: b.sessions[key] || (b.sessions[key] = {marks: {}, mins: {}, at: Date.now()})}; };
const touch = (b, s) => { s.at = Date.now(); s.by = meEmail(); return saveBook(b); };
function pick(r){ const T = live(), cs = classes(); let c = cs.find(x => x.id === r.id) || null; const g = r.q.get("g") || "";
  if(!c && g) c = cs.find(x => x.id === keyOf(g) || x.name.toLowerCase() === g.toLowerCase()) || null;
  const d = r.q.get("d") || today(); let t = r.q.get("t") || "";
  const slots = T ? on(T, d).filter(s => mine(s) || (c && classFor(T, s) && classFor(T, s).id === c.id)) : [];
  if(!c && !g){ const now = slots.find(s => mins(s.start) - 10 <= nowMins() && nowMins() < mins(s.end)) || slots[0]; if(now){ c = classFor(T, now); t = t || now.start; } }
  if(!c) c = cs[0] || null;
  if(!t){ const s = c && slots.find(s => classFor(T, s) && classFor(T, s).id === c.id); t = s ? s.start : String(new Date().getHours()).padStart(2, "0") + ":00"; }
  return {T, cs, c, d, t, g, slots}; }

export function render(r){ const {T, cs, c, d, t, g, slots} = pick(r);
  if(!cs.length) return head(null, d, t) + `<div class="card"><div class="empty"><b>No class lists yet</b>Add your groups and learners first, then take registers here.<p><a class="btn pri" href="#learners?new=${encodeURIComponent(g || "")}">${icon("plus", 15)} Add a group</a></p></div></div>`;
  if(!c) return head(null, d, t) + `<div class="card"><div class="empty"><b>${esc(g)} has no class list yet</b>Add the learners for ${esc(g)} and its register works straight away.<p><a class="btn pri" href="#learners?new=${encodeURIComponent(g)}">${icon("plus", 15)} Add ${esc(g)}</a></p></div></div>`;
  const b = book(c.id), key = d + "|" + t, ses = b.sessions[key] || {marks: {}}, st = stats(c), n = k => c.learners.filter(l => BASE[ses.marks[l.id]] === k).length, none = c.learners.filter(l => !ses.marks[l.id]).length;
  const chips = slots.length ? `<div class="sessions" role="group" aria-label="Your lessons on ${esc(nice(d))}">${slots.map(s => { const cc = classFor(T, s), sel = cc && cc.id === c.id && s.start === t;
    return `<button class="sess" aria-pressed="${!!sel}" data-go="${esc(cc ? cc.id : "")}" data-t="${esc(s.start)}" data-g="${esc(groupOf(T, s))}"><b>${esc(groupOf(T, s))}</b><span>${esc(s.start)} to ${esc(s.end)}${s.room ? " · " + esc(s.room) : ""}</span></button>`; }).join("")}</div>` : "";
  const controls = `<div class="regbar rgx"><span class="seg" role="group" aria-label="How to take it">${[["list", "List"], ["call", "One by one"], ["seats", "Seats"]].map(([k, n]) => `<button data-view="${k}" aria-pressed="${tab === "take" && view === k}">${n}</button>`).join("")}<button data-tab="history" aria-pressed="${tab === "history"}">History</button></span>
    <details class="rgset"><summary class="btn sm">${esc(t)} · Change lesson, group or date</summary><div class="rgset-b">${chips}<label class="field">Group<select class="in" id="rgCls">${cs.map(x => `<option value="${esc(x.id)}" ${x.id === c.id ? "selected" : ""}>${esc(x.name)}${x.mine ? "" : " (shared)"}</option>`).join("")}</select></label>
    <label class="field">Date<input class="in" type="date" id="rgDate" value="${esc(d)}"></label><label class="field">Start time<input class="in" type="time" id="rgTime" value="${esc(t)}"></label></div></details></div>`;
  if(tab === "history") return head(c, d, t) + controls + history(c, b);
  const tot = c.learners.length, done = tot - none, pc = tot ? Math.round(done / tot * 100) : 0;
  const prev = Object.keys(b.sessions || {}).filter(k => k < key && Object.keys((b.sessions[k] || {}).marks || {}).length).sort().pop();
  const sum = `<div class="rgstick"><div class="rgs-top"><b class="rgs-n">${done}<small>/${tot}</small></b><span class="bar"><i style="width:${pc}%;background:${none ? "var(--coral)" : "var(--green)"}"></i></span>${canUndo(c, d, t) ? `<button class="btn sm rgundo" data-undo title="Undo the last change (Ctrl Z)" aria-label="Undo">↶<span class="w-lg"> Undo</span></button>` : ""}${none ? `<button class="btn pri" data-all="p">${icon("check", 15)} <span class="w-lg">${none === tot ? "Everyone present" : "Everyone else present"}</span><span class="w-sm">${none === tot ? "All present" : "Rest present"}</span></button>` : ""}</div>
    ${view === "list" ? `<div class="rgs-f" role="group" aria-label="Show">${[["", "All", tot], ["none", "To do", none], ["p", "Present", n("p")], ["l", "Late", n("l")], ["a", "Absent", n("a")], ["x", "Authorised", n("x")]].map(([k, nm, v]) => `<button class="rgf f-${k || "all"}" data-filt="${k}" aria-pressed="${filt === k}">${nm} <b>${v}</b></button>`).join("")}</div>` : ""}</div>`;
  const more = `<details class="rgmore" ${ses.topic || find ? "open" : ""}><summary>More: mark everyone, copy the last register, what the lesson covered</summary><div class="rgmore-b"><div class="regtools">${none && none < tot ? `<button class="btn" data-all="a">Everyone else absent</button>` : ""}
      <label class="vh" for="rgAll">Mark all as</label><select class="in" id="rgAll"><option value="">Mark all as…</option><option value="p">Present</option><option value="l">Late</option><option value="a">Absent</option><option value="r">Remote learning</option><option value="v">Visit or placement</option><option value="clear">Clear the register</option></select>
      ${prev ? `<button class="btn" data-copy="${esc(prev)}" title="Copy the marks from ${esc(nice(prev.slice(0, 10)))} ${esc(prev.slice(11))}">Copy last register</button>` : ""}
      ${tot > 10 ? `<input class="in" id="rgFind" placeholder="Find a learner" value="${esc(find)}" style="max-width:200px" autocomplete="off">` : ""}</div>
    <label class="field regtopic">What did this lesson cover? <span class="muted">(optional, saved with the register)</span><input class="in" id="rgTopic" value="${esc(ses.topic || "")}" placeholder="For example, Unit 4 A.P1 types of events"></label></div></details>`;
  const list = c.learners.map((l, i) => [l, i]).filter(([l]) => (!filt || (filt === "none" ? !ses.marks[l.id] : BASE[ses.marks[l.id]] === filt)) && (!find || l.name.toLowerCase().includes(find.toLowerCase())));
  const rows = list.map(([l, i]) => { const m = ses.marks[l.id] || "", s = st.find(x => x.l.id === l.id) || {}, base = BASE[m] || "", other = MORE.find(x => x[0] === m && x[0] !== "x"), why = (ses.why || {})[l.id] || "", note = (ses.notes || {})[l.id] || "", late = (ses.mins || {})[l.id] || "", op = openRow === l.id;
    const tag = [m === "l" && late ? `${late} min late` : "", other ? other[1] : "", why, note ? "Note" : ""].filter(Boolean);
    return `<div class="lrow ${base ? "m-" + base : ""} ${op ? "open" : ""}"><span class="av" style="background:${AV[i % AV.length]}">${esc(ini(l.name))}</span><div class="nm">${esc(l.name)}<small>${s.att == null ? "No marks yet" : s.att + "% attendance"}${s.flag ? ` · <span style="color:var(--red)">${esc(s.flag)}</span>` : ""}${tag.length ? ` · <b class="rtag">${esc(tag.join(" · "))}</b>` : ""}</small></div>
      <span class="trail hide-sm" aria-hidden="true">${(s.last || []).map(x => `<i style="background:${(MARK[BASE[x]] || [])[1] || "var(--chip)"}"></i>`).join("")}</span>
      <div class="marks" role="group" aria-label="${esc(l.name)}">${MAIN.map(([k, name, sym]) => `<button class="mk ${k}" data-l="${esc(l.id)}" data-m="${k}" aria-pressed="${base === k && (k !== "p" || !other) || m === k}" title="${name}"><span class="lg">${name}</span><span class="sm">${sym}</span></button>`).join("")}
      <button class="mk dots" data-more="${esc(l.id)}" aria-expanded="${op}" aria-label="More for ${esc(l.name)}" title="Other marks, reasons and notes">⋮</button></div>
      ${m === "l" ? RF.lateHtml(l.id, late) : ""}
      ${op ? `<div class="rmore"><div><b>Other marks</b><div class="rchips">${MORE.filter(x => x[0] !== "x").map(([k, nm]) => `<button class="chipb" data-l="${esc(l.id)}" data-m="${k}" aria-pressed="${m === k}">${nm}</button>`).join("")}</div></div>
        ${["a", "x"].includes(base) ? `<label class="field">Reason${base === "a" ? " (choosing one makes it authorised)" : ""}<select class="in" data-why="${esc(l.id)}"><option value="">Choose a reason</option>${REASONS.map(x => `<option ${x === why ? "selected" : ""}>${esc(x)}</option>`).join("")}</select></label>` : ""}
        <label class="field">Note<input class="in" data-note="${esc(l.id)}" value="${esc(note)}" placeholder="Only staff see this" autocomplete="off"></label>
        <div style="display:flex;gap:8px;align-items:flex-end"><a class="btn sm" href="#learners/${esc(c.id)}?l=${encodeURIComponent(l.id)}">Open learner</a>${m ? `<button class="btn sm" data-l="${esc(l.id)}" data-m="" data-clear>Clear mark</button>` : ""}</div></div>` : ""}</div>`; }).join("") || `<div class="empty"><b>${filt === "none" ? "Everyone's marked" : "No one here"}</b>${filt === "none" ? "Nice one." : filt ? "Nobody has that mark." : "Try another name."}</div>`;
  const fin = !none && tot ? RF.doneHtml(c, d, t, ses) : "";
  const body = view === "call" ? (none || callAt ? RF.callHtml(c, ses, st, callAt) : "") : view === "seats" ? RF.seatsHtml(c, ses, () => { if(location.hash.startsWith("#registers")) redraw(c, d, t); }) : `<p class="swipe-tip">Swipe a learner right for Present, left for Absent.</p><div class="card reglist">${rows}</div>`;
  return head(c, d, t, view !== "list") + controls + sum + (view === "list" ? more : "") + fin + body + (c.mine ? "" : `<p class="small muted">${esc(c.owner || "A colleague")} shares this group with you.</p>`);
}
function head(c, d, t, slim){ if(slim && c) return `<div class="ph rgslim"><div><h1>${esc(c.name)}</h1><div class="props"><span class="prop"><i style="background:#0B8A4C"></i>${esc(nice(d, {weekday: "short", day: "numeric", month: "short"}))}</span><span class="prop">${esc(t)}</span></div></div></div>`; return `<div class="cover green"><div class="pgicon" style="background:#0B8A4C">${icon("register", 28, "#fff")}</div></div><div class="ph"><div><h1>${esc(c ? c.name : "Registers")}</h1><div class="props"><span class="prop"><i style="background:#0B8A4C"></i>${esc(nice(d, {weekday: "long", day: "numeric", month: "long"}))}</span><span class="prop">${esc(t)}</span>${c ? `<span class="prop">${c.learners.length} learners</span>` : ""}</div></div></div>`; }
function history(c, b){ const keys = Object.keys(b.sessions || {}).filter(k => Object.keys((b.sessions[k] || {}).marks || {}).length).sort().reverse();
  if(!keys.length) return `<div class="card"><div class="empty"><b>No registers yet</b>Registers you take for ${esc(c.name)} show here.</div></div>`;
  return `<div class="regtools" style="margin:0 0 10px"><button class="btn" data-csv>${icon("download", 15)} Download for your records system</button></div><div class="card tblwrap"><table class="tbl"><thead><tr><th>Date</th><th>Time</th><th>Present</th><th>Late</th><th>Absent</th><th>Attendance</th><th class="hide-sm">Covered</th><th></th></tr></thead><tbody>${keys.slice(0, 80).map(k => { const m = Object.values(b.sessions[k].marks), n = x => m.filter(v => BASE[v] === x).length, att = m.length ? Math.round((n("p") + n("l")) / m.length * 100) : 0;
    return `<tr><td><b>${esc(nice(k.slice(0, 10)))}</b></td><td>${esc(k.slice(11))}</td><td>${n("p")}</td><td>${n("l")}</td><td>${n("a")}</td><td><span class="bar" style="width:90px;display:inline-block;vertical-align:middle"><i style="width:${att}%;background:${att >= 90 ? "var(--green)" : att >= 80 ? "var(--orange)" : "var(--red)"}"></i></span> ${att}%</td><td class="hide-sm small">${esc(b.sessions[k].topic || "")}</td><td><button class="btn sm" data-open="${esc(k)}">Open</button></td></tr>`; }).join("")}</tbody></table></div>`; }

function cur(){ const c = classes().find(x => x.id === $("#rgCls")?.value); return {c, d: $("#rgDate")?.value || today(), t: $("#rgTime")?.value || "09:00"}; }
const reopen = (id, d, t) => go("registers", id, {d, t});
function mark(c, d, t, id, m){ snap(c, d, t); const b = book(c.id), key = d + "|" + t, s = b.sessions[key] || (b.sessions[key] = {marks: {}, mins: {}, at: Date.now()});
  if(m) s.marks[id] = m; else delete s.marks[id]; s.at = Date.now(); s.by = meEmail(); return saveBook(b); }

export function after(){
  const main = $("#main");
  main.onclick = e => { const x = e.target.closest("button"); if(!x) return; const {c, d, t} = cur();
    if(x.dataset.go !== undefined){ if(!x.dataset.go) return go("learners", "", {new: x.dataset.g}); return reopen(x.dataset.go, d, x.dataset.t); }
    if(x.dataset.tab){ tab = x.dataset.tab; return reopen(c.id, d, t); }
    if(x.dataset.view){ tab = "take"; view = x.dataset.view; RF.viewSet(view); callAt = ""; filt = ""; return c ? redraw(c, d, t, view === "call" ? '.cmk[data-m="p"]' : `[data-view="${view}"]`) : null; }
    if(c && x.dataset.undo !== undefined){ const u = canUndo(c, d, t) ? U.pop() : null; if(!u) return; const b = book(c.id); if(u.v === "null") delete b.sessions[u.key]; else b.sessions[u.key] = JSON.parse(u.v); if(b.sessions[u.key]){ b.sessions[u.key].at = Date.now(); } saveBook(b); toast("Undone"); return redraw(c, d, t); }
    if(c && x.dataset.filt !== undefined){ filt = filt === x.dataset.filt ? "" : x.dataset.filt; return redraw(c, d, t, `[data-filt="${x.dataset.filt}"]`); }
    if(c && x.dataset.callgo){ const L = c.learners, s0 = (book(c.id).sessions[d + "|" + t] || {marks: {}}), at = L.find(l => l.id === callAt) || L.find(l => !s0.marks[l.id]) || L[0], i = L.indexOf(at) + (+x.dataset.callgo); if(i >= L.length){ callAt = ""; if(RF.nextTodo(c, s0.marks, at.id)) callAt = RF.nextTodo(c, s0.marks, at.id); else { view = "list"; RF.viewSet(view); } } else callAt = L[Math.max(0, i)].id; return redraw(c, d, t, '.cmk[data-m="p"]'); }
    if(c && x.dataset.seatmk !== undefined){ const s0 = (book(c.id).sessions[d + "|" + t] || {marks: {}}), now = BASE[s0.marks[x.dataset.seatmk]] || ""; mark(c, d, t, x.dataset.seatmk, RF.CYCLE[now] ?? "p"); return redraw(c, d, t, `[data-seatmk="${CSS.escape(x.dataset.seatmk)}"]`); }
    if(c && x.dataset.latev){ snap(c, d, t); const {b, s} = sess(c, d, t); s.mins = s.mins || {}; s.mins[x.dataset.id] = +x.dataset.latev; touch(b, s); return redraw(c, d, t, `[data-latev="${x.dataset.latev}"][data-id="${CSS.escape(x.dataset.id)}"]`); }
    if(x.dataset.open){ tab = "take"; return reopen(c.id, x.dataset.open.slice(0, 10), x.dataset.open.slice(11)); }
    if(!c) return;
    if(x.dataset.clear !== undefined){ mark(c, d, t, x.dataset.l, ""); return redraw(c, d, t); }
    if(x.dataset.m !== undefined && x.dataset.l){ const was = x.getAttribute("aria-pressed") === "true", m = was ? "" : x.dataset.m; mark(c, d, t, x.dataset.l, m);
      if(view === "call" && tab === "take" && x.classList.contains("cmk") || (view === "call" && x.closest(".calln"))){ const s1 = book(c.id).sessions[d + "|" + t] || {marks: {}}; callAt = (m === "l" || !m) ? x.dataset.l : RF.nextTodo(c, s1.marks, x.dataset.l); return redraw(c, d, t, m === "l" ? ".lateb input" : '.cmk[data-m="p"]'); }
      if(m === "x") openRow = x.dataset.l; else if(!x.classList.contains("chipb") && openRow === x.dataset.l && !m) openRow = "";
      return redraw(c, d, t, `[data-l="${CSS.escape(x.dataset.l)}"][data-m="${x.dataset.m}"]`); }
    if(x.dataset.more){ openRow = openRow === x.dataset.more ? "" : x.dataset.more; return redraw(c, d, t, `[data-more="${CSS.escape(x.dataset.more)}"]`); }
    if(x.dataset.copy){ snap(c, d, t); const {b, s} = sess(c, d, t), from = (b.sessions[x.dataset.copy] || {}).marks || {}; let n = 0; c.learners.forEach(l => { if(from[l.id] && !s.marks[l.id]){ s.marks[l.id] = from[l.id]; n++; } }); touch(b, s); toast(n ? `Copied ${n} mark${n === 1 ? "" : "s"}. Check anyone who's different today.` : "Nothing to copy, everyone's marked."); return redraw(c, d, t); }
    if(x.dataset.csv != null){ import("./regcsv.js?v=322").then(m => m.open(c)); return; } if(x.dataset.all){ snap(c, d, t); const b = book(c.id), key = d + "|" + t, s = b.sessions[key] || (b.sessions[key] = {marks: {}, mins: {}, at: Date.now()}); const to = x.dataset.all === "a" ? "a" : "p"; let k = 0; c.learners.forEach(l => { if(!s.marks[l.id]){ s.marks[l.id] = to; k++; } }); s.at = Date.now(); s.by = meEmail(); saveBook(b); if(to === "a" && k) toast(`${k} marked absent. Tap anyone to change it.`); return redraw(c, d, t); } };
  main.onchange = e => { const x = e.target, {c, d, t} = cur();
    if(x.id === "rgAll" && x.value){ snap(c, d, t); const {b, s} = sess(c, d, t); if(x.value === "clear"){ if(!confirmClear()) return redraw(c, d, t); s.marks = {}; s.mins = {}; s.why = {}; } else c.learners.forEach(l => { s.marks[l.id] = x.value; }); touch(b, s); return redraw(c, d, t); }
    if(x.dataset.why !== undefined){ const {b, s} = sess(c, d, t); s.why = s.why || {}; if(x.value){ s.why[x.dataset.why] = x.value; if(BASE[s.marks[x.dataset.why]] === "a") s.marks[x.dataset.why] = "x"; } else delete s.why[x.dataset.why]; touch(b, s); return redraw(c, d, t); }
    if(x.dataset.late !== undefined){ const {b, s} = sess(c, d, t); s.mins = s.mins || {}; const v = Math.max(0, Math.min(180, parseInt(x.value, 10) || 0)); if(v) s.mins[x.dataset.late] = v; else delete s.mins[x.dataset.late]; touch(b, s); return redraw(c, d, t, `[data-late="${CSS.escape(x.dataset.late)}"]`); }
    if(x.dataset.note !== undefined){ const {b, s} = sess(c, d, t); s.notes = s.notes || {}; if(x.value.trim()) s.notes[x.dataset.note] = x.value.trim().slice(0, 300); else delete s.notes[x.dataset.note]; touch(b, s); return redraw(c, d, t); }
    if(x.id === "rgTopic"){ const {b, s} = sess(c, d, t); s.topic = x.value.trim().slice(0, 200); touch(b, s); return; }
    if(["rgCls", "rgDate", "rgTime"].includes(x.id)){ openRow = ""; callAt = ""; filt = ""; U.length = 0; reopen(c ? c.id : "", d, t); } };
  main.oninput = e => { const x = e.target; if(x.id !== "rgFind") return; find = x.value; const {c, d, t} = cur(); clearTimeout(main._f); main._f = setTimeout(() => redraw(c, d, t, "#rgFind"), 150); };
  RF.wire(main);
  main.onkeydown = e => { const x = e.target; if((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !/INPUT|TEXTAREA|SELECT/.test(x.tagName || "")){ const u = main.querySelector("[data-undo]"); if(u){ e.preventDefault(); u.click(); } return; }
    if(view === "call" && tab === "take" && !/INPUT|TEXTAREA|SELECT/.test(x.tagName || "") && !e.ctrlKey && !e.metaKey && !e.altKey){ const k0 = e.key.toLowerCase(), b0 = ({p: "p", l: "l", a: "a"})[k0] ? main.querySelector(`.cmk.${k0}`) : e.key === "ArrowLeft" ? main.querySelector('[data-callgo="-1"]') : e.key === "ArrowRight" ? main.querySelector('[data-callgo="1"]') : null; if(b0 && !b0.disabled){ e.preventDefault(); b0.click(); } return; }
    if(!x.classList || !x.classList.contains("mk")) return; const k = e.key.toLowerCase(), m = {p: "p", l: "l", a: "a"}[k];
    if(m){ e.preventDefault(); const row = x.closest(".lrow"), btn = row && row.querySelector(`.mk[data-m="${m}"]`); if(btn){ btn.click(); setTimeout(() => { const rows = $$("#main .lrow"), i = rows.findIndex(r => r.querySelector(`[data-l="${CSS.escape(btn.dataset.l)}"]`)); const nx = rows[i + 1] && rows[i + 1].querySelector(".mk.p"); if(nx) nx.focus(); }, 30); } } };
}
/* redraw in place without jumping the page, keeping focus on the button that was pressed */
const confirmClear = () => window.confirm("Clear every mark on this register?");
async function redraw(c, d, t, focus){ const y = scrollY; $("#main").innerHTML = render({id: c.id, q: new URLSearchParams({d, t})}); scrollTo(0, y); if(focus){ const f = $("#main " + focus); if(f) f.focus({preventScroll: true}); } }
