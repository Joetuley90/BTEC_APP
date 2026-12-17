/* 3.21 This week as a board. Five days across, each lesson slot a card. Drag a saved lesson onto a slot, drag it to another slot to move
   or swap it, or drag it back to the tray to take it off. On a phone it's one day at a time: tap a day or swipe, and "Pick one" opens
   your lessons. Which lesson sits in which slot is saved the same way as before (your own settings, slots). */
import {S, $, esc, icon, today, addDays, nice, dow, DAYS, colourOf, lessons, myBits, saveBits, toast, nowMins, mins} from "./core.js?v=325";
import {party} from "./flow.js?v=325";

const phone = () => matchMedia("(max-width:900px)").matches;
export const viewGet = () => { try{ return localStorage.getItem("cc_wk_view") === "status" ? "status" : "days"; }catch{ return "days"; } };
export const viewSet = v => { try{ localStorage.setItem("cc_wk_view", v); }catch{} };
let find = "", only = "", ctx = null;   // tray search, a status to show only, and what the page gave us to redraw with

const ring = (n, t) => { const p = t ? n / t : 0, c = 2 * Math.PI * 26; return `<svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="26" fill="none" stroke="#E6E8EF" stroke-width="7"/><circle cx="32" cy="32" r="26" fill="none" stroke="${p >= 1 ? "#0B8A4C" : "#0F7C86"}" stroke-width="7" stroke-linecap="round" stroke-dasharray="${(c * p).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 32 32)"/></svg>`; };
const placed = slots => new Set(slots.filter(x => x.L).map(x => x.L.id));
const lessonsFree = slots => { const used = placed(slots), q = find.trim().toLowerCase(); return lessons().filter(l => !used.has(l.id) && (!q || (l.title + " " + l.unit + " " + l.course).toLowerCase().includes(q))); };

function sumHtml(slots, ST){ const n = k => slots.filter(x => x.st === k).length, ok = n("ready") + n("taught"), t = slots.length, left = t - ok;
  const chip = (k, lab) => n(k) ? `<button type="button" class="wkf${only === k ? " on" : ""}" data-wkonly="${k}" aria-pressed="${only === k}" style="--c:${ST[k][1]}"><b>${n(k)}</b> ${lab}</button>` : "";
  return `<section class="wksum" aria-label="How ready the week is"><div class="wkring">${ring(ok, t)}<b>${t ? Math.round(ok / t * 100) : 0}%</b></div>
    <div class="wksum-t"><b>${!t ? "Nothing on your timetable this week" : left ? `${ok} of ${t} lessons ready` : "Every lesson is ready"}</b><span>${!t ? "Planning still works below." : left ? `${left} to go. Build one, or drop a saved lesson onto its slot.` : "Nice work. The week's sorted."}</span></div>
    <div class="wkfs">${chip("need", "need a lesson")}${chip("draft", n("draft") === 1 ? "draft" : "drafts")}${chip("ready", "ready")}${chip("taught", "taught")}</div></section>`; }

function card(x, ST){ const now = x.d === today() && nowMins() >= mins(x.s.start) && nowMins() < mins(x.s.end), dim = only && only !== x.st;
  const act = x.L ? `<a class="btn sm pri" href="#board/${encodeURIComponent(x.L.id)}">Teach</a><button type="button" class="btn sm" data-wkpick="${esc(x.key)}">Swap</button><button type="button" class="btn sm ghost" data-wkclear="${esc(x.key)}" aria-label="Take ${esc(x.L.title)} off this slot" title="Take it off this slot">${icon("x", 13)}</button>`
    : `<a class="btn sm pri" href="#build?slot=${encodeURIComponent(x.key)}&g=${encodeURIComponent(x.g)}&d=${x.d}">${icon("plus", 13)} Build</a><button type="button" class="btn sm" data-wkpick="${esc(x.key)}">Pick</button>`;
  return `<article class="wkc st-${x.st}${now ? " now" : ""}${dim ? " dim" : ""}" data-slot="${esc(x.key)}" ${x.L ? `draggable="true" data-lid="${esc(x.L.id)}"` : ""} style="--c:${ST[x.st][1]};--g:${colourOf(x.g)}">
    <div class="wkc-t"><em>${now ? "On now" : ST[x.st][0]}</em><span>${esc(x.s.start)} to ${esc(x.s.end)}${x.s.room ? " · " + esc(x.s.room) : ""}</span></div>
    <b class="wkc-g"><i></i>${esc(x.g)}</b>
    ${x.L ? `<a class="wkc-l" href="#lesson/${encodeURIComponent(x.L.id)}">${esc(x.L.title)}</a>` : `<div class="wkc-drop">Drop a lesson here</div>`}
    <div class="wkc-a">${act}</div></article>`; }

