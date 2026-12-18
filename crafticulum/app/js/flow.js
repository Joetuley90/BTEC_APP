/* 3.17 The frame, rebuilt around a teacher's day.
   - Four places: Today, Teach, Classes, Mark. Everything else is in the menu.
   - A strip of the pages in the place you're in (phones and tablets), and a tab bar that remembers where you were.
   - The + button: the things you do most, one tap away, with the lesson that's on right now at the top. N on a keyboard.
   - Today: what's on now with a live countdown, a day you can swipe through, and "Needs you" rows you swipe to do or put off. */
import {S, $, esc, icon, live, on, today, addDays, nice, groupOf, mine, stateOf, STATE, classFor, mins, nowMins, dow, DAYS, colourOf, isLead, staffName, monday, toast} from "./core.js?v=326";
import {slotsOf} from "./week.js?v=326";

const calm = () => document.documentElement.classList.contains("calm") || matchMedia("(prefers-reduced-motion: reduce)").matches;
const buzz = ms => { try{ if(!calm() && navigator.vibrate) navigator.vibrate(ms || 8); }catch{} };

/* ---------- the four places ---------- */
export const HUBS = [
  ["teach", "Teach", "lessons", ["week", "build", "planning", "library", "tools", "crafti"]],
  ["class", "Classes", "learners", ["registers", "timetable", "learners", "flags"]],
  ["mark", "Mark", "marking", ["marking", "markbook", "results", "handin", "reports"]]];
const CHILD = {lesson: "teach", board: "teach", import: "teach", seating: "class", ttedit: "class", vt: "mark"};
export const hubOf = s => (HUBS.find(h => h[3].includes(s)) || [])[0] || CHILD[s] || "";
let NAMES = {}, OK = () => true;
const lastGet = () => { try{ return JSON.parse(localStorage.getItem("cc_hub_last") || "{}") || {}; }catch{ return {}; } };
export const hubHome = k => { const h = HUBS.find(x => x[0] === k), its = h[3].filter(OK), l = lastGet()[k]; return its.includes(l) ? l : its[0] || "today"; };
/* the strip of sibling pages. main.js hands over the menu's names and who can see what */
export function strip(screen, nav, ok){ NAMES = Object.fromEntries(nav.map(x => [x[0], x])); OK = id => !NAMES[id] || ok(NAMES[id]);
  const k = hubOf(screen), h = HUBS.find(x => x[0] === k); if(!h || screen === "board") return "";
  if(h[3].includes(screen)){ const l = lastGet(); l[k] = screen; try{ localStorage.setItem("cc_hub_last", JSON.stringify(l)); }catch{} }
  const cur = h[3].includes(screen) ? screen : ({lesson: "library", import: "library", seating: "learners", ttedit: "timetable", vt: "markbook"})[screen];
  return `<nav class="hubs" aria-label="${h[1]}">${h[3].filter(OK).map(id => `<a href="#${id}" class="${id === cur ? "on" : ""}" ${id === cur ? 'aria-current="page"' : ""}>${esc((NAMES[id] || [0, id])[1])}</a>`).join("")}</nav>`; }
export function tabs(screen){ const k = screen === "today" ? "today" : hubOf(screen);
  const a = (id, href, name, ic) => `<a href="#${href}" class="${k === id ? "on" : ""}" ${k === id ? 'aria-current="page"' : ""}>${icon(ic, 21)}<span>${name}</span></a>`;
  return a("today", "today", "Today", "today") + a("teach", hubHome("teach"), "Teach", "lessons") + `<button type="button" class="plus" data-quick aria-label="Quick actions"><i>+</i></button>` + a("class", hubHome("class"), "Classes", "learners") + a("mark", hubHome("mark"), "Mark", "marking"); }

/* ---------- which lesson is planned for a slot ---------- */
export const planned = d => { const m = {}; try{ slotsOf(monday(d)).forEach(x => { if(x.d === d) m[x.s.id] = x; }); }catch{} return m; };
const myDay = (T, d) => T ? on(T, d).filter(s => mine(s) || (isLead() && s.away && !s.cov)) : [];
const regHref = (T, s, d) => { const c = classFor(T, s); return `#registers/${encodeURIComponent(c ? c.id : "")}?d=${d}&t=${s.start}&g=${encodeURIComponent(groupOf(T, s))}`; };
const span = n => n < 60 ? `${n} min` : `${Math.floor(n / 60)} hr${n % 60 ? " " + (n % 60) + " min" : ""}`;

