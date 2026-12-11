/* Registers: take one in a few taps, see the history for a group. Same records as the classic app. */
import {S, $, $$, esc, icon, ini, AV, live, on, today, nice, groupOf, mine, classFor, classes, book, saveBook, BASE, MARK, MORE, stats, colourOf, meEmail, keyOf, mins, nowMins} from "./core.js?v=224";
import {go} from "./main.js?v=224";

let tab = "take";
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
  const controls = `<div class="regbar"><label class="vh" for="rgCls">Group</label><select class="in" id="rgCls">${cs.map(x => `<option value="${esc(x.id)}" ${x.id === c.id ? "selected" : ""}>${esc(x.name)}${x.mine ? "" : " (shared)"}</option>`).join("")}</select>
    <label class="vh" for="rgDate">Date</label><input class="in" type="date" id="rgDate" value="${esc(d)}"><label class="vh" for="rgTime">Start time</label><input class="in" type="time" id="rgTime" value="${esc(t)}" style="width:120px">
    <span class="seg" role="group" aria-label="Show"><button data-tab="take" aria-pressed="${tab === "take"}">Take</button><button data-tab="history" aria-pressed="${tab === "history"}">History</button></span></div>`;
  if(tab === "history") return head(c, d, t) + chips + controls + history(c, b);
  const sum = `<div class="regbar" style="justify-content:space-between"><div class="regsum"><span class="pill green">Present ${n("p")}</span><span class="pill orange">Late ${n("l")}</span><span class="pill red">Absent ${n("a")}</span><span class="pill blue">Authorised ${n("x")}</span><span class="pill">Not marked ${none}</span></div>
    <div style="display:flex;gap:8px">${none ? `<button class="btn pri" data-all="p">Everyone else present</button>` : `<span class="pill green" style="font-size:13px;padding:6px 12px">Register complete</span>`}</div></div>`;
  const rows = c.learners.map((l, i) => { const m = ses.marks[l.id] || "", s = st.find(x => x.l.id === l.id) || {}, base = BASE[m] || "";
    return `<div class="lrow"><span class="av" style="background:${AV[i % AV.length]}">${esc(ini(l.name))}</span><div class="nm">${esc(l.name)}<small>${s.att == null ? "No marks yet" : s.att + "% attendance"}${s.flag ? ` · <span style="color:var(--red)">${esc(s.flag)}</span>` : ""}</small></div>
      <span class="trail hide-sm" aria-hidden="true">${(s.last || []).map(x => `<i style="background:${(MARK[BASE[x]] || [])[1] || "var(--chip)"}"></i>`).join("")}</span>
      <div class="marks" role="group" aria-label="${esc(l.name)}">${[["p", "P", "Present"], ["l", "L", "Late"], ["a", "A", "Absent"]].map(([k, sym, name]) => `<button class="mk ${k}" data-l="${esc(l.id)}" data-m="${k}" aria-pressed="${m === k}" title="${name}">${sym}</button>`).join("")}
      <select class="mk more" data-more="${esc(l.id)}" aria-label="Other mark for ${esc(l.name)}"><option value="">More</option>${MORE.map(([k, name]) => `<option value="${k}" ${m === k ? "selected" : ""}>${name}</option>`).join("")}</select></div></div>`; }).join("");
  return head(c, d, t) + chips + controls + sum + `<div class="card reglist">${rows}</div>` + (c.mine ? "" : `<p class="small muted">${esc(c.owner || "A colleague")} shares this group with you.</p>`);
}
function head(c, d, t){ return `<div class="cover green"><div class="pgicon" style="background:#0B8A4C">${icon("register", 28, "#fff")}</div></div><div class="ph"><div><h1>${esc(c ? c.name : "Registers")}</h1><div class="props"><span class="prop"><i style="background:#0B8A4C"></i>${esc(nice(d, {weekday: "long", day: "numeric", month: "long"}))}</span><span class="prop">${esc(t)}</span>${c ? `<span class="prop">${c.learners.length} learners</span>` : ""}</div></div></div>`; }
function history(c, b){ const keys = Object.keys(b.sessions || {}).filter(k => Object.keys((b.sessions[k] || {}).marks || {}).length).sort().reverse();
  if(!keys.length) return `<div class="card"><div class="empty"><b>No registers yet</b>Registers you take for ${esc(c.name)} show here.</div></div>`;
  return `<div class="card tblwrap"><table class="tbl"><thead><tr><th>Date</th><th>Time</th><th>Present</th><th>Late</th><th>Absent</th><th>Attendance</th><th></th></tr></thead><tbody>${keys.slice(0, 80).map(k => { const m = Object.values(b.sessions[k].marks), n = x => m.filter(v => BASE[v] === x).length, att = m.length ? Math.round((n("p") + n("l")) / m.length * 100) : 0;
    return `<tr><td><b>${esc(nice(k.slice(0, 10)))}</b></td><td>${esc(k.slice(11))}</td><td>${n("p")}</td><td>${n("l")}</td><td>${n("a")}</td><td><span class="bar" style="width:90px;display:inline-block;vertical-align:middle"><i style="width:${att}%;background:${att >= 90 ? "var(--green)" : att >= 80 ? "var(--orange)" : "var(--red)"}"></i></span> ${att}%</td><td><button class="btn sm" data-open="${esc(k)}">Open</button></td></tr>`; }).join("")}</tbody></table></div>`; }