function trayHtml(slots){ const list = lessonsFree(slots), show = list.slice(0, 40);
  return `<aside class="wktray" id="wkTray" aria-label="Your saved lessons"><div class="wktray-h"><b>Your lessons</b><span>${list.length}</span></div>
    <input class="in" id="wkFind" type="search" placeholder="Find a lesson" aria-label="Find a lesson" value="${esc(find)}" autocomplete="off">
    <p class="wktray-tip">Drag one onto a slot. Drag a lesson back here to take it off.</p>
    <div class="wktray-l" id="wkTrayL">${trayList(show, list.length)}</div></aside>`; }
const trayList = (show, total) => show.map(l => `<div class="wkl" draggable="true" data-lid="${esc(l.id)}" tabindex="0" role="button" aria-label="${esc(l.title)}. Open it"><b>${esc(l.title)}</b><small>${esc([l.course, l.unit].filter(Boolean).join(" · ").slice(0, 70))}</small></div>`).join("") + (total > show.length ? `<p class="small muted" style="margin:6px 2px">And ${total - show.length} more. Search to find them.</p>` : "") || `<p class="small muted" style="margin:6px 2px">${find ? "Nothing matches." : "Every saved lesson is on the board."}</p>`;

export function boardHtml(wk, slots, ST){ const t = today(), days = [0, 1, 2, 3, 4].map(i => addDays(wk, i)), open = days.includes(t) ? days.indexOf(t) : 0;
  return `<div id="wkWrap">${sumHtml(slots, ST)}
    <div class="wkdays" role="group" aria-label="Days">${days.map((d, i) => { const ds = slots.filter(x => x.d === d), need = ds.filter(x => x.st === "need").length; return `<button type="button" class="wkday${i === open ? " on" : ""}" data-wkday="${i}"><b>${DAYS[dow(d)].slice(0, 3)}</b><small>${esc(nice(d, {day: "numeric"}))}</small>${need ? `<i>${need}</i>` : ds.length ? `<i class="ok">${icon("check", 10, "#fff")}</i>` : ""}</button>`; }).join("")}</div>
    <div class="wkgrid"><div class="wkb" id="wkBoard" data-open="${open}">${days.map((d, i) => { const ds = slots.filter(x => x.d === d).sort((a, b) => a.s.start.localeCompare(b.s.start));
      return `<section class="wkd${d === t ? " today" : ""}${d < t ? " past" : ""}" data-day="${i}" aria-label="${esc(DAYS[dow(d)])}"><div class="wkd-h"><b>${esc(DAYS[dow(d)])}</b><span>${esc(nice(d, {day: "numeric", month: "short"}))}${d === t ? " · Today" : ""}</span></div>${ds.map(x => card(x, ST)).join("") || `<p class="wkd-none">No lessons</p>`}</section>`; }).join("")}</div>
    ${trayHtml(slots)}</div></div>`; }

/* ---------- placing ---------- */
const leftOf = s => s.filter(x => x.st === "need" || x.st === "draft").length;
async function setSlots(change, said){ const m = myBits(); m.slots = m.slots || {}; const before = {...m.slots}, was = leftOf(ctx.get()); change(m.slots);
  try{ await saveBits(m); }catch{ try{ await saveBits({...m, slots: before}); }catch{} toast("Couldn't save that. Check your connection.", true); redraw(); return; }
  const now = redraw(); if(now.length && was > 0 && !leftOf(now)){ party(); toast("That's the whole week ready."); } else if(said) toast(said); }