/* ---------- the + button ---------- */
const TILES = [["registers", "registers", "Take a register", "#0B8A4C", "register"], ["build", "build", "Build a lesson", "#2FA39A", "lessons"], ["marking", "marking", "Mark work", "#C25E00", "marking"], ["week", "week", "This week's lessons", "#0F7C86", "week"],
  ["learners", "seating", "Seating plan", "#7E3FBF", "learners"], ["flags", "flags", "Flag a learner", "#C8102E", "flag"], ["handin", "handin", "Hand-in link", "#B8860B", "inbox"], ["crafti", "crafti", "Ask Crafti", "#D4461E", "chat"]];
export function closeQuick(){ const q = $("#qa"); if(!q) return; q.classList.remove("on"); setTimeout(() => q.remove(), calm() ? 0 : 180); }
export function openQuick(){ if($("#qa")) return closeQuick(); const T = live(), t = today(), now = nowMins(), nx = myDay(T, t).find(s => mins(s.end) > now && !(s.away && !s.cov));
  let ctx = ""; if(nx){ const g = groupOf(T, nx), P = planned(t)[nx.id], on2 = mins(nx.start) <= now, done = stateOf(T, nx, t) === "done";
    ctx = `<div class="qa-now" style="--c:${colourOf(g)}"><div><small>${on2 ? "On now" : "Up next, " + esc(nx.start)}</small><b>${esc(g)}</b><span>${esc([nx.room, P && P.L ? P.L.title : ""].filter(Boolean).join(" · "))}</span></div><div class="qa-now-a"><a class="btn pri" href="${regHref(T, nx, t)}">${done ? "Register" : "Take register"}</a>${P && P.L ? `<a class="btn" href="#board/${encodeURIComponent(P.L.id)}">Teach it</a>` : `<a class="btn" href="#build?g=${encodeURIComponent(g)}">Build it</a>`}</div></div>`; }
  document.body.insertAdjacentHTML("beforeend", `<div class="qa" id="qa" role="dialog" aria-modal="true" aria-label="Quick actions"><div class="qa-in"><div class="qa-grab" aria-hidden="true"></div><div class="qa-h"><b>What do you want to do?</b><button class="btn sm ghost" data-qax aria-label="Close">${icon("x", 16)}</button></div>${ctx}
    <div class="qa-g">${TILES.filter(x => OK(x[0])).map(([, href, n, c, ic]) => `<a class="qa-t" href="#${href}" style="--c:${c}"><span>${icon(ic, 22, "#fff")}</span><b>${n}</b></a>`).join("")}
      <button type="button" class="qa-t" data-finder style="--c:#4A5060"><span>${icon("search", 22, "#fff")}</span><b>Find anything</b></button><button type="button" class="qa-t qa-menu" data-qamenu style="--c:#1F2330"><span>${icon("menu", 22, "#fff")}</span><b>Everything else</b></button></div>
    <p class="qa-k">Press <kbd>N</kbd> for this, <kbd>Ctrl K</kbd> to find, <kbd>?</kbd> for every shortcut</p></div></div>`);
  const q = $("#qa"), box = q.querySelector(".qa-in"); requestAnimationFrame(() => q.classList.add("on")); (box.querySelector(".qa-now a, .qa-t") || box).focus({preventScroll: true});
  q.addEventListener("click", e => { if(e.target === q || e.target.closest("[data-qax]") || e.target.closest("a")) return closeQuick(); if(e.target.closest("[data-finder]")) return closeQuick();
    if(e.target.closest("[data-qamenu]")){ closeQuick(); setTimeout(() => $("#menuBtn")?.click(), 60); } });
  let y0 = null; box.addEventListener("touchstart", e => { y0 = box.scrollTop <= 0 ? e.touches[0].clientY : null; }, {passive: true});
  box.addEventListener("touchmove", e => { if(y0 == null) return; const dy = e.touches[0].clientY - y0; if(dy > 0) box.style.transform = `translateY(${dy}px)`; }, {passive: true});
  box.addEventListener("touchend", e => { if(y0 == null) return; const dy = e.changedTouches[0].clientY - y0; box.style.transform = ""; y0 = null; if(dy > 90) closeQuick(); }); }
