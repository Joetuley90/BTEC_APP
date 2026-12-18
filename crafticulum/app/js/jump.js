/* 3.27: finding your way round the long settings pages.
   bar(main)   a row of the page's sections under its tabs. Tap one to go there; the one you're reading is marked.
               On a computer the row stays at the top as you scroll. On a phone it sits at the top of the page and
               a Top button comes up once you've scrolled.
   arrive(key) used when a link carries ?j=key (the settings in Quick find do): goes to the section or setting
               whose name starts with or holds that key, and flashes it so the eye lands on it.
   Sections are read from the page (.sec headings), so a page gets its bar with no list to keep in step. */
import {$, esc} from "./core.js?v=328";

const slug = t => String(t || "").toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const calm = () => document.documentElement.classList.contains("calm") || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
let mo = null, sig = "", lock = 0, wired = false, raf = 0;

/* how far down the sticky bars at the top of the screen reach (the phone header and its row of pages) */
function topGap(){ let y = 0; for(const id of ["top", "hubs", "saTop"]){ const e = document.getElementById(id); if(!e || !e.offsetParent) continue; const p = getComputedStyle(e).position; if(p !== "sticky" && p !== "fixed") continue; const r = e.getBoundingClientRect(); if(r.top <= y + 2 && r.bottom > y) y = r.bottom; } return Math.round(y); }
function list(main){ const seen = {}, out = []; for(const s of main.querySelectorAll(".sec")){ const h = s.querySelector("h2"); if(!h || !s.offsetParent) continue; const t = h.textContent.trim(); if(!t) continue; let k = slug(t); if(seen[k]){ const sub = s.querySelector("p"); k += "-" + (++seen[k]); out.push({k, t: sub && sub.textContent.trim().length < 28 ? t + " (" + sub.textContent.trim().replace(/^For /, "") + ")" : t, el: s}); continue; } seen[k] = 1; out.push({k, t, el: s}); } return out; }

function mark(){ const bar = $("#jBar"); if(!bar) return; const main = $("#main"), L = list(main), line = topGap() + (stuck(bar) ? bar.offsetHeight : 0) + 24; let cur = L[0];
  for(const x of L){ if(x.el.getBoundingClientRect().top <= line) cur = x; }
  if(L.length && innerHeight + scrollY >= document.documentElement.scrollHeight - 4) cur = L[L.length - 1];
  for(const a of bar.querySelectorAll("[data-j]")){ const on = !!cur && a.dataset.j === cur.k; if(a.classList.contains("on") !== on){ a.classList.toggle("on", on); if(on){ a.setAttribute("aria-current", "true"); const sc = bar.querySelector(".jb-s"); if(sc && sc.scrollWidth > sc.clientWidth) sc.scrollLeft = a.offsetLeft - (sc.clientWidth - a.offsetWidth) / 2; } else a.removeAttribute("aria-current"); } }
  const up = $("#jTop"); if(up) up.hidden = scrollY < innerHeight * .9; }
const stuck = bar => getComputedStyle(bar).position === "sticky";

function goTo(el, flash){ const bar = $("#jBar"), gap = topGap() + (bar && stuck(bar) ? bar.offsetHeight : 0) + 12; const d = el.closest("details"); if(d && !d.open) d.open = true;
  lock = Date.now() + 700; window.scrollTo({top: Math.max(0, el.getBoundingClientRect().top + scrollY - gap), behavior: calm() ? "auto" : "smooth"});
  if(flash){ const t = el.classList.contains("sec") ? el : el.closest(".srow, .sec, .card-h, tr, .card") || el; t.classList.remove("j-flash"); void t.offsetWidth; t.classList.add("j-flash"); setTimeout(() => t.classList.remove("j-flash"), 2200); } }

function build(main){ const L = list(main), s = L.map(x => x.k + "|" + x.t).join("~"); let bar = $("#jBar");
  if(L.length < 3){ if(bar) bar.remove(); const up = $("#jTop"); if(up) up.remove(); sig = ""; return; }
  if(bar && s === sig) return; sig = s;
  const html = `<span class="jb-l">On this page</span><div class="jb-s">${L.map(x => `<a href="#" data-j="${esc(x.k)}">${esc(x.t)}</a>`).join("")}</div><button type="button" class="jb-up" data-jtop aria-label="Back to the top">↑ Top</button>`;
  if(!bar){ bar = document.createElement("nav"); bar.id = "jBar"; bar.className = "jbar"; bar.setAttribute("aria-label", "On this page"); bar.dataset.raw = "";
    const at = main.querySelector(".mtabs") || main.querySelector(".ph"); if(!at) return; at.after(bar); }
  bar.innerHTML = html; bar.style.top = topGap() + "px";
  if(!$("#jTop")){ const up = document.createElement("button"); up.type = "button"; up.id = "jTop"; up.className = "jtop"; up.hidden = true; up.dataset.jtop = ""; up.setAttribute("aria-label", "Back to the top"); up.textContent = "↑"; main.append(up); }
  mark(); }

function wire(){ if(wired) return; wired = true;
  document.addEventListener("click", e => { const a = e.target.closest && e.target.closest("#jBar [data-j], [data-jtop]"); if(!a) return; e.preventDefault(); e.stopPropagation();
    if(a.dataset.jtop != null){ lock = Date.now() + 500; return window.scrollTo({top: 0, behavior: calm() ? "auto" : "smooth"}); }
    const x = list($("#main")).find(z => z.k === a.dataset.j); if(!x) return; for(const b of document.querySelectorAll("#jBar [data-j]")) b.classList.toggle("on", b === a); goTo(x.el, true); }, true);
  window.addEventListener("scroll", () => { if(!$("#jBar") || raf) return; raf = requestAnimationFrame(() => { raf = 0; if(Date.now() < lock){ const up = $("#jTop"); if(up) up.hidden = scrollY < innerHeight * .9; return; } mark(); }); }, {passive: true});
  window.addEventListener("resize", () => { const bar = $("#jBar"); if(bar){ bar.style.top = topGap() + "px"; mark(); } }, {passive: true}); }

/* put the bar on this page, and keep it right as parts of the page load or change */
export function bar(main){ main = main || $("#main"); if(!main) return; wire(); leave(); build(main);
  let t = 0; mo = new MutationObserver(m => { if(m.every(x => x.target.closest && x.target.closest("#jBar"))) return; clearTimeout(t); t = setTimeout(() => { if($("#main") === main) build(main); }, 160); }); mo.observe(main, {childList: true, subtree: true}); }
export function leave(){ if(mo){ mo.disconnect(); mo = null; } sig = ""; }

/* a link brought us here with ?j=key: find the section or setting and show it. Pages load in parts, so keep looking for a few seconds. */
export function arrive(key){ key = slug(key); if(!key) return; const main = $("#main"), from = location.hash, t0 = Date.now();
  const find = () => { const c = [...main.querySelectorAll(".sec h2, .card-h h2, .srow b, .kgrp summary b, h3")].filter(e => e.offsetParent || e.closest("details")); return c.find(e => slug(e.textContent).startsWith(key)) || c.find(e => slug(e.textContent).includes(key)); };
  /* a page can paint itself again once its data arrives, which throws away the part we went to: so check it's still there, and go again if not */
  let at = null, went = 0;
  const tryIt = () => { if(location.hash !== from || Date.now() - t0 > 5000) return; if(at && at.isConnected && went){ if(Date.now() - went > 1800) return; return setTimeout(tryIt, 250); }
    const el = find(); if(el){ at = el.closest(".sec") || el; went = Date.now(); goTo(at, true); } setTimeout(tryIt, 250); };
  tryIt(); }