const put = (key, lid) => setSlots(s => { s[key] = lid; }, "On the board.");
const clear = key => setSlots(s => { delete s[key]; }, "Taken off. It's back in your lessons.");
const swap = (from, to) => setSlots(s => { const a = s[from], b = s[to]; if(b) s[from] = b; else delete s[from]; s[to] = a; }, "Moved.");
function redraw(){ const w = $("#wkWrap"); const slots = ctx.get(); if(!w) return slots; const b = $("#wkBoard"), left = b ? b.scrollLeft : 0, y = window.scrollY, tl = $("#wkTrayL"), ty = tl ? tl.scrollTop : 0, day = b ? b.dataset.open : "0";
  w.outerHTML = boardHtml(ctx.wk, slots, ctx.ST); const nb = $("#wkBoard"); if(nb){ nb.scrollLeft = left; nb.dataset.open = day; markDay(+day); } const nt = $("#wkTrayL"); if(nt) nt.scrollTop = ty; window.scrollTo(0, y); watch(); return slots; }

/* ---------- picking from a list (phones, and Swap) ---------- */
function picker(key){ const x = ctx.get().find(s => s.key === key); if(!x) return; if(!$("#panel")) $("#main").insertAdjacentHTML("beforeend", `<div class="scrim" id="scrim"></div><aside class="panel" id="panel" aria-hidden="true"></aside>`);
  const p = $("#panel"), close = () => { p.classList.remove("on"); p.setAttribute("aria-hidden", "true"); $("#scrim").classList.remove("on"); }; $("#scrim").onclick = close; let q = "";
  const g = x.g.toLowerCase(), all = () => { const used = placed(ctx.get()); return lessons().filter(l => !x.L || l.id !== x.L.id).map(l => ({l, fit: !!(l.course && g.includes(l.course.toLowerCase())), used: used.has(l.id)})).sort((a, b) => (b.fit - a.fit) || (a.used - b.used) || (b.l.at - a.l.at)); };
  const rows = () => { const s = q.trim().toLowerCase(), list = all().filter(o => !s || (o.l.title + " " + o.l.unit + " " + o.l.course).toLowerCase().includes(s)).slice(0, 60);
    return list.map(o => `<button type="button" class="wkp" data-wkput="${esc(o.l.id)}"><b>${esc(o.l.title)}</b><small>${esc([o.l.course, o.l.unit].filter(Boolean).join(" · ").slice(0, 80))}${o.used ? " · already on the board" : ""}</small>${o.fit ? `<em>Fits this group</em>` : ""}</button>`).join("") || `<p class="muted" style="margin:10px 2px">${s ? "Nothing matches." : "No saved lessons yet."}</p>`; };
  p.setAttribute("aria-label", "Pick a lesson"); p.innerHTML = `<div class="panel-h"><h2>Pick a lesson</h2><button class="btn sm ghost" data-close aria-label="Close">${icon("x", 16)}</button></div><div class="panel-b" data-raw>
    <p class="muted" style="margin:0 0 10px">${esc(x.g)} · ${esc(DAYS[dow(x.d)])} ${esc(x.s.start)}</p>
    <a class="btn pri" style="width:100%;justify-content:center;margin-bottom:10px" href="#build?slot=${encodeURIComponent(x.key)}&g=${encodeURIComponent(x.g)}&d=${x.d}">${icon("plus", 15)} Build a new one with Crafticulum AI</a>
    <input class="in" id="wkPQ" type="search" placeholder="Find a lesson" aria-label="Find a lesson" style="width:100%;margin-bottom:8px" autocomplete="off"><div id="wkPL" class="wkpl">${rows()}</div></div>`;
  p.classList.add("on"); p.setAttribute("aria-hidden", "false"); $("#scrim").classList.add("on");
  p.oninput = e => { if(e.target.id === "wkPQ"){ q = e.target.value; $("#wkPL").innerHTML = rows(); } };
  p.onclick = e => { if(e.target.closest("[data-close]") || e.target.closest("a")) return close(); const b = e.target.closest("[data-wkput]"); if(!b) return; close(); put(key, b.dataset.wkput); };
  if(!phone()) setTimeout(() => { const i = $("#wkPQ"); if(i) i.focus(); }, 60); }

