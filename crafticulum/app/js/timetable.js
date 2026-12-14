/* Timetable: the week as cards, a panel for each lesson, and cover for leaders. Reads and writes the department timetable. */
import {S, $, esc, icon, live, on, today, addDays, monday, nice, dow, DAYS, groupOf, staffName, mine, stateOf, STATE, classFor, colourOf, isLead, meEmail, saveTT, newId, toast, mins, classes, keyOf, myBits, saveBits} from "./core.js?v=301";
import {go} from "./main.js?v=301";
import * as X from "./ttx.js?v=301";
export const autoRefresh = true;

let who = "mine";
export function render(r){ const T = live(), wk = monday(r.q.get("w") || today()), t = today();
  const head = `<div class="cover blue"><div class="pgicon" style="background:#2F6FDB">${icon("timetable", 28, "#fff")}</div></div>
  <div class="ph"><div><h1>Timetable</h1><div class="props"><span class="prop"><i style="background:#2F6FDB"></i>Week of ${esc(nice(wk, {day: "numeric", month: "long"}))}</span>${S.tt && S.tt.pubAt ? `<span class="prop">Published ${esc(new Date(S.tt.pubAt).toLocaleDateString("en-GB", {day: "numeric", month: "short"}))}</span>` : ""}${isLead() ? `<span class="prop">You can arrange cover</span>` : ""}</div></div>
  <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><span class="seg" role="group" aria-label="Whose lessons"><button data-who="mine" aria-pressed="${who === "mine"}">Mine</button><button data-who="all" aria-pressed="${who === "all"}">Department</button></span>
  <button class="btn sm" id="ttIcs">${icon("download", 14)} Add to calendar</button>${isLead() ? `<button class="btn sm" id="ttAway">Away and cover</button><a class="btn sm" href="#ttedit?tab=rooms">Rooms</a><a class="btn sm" href="#ttedit?tab=gen">Generate</a><a class="btn sm pri" href="#ttedit">${icon("edit", 14)} Build</a>` : ""}<a class="btn sm" href="#timetable?w=${addDays(wk, -7)}" aria-label="Last week">${icon("back", 15)}</a><a class="btn sm" href="#timetable">This week</a><a class="btn sm" href="#timetable?w=${addDays(wk, 7)}" aria-label="Next week">${icon("next", 15)}</a></div></div>`;
  if(!T) return head + `<div class="card"><div class="empty"><b>No timetable published yet</b>${isLead() ? "Build it here, then publish it. It shows for everyone as soon as it's live." : "Your head of department publishes it. It shows here as soon as it's live."}${isLead() ? `<p><a class="btn pri" href="#ttedit">Build the timetable</a></p>` : ""}</div></div>`;
  const days = [0, 1, 2, 3, 4].map(i => addDays(wk, i));
  return head + `<div class="week">${days.map(d => { const list = on(T, d).filter(s => who === "all" || mine(s) || (isLead() && s.away && !s.cov));
    return `<section class="day ${d === t ? "today" : ""}" aria-label="${esc(DAYS[dow(d)])}"><h3>${esc(DAYS[dow(d)])}<span>${esc(nice(d, {day: "numeric", month: "short"}))}</span></h3><div class="list">${list.length ? list.map(s => card(T, s, d)).join("") : `<p class="small muted" style="margin:6px 4px">Nothing on</p>`}</div></section>`; }).join("")}</div>
  <div class="scrim" id="scrim"></div><aside class="panel" id="panel" aria-label="Lesson" aria-hidden="true"></aside>`;
}
function card(T, s, d){ const g = groupOf(T, s), cover = s.away && !s.cov, st = cover ? "cover" : stateOf(T, s, d);
  return `<button class="les ${mine(s) ? "mine" : ""} ${cover ? "needcover" : ""}" data-ses="${esc(s.id)}" data-d="${d}"><span class="strip" style="background:${colourOf(g)}"></span><span class="tx"><b>${esc(g)}</b><span>${esc(s.start)} to ${esc(s.end)}${s.room ? " · " + esc(s.room) : ""}</span><span>${esc(s.own ? "Added by you" : s.cov ? staffName(T, s.cov) + " covering" : staffName(T, s.staff))}</span>
    <span class="tag pill ${st === "done" ? "green" : st === "miss" ? "red" : st === "now" ? "orange" : st === "cover" ? "" : ""}" ${st === "cover" ? 'style="background:#EEE3FA;color:var(--purple)"' : ""}>${STATE[st][0]}</span></span></button>`; }

