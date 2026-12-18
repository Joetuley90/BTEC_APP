/* Touch and motion for phones and tablets:
   - swipe in from the left edge to open the menu, swipe it left to close it
   - a tab bar along the bottom on phones
   - pull down at the top of a page to refresh it
   - swipe a learner right for Present, left for Absent, on a register
   - swipe the board left and right for the next and previous slide
   - swipe between a page's tabs
   - swipe a side panel right, or a menu sheet down, to close it
   - a short buzz on Android when something is marked
   Everything respects "reduce motion" on the device and the calm look in Settings. */
import {$, icon} from "./core.js?v=328";
import {tabs as flowTabs} from "./flow.js?v=328";

const calm = () => document.documentElement.classList.contains("calm") || matchMedia("(prefers-reduced-motion: reduce)").matches;
const buzz = ms => { try{ if(!calm() && navigator.vibrate) navigator.vibrate(ms || 8); }catch{} };
const phone = () => matchMedia("(max-width: 991px)").matches;
const inScroller = (el, axis) => { for(let e = el; e && e !== document.body; e = e.parentElement){ const s = getComputedStyle(e); if(axis === "x" ? (/(auto|scroll)/.test(s.overflowX) && e.scrollWidth > e.clientWidth + 2) : (/(auto|scroll)/.test(s.overflowY) && e.scrollHeight > e.clientHeight + 2)) return e; } return null; };
const typing = el => /INPUT|SELECT|TEXTAREA/.test(el.nodeName) || el.isContentEditable;

/* ---------- the bottom tab bar ---------- */
const TABS = [["today", "Today", "today"], ["week", "Week", "week"], ["registers", "Register", "register"], ["planning", "Planning", "planning"]];
export function tabbar(screen){ let bar = $("#tabbar");
  if(!bar){ document.body.insertAdjacentHTML("beforeend", `<nav class="tabbar" id="tabbar" aria-label="Quick links"></nav>`); bar = $("#tabbar"); }
  bar.innerHTML = flowTabs(screen);   /* 3.17: Today, Teach, +, Classes, Mark */
  bar.hidden = screen === "board"; }

/* ---------- page entrance ---------- */
/* 3.26: the classes come off once the page has slid in. Left on, every part of the page kept a (do-nothing) transform, and a menu that opens as a sheet from the bottom of a phone was placed against that part of the page, not the screen. */
let pgT = 0;
export function entered(dir){ const m = $("#main"); if(!m || calm()) return; clearTimeout(pgT); m.classList.remove("pg-in", "pg-l", "pg-r"); void m.offsetWidth; m.classList.add("pg-in"); if(dir) m.classList.add(dir < 0 ? "pg-l" : "pg-r"); pgT = setTimeout(() => m.classList.remove("pg-in", "pg-l", "pg-r"), 500); }

/* ---------- menu scrim ---------- */
function sideOpen(on){ const s = $("#side"), b = $("#menuBtn"); if(!s) return; s.classList.toggle("on", on); if(b) b.setAttribute("aria-expanded", on); let sc = $("#sideScrim");
  if(!sc){ document.body.insertAdjacentHTML("beforeend", `<div class="side-scrim" id="sideScrim"></div>`); sc = $("#sideScrim"); sc.onclick = () => sideOpen(false); }
  sc.classList.toggle("on", on); }

/* ---------- gestures ---------- */
let G = null;
function start(e){ if(e.touches.length !== 1) return; const t = e.touches[0], el = e.target; G = {x: t.clientX, y: t.clientY, t: Date.now(), el, dx: 0, dy: 0, kind: "", target: null};
  if(typing(el)) { G = null; return; }
  const side = $("#side"), sideOn = side && side.classList.contains("on");
  if(phone() && !sideOn && G.x < 24) G.kind = "edge";
  else if(sideOn && el.closest("#side, #sideScrim")) G.kind = "side";
  else if(el.closest(".panel.on")) G.kind = "panel";
  else if(el.closest(".pm-list, .ddm-p") && phone()) G.kind = "sheet";
  else if(el.closest(".reglist .lrow") && !el.closest(".rmore") && !inScroller(el, "x")) { G.kind = "row"; G.target = el.closest(".lrow"); }
  else if(location.hash.startsWith("#board") && !el.closest("button, select, input, canvas, .dk-rail, .dk-tools")) G.kind = "board";
  else if(window.scrollY <= 0 && phone() && !$(".bwin, #ccWin")) G.kind = "pull";
  if((!G.kind || G.kind === "pull") && !inScroller(el, "x") && phone() && !el.closest(".mark3") && document.querySelector("#main .mtabs a, #main .stabs a, #main .utabs a, #main .mk-tabs a")){ if(G.kind === "pull") G.alt = "tabs"; else G.kind = "tabs"; } }
