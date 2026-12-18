/* 3.22 The board's dock: move through the slides on a labelled rail, switch each tool on or off with one tap, draw on a slide with a
   finger, pen or mouse, and blank the screen. Drawings stay with their slide until you leave the board; nothing is saved or sent. */
import {$, esc, icon} from "./core.js?v=328";

export const X = {draw: false, col: "#FF5A36", blank: false};
const INK = new Map();   // "lesson:slide" -> strokes, each {c, w, p: [[x, y]…]} with x and y as fractions of the slide
const COLS = [["#FF5A36", "Red"], ["#FFC94D", "Yellow"], ["#4D9BFF", "Blue"], ["#FFFFFF", "White"], ["#14161E", "Black"]];
const svg = (d, s = 18) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const TOOLS = [["timer", "Timer", "M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l2.5 2M9 2h6"], ["pick", "Pick a name", "M12 3l2.6 5.3 5.9.9-4.2 4.1 1 5.8-5.3-2.8-5.3 2.8 1-5.8L3.5 9.2l5.9-.9z"], ["noise", "Noise", "M4 10v4M8 6v12M12 3v18M16 7v10M20 10v4"],
  ["tally", "Tally", "M5 5v14M9 5v14M13 5v14M17 5v14M3 16L19 8"], ["clock", "Clock", "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2"], ["qr", "QR code", "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v2h-2zM14 18h2v2h-2zM18 18h2v2h-2z"], ["seats", "Seating", "M5 11V7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v4M4 11h16v5H4zM6 16v3M18 16v3"]];
const short = s => String(s.tag || s.h || "Slide").replace(/\s+/g, " ").slice(0, 22);

/* ---------- what's drawn into the page ---------- */
export const progress = (at, n) => n > 1 ? `<div class="bd-prog" aria-hidden="true"><i style="width:${((at + 1) / n * 100).toFixed(1)}%"></i></div>` : "";
export const inkHtml = () => `<canvas class="bd-ink${X.draw ? " on" : ""}" id="bdInk" aria-hidden="true"></canvas>`;
export const blankHtml = () => X.blank ? `<button type="button" class="bd-blank" data-b="blank" aria-label="Bring the board back"><span>Tap anywhere, or press B, to bring the board back</span></button>` : "";
export function dock({plain, at, sl, on}){ const n = sl.length;
  const nav = plain ? "" : `<div class="dk-nav"><button class="btn" data-b="prev" ${at ? "" : "disabled"} aria-label="Previous slide">${icon("back", 16)}</button><span class="dk-n" aria-live="polite"><b>${at + 1}</b> of ${n}</span><button class="btn" data-b="next" ${at < n - 1 ? "" : "disabled"} aria-label="Next slide">${icon("next", 16)}</button></div>
    <div class="dk-rail" id="bdRail" role="group" aria-label="Slides">${sl.map((x, i) => `<button type="button" class="dk-s${i === at ? " on" : ""}${i < at ? " seen" : ""}" data-go="${i}" style="--c:${x.bg}" ${i === at ? 'aria-current="true"' : ""} aria-label="Slide ${i + 1}: ${esc(short(x))}"><i>${i + 1}</i><span>${esc(short(x))}</span></button>`).join("")}</div>`;
  const tools = `<div class="dk-tools" role="group" aria-label="Tools">${TOOLS.map(([k, name, d]) => `<button type="button" class="dk-t${on.includes(k) ? " on" : ""}" data-wg="${k}" aria-pressed="${on.includes(k)}" title="${name}">${svg(d)}<span>${name}</span></button>`).join("")}
    <i class="dk-sep"></i><button type="button" class="dk-t${X.draw ? " on" : ""}" data-b="draw" aria-pressed="${X.draw}" title="Draw on the slide (D)">${icon("edit", 18)}<span>Draw</span></button>
    <button type="button" class="dk-t" data-b="blank" title="Blank the screen (B)">${svg("M4 5h16v11H4zM9 20h6M12 16v4")}<span>Blank</span></button>
    <button type="button" class="dk-t" data-b="full" title="Full screen (F)">${icon("expand", 18)}<span>Full screen</span></button></div>`;
  const pen = X.draw ? `<div class="dk-pen" role="group" aria-label="Pen">${COLS.map(([c, name]) => `<button type="button" class="dk-col${c === X.col ? " on" : ""}" data-b="inkcol" data-col="${c}" style="--c:${c}" aria-pressed="${c === X.col}" aria-label="${name} pen"></button>`).join("")}<button type="button" class="btn sm" data-b="inkundo">Undo</button><button type="button" class="btn sm" data-b="inkclear">Clear</button><button type="button" class="btn sm pri" data-b="draw">Done</button></div>` : "";
  return `<div class="dk-wrap">${pen}<div class="board-bar dock${plain ? " plain" : ""}">${nav}${tools}</div></div>`; }

/* ---------- ink ---------- */
let key = "", cur = null;
const list = () => { if(!INK.has(key)) INK.set(key, []); return INK.get(key); };
function paint(cv){ const r = cv.getBoundingClientRect(), d = window.devicePixelRatio || 1; if(!r.width) return; cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d);
  const g = cv.getContext("2d"); g.setTransform(d, 0, 0, d, 0, 0); g.lineCap = g.lineJoin = "round"; const base = Math.max(3, r.width / 220);
  for(const s of [...list(), ...(cur ? [cur] : [])]){ g.strokeStyle = s.c; g.fillStyle = s.c; g.lineWidth = base; const p = s.p; if(p.length === 1){ g.beginPath(); g.arc(p[0][0] * r.width, p[0][1] * r.height, base / 2, 0, 7); g.fill(); continue; }
    g.beginPath(); g.moveTo(p[0][0] * r.width, p[0][1] * r.height); for(let i = 1; i < p.length; i++) g.lineTo(p[i][0] * r.width, p[i][1] * r.height); g.stroke(); } }
function wire(cv){ const at = e => { const r = cv.getBoundingClientRect(); return [Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))]; };
  cv.addEventListener("pointerdown", e => { if(!X.draw) return; e.preventDefault(); try{ cv.setPointerCapture(e.pointerId); }catch{} cur = {c: X.col, p: [at(e)]}; paint(cv); });
  cv.addEventListener("pointermove", e => { if(!cur) return; e.preventDefault(); const p = at(e), l = cur.p[cur.p.length - 1]; if(Math.abs(p[0] - l[0]) + Math.abs(p[1] - l[1]) < .003) return; cur.p.push(p); paint(cv); });
  const end = () => { if(!cur) return; list().push(cur); cur = null; }; cv.addEventListener("pointerup", end); cv.addEventListener("pointercancel", end); }
/* after every redraw: size the canvas to the slide, put back what was drawn there, and bring the current slide into view on the rail */
export function mount(k){ key = k; cur = null; const cv = $("#bdInk"); if(cv){ paint(cv); wire(cv); }
  const rail = $("#bdRail"), on = rail && rail.querySelector(".dk-s.on"); if(on) rail.scrollLeft = on.offsetLeft - rail.offsetLeft - (rail.clientWidth - on.offsetWidth) / 2; }
export const undo = () => { list().pop(); const cv = $("#bdInk"); if(cv) paint(cv); };
export const clear = () => { INK.set(key, []); const cv = $("#bdInk"); if(cv) paint(cv); };
export const has = () => list().length > 0;
export function leave(){ X.draw = false; X.blank = false; INK.clear(); cur = null; }
if(typeof window !== "undefined") window.addEventListener("resize", () => { const cv = document.getElementById("bdInk"); if(cv) paint(cv); });