function free(T, s, d){ const busy = new Set(on(T, d).filter(x => x.id !== s.id && mins(x.start) < mins(s.end) && mins(s.start) < mins(x.end)).map(x => x.takes).filter(Boolean));
  return (T.staff || []).filter(p => p.id !== s.staff && !busy.has(p.id) && !((S.tt.away || []).some(a => a.staff === p.id && d >= a.from && d <= (a.to || a.from)))); }
function panel(sid, d){ const T = live(), s = on(T, d).find(x => x.id === sid); if(!s) return; const g = groupOf(T, s), c = classFor(T, s), st = s.away && !s.cov ? "cover" : stateOf(T, s, d);
  const cv = ((S.tt && S.tt.cover) || []).find(x => x.ses === s.id && x.date === d), canCover = isLead() && !s.own;
  const p = $("#panel"); p.innerHTML = `<div class="panel-h"><span class="strip" style="background:${colourOf(g)};height:28px"></span><h2>${esc(g)}</h2><button class="btn sm ghost" data-close aria-label="Close">${icon("x", 16)}</button></div>
  <div class="panel-b"><dl class="kv"><dt>When</dt><dd>${esc(nice(d, {weekday: "long", day: "numeric", month: "long"}))}, ${esc(s.start)} to ${esc(s.end)}</dd><dt>Room</dt><dd>${esc(s.room || "Not set")}</dd><dt>Teacher</dt><dd>${esc(s.own ? "You (added by you)" : staffName(T, s.staff))}${s.away ? ' <span class="pill red">Away</span>' : ""}</dd>${s.cov ? `<dt>Cover</dt><dd>${esc(staffName(T, s.cov))}</dd>` : ""}<dt>Class list</dt><dd>${c ? c.learners.length + " learners" : "Not added yet"}</dd><dt>Register</dt><dd>${STATE[st][0]}</dd></dl>
  <div class="cllink"><h3 style="font-size:15px;margin:18px 0 6px">Class list for ${esc(g)}</h3>${(() => { const cs = classes(), ln = ((myBits() || {}).links || {})[keyOf(g)] || "";
    return cs.length ? `<label class="field" style="margin:0">Which group's learners are in this lesson<select class="in" id="clsLink" data-g="${esc(g)}"><option value="">${c && !ln ? "Matched by name: " + esc(c.name) : "Choose a group"}</option>${cs.map(x => `<option value="${esc(x.id)}" ${x.id === ln ? "selected" : ""}>${esc(x.name)} (${x.learners.length})${x.mine ? "" : " · shared"}</option>`).join("")}</select></label>
      <p class="small muted" style="margin:6px 0 0">Registers, Today and This week use this group for ${esc(g)}. <a href="#learners?new=${encodeURIComponent(g)}">Make a new group called ${esc(g)}</a></p>`
      : `<p class="small muted" style="margin:0">You've no groups yet. <a href="#learners?new=${encodeURIComponent(g)}">Make one called ${esc(g)}</a> and add its learners.</p>`; })()}</div>
  <a class="btn pri" style="width:100%" href="#registers/${encodeURIComponent(c ? c.id : "")}?d=${d}&t=${s.start}&g=${encodeURIComponent(g)}">${icon("register", 15)} ${st === "done" ? "Open the register" : "Take the register"}</a>
  ${s.own ? `<p style="margin-top:18px"><button class="btn sm" data-ownx="${esc(s.id)}">Take it off my timetable</button></p>` : ""} ${canCover ? `<h3 style="font-size:15px;margin:22px 0 8px">Cover</h3>${cv ? `<p class="small">${esc(staffName(T, cv.by))} is covering this lesson.</p><button class="btn sm" data-uncover="${esc(cv.id)}">Remove cover</button>` : (() => { const f = X.suggest(T, s, d).filter(x => !x.why); return f.length ? `<label class="field">Who can cover <span class="muted small">(best fit first)</span><select class="in" id="covBy">${f.map(x => `<option value="${esc(x.p.id)}">${esc(x.p.name || x.p.id)}${x.same ? " · same subject" : ""} · ${x.today} that day</option>`).join("")}</select></label><button class="btn dark" data-cover="${esc(s.id)}" data-d="${d}">Arrange cover</button>` : `<p class="small muted">Nobody else on the timetable is free then.</p>`; })()}
  ${!s.away && s.staff ? `<p style="margin-top:18px"><button class="btn sm" data-away="${esc(s.staff)}" data-d="${d}">Mark ${esc(staffName(T, s.staff).split(" ")[0])} away</button></p>` : ""}` : ""}</div>`;
  p.classList.add("on"); p.setAttribute("aria-hidden", "false"); $("#scrim").classList.add("on"); p.querySelector("[data-close]").focus(); }
const shut = () => { $("#panel")?.classList.remove("on"); $("#panel")?.setAttribute("aria-hidden", "true"); $("#scrim")?.classList.remove("on"); };

async function change(fn, msg){ const before = JSON.stringify(S.tt); try{ fn(S.tt); await saveTT(); toast(msg); }catch(e){ S.tt = JSON.parse(before); toast(e.status === 403 ? "Only your head of department or subject leader can change the timetable." : "Couldn't save that. Check your connection.", true); } }
export function after(r){ const main = $("#main");
  main.onclick = async e => { const x = e.target.closest("button, #scrim"); if(!x) return;
    if(x.id === "scrim" || x.dataset.close !== undefined) return shut();
    if(x.dataset.who){ who = x.dataset.who; return go("timetable", "", r.q.get("w") ? {w: r.q.get("w")} : null); }
    if(x.dataset.ses) return panel(x.dataset.ses, x.dataset.d);
    if(x.dataset.cover){ const by = $("#covBy").value, sid = x.dataset.cover, d = x.dataset.d; await change(tt => { tt.cover = (tt.cover || []).filter(c => !(c.ses === sid && c.date === d)); tt.cover.push({id: newId("c"), ses: sid, date: d, by}); }, "Cover arranged"); shut(); return go("timetable", "", {w: d}); }
    if(x.dataset.uncover){ const id = x.dataset.uncover; await change(tt => { tt.cover = (tt.cover || []).filter(c => c.id !== id); }, "Cover removed"); shut(); return go("timetable", "", r.q.get("w") ? {w: r.q.get("w")} : null); }
    if(x.id === "ttAway") return X.awayOpen(); if(x.dataset.away){ shut(); return X.awayOpen({staff: x.dataset.away, from: x.dataset.d}); } if(x.dataset.ownx){ try{ await X.ownRemove(x.dataset.ownx); }catch{ toast("Couldn't save that. Check your connection.", true); } shut(); return go("timetable", "", r.q.get("w") ? {w: r.q.get("w")} : null); } };
  main.onchange = async e => { const x = e.target; if(x.id !== "clsLink") return; const m = myBits(); m.links = m.links || {}; const k = keyOf(x.dataset.g); if(x.value) m.links[k] = x.value; else delete m.links[k]; await saveBits(m); toast(x.value ? "Linked. Registers for this lesson use that group." : "Link removed."); shut(); return go("timetable", "", r.q.get("w") ? {w: r.q.get("w")} : null); };
  document.onkeydown = e => { if(e.key === "Escape") shut(); };
}
