/* Seating plans (2.46): a plan for each group in each room. Rooms are drawn square by square as desks, PCs, the teacher's desk or gaps.
   Rules belong to the group: keep two learners apart, sit someone at the front, give someone a PC. Drag a learner to another seat (press and
   hold on a phone), or press two seats to swap them. Learners marked absent in today's register can be left out with one press.
   The same rooms, plans and rules as before (settings/seats). Only learner ids are saved with a plan, never names, and nothing here goes to Crafticulum AI. */
import {$, esc, icon, classes, book, BASE, today, seats, saveSeats, toast} from "./core.js?v=248";
import {go} from "./main.js?v=248";

let sd = null, st = {tab: "plan", sel: "", brush: "d", arm: "", msg: "", pk: "sides", pn: 12, lt: [], a: "", b: "", f: "", p: ""}, saveT = 0, route = null;
const rid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const roomNew = (name, cols = 6, rows = 5) => ({id: rid("r"), name, cols, rows, cells: Array(cols * rows).fill("d")});
const data = () => { if(!sd){ sd = seats(); sd.plans = sd.plans || {}; sd.rules = sd.rules || {}; sd.ticked = sd.ticked || []; if(!Array.isArray(sd.rooms)) sd.rooms = []; } if(!sd.rooms.length) sd.rooms.push(roomNew("Room 1")); sd.rooms.forEach(x => { x.cells = (x.cells || []).map(c => c === "g" ? "" : c); }); return sd; };
const save = () => { clearTimeout(saveT); saveT = setTimeout(() => saveSeats(sd).catch(() => toast("Couldn't save the seating plan. Check your connection.", true)), 700); };
const say = t => { st.msg = t; };

/* ---------- the room: which squares are seats, who is beside whom, which seats are the front ---------- */
export const isSeat = c => c === "d" || c === "p";
const seatsOf = room => room.cells.map((c, i) => isSeat(c) ? i : -1).filter(i => i >= 0);
function nbrs(room, i){ const c = room.cols, x = i % c, out = []; if(x > 0 && isSeat(room.cells[i - 1])) out.push(i - 1); if(x < c - 1 && isSeat(room.cells[i + 1])) out.push(i + 1); if(i - c >= 0 && isSeat(room.cells[i - c])) out.push(i - c); if(i + c < room.cells.length && isSeat(room.cells[i + c])) out.push(i + c); return out; }
function frontOf(room, n){ const ts = room.cells.map((c, i) => c === "t" ? i : -1).filter(i => i >= 0);
  if(ts.length){ const dist = i => Math.min(...ts.map(t => Math.hypot(i % room.cols - t % room.cols, Math.floor(i / room.cols) - Math.floor(t / room.cols)))), ss = seatsOf(room).sort((a, b) => dist(a) - dist(b)), k = Math.max(1, n, Math.min(ss.length, 2)), set = new Set(); ss.forEach((i, j) => { if(j < k || (set.size && dist(i) - dist(ss[k - 1]) < 1e-9)) set.add(i); }); return set; }
  const rows = [...new Set(seatsOf(room).map(i => Math.floor(i / room.cols)))].sort((a, b) => a - b), set = new Set(); for(const r of rows){ seatsOf(room).filter(i => Math.floor(i / room.cols) === r).forEach(i => set.add(i)); if(set.size >= Math.max(1, n)) break; } return set; }
function issues(room, cls, rules, plan){ const out = [], pos = {}, nm = id => (cls.learners.find(l => l.id === id) || {}).name || ""; plan.forEach((id, i) => { if(id) pos[id] = i; });
  const has = id => cls.learners.some(l => l.id === id), front = frontOf(room, rules.front.filter(has).length), anyPc = room.cells.includes("p");
  rules.apart.forEach(([a, b]) => { if(has(a) && has(b) && pos[a] != null && pos[b] != null && nbrs(room, pos[a]).includes(pos[b])) out.push({ids: [a, b], w: 10, t: `${nm(a)} and ${nm(b)} are next to each other`}); });
  rules.front.forEach(a => { if(has(a) && pos[a] != null && !front.has(pos[a])) out.push({ids: [a], w: 3, t: `${nm(a)} isn't at the front`}); });
  rules.pc.forEach(a => { if(has(a) && pos[a] != null && anyPc && room.cells[pos[a]] !== "p") out.push({ids: [a], w: 5, t: `${nm(a)} needs a PC`}); });
  return out; }