if(typeof document !== "undefined"){
  document.addEventListener("click", e => { if(e.target.closest && e.target.closest("[data-quick]")){ e.preventDefault(); buzz(); openQuick(); } });
  document.addEventListener("keydown", e => { if(e.key === "Escape" && $("#qa")) return closeQuick(); if(e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName || "") || e.target.isContentEditable) return;
    if((e.key === "n" || e.key === "N") && !location.hash.startsWith("#board") && !document.querySelector(".crit.cur") && !document.querySelector(".tsheet, .vd, dialog[open]")){ e.preventDefault(); openQuick(); } });
  addEventListener("hashchange", closeQuick); }

/* ---------- a little party ---------- */
export function party(){ if(calm() || $("#party")) return; const cols = ["#D4461E", "#FFC94D", "#2FA39A", "#2F6FDB", "#7E3FBF", "#0B8A4C"];
  document.body.insertAdjacentHTML("beforeend", `<div id="party" aria-hidden="true">${Array.from({length: 36}, (_, i) => `<i style="left:${Math.random() * 100}%;background:${cols[i % 6]};animation-delay:${(Math.random() * .5).toFixed(2)}s;animation-duration:${(1.6 + Math.random() * 1.2).toFixed(2)}s;transform:rotate(${Math.random() * 360}deg)"></i>`).join("")}</div>`);
  setTimeout(() => $("#party")?.remove(), 3400); }

/* ---------- Today ---------- */
let view = "", viewFor = "", NEED = [], HREF = () => "#today";
const ring = (n, of, label, col) => { const p = of ? Math.min(1, n / of) : 0, c = 2 * Math.PI * 17; return `<div class="dring" title="${n} of ${of}"><svg viewBox="0 0 40 40" width="46" height="46" aria-hidden="true"><circle cx="20" cy="20" r="17" fill="none" stroke="#ECEEF3" stroke-width="5"/><circle cx="20" cy="20" r="17" fill="none" stroke="${col}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${(c * p).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 20 20)"/></svg><div><b>${n}<small>/${of}</small></b><span>${label}</span></div></div>`; };
function nowBox(T, t){ const list = myDay(T, t), now = nowMins(), nx = list.find(s => mins(s.end) > now && !(s.away && !s.cov));
  if(!nx) return `<div class="nowc-r"><div class="nowc-k"><i></i>Your timetable</div><h2>${!T ? "No timetable yet" : list.length ? "Teaching's done for today" : dow(t) > 4 ? "It's the weekend" : "Nothing on today"}</h2><p>${list.length ? "Nice work. Get ahead for tomorrow?" : "A good day to plan ahead."}</p><div class="nowc-a"><a class="btn big" href="#week">Plan this week</a><a class="btn" href="#registers">Take a register</a></div></div>`;
  const g = groupOf(T, nx), c = classFor(T, nx), P = planned(t)[nx.id], cur = mins(nx.start) <= now, done = stateOf(T, nx, t) === "done";
  return `<div class="nowc-r ${cur ? "live" : ""}" data-s="${mins(nx.start)}" data-e="${mins(nx.end)}"><div class="nowc-k"><i></i><span id="nowK">${cur ? `On now · ${span(mins(nx.end) - now)} left` : `Up next · in ${span(mins(nx.start) - now)}`}</span></div>
    <h2>${esc(g)}</h2><p>${esc(nx.start)} to ${esc(nx.end)}${nx.room ? " · " + esc(nx.room) : ""}${c ? ` · ${c.learners.length} learners` : ""}</p>${P && P.L ? `<p class="nowc-l">${icon("lessons", 14)} ${esc(P.L.title)}</p>` : ""}
    <div class="nowc-bar" ${cur ? "" : "hidden"}><i id="nowBar" style="width:${cur ? Math.round((now - mins(nx.start)) / Math.max(1, mins(nx.end) - mins(nx.start)) * 100) : 0}%"></i></div>
    <div class="nowc-a"><a class="btn big" href="${regHref(T, nx, t)}">${icon("register", 17)} ${done ? "Review the register" : "Take the register"}</a>${P && P.L ? `<a class="btn" href="#board/${encodeURIComponent(P.L.id)}">▶ Teach it</a>` : `<a class="btn" href="#build?g=${encodeURIComponent(g)}">Build the lesson</a>`}${c ? `<a class="btn" href="#seating/${encodeURIComponent(c.id)}">Seating</a>` : ""}</div></div>`; }
