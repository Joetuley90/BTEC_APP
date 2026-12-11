/* A full page from the classic app shown inside the app (Planning, the full Second Marker, every report, team meetings,
   the lesson's extra tools). Links inside go to the app's own pages. */
import {$, loadAll} from "./core.js?v=240";
import {go} from "./main.js?v=240";

let wired = false;
export function frame(v, id, label){ const src = v === "seq" ? "../app.html?tool=planning" : `../app.html?tool=view&v=${encodeURIComponent(v)}${id ? "&id=" + encodeURIComponent(id) : ""}`;
  wire(); return `<div class="planwrap"><div class="plload" id="plLoad"><span class="spin"></span> Opening ${label || "the page"}…</div><iframe id="planFrame" title="${label || "Page"}" src="${src}"></iframe></div>`; }
function wire(){ if(wired) return; wired = true;
  window.addEventListener("message", async e => { const F = $("#planFrame"); if(e.origin !== location.origin || !e.data || !e.data.ccPlan || !F || e.source !== F.contentWindow) return; const d = e.data;
    if(d.ccPlan === "h"){ F.style.height = Math.max(d.h, 400) + "px"; }
    else if(d.ccPlan === "ready"){ const l = $("#plLoad"); if(l) l.remove(); F.classList.add("on"); }
    else if(d.ccPlan === "fail"){ const l = $("#plLoad"); if(l){ l.classList.add("bad"); l.textContent = d.text || "This couldn't be opened. Reload and try again."; } }
    else if(d.ccPlan === "lesson"){ await loadAll().catch(() => {}); go("lesson", d.id); }
    else if(d.ccPlan === "go"){ const map = {home: "today", week: "week", seq: "planning", results: "results", marker: "marking", tools: "tools", assistant: "crafti", library: "library", lessons: "library", learners: "learners", timetable: "timetable", markbook: "markbook", register: "registers", settings: "settings", team: "team"}; go(map[d.view] || "today"); } }); }
/* a window over the page holding a part of the old app (downloads, sharing, the importer); closing it runs onClose */
export function openWin(src, title, onClose){ if($("#ccWin")) return; document.body.insertAdjacentHTML("beforeend", `<div class="bwin" id="ccWin" role="dialog" aria-modal="true" aria-label="${title}"><div class="bwin-in"><div class="bwin-h"><b>${title}</b><button class="btn sm ghost" id="ccWinX" aria-label="Close">×</button></div><iframe src="${src}" title="${title}"></iframe></div></div>`);
  const shut = () => { const w = $("#ccWin"); if(w) w.remove(); window.removeEventListener("message", on); document.removeEventListener("keydown", esc); if(onClose) onClose(); };
  const esc = e => { if(e.key === "Escape") shut(); };
  const on = e => { const F = $("#ccWin iframe"); if(e.origin !== location.origin || !e.data || !e.data.ccPlan || !F || e.source !== F.contentWindow) return; const d = e.data;
    if(d.ccPlan === "lesson"){ shut(); loadAll().catch(() => {}).finally(() => go("lesson", d.id)); }
    else if(d.ccPlan === "go"){ const map = {home: "today", week: "week", seq: "planning", results: "results", marker: "marking", tools: "tools", assistant: "crafti", library: "library", lessons: "library", learners: "learners", timetable: "timetable", markbook: "markbook", register: "registers", settings: "settings", team: "team"}; shut(); go(map[d.view] || "today"); }
    else if(d.ccPlan === "closed") shut(); };
  window.addEventListener("message", on); document.addEventListener("keydown", esc); $("#ccWinX").onclick = shut; }