function arrange(room, cls, rules, space){ const ss = seatsOf(room), n = room.cells.length, rnd = a => { a = a.slice(); for(let i = a.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const has = id => cls.learners.some(l => l.id === id), pcs = new Set(rules.pc.filter(has)), fr = new Set(rules.front.filter(has)), front = frontOf(room, fr.size), anyPc = room.cells.includes("p");
  const beside = plan => { let k = 0; plan.forEach((id, i) => { if(id) nbrs(room, i).forEach(j => { if(j > i && plan[j]) k++; }); }); return k; };
  const cost = plan => issues(room, cls, rules, plan).reduce((s, x) => s + x.w, 0) + (space ? beside(plan) * .5 : 0) + plan.reduce((s, id, i) => s + (id ? Math.floor(i / room.cols) * (space ? .001 : .01) : 0), 0);
  let best = null, bestC = Infinity;
  for(let t = 0; t < (space ? 12 : 60) && bestC >= (space ? .5 : 1); t++){ const plan = Array(n).fill(""), free = new Set(ss); const put = (id, pool) => { const p = pool.filter(i => free.has(i)); if(!p.length) return false; plan[p[0]] = id; free.delete(p[0]); return true; };
    const ls = rnd(cls.learners.map(l => l.id)), special = ls.filter(id => pcs.has(id) || fr.has(id)), rest = ls.filter(id => !pcs.has(id) && !fr.has(id));
    special.forEach(id => { const pool = rnd(ss).filter(i => (!pcs.has(id) || !anyPc || room.cells[i] === "p")).sort((a, b) => (fr.has(id) ? (front.has(b) - front.has(a)) : 0)); put(id, pool) || put(id, ss); });
    rest.forEach(id => put(id, ss));
    let c = cost(plan);
    for(let k = 0; k < (space ? 900 : 400) && c >= (space ? .5 : 1); k++){ const bad = issues(room, cls, rules, plan); if(!bad.length && !space) break; const who = bad.length ? bad[Math.floor(Math.random() * bad.length)].ids : [ls[Math.floor(Math.random() * ls.length)]], id = who[Math.floor(Math.random() * who.length)], a = plan.indexOf(id), b = ss[Math.floor(Math.random() * ss.length)]; if(a < 0 || a === b) continue;
      [plan[a], plan[b]] = [plan[b], plan[a]]; const c2 = cost(plan); if(c2 <= c) c = c2; else [plan[a], plan[b]] = [plan[b], plan[a]]; }
    if(c < bestC){ bestC = c; best = plan.slice(); } }
  return best || Array(n).fill(""); }
/* changing a room's size keeps what was in each square, and each plan with it */
function resize(room, cols, rows){ const d = data(), oc = room.cols, map = (arr, fill) => Array.from({length: cols * rows}, (_, i) => { const x = i % cols, y = Math.floor(i / cols); return (x < oc && y < room.rows) ? (arr[y * oc + x] == null ? fill : arr[y * oc + x]) : fill; });
  Object.keys(d.plans).forEach(k => { if(k.endsWith("|" + room.id)) d.plans[k] = map(d.plans[k] || [], ""); }); room.cells = map(room.cells, "d"); room.cols = cols; room.rows = rows; }
const PRESETS = [["sides", "PCs down each side", "PCs down each side"], ["sidesdesks", "PCs down each side, desks in the middle", "PCs down each side"], ["u", "PCs down each side and along the back", "PCs down each side"], ["pcrows", "Rows of PCs", "Rows"], ["rows", "Rows of desks", "Rows"]];
function preset(kind, n){ n = Math.max(2, Math.min(19, Math.round(+n) || 12)); let cols = 7, rows = n + 1, f = x => x === 3 ? "" : "d";
  if(kind === "sides"){ cols = 5; f = x => (x === 0 || x === cols - 1) ? "p" : ""; }
  else if(kind === "sidesdesks"){ cols = 7; f = (x, y) => (x === 0 || x === 6) ? "p" : (x === 1 || x === 5 || x === 3) ? "" : (y % 2 === 0 ? "d" : ""); }
  else if(kind === "u"){ cols = 8; rows = n + 2; f = (x, y) => (y === rows - 1) ? "p" : (x === 0 || x === cols - 1) ? "p" : ""; }
  else if(kind === "pcrows"){ f = (x, y) => x === 3 ? "" : (y % 2 === 1 ? "p" : ""); rows = n * 2; }
  else if(kind === "rows"){ f = (x, y) => x === 3 ? "" : (y % 2 === 1 ? "d" : ""); rows = n * 2; }
  rows = Math.min(20, rows); const mid = Math.floor((cols - 1) / 2);
  return {cols, rows, cells: Array.from({length: cols * rows}, (_, i) => { const x = i % cols, y = Math.floor(i / cols); if(y === 0) return x === mid ? "t" : ((kind === "sides" || kind === "sidesdesks" || kind === "u") && (x === 0 || x === cols - 1) ? "p" : ""); return f(x, y); })}; }

/* who the register says isn't here today */
export function absentToday(cid){ const out = new Set(); Object.entries(book(cid).sessions || {}).filter(([k]) => k.startsWith(today())).forEach(([, v]) => Object.entries((v && v.marks) || {}).forEach(([id, m]) => { if(BASE[m] === "a" || BASE[m] === "x") out.add(id); else out.delete(id); })); return out; }
const short = n => { const p = String(n || "").trim().split(/\s+/); return p[0] + (p[1] ? " " + p[1][0] + "." : ""); };
function cur(r){ const d = data(), cs = classes(), cls = cs.find(c => c.id === r.id) || cs.find(c => c.id === d.cls) || cs[0] || null; if(cls) d.cls = cls.id;
  const room = d.rooms.find(x => x.id === (r.q.get("room") || d.room)) || d.rooms[0]; d.room = room.id;
  const rules = cls ? (d.rules[cls.id] = d.rules[cls.id] || {apart: [], front: [], pc: []}) : {apart: [], front: [], pc: []}; ["apart", "front", "pc"].forEach(k => { if(!Array.isArray(rules[k])) rules[k] = []; });
  const key = cls ? cls.id + "|" + room.id : ""; let plan = key ? (d.plans[key] || []) : [];
  plan = Array.from({length: room.cells.length}, (_, i) => (isSeat(room.cells[i]) && plan[i] && cls.learners.some(l => l.id === plan[i])) ? plan[i] : ""); if(key) d.plans[key] = plan;
  return {d, cs, cls, room, rules, key, plan}; }
/* the plan for a group in the room it was last seated in, for the board and the class page */
export function planFor(cid){ const d = seats(), cs = classes(), cls = cs.find(c => c.id === cid); if(!cls) return null; const k = Object.keys(d.plans || {}).filter(x => x.startsWith(cid + "|") && (d.plans[x] || []).some(Boolean)); if(!k.length) return null;
  const key = k.find(x => x === cid + "|" + d.room) || k[0], room = (d.rooms || []).find(x => x.id === key.split("|")[1]); return room ? {cls, room, plan: d.plans[key]} : null; }
const PC = `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg>`;
const gridHtml = (room, cell, cls) => `<div class="sp-room ${cls || ""}"><div class="sp-front">Front of the room</div><div class="sp-grid" style="grid-template-columns:repeat(${room.cols},minmax(0,1fr));--cols:${room.cols}">${room.cells.map(cell).join("")}</div></div>`;

export function render(r){ route = r; const {d, cs, cls, room, rules, plan} = cur(r), tab = st.tab, nm = id => (cls && cls.learners.find(l => l.id === id) || {}).name || "";
  const away = cls ? absentToday(cls.id) : new Set(), awayL = cls ? cls.learners.filter(l => away.has(l.id)) : [];
  if(r.q.get("show") === "1" && cls){ document.body.classList.add("teaching");
    return `<div class="board sp-show"><div class="board-top"><span><b>${esc(cls.name)}</b> · ${esc(room.name)}</span><span style="display:flex;gap:8px"><button class="btn sm" data-seat="full">${icon("expand", 14)} Full screen</button><a class="btn sm" href="#seating/${encodeURIComponent(cls.id)}">Close</a></span></div>
      ${gridHtml(room, (c, i) => !c ? `<span class="sp-gap"></span>` : c === "t" ? `<span class="sp-teach">Teacher</span>` : `<span class="sp-seat ${c}${plan[i] ? "" : " empty"}${plan[i] && away.has(plan[i]) ? " away" : ""}">${c === "p" ? `<i class="sp-pc">${PC}</i>` : ""}<span>${esc(short(nm(plan[i])))}</span></span>`, "big")}
      <p class="sp-hint" style="color:#C9CDD8;text-align:center">${awayL.length ? "Faded seats are learners marked absent today." : "Find your name and sit there."}</p></div>`; }
  document.body.classList.remove("teaching");
  const head = `<div class="cover purple"><div class="pgicon" style="background:#7E3FBF">${icon("seat", 28, "#fff")}</div></div><div class="ph"><div><h1>Seating plan</h1><div class="props"><span class="prop"><i style="background:#7E3FBF"></i>One for each group in each room</span><span class="prop">Names never leave this server</span></div></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap">${cls ? `<a class="btn" href="#learners/${encodeURIComponent(cls.id)}">${icon("learners", 15)} The group</a>` : ""}</div></div>`;
  if(!cs.length) return head + `<div class="card"><div class="empty"><b>No groups yet</b>Add a group in Learners and it shows here, ready to seat.<p><a class="btn pri" href="#learners?new=">${icon("plus", 15)} Add a group</a></p></div></div>`;
  const opt = (v, t, sel) => `<option value="${esc(v)}" ${sel ? "selected" : ""}>${esc(t)}</option>`, nRules = rules.apart.length + rules.front.length + rules.pc.length;
  const bar = `<div class="regbar sp-bar"><label class="sp-f">Group<select class="in" data-set="cls">${cs.map(c => opt(c.id, `${c.name} (${c.learners.length})`, c.id === cls.id)).join("")}</select></label>
    <label class="sp-f">Room<select class="in" data-set="room">${d.rooms.map(x => opt(x.id, x.name, x.id === room.id)).join("")}</select></label>
    <span class="seg sp-tabs" role="tablist" aria-label="Seating plan">${[["plan", "Seating"], ["layout", "Room layout"], ["rules", "Rules"]].map(([k, t]) => `<button role="tab" data-seat="tab" data-v="${k}" aria-pressed="${tab === k}" aria-selected="${tab === k}">${t}${k === "rules" && nRules ? ` <span class="sp-n">${nRules}</span>` : ""}</button>`).join("")}</span></div>
    <p class="sp-msg" role="status" id="spMsg">${esc(st.msg || "")}</p>`;
  const noClass = !cls.learners.length, iss = issues(room, cls, rules, plan), bad = new Set(iss.flatMap(x => x.ids)), unseated = cls.learners.filter(l => !plan.includes(l.id)), nSeats = seatsOf(room).length, any = plan.some(Boolean);
  let body = "";
  if(tab === "plan"){
    body = `<div class="sp-acts"><button class="btn pri" data-seat="arrange" ${noClass ? "disabled" : ""}>${any ? "Shuffle" : "Seat the group"}</button><button class="btn" data-seat="clear" ${any ? "" : "disabled"}>Clear</button><a class="btn ${any ? "" : "off"}" href="#seating/${encodeURIComponent(cls.id)}?show=1" ${any ? "" : 'aria-disabled="true" tabindex="-1"'}>${icon("play", 14)} Show on the board</a><button class="btn" data-seat="print" ${any ? "" : "disabled"}>Print</button>
        <span class="small muted">${cls.learners.length} ${cls.learners.length === 1 ? "learner" : "learners"}, ${nSeats} ${nSeats === 1 ? "seat" : "seats"}</span></div>
      ${awayL.length ? `<div class="sp-abs"><span><b>Absent today, from the register:</b> ${awayL.map(l => esc(l.name)).join(", ")}</span><button class="btn sm" data-seat="noabs">Reseat without them</button></div>` : ""}
      ${cls.learners.length > nSeats ? `<div class="sp-warn">This room has ${nSeats} seats for ${cls.learners.length} learners. Add seats in Room layout, or pick a bigger room.</div>` : ""}
      ${iss.length ? `<ul class="sp-issues" aria-label="Rules not met">${iss.map(x => `<li>${esc(x.t)}</li>`).join("")}</ul>` : (any && nRules ? `<div class="sp-ok">Every rule is met.</div>` : "")}
      ${gridHtml(room, (c, i) => !c ? `<span class="sp-gap" aria-hidden="true"></span>` : c === "t" ? `<span class="sp-teach">Teacher</span>` : `<button type="button" class="sp-seat ${c}${plan[i] ? "" : " empty"}${st.sel === "s" + i ? " on" : ""}${plan[i] && bad.has(plan[i]) ? " bad" : ""}${plan[i] && away.has(plan[i]) ? " away" : ""}" data-seat="seat" data-i="${i}" data-drop="s${i}" ${plan[i] ? `data-drag="s${i}"` : ""} aria-pressed="${st.sel === "s" + i}" aria-label="${plan[i] ? esc(nm(plan[i])) : "Empty " + (c === "p" ? "PC" : "desk")}, row ${Math.floor(i / room.cols) + 1}, place ${i % room.cols + 1}${c === "p" ? ", PC" : ""}${plan[i] && away.has(plan[i]) ? ", absent today" : ""}">${c === "p" ? `<i class="sp-pc">${PC}</i>` : ""}<span>${esc(short(nm(plan[i])))}</span></button>`)}
      ${(unseated.length && (any || st.sel[0] === "u")) ? `<div class="sp-un" data-drop="u"><b>Not seated</b>${unseated.map(l => `<button type="button" class="chipb${st.sel === "u" + l.id ? " on" : ""}" data-seat="unseat" data-id="${esc(l.id)}" data-drag="u${esc(l.id)}" aria-pressed="${st.sel === "u" + l.id}">${esc(l.name)}</button>`).join("")}<small>Drag a name to a seat, or press a name and then a seat.</small></div>` : any ? `<div class="sp-un sp-un-empty" data-drop="u"><small>Drag a learner here to take them out of the plan.</small></div>` : ""}
      <label class="sp-tick"><input type="checkbox" data-space ${d.space ? "checked" : ""}> Leave an empty seat between learners where there's room</label>
      <p class="sp-hint">Drag a learner onto another seat to swap them. On a phone or tablet, press and hold a name, then drag. Or press two seats, one after the other.</p>
      ${d.rooms.length > 1 ? `<fieldset class="sp-multi"><legend>Seat this group in more than one room</legend><div class="sp-ticks">${d.rooms.map(x => `<label class="sp-tick"><input type="checkbox" data-tick="${esc(x.id)}" ${d.ticked.includes(x.id) ? "checked" : ""}> ${esc(x.name)}</label>`).join("")}</div>
        <div class="sp-row"><button class="btn sm" data-seat="tickall">${d.ticked.length === d.rooms.length ? "Untick all" : "Tick all"}</button><button class="btn sm pri" data-seat="arrangeall" ${noClass || !d.ticked.length ? "disabled" : ""}>Seat the group in the ticked rooms</button></div></fieldset>` : ""}`;
  } else if(tab === "layout"){ const br = st.brush, others = d.rooms.filter(x => x.id !== room.id);
    body = `<div class="sp-row"><label class="sp-f">Room name<input class="in" maxlength="30" data-set="rname" value="${esc(room.name)}"></label><label class="sp-f sp-num">Across<input class="in" type="number" inputmode="numeric" min="1" max="20" data-set="cols" value="${room.cols}"></label><label class="sp-f sp-num">Rows<input class="in" type="number" inputmode="numeric" min="1" max="20" data-set="rows" value="${room.rows}"></label></div>
      <div class="sp-row" role="group" aria-label="What pressing a square places">${[["d", "Desk"], ["p", "PC"], ["t", "Teacher's desk"], ["", "Gap"]].map(([k, t]) => `<button class="chipb" data-seat="brush" data-v="${k}" aria-pressed="${br === k}"><i class="sp-sw ${k || "g"}"></i>${t}</button>`).join("")}${br === "t" ? "" : `<button class="btn sm" data-seat="fill">Make every square a ${br === "p" ? "PC" : br === "d" ? "desk" : "gap"}</button>`}</div>
      <div class="sp-row"><label class="sp-f">Quick layout<select class="in" data-pick="pk">${PRESETS.map(([k, t]) => opt(k, t, st.pk === k)).join("")}</select></label><label class="sp-f sp-num">${esc((PRESETS.find(x => x[0] === st.pk) || PRESETS[0])[2])}<input class="in" type="number" inputmode="numeric" min="2" max="20" data-pick="pn" value="${st.pn}"></label><button class="btn ${st.arm === "preset" ? "danger" : ""}" data-seat="preset">${st.arm === "preset" ? "Press again to redraw this room" : "Draw it"}</button></div>
      <p class="sp-hint">Choose Desk, PC, Teacher's desk or Gap, then press the squares to draw the room. Gaps are aisles and empty floor. "At the front" means nearest the teacher's desk.</p>
      ${gridHtml(room, (c, i) => `<button type="button" class="sp-seat lay ${c || "g"}" data-seat="cell" data-i="${i}" aria-label="${c === "p" ? "PC" : c === "d" ? "Desk" : c === "t" ? "Teacher's desk" : "Gap"}, row ${Math.floor(i / room.cols) + 1}, place ${i % room.cols + 1}">${c === "p" ? `<i class="sp-pc">${PC}</i>` : ""}<span>${c === "p" ? "PC" : c === "d" ? "Desk" : c === "t" ? "Teacher" : ""}</span></button>`)}
      <div class="sp-row"><button class="btn" data-seat="roomnew">${icon("plus", 14)} New room</button><button class="btn" data-seat="roomdup">Copy this room</button>${d.rooms.length > 1 ? `<button class="btn ${st.arm === "roomdel" ? "danger" : "ghost"}" data-seat="roomdel">${st.arm === "roomdel" ? "Press again to delete" : "Delete this room"}</button>` : ""}</div>
      ${others.length ? `<fieldset class="sp-multi"><legend>Use this layout in other rooms</legend><div class="sp-ticks">${others.map(x => `<label class="sp-tick"><input type="checkbox" data-ltick="${esc(x.id)}" ${st.lt.includes(x.id) ? "checked" : ""}> ${esc(x.name)}</label>`).join("")}</div>
        <div class="sp-row"><button class="btn sm" data-seat="ltickall">${st.lt.length === others.length ? "Untick all" : "Tick all"}</button><button class="btn sm ${st.arm === "layoutall" ? "danger" : "pri"}" data-seat="layoutall" ${st.lt.length ? "" : "disabled"}>${st.arm === "layoutall" ? "Press again to replace their layouts" : "Copy this layout to the ticked rooms"}</button></div><small class="sp-hint">This replaces the layout of each ticked room. Learners stay in the squares they were in where those are still seats.</small></fieldset>` : ""}`;
  } else { const ls = cls.learners, has = id => ls.some(l => l.id === id), pick = (name, skip) => `<select class="in" data-pick="${name}" aria-label="${name === "b" ? "Second learner" : "Learner"}"><option value="">Choose a learner</option>${ls.filter(l => !(skip || []).includes(l.id)).map(l => opt(l.id, l.name, st[name] === l.id)).join("")}</select>`;
    const chips = k => rules[k].filter(has).map(id => `<span class="sp-chip">${esc(nm(id))}<button data-seat="rulerm" data-k="${k}" data-id="${esc(id)}" aria-label="Remove ${esc(nm(id))}">✕</button></span>`).join("") || `<span class="small muted">Nobody yet</span>`;
    body = noClass ? `<div class="empty"><b>No learners in this group</b>Add them in Learners to set rules.</div>` : `<p class="sp-hint">Rules belong to ${esc(cls.name)} and are used in every room. They're saved against each learner's record, not their name.</p>
      <section class="sp-rule"><h3>Keep apart</h3><p class="sp-hint">These two are never put side by side, or one in front of the other.</p><div class="sp-row">${pick("a")}<span>and</span>${pick("b")}<button class="btn pri" data-seat="apartadd">Keep apart</button></div>
        <div class="sp-chips">${rules.apart.filter(([a, b]) => has(a) && has(b)).map(([a, b]) => `<span class="sp-chip">${esc(nm(a))} and ${esc(nm(b))}<button data-seat="apartrm" data-a="${esc(a)}" data-b="${esc(b)}" aria-label="Remove ${esc(nm(a))} and ${esc(nm(b))}">✕</button></span>`).join("") || `<span class="small muted">No pairs yet</span>`}</div></section>
      <section class="sp-rule"><h3>Sit at the front</h3><div class="sp-row">${pick("f", rules.front)}<button class="btn pri" data-seat="ruleadd" data-k="front" data-from="f">Add</button></div><div class="sp-chips">${chips("front")}</div></section>
      <section class="sp-rule"><h3>Needs a PC</h3><p class="sp-hint">Used in rooms that have PCs drawn in.</p><div class="sp-row">${pick("p", rules.pc)}<button class="btn pri" data-seat="ruleadd" data-k="pc" data-from="p">Add</button></div><div class="sp-chips">${chips("pc")}</div></section>`; }
  return head + bar + `<div class="card card-b sp" role="tabpanel"><h2 class="sp-title">${esc(cls.name)} · ${esc(room.name)}</h2>${body}</div>`; }

const redraw = () => { const y = scrollY; $("#main").classList.remove("pg-in"); $("#main").innerHTML = render(route); scrollTo(0, y); };
function drop(from, to){ const {d, plan, key} = cur(route); if(!from || !to || from === to) return false; const fi = from[0] === "s" ? +from.slice(1) : -1, fid = from[0] === "u" ? from.slice(1) : plan[fi];
  if(!fid) return false;
  if(to === "u"){ if(fi < 0) return false; plan[fi] = ""; }
  else { const ti = +to.slice(1); if(fi >= 0){ [plan[fi], plan[ti]] = [plan[ti], plan[fi]]; } else { const was = plan.indexOf(fid); if(was >= 0) plan[was] = ""; plan[ti] = fid; } }
  d.plans[key] = plan; st.sel = ""; save(); return true; }

/* dragging, with the mouse or a finger. On touch, press and hold first, so the page can still be scrolled past the room */
function dnd(root){ let g = null, skipClick = false; const ac = new AbortController(), sig = {signal: ac.signal};
  const end = () => { if(!g) return; clearTimeout(g.t); if(g.ghost) g.ghost.remove(); document.querySelectorAll(".sp-over").forEach(x => x.classList.remove("sp-over")); if(g.el) g.el.classList.remove("sp-drag"); document.body.classList.remove("sp-dragging"); g = null; };
  const begin = () => { g.on = true; g.el.classList.add("sp-drag"); document.body.classList.add("sp-dragging"); const b = g.el.getBoundingClientRect(), gh = g.el.cloneNode(true); gh.className += " sp-ghost"; gh.removeAttribute("data-drag"); gh.removeAttribute("data-drop"); gh.style.width = b.width + "px"; gh.style.height = b.height + "px"; document.body.appendChild(gh); g.ghost = gh; g.ox = g.x - b.left; g.oy = g.y - b.top; place(g.x, g.y); if(g.touch && navigator.vibrate) try{ navigator.vibrate(12); }catch{} };
  const place = (x, y) => { g.ghost.style.transform = `translate(${x - g.ox}px,${y - g.oy}px)`; const t = under(x, y); document.querySelectorAll(".sp-over").forEach(el => { if(el !== t) el.classList.remove("sp-over"); }); if(t && t.dataset.drop !== g.el.dataset.drag) t.classList.add("sp-over"); };
  const under = (x, y) => { g.ghost.style.display = "none"; const el = document.elementFromPoint(x, y); g.ghost.style.display = ""; return el && el.closest ? el.closest("[data-drop]") : null; };
  root.addEventListener("pointerdown", e => { const el = e.target.closest("[data-drag]"); if(!el || e.button) return; end(); g = {el, x: e.clientX, y: e.clientY, id: e.pointerId, on: false, touch: e.pointerType !== "mouse"}; if(g.touch) g.t = setTimeout(() => { if(g && !g.on) begin(); }, 240); }, sig);
  root.addEventListener("touchmove", e => { if(g && g.on) e.preventDefault(); }, {passive: false, signal: ac.signal});
  root.addEventListener("contextmenu", e => { if(g && g.touch) e.preventDefault(); }, sig);
  const move = e => { if(!g || e.pointerId !== g.id) return; const far = Math.hypot(e.clientX - g.x, e.clientY - g.y) > 8; if(!g.on){ if(g.touch){ if(far) end(); return; } if(!far) return; begin(); } g.x = e.clientX; g.y = e.clientY; place(g.x, g.y); };
  const up = e => { if(!g || e.pointerId !== g.id) return; if(!g.on) return end(); const t = under(e.clientX, e.clientY), from = g.el.dataset.drag; end(); skipClick = true; setTimeout(() => { skipClick = false; }, 60); if(t && drop(from, t.dataset.drop)) redraw(); };
  addEventListener("pointermove", move, sig); addEventListener("pointerup", up, sig); addEventListener("pointercancel", end, sig);
  root.addEventListener("click", e => { if(skipClick){ e.stopPropagation(); e.preventDefault(); } }, {capture: true, signal: ac.signal});
  return () => { ac.abort(); end(); }; }
let undnd = null;
export function leave(){ document.body.classList.remove("teaching"); if(undnd){ undnd(); undnd = null; } clearTimeout(saveT); if(sd) saveSeats(sd).catch(() => {}); sd = null; st.sel = ""; st.arm = ""; st.msg = ""; }

export function after(r){ route = r; const main = $("#main"); if(undnd) undnd(); undnd = dnd(main);
  main.onclick = e => { const t = e.target.closest("[data-seat]"); if(!t) return; const a = t.dataset.seat, {d, cls, room, rules, plan, key} = cur(route), arm = st.arm; st.arm = ""; st.msg = "";
    if(a === "full") return document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {});
    if(a === "tab"){ st.tab = t.dataset.v; st.sel = ""; return redraw(); }
    if(a === "print") return window.print();
    if(!cls) return;
    if(a === "arrange"){ d.plans[key] = arrange(room, cls, rules, !!d.space); st.sel = ""; say(issues(room, cls, rules, d.plans[key]).length ? "Seated, but not every rule could be met in this room." : "Seated."); }
    else if(a === "noabs"){ const gone = absentToday(cls.id), here = {...cls, learners: cls.learners.filter(l => !gone.has(l.id))}; d.plans[key] = arrange(room, here, rules, !!d.space); st.sel = ""; say(`Seated the ${here.learners.length} who are here. Shuffle puts everyone back.`); }
    else if(a === "arrangeall"){ const rs = d.rooms.filter(x => d.ticked.includes(x.id)); let missed = 0; rs.forEach(x => { const p = arrange(x, cls, rules, !!d.space); d.plans[cls.id + "|" + x.id] = p; if(issues(x, cls, rules, p).length || cls.learners.some(l => !p.includes(l.id))) missed++; }); say(`${cls.name} seated in ${rs.length} ${rs.length === 1 ? "room" : "rooms"}.${missed ? ` ${missed} ${missed === 1 ? "room needs" : "rooms need"} a look: choose it under Room to see why.` : ""}`); }
    else if(a === "tickall") d.ticked = d.ticked.length === d.rooms.length ? [] : d.rooms.map(x => x.id);
    else if(a === "clear"){ d.plans[key] = Array(room.cells.length).fill(""); st.sel = ""; }
    else if(a === "seat"){ const i = +t.dataset.i, s = st.sel; if(s && s !== "s" + i){ drop(s, "s" + i); st.sel = ""; } else st.sel = s === "s" + i ? "" : (plan[i] ? "s" + i : ""); return redraw(); }
    else if(a === "unseat"){ st.sel = st.sel === "u" + t.dataset.id ? "" : "u" + t.dataset.id; return redraw(); }
    else if(a === "brush"){ st.brush = t.dataset.v; return redraw(); }
    else if(a === "cell"){ const i = +t.dataset.i, v = st.brush; room.cells[i] = room.cells[i] === v ? (v ? "" : "d") : v; }
    else if(a === "preset"){ if(arm !== "preset" && room.cells.some(c => c !== "d")){ st.arm = "preset"; return redraw(); } const pz = preset(st.pk, st.pn); resize(room, pz.cols, pz.rows); room.cells = pz.cells; say(`Drawn: ${seatsOf(room).length} seats, ${room.cells.filter(c => c === "p").length} of them PCs, with the teacher's desk at the front. Press any square to change it.`); }
    else if(a === "fill"){ room.cells = room.cells.map(c => c === "t" ? "t" : st.brush); if(!room.cells.some(isSeat)) room.cells[room.cells.findIndex(c => c !== "t")] = "d"; }
    else if(a === "roomnew"){ const x = roomNew("Room " + (d.rooms.length + 1)); d.rooms.push(x); d.room = x.id; route.q.delete("room"); st.tab = "layout"; say("New room added. Give it a name and draw it."); }
    else if(a === "roomdup"){ const x = {...room, id: rid("r"), name: (room.name + " copy").slice(0, 30), cells: room.cells.slice()}; d.rooms.push(x); d.room = x.id; route.q.delete("room"); say("Copied. This is the copy: give it its own name."); }
    else if(a === "roomdel"){ if(arm !== "roomdel"){ st.arm = "roomdel"; return redraw(); } d.rooms = d.rooms.filter(x => x.id !== room.id); Object.keys(d.plans).forEach(k => { if(k.endsWith("|" + room.id)) delete d.plans[k]; }); d.ticked = d.ticked.filter(x => x !== room.id); d.room = d.rooms[0].id; route.q.delete("room"); say(`${room.name} deleted.`); }
    else if(a === "ltickall"){ const o = d.rooms.filter(x => x.id !== room.id).map(x => x.id); st.lt = st.lt.length === o.length ? [] : o; return redraw(); }
    else if(a === "layoutall"){ const rs = d.rooms.filter(x => st.lt.includes(x.id)); if(!rs.length) return; if(arm !== "layoutall"){ st.arm = "layoutall"; return redraw(); } rs.forEach(x => { resize(x, room.cols, room.rows); x.cells = room.cells.slice(); }); st.lt = []; say(`Layout copied to ${rs.length} ${rs.length === 1 ? "room" : "rooms"}.`); }
    else if(a === "apartadd"){ const x = st.a, y = st.b; if(!x || !y || x === y){ say("Choose two different learners."); return redraw(); } if(!rules.apart.some(([p, q]) => (p === x && q === y) || (p === y && q === x))) rules.apart.push([x, y]); st.a = st.b = ""; }
    else if(a === "apartrm") rules.apart = d.rules[cls.id].apart = rules.apart.filter(([p, q]) => !(p === t.dataset.a && q === t.dataset.b));
    else if(a === "ruleadd"){ const k = t.dataset.k, id = st[t.dataset.from]; if(!id){ say("Choose a learner first."); return redraw(); } if(!rules[k].includes(id)) rules[k].push(id); st[t.dataset.from] = ""; }
    else if(a === "rulerm") rules[t.dataset.k] = rules[t.dataset.k].filter(x => x !== t.dataset.id);
    else return;
    save(); redraw(); };
  main.onchange = e => { const x = e.target, {d, room} = cur(route);
    if(x.dataset.set === "cls"){ st.sel = ""; return go("seating", x.value); }
    if(x.dataset.set === "room"){ d.room = x.value; route.q.delete("room"); st.sel = ""; save(); return redraw(); }
    if(x.dataset.set === "rname"){ room.name = x.value.trim().slice(0, 30) || room.name; save(); return redraw(); }
    if(x.dataset.set === "cols" || x.dataset.set === "rows"){ const c = Math.max(1, Math.min(20, Math.round(+(x.dataset.set === "cols" ? x.value : room.cols)) || room.cols)), rw = Math.max(1, Math.min(20, Math.round(+(x.dataset.set === "rows" ? x.value : room.rows)) || room.rows)); resize(room, c, rw); if(!room.cells.some(isSeat)) room.cells[0] = "d"; save(); return redraw(); }
    if(x.dataset.pick){ st[x.dataset.pick] = x.dataset.pick === "pn" ? Math.max(2, Math.min(20, +x.value || 12)) : x.value; if(x.dataset.pick === "pk") redraw(); return; }
    if(x.dataset.space != null){ d.space = x.checked; save(); return; }
    if(x.dataset.tick){ d.ticked = x.checked ? [...new Set([...d.ticked, x.dataset.tick])] : d.ticked.filter(k => k !== x.dataset.tick); save(); return redraw(); }
    if(x.dataset.ltick){ st.lt = x.checked ? [...new Set([...st.lt, x.dataset.ltick])] : st.lt.filter(k => k !== x.dataset.ltick); return redraw(); } };
  document.onkeydown = e => { if(e.key === "Escape" && location.hash.startsWith("#seating") && route && route.q.get("show") === "1") go("seating", route.id); };
}