export function todayTop(hello){ const T = live(), t = today(), m = S.me || {}, first = String(m.name || "").split(" ")[0]; if(viewFor !== t){ view = dow(t) > 4 ? addDays(monday(t), 7) : t; viewFor = t; }
  const list = myDay(T, t), P = planned(t), done = list.filter(s => stateOf(T, s, t) === "done").length, ready = list.filter(s => P[s.id] && P[s.id].L).length;
  if(list.length && done === list.length){ try{ if(localStorage.getItem("cc_party") !== t){ localStorage.setItem("cc_party", t); setTimeout(party, 500); } }catch{} }
  return `<section class="nowc" aria-label="Today"><div class="nowc-i"><div class="day-date">${esc(nice(t, {weekday: "long", day: "numeric", month: "long"}))}${m.deptName ? " · " + esc(m.deptName) : ""}</div><h1>${hello}${first ? ", " + esc(first) : ""}</h1>
    <div class="drings">${ring(done, list.length, "Registers taken", "#0B8A4C")}${ring(ready, list.length, "Lessons ready", "#2F6FDB")}</div>
    <div class="nowc-q"><button class="btn dark" type="button" data-quick>+ Quick actions</button><button class="btn" type="button" data-finder>${icon("search", 15)} Find</button></div></div>${nowBox(T, t)}</section>`; }
export function dayHtml(){ const T = live(), t = today(), wk = monday(view), list = myDay(T, view), P = planned(view), now = nowMins();
  const chips = [0, 1, 2, 3, 4].map(i => { const d = addDays(wk, i), n = T ? on(T, d).filter(mine).length : 0; return `<button type="button" class="dchip ${d === view ? "on" : ""} ${d === t ? "today" : ""}" data-day="${d}" aria-pressed="${d === view}"><small>${DAYS[i].slice(0, 3)}</small><b>${+d.slice(8)}</b><i>${n ? "●".repeat(Math.min(n, 4)) : ""}</i></button>`; }).join("");
  let body;
  if(!T) body = `<div class="empty"><b>No timetable yet</b>Once your department's timetable is published, your day shows here. You can still take a register for any group.<p><a class="btn" href="#registers">Open registers</a></p></div>`;
  else if(!list.length) body = `<div class="empty"><b>Nothing on ${view === t ? "today" : esc(nice(view, {weekday: "long"}))}</b>${view === t ? "You've no lessons on the timetable today." : "No lessons on your timetable that day."}</div>`;
  else body = list.map(s => { const g = groupOf(T, s), c = classFor(T, s), st = s.away && !s.cov ? "cover" : stateOf(T, s, view), x = P[s.id], L = x && x.L, isNow = view === t && mins(s.start) <= now && now < mins(s.end);
    return `<article class="tlc ${isNow ? "live" : ""}" style="--c:${colourOf(g)}"><div class="tlc-t"><b>${esc(s.start)}</b><span>${esc(s.end)}</span></div><div class="tlc-b"><div class="tlc-h"><b>${esc(g)}</b>${isNow ? '<span class="pill red">Now</span>' : ""}<a class="st ${STATE[st][1]}" href="${st === "cover" ? "#timetable" : regHref(T, s, view)}">${STATE[st][0]}</a></div>
      <div class="tlc-m">${esc([s.room, c ? c.learners.length + " learners" : "No class list yet", s.cov ? staffName(T, s.cov) + " (cover)" : !mine(s) ? staffName(T, s.staff) : ""].filter(Boolean).join(" · "))}</div>
      <div class="tlc-l ${L ? "" : "none"}">${L ? `${icon("lessons", 14)} <a href="#lesson/${encodeURIComponent(L.id)}">${esc(L.title)}</a>` : "No lesson planned yet"}</div>
      <div class="tlc-a">${st === "cover" ? `<a class="btn sm pri" href="#timetable?w=${view}">Arrange cover</a>` : `<a class="btn sm ${st === "now" || st === "miss" ? "pri" : ""}" href="${regHref(T, s, view)}">${st === "done" ? "Register" : "Take register"}</a>`}${L ? `<a class="btn sm" href="#board/${encodeURIComponent(L.id)}">▶ Teach</a>` : `<a class="btn sm" href="#build?g=${encodeURIComponent(g)}">+ Build lesson</a>`}${c ? `<a class="btn sm ghost" href="#seating/${encodeURIComponent(c.id)}">Seating</a>` : ""}</div></div></article>`; }).join("");
  return `<div class="card tlw" id="tlWrap"><div class="card-h"><h2>${view === t ? "Your day" : esc(nice(view, {weekday: "long", day: "numeric", month: "short"}))}</h2>${view !== t ? `<button class="btn sm" data-day="${dow(t) > 4 ? addDays(monday(t), 7) : t}">Back to today</button>` : ""}<a class="btn sm" href="#timetable">Whole week</a></div>
    <div class="dstrip"><button type="button" class="dnav" data-day="${addDays(wk, -7 + dow(view))}" aria-label="The week before">‹</button>${chips}<button type="button" class="dnav" data-day="${addDays(wk, 7 + dow(view))}" aria-label="The week after">›</button></div>
    <div class="tl" id="tl">${body}</div><p class="swhint">Swipe the day left or right to move through the week</p></div>`; }