function cur(){ const c = classes().find(x => x.id === $("#rgCls")?.value); return {c, d: $("#rgDate")?.value || today(), t: $("#rgTime")?.value || "09:00"}; }
const reopen = (id, d, t) => go("registers", id, {d, t});
function mark(c, d, t, id, m){ const b = book(c.id), key = d + "|" + t, s = b.sessions[key] || (b.sessions[key] = {marks: {}, mins: {}, at: Date.now()});
  if(m) s.marks[id] = m; else delete s.marks[id]; s.at = Date.now(); s.by = meEmail(); return saveBook(b); }

export function after(){
  const main = $("#main");
  main.onclick = e => { const x = e.target.closest("button"); if(!x) return; const {c, d, t} = cur();
    if(x.dataset.go !== undefined){ if(!x.dataset.go) return go("learners", "", {new: x.dataset.g}); return reopen(x.dataset.go, d, x.dataset.t); }
    if(x.dataset.tab){ tab = x.dataset.tab; return reopen(c.id, d, t); }
    if(x.dataset.open){ tab = "take"; return reopen(c.id, x.dataset.open.slice(0, 10), x.dataset.open.slice(11)); }
    if(!c) return;
    if(x.dataset.m){ const was = x.getAttribute("aria-pressed") === "true"; mark(c, d, t, x.dataset.l, was ? "" : x.dataset.m); return redraw(c, d, t, `[data-l="${CSS.escape(x.dataset.l)}"][data-m="${x.dataset.m}"]`); }
    if(x.dataset.all){ const b = book(c.id), key = d + "|" + t, s = b.sessions[key] || (b.sessions[key] = {marks: {}, mins: {}, at: Date.now()}); c.learners.forEach(l => { if(!s.marks[l.id]) s.marks[l.id] = "p"; }); s.at = Date.now(); s.by = meEmail(); saveBook(b); return redraw(c, d, t); } };
  main.onchange = e => { const x = e.target, {c, d, t} = cur();
    if(x.dataset.more){ mark(c, d, t, x.dataset.more, x.value); return redraw(c, d, t, `[data-more="${CSS.escape(x.dataset.more)}"]`); }
    if(["rgCls", "rgDate", "rgTime"].includes(x.id)) reopen(c ? c.id : "", d, t); };
}
/* redraw in place without jumping the page, keeping focus on the button that was pressed */
async function redraw(c, d, t, focus){ const y = scrollY; $("#main").innerHTML = render({id: c.id, q: new URLSearchParams({d, t})}); scrollTo(0, y); if(focus){ const f = $("#main " + focus); if(f) f.focus({preventScroll: true}); } }
