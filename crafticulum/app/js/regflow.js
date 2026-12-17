/* 3.18 Registers, rebuilt for speed (with registers.js):
   - a bar that stays at the top: how many are done, counts you tap to filter, Undo, and Everyone present
   - three ways to take it: the list, one by one (big buttons, or swipe right for present, left for absent, up for late), or on the seating plan
   - a slider for minutes late, right on the row
   - a finish card when everyone's marked: attendance, who's away, and what's next */
import {$, esc, icon, ini, AV, BASE, MARK, live, on, today, mine, classFor, groupOf, mins, stateOf} from "./core.js?v=320";
import {planned, party} from "./flow.js?v=320";

const calm = () => document.documentElement.classList.contains("calm") || matchMedia("(prefers-reduced-motion: reduce)").matches;
const buzz = ms => { try{ if(!calm() && navigator.vibrate) navigator.vibrate(ms || 8); }catch{} };
export const viewGet = () => { try{ return localStorage.getItem("cc_reg_view") || "list"; }catch{ return "list"; } };
export const viewSet = v => { try{ localStorage.setItem("cc_reg_view", v); }catch{} };

/* minutes late: a slider and quick picks, shown on the row as soon as someone's marked late */
export const lateHtml = (id, late) => `<div class="lateb"><span>Minutes late</span><input type="range" min="1" max="60" step="1" value="${esc(late || 5)}" data-late="${esc(id)}" aria-label="Minutes late"><output>${late ? esc(late) + " min" : "Slide to set"}</output><span class="lateq">${[5, 10, 15, 30].map(v => `<button type="button" class="chipb" data-latev="${v}" data-id="${esc(id)}" aria-pressed="${+late === v}">${v}</button>`).join("")}</span></div>`;

/* one by one */
export function nextTodo(c, marks, afterId){ const L = c.learners, i = Math.max(0, L.findIndex(l => l.id === afterId)); for(let k = 1; k <= L.length; k++){ const l = L[(i + k) % L.length]; if(!marks[l.id]) return l.id; } return ""; }
export function callHtml(c, ses, st, at){ const L = c.learners, l = L.find(x => x.id === at) || L.find(x => !ses.marks[x.id]); if(!l) return "";
  const i = L.indexOf(l), s = st.find(x => x.l.id === l.id) || {}, m = ses.marks[l.id] || "", base = BASE[m] || "", late = (ses.mins || {})[l.id] || "";
  return `<div class="callw"><div class="calldots" aria-hidden="true">${L.map(x => `<i class="${BASE[ses.marks[x.id]] || ""} ${x.id === l.id ? "cur" : ""}"></i>`).join("")}</div>
    <div class="callc ${base ? "m-" + base : ""}" data-call="${esc(l.id)}"><span class="stamp p">Present</span><span class="stamp a">Absent</span><span class="stamp l">Late</span>
      <span class="av big" style="background:${AV[i % AV.length]}">${esc(ini(l.name))}</span><h2>${esc(l.name)}</h2>
      <p>${s.att == null ? "No marks yet" : s.att + "% attendance"}${s.flag ? ` · <b style="color:var(--red)">${esc(s.flag)}</b>` : ""}</p>
      <span class="trail" aria-label="Last five">${(s.last || []).map(x => `<i style="background:${(MARK[BASE[x]] || [])[1] || "var(--chip)"}"></i>`).join("")}</span>
      <div class="callb" role="group" aria-label="${esc(l.name)}"><button class="cmk a" data-l="${esc(l.id)}" data-m="a" aria-pressed="${base === "a"}"><b>Absent</b><kbd>A</kbd></button><button class="cmk l" data-l="${esc(l.id)}" data-m="l" aria-pressed="${base === "l"}"><b>Late</b><kbd>L</kbd></button><button class="cmk p" data-l="${esc(l.id)}" data-m="p" aria-pressed="${base === "p"}"><b>Present</b><kbd>P</kbd></button></div>
      ${m === "l" ? lateHtml(l.id, late) : ""}
      <div class="calln"><button class="btn sm ghost" data-callgo="-1" ${i ? "" : "disabled"}>← Back</button><span class="small muted">${i + 1} of ${L.length}</span><button class="btn sm ghost" data-l="${esc(l.id)}" data-m="x">Authorised</button><button class="btn sm ghost" data-callgo="1">Skip →</button></div></div>
    <p class="swipe-tip" style="display:block;text-align:center">Swipe right for present, left for absent, up for late. Or press P, L or A.</p></div>`; }

/* on the seating plan */
let SE = null;
export function seatsHtml(c, ses, again){ if(!SE){ import("./seating.js?v=320").then(m => { SE = m; again(); }).catch(() => {}); return `<div class="card"><div class="empty"><span class="spin"></span> Getting the seating plan…</div></div>`; }
  const P = SE.planFor(c.id), nm = l => { const w = l.name.trim().split(/\s+/); return w[0] + (w[1] ? " " + w[1][0] : ""); };
  if(!P) return `<div class="card"><div class="empty"><b>No seating plan for ${esc(c.name)} yet</b>Seat the group once and you can take the register by tapping the room.<p><a class="btn pri" href="#seating/${encodeURIComponent(c.id)}">Make the seating plan</a></p></div></div>`;
  const by = Object.fromEntries(c.learners.map(l => [l.id, l])), seated = new Set(P.plan.filter(Boolean)), out = c.learners.filter(l => !seated.has(l.id));
  const seat = l => { const b = BASE[ses.marks[l.id]] || ""; return `<button type="button" class="rs-seat ${b}" data-seatmk="${esc(l.id)}" aria-label="${esc(l.name)}: ${b ? (MARK[b] || [b])[0] : "not marked"}">${esc(nm(l))}<small>${b ? ({p: "Present", l: "Late", a: "Absent", x: "Auth"})[b] : "Tap"}</small></button>`; };
  return `<div class="card rs"><div class="sp-room"><div class="sp-front">Front of the room</div><div class="sp-grid" style="grid-template-columns:repeat(${P.room.cols},minmax(0,1fr));--cols:${P.room.cols}">${P.room.cells.map((cell, i) => !cell ? `<span class="sp-gap" aria-hidden="true"></span>` : cell === "t" ? `<span class="sp-teach">Teacher</span>` : P.plan[i] && by[P.plan[i]] ? seat(by[P.plan[i]]) : `<span class="rs-seat empty" aria-hidden="true"></span>`).join("")}</div></div>
    ${out.length ? `<div class="rs-out"><b>Not on the plan</b>${out.map(seat).join("")}</div>` : ""}<p class="small muted" style="margin:10px 14px">Tap a seat: present, then late, then absent, then clear. ${esc(P.room.name)}. <a href="#seating/${encodeURIComponent(c.id)}">Change the plan</a></p></div>`; }