/* Needs you: swipe right to do it, left to put it off until tomorrow */
const laterGet = () => { try{ const o = JSON.parse(localStorage.getItem("cc_need_later") || "{}"), t = today(); Object.keys(o).forEach(k => { if(o[k] !== t) delete o[k]; }); return o; }catch{ return {}; } };
const nkey = x => (x.kind + "|" + x.text + "|" + x.sub).slice(0, 160);
export const needShown = need => { const l = laterGet(); return need.filter(x => !l[nkey(x)]); };
export function needHtml(need, hrefOf){ if(need) NEED = need; if(hrefOf) HREF = hrefOf; const l = laterGet(), show = NEED.filter(x => !l[nkey(x)]), off = NEED.length - show.length;
  const dot = {miss: "var(--red)", cover: "var(--purple)", flag: "var(--orange)", sign: "var(--green)", act: "var(--blue)"};
  return `<div class="card" id="needWrap"><div class="card-h"><h2>Needs you</h2>${show.length ? `<span class="pill red">${show.length}</span>` : ""}</div>${show.length ? `<div class="swl">${show.slice(0, 12).map(x => `<div class="sw" data-nk="${esc(nkey(x))}"><span class="sw-bg l">Do it →</span><span class="sw-bg r">← Tomorrow</span><a class="need sw-f" href="${HREF(x)}"><span class="dot" style="background:${dot[x.kind] || "var(--chip)"}"></span><div><b>${esc(x.text)}</b><span>${esc(x.sub)}</span></div><button type="button" class="btn sm ghost sw-later" data-later title="Put off until tomorrow">Later</button></a></div>`).join("")}</div><p class="swhint">Swipe right to do it, left to put it off until tomorrow</p>` : `<div class="empty allclear"><span aria-hidden="true">🎉</span><b>All clear</b>Nothing needs you right now.</div>`}
    ${off ? `<button type="button" class="btn sm ghost" data-laterback style="margin:0 14px 12px">${off} put off until tomorrow · Bring back</button>` : ""}</div>`; }