/* ---------- days on a phone ---------- */
function markDay(i){ document.querySelectorAll("[data-wkday]").forEach(c => c.classList.toggle("on", +c.dataset.wkday === i)); const b = $("#wkBoard"); if(b) b.dataset.open = String(i); }
function watch(){ const b = $("#wkBoard"); if(!b || b._wk) return; b._wk = true; let tm = 0;
  b.addEventListener("scroll", () => { clearTimeout(tm); tm = setTimeout(() => { if(!phone()) return; const w = b.children[0] ? b.children[0].offsetWidth + 10 : 1; markDay(Math.max(0, Math.min(4, Math.round(b.scrollLeft / w)))); }, 60); }, {passive: true});
  if(phone()){ const d = b.children[+b.dataset.open || 0]; if(d) b.scrollLeft = d.offsetLeft - b.offsetLeft; } }

/* ---------- wiring ---------- */
export function wire(main, c){ ctx = c; watch(); if(main._wkf) return; main._wkf = true; let drag = null;
  main.addEventListener("click", e => { if(!$("#wkWrap")) return; const b = e.target.closest("button,[data-lid].wkl"); if(!b) return; const d = b.dataset;
    if(d.wkpick) return picker(d.wkpick); if(d.wkclear) return clear(d.wkclear);
    if(d.wkonly){ only = only === d.wkonly ? "" : d.wkonly; return void redraw(); }
    if(d.wkday != null){ const w = $("#wkBoard"), day = w && w.children[+d.wkday]; if(!day) return; markDay(+d.wkday); if(phone()) w.scrollTo({left: day.offsetLeft - w.offsetLeft, behavior: "smooth"}); else day.scrollIntoView({block: "nearest", inline: "nearest", behavior: "smooth"}); return; }
    if(b.classList.contains("wkl")) location.hash = "#lesson/" + encodeURIComponent(d.lid); });
  main.addEventListener("keydown", e => { if(e.key === "Enter" && e.target.classList && e.target.classList.contains("wkl")) location.hash = "#lesson/" + encodeURIComponent(e.target.dataset.lid); });
  main.addEventListener("input", e => { if(e.target.id !== "wkFind") return; find = e.target.value; const slots = ctx.get(), list = lessonsFree(slots), l = $("#wkTrayL"); if(l) l.innerHTML = trayList(list.slice(0, 40), list.length); const n = $(".wktray-h span"); if(n) n.textContent = list.length; });
  const zone = t => t.closest ? t.closest(".wkc,#wkTray") : null, clean = () => { document.querySelectorAll(".wk-over").forEach(x => x.classList.remove("wk-over")); };
  main.addEventListener("dragstart", e => { const s = e.target.closest && e.target.closest("[draggable=true][data-lid]"); if(!s || !$("#wkWrap")) return; drag = {lid: s.dataset.lid, from: s.dataset.slot || ""}; try{ e.dataTransfer.setData("text/plain", drag.lid); e.dataTransfer.effectAllowed = "move"; if(e.target !== s) e.dataTransfer.setDragImage(s, 24, 24); }catch{} s.classList.add("wk-drag"); document.body.classList.add("wk-dragging"); });
  main.addEventListener("dragover", e => { if(!drag) return; const z = zone(e.target); if(!z || (z.id === "wkTray" && !drag.from) || z.dataset.slot === drag.from) return; e.preventDefault(); if(!z.classList.contains("wk-over")){ clean(); z.classList.add("wk-over"); } });
  main.addEventListener("dragleave", e => { const z = zone(e.target); if(z && !z.contains(e.relatedTarget)) z.classList.remove("wk-over"); });
  const done = () => { drag = null; clean(); document.body.classList.remove("wk-dragging"); document.querySelectorAll(".wk-drag").forEach(x => x.classList.remove("wk-drag")); };
  main.addEventListener("drop", e => { if(!drag) return; const z = zone(e.target), d = drag; if(!z) return; e.preventDefault(); done();
    if(z.id === "wkTray"){ if(d.from) clear(d.from); return; } const to = z.dataset.slot; if(!to || to === d.from) return; d.from ? swap(d.from, to) : put(to, d.lid); });
  main.addEventListener("dragend", done); document.addEventListener("dragend", done); }
export function leave(){ find = ""; only = ""; ctx = null; }