export const CYCLE = {"": "p", p: "l", l: "a", a: "", x: ""};

/* the finish card */
const partied = new Set();
export function doneHtml(c, d, t, ses){ const L = c.learners, n = k => L.filter(l => BASE[ses.marks[l.id]] === k).length, tot = L.length, inn = n("p") + n("l"), pc = tot ? Math.round(inn / tot * 100) : 0, circ = 2 * Math.PI * 34;
  const away = L.filter(l => ["a", "x"].includes(BASE[ses.marks[l.id]])), T = live(), key = c.id + "|" + d + "|" + t; if(!partied.has(key)){ partied.add(key); if(d === today()) setTimeout(() => { party(); buzz(20); }, 150); }
  let next = "", teach = ""; if(T && d === today()){ const mineT = on(T, d).filter(mine), nx = mineT.find(s => s.start > t && stateOf(T, s, d) !== "done"), cur = mineT.find(s => s.start === t && classFor(T, s) && classFor(T, s).id === c.id);
    if(cur){ const P = planned(d)[cur.id]; if(P && P.L) teach = `<a class="btn dark" href="#board/${encodeURIComponent(P.L.id)}">▶ Teach the lesson</a>`; }
    if(nx){ const cc = classFor(T, nx); next = `<a class="btn" href="#registers/${encodeURIComponent(cc ? cc.id : "")}?d=${d}&t=${nx.start}&g=${encodeURIComponent(groupOf(T, nx))}">Next register: ${esc(groupOf(T, nx))}, ${esc(nx.start)}</a>`; } }
  return `<div class="card rgdone"><svg viewBox="0 0 80 80" width="92" height="92" aria-hidden="true"><circle cx="40" cy="40" r="34" fill="none" stroke="#E3F4EA" stroke-width="9"/><circle cx="40" cy="40" r="34" fill="none" stroke="${pc >= 90 ? "#0B8A4C" : pc >= 80 ? "#C25E00" : "#C8102E"}" stroke-width="9" stroke-linecap="round" stroke-dasharray="${(circ * pc / 100).toFixed(1)} ${circ.toFixed(1)}" transform="rotate(-90 40 40)"/><text x="40" y="46" text-anchor="middle" font-family="Lexend,sans-serif" font-weight="700" font-size="19" fill="#1F2330">${pc}%</text></svg>
    <div class="rgdone-b"><h2>Register done</h2><p>${inn} of ${tot} here${n("l") ? `, ${n("l")} late` : ""}${away.length ? `. Away: ${away.map(l => `<a href="#learners/${encodeURIComponent(c.id)}?l=${encodeURIComponent(l.id)}">${esc(l.name)}</a>`).join(", ")}` : ". Full house."}</p>
      <div class="rgdone-a">${teach}${next}<a class="btn" href="#seating/${encodeURIComponent(c.id)}">Seating</a><a class="btn ghost" href="#today">Back to Today</a></div></div></div>`; }

/* swipes on the one by one card */
export function wire(main){ if(main._rgflow) return; main._rgflow = true; let g = null;
  main.addEventListener("touchstart", e => { const c = e.target.closest(".callc"); if(!c || e.target.closest("input,.lateb")) { g = null; return; } const t = e.touches[0]; g = {c, x: t.clientX, y: t.clientY, on: false}; }, {passive: true});
  main.addEventListener("touchmove", e => { if(!g) return; const t = e.touches[0], dx = t.clientX - g.x, dy = t.clientY - g.y; if(!g.on && Math.abs(dx) < 10 && Math.abs(dy) < 10) return; g.on = true; g.c.classList.add("drag");
    const up = dy < -40 && Math.abs(dy) > Math.abs(dx); g.c.style.transform = up ? `translateY(${dy}px)` : `translateX(${dx}px) rotate(${dx / 22}deg)`; g.c.dataset.sw = up && dy < -70 ? "l" : dx > 70 ? "p" : dx < -70 ? "a" : ""; }, {passive: true});
  main.addEventListener("touchend", () => { if(!g) return; const c = g.c, sw = c.dataset.sw; g = null; c.classList.remove("drag"); if(sw){ buzz(sw === "p" ? 8 : 14); const b = c.querySelector(`.cmk.${sw}`); if(b && b.getAttribute("aria-pressed") !== "true") return b.click(); if(b){ const nx = c.querySelector('[data-callgo="1"]'); if(nx) return nx.click(); } } c.style.transform = ""; delete c.dataset.sw; });
  main.addEventListener("input", e => { const x = e.target; if(x.type === "range" && x.dataset.late !== undefined){ const o = x.parentElement.querySelector("output"); if(o) o.textContent = x.value + " min"; } }); }