function later(k){ const l = laterGet(); l[k] = today(); try{ localStorage.setItem("cc_need_later", JSON.stringify(l)); }catch{} const w = $("#needWrap"); if(w){ w.outerHTML = needHtml(); if(!needShown(NEED).length) party(); } S.need = needShown(NEED).length; const n = document.querySelector('#side a[href="#today"] .n'); if(n){ if(S.need) n.textContent = S.need; else n.remove(); } }
let tick = 0;
export function todayAfter(main){ clearInterval(tick);
  tick = setInterval(() => { const r = document.querySelector(".nowc-r[data-s]"); if(!r || !location.hash.match(/^(#today)?$|^#today/)) return clearInterval(tick); const s = +r.dataset.s, e = +r.dataset.e, now = nowMins(), k = $("#nowK"), b = $("#nowBar");
    if(now >= e){ clearInterval(tick); const sec = r.closest(".nowc"); if(sec){ r.outerHTML = nowBox(live(), today()); } return; }
    if(now >= s){ r.classList.add("live"); if(b){ b.parentElement.hidden = false; b.style.width = Math.round((now - s) / Math.max(1, e - s) * 100) + "%"; } if(k) k.textContent = `On now · ${span(e - now)} left`; } else if(k) k.textContent = `Up next · in ${span(s - now)}`; }, 20000);
  if(main._flow) return; main._flow = true;
  main.addEventListener("click", e => { const d = e.target.closest("[data-day]"); if(d){ const dir = d.dataset.day < view ? -1 : 1; view = d.dataset.day; const w = $("#tlWrap"); if(w){ w.outerHTML = dayHtml(); const tl = $("#tl"); if(tl && !calm()){ tl.classList.add(dir < 0 ? "in-l" : "in-r"); } } return; }
    const lt = e.target.closest("[data-later]"); if(lt){ e.preventDefault(); e.stopPropagation(); buzz(); return later(lt.closest(".sw").dataset.nk); }
    if(e.target.closest("[data-laterback]")){ try{ localStorage.removeItem("cc_need_later"); }catch{} const w = $("#needWrap"); if(w) w.outerHTML = needHtml(); } });
  /* swipes: the day left and right, and each "needs you" row */
  let g = null;
  main.addEventListener("touchstart", e => { const t = e.touches[0], sw = e.target.closest(".sw"), tl = e.target.closest("#tl"); g = sw ? {k: "sw", el: sw, f: sw.querySelector(".sw-f"), x: t.clientX, y: t.clientY, on: false} : tl ? {k: "tl", x: t.clientX, y: t.clientY} : null; }, {passive: true});
  main.addEventListener("touchmove", e => { if(!g) return; const t = e.touches[0], dx = t.clientX - g.x, dy = t.clientY - g.y; if(g.k !== "sw") return; if(!g.on){ if(Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)){ g = null; return; } if(Math.abs(dx) < 10) return; g.on = true; g.el.classList.add("drag"); }
    g.f.style.transform = `translateX(${dx}px)`; g.el.classList.toggle("go-l", dx > 80); g.el.classList.toggle("go-r", dx < -80); }, {passive: true});
  main.addEventListener("touchend", e => { if(!g) return; const t = e.changedTouches[0], dx = t.clientX - g.x, dy = t.clientY - g.y, G = g; g = null;
    if(G.k === "tl"){ if(Math.abs(dx) > 70 && Math.abs(dy) < 50){ let d = addDays(view, dx < 0 ? 1 : -1); while(dow(d) > 4) d = addDays(d, dx < 0 ? 1 : -1); view = d; buzz(); const w = $("#tlWrap"); if(w){ w.outerHTML = dayHtml(); if(!calm()) $("#tl")?.classList.add(dx < 0 ? "in-r" : "in-l"); } } return; }
    if(!G.on) return; G.el.classList.remove("drag", "go-l", "go-r"); const stop = ev => { ev.preventDefault(); ev.stopPropagation(); }; G.f.addEventListener("click", stop, {capture: true, once: true}); setTimeout(() => G.f.removeEventListener("click", stop, {capture: true}), 350);
    if(dx > 90){ buzz(); location.hash = G.f.getAttribute("href"); } else if(dx < -90){ buzz(12); G.f.style.transform = "translateX(-110%)"; setTimeout(() => later(G.el.dataset.nk), calm() ? 0 : 160); } else G.f.style.transform = ""; }); }
export function todayLeave(){ clearInterval(tick); }