function move(e){ if(!G || e.touches.length !== 1) return; const t = e.touches[0]; G.dx = t.clientX - G.x; G.dy = t.clientY - G.y; const ax = Math.abs(G.dx), ay = Math.abs(G.dy);
  if(G.kind === "pull" && G.alt && ax > 12 && ax > ay){ G.kind = G.alt; const i = $("#pullInd"); if(i) i.remove(); }
  if(G.kind === "edge" && G.dx > 0 && ax > ay){ const s = $("#side"); s.style.transition = "none"; s.style.visibility = "visible"; s.style.transform = `translateX(${Math.min(0, G.dx - 260)}px)`; e.preventDefault(); }
  else if(G.kind === "side" && G.dx < 0 && ax > ay){ const s = $("#side"); s.style.transition = "none"; s.style.transform = `translateX(${G.dx}px)`; }
  else if(G.kind === "panel" && G.dx > 0 && ax > ay * 1.2){ const p = G.el.closest(".panel"); p.style.transition = "none"; p.style.transform = `translateX(${G.dx}px)`; }
  else if(G.kind === "sheet" && G.dy > 0 && ay > ax){ const p = G.el.closest(".pm-list, .ddm-p"); if(p.scrollTop <= 0){ p.style.transition = "none"; p.style.transform = `translateY(${G.dy}px)`; } }
  else if(G.kind === "row" && ax > 10 && ax > ay * 1.3){ const r = G.target; r.classList.add("swiping"); r.style.transform = `translateX(${Math.max(-120, Math.min(120, G.dx))}px)`; r.dataset.sw = G.dx > 60 ? "p" : G.dx < -60 ? "a" : ""; e.preventDefault(); }
  else if(G.kind === "pull" && G.dy > 0 && ay > ax && window.scrollY <= 0){ let ind = $("#pullInd"); if(!ind){ document.body.insertAdjacentHTML("beforeend", `<div class="pull-ind" id="pullInd">${icon("refresh", 18)}</div>`); ind = $("#pullInd"); }
    const d = Math.min(90, G.dy * .5); ind.style.transform = `translate(-50%, ${d}px) rotate(${d * 4}deg)`; ind.style.opacity = Math.min(1, d / 60); ind.classList.toggle("ready", d >= 60); } }
function end(){ if(!G) return; const g = G; G = null; const ax = Math.abs(g.dx), ay = Math.abs(g.dy), quick = Date.now() - g.t < 350;
  if(g.kind === "edge"){ const s = $("#side"); s.style.transition = ""; s.style.transform = ""; s.style.visibility = ""; if(g.dx > 80 || (quick && g.dx > 40)) sideOpen(true); return; }
  if(g.kind === "side"){ const s = $("#side"); s.style.transition = ""; s.style.transform = ""; if(g.dx < -70 || (quick && g.dx < -35)) sideOpen(false); return; }
  if(g.kind === "panel"){ const p = g.el.closest(".panel"); if(!p) return; p.style.transition = ""; p.style.transform = ""; if(g.dx > 90 || (quick && g.dx > 45)){ const x = p.querySelector("[data-close]") || $("#scrim"); if(x) x.click(); } return; }
  if(g.kind === "sheet"){ const p = g.el.closest(".pm-list, .ddm-p"); if(!p) return; p.style.transition = ""; p.style.transform = ""; if(g.dy > 80){ const d = p.closest("details"); if(d) d.removeAttribute("open"); } return; }
  if(g.kind === "row"){ const r = g.target; r.classList.remove("swiping"); r.style.transform = ""; const m = r.dataset.sw; delete r.dataset.sw; if(m){ const b = r.querySelector(`.mk[data-m="${m}"]`); if(b && b.getAttribute("aria-pressed") !== "true"){ buzz(12); b.click(); } } return; }
  if(g.kind === "board" && ax > 60 && ax > ay * 1.3){ const b = document.querySelector(`#main [data-b="${g.dx < 0 ? "next" : "prev"}"]`); if(b){ buzz(6); b.click(); } return; }
  if(g.kind === "pull"){ const ind = $("#pullInd"); const go = ind && ind.classList.contains("ready"); if(ind){ if(go){ ind.classList.add("spinning"); } else ind.remove(); }
    if(go){ buzz(10); import("./core.js?v=328").then(c => c.loadAll()).catch(() => {}).finally(() => import("./main.js?v=328").then(m => m.draw(true)).finally(() => { const i = $("#pullInd"); if(i){ i.classList.add("done"); setTimeout(() => i.remove(), 250); } })); } return; }
  if(g.kind === "tabs" && ax > 80 && ax > ay * 2 && quick){ const tabs = [...document.querySelectorAll("#main .mtabs a, #main .stabs a, #main .utabs a, #main .mk-tabs a")].filter(a => a.offsetParent); if(tabs.length < 2) return;
    const i = tabs.findIndex(a => a.classList.contains("on") || a.getAttribute("aria-current") === "page" || a.getAttribute("aria-selected") === "true"); const n = tabs[i + (g.dx < 0 ? 1 : -1)]; if(i >= 0 && n){ buzz(6); sessionStorage.setItem("cc_dir", g.dx < 0 ? "1" : "-1"); n.click(); } } }

export function init(){
  document.addEventListener("touchstart", start, {passive: true});
  document.addEventListener("touchmove", move, {passive: false});
  document.addEventListener("touchend", end, {passive: true}); document.addEventListener("touchcancel", () => { if(G){ G.dx = 0; G.dy = 0; end(); } }, {passive: true});
  document.addEventListener("click", e => { if(e.target.closest("#tabMenu")){ sideOpen(!$("#side").classList.contains("on")); return; }
    if(e.target.closest("#menuBtn")){ setTimeout(() => { const on = $("#side").classList.contains("on"); const sc = $("#sideScrim"); if(sc || on) sideOpen(on); }, 0); }
    if(e.target.closest("#side a")) sideOpen(false);
    if(e.target.closest(".mk, .tick, .yn button, [data-taught]")) buzz(8); }, true);
  window.addEventListener("hashchange", () => sideOpen(false));
}
export const direction = () => { const d = +sessionStorage.getItem("cc_dir") || 0; sessionStorage.removeItem("cc_dir"); return d; };
