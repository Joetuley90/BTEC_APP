/* A full page from the classic app shown inside the app (Planning, the full Second Marker, every report, team meetings,
   the lesson's extra tools). Links inside go to the app's own pages. */
import {$, loadAll} from "./core.js?v=237";
import {go} from "./main.js?v=237";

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
