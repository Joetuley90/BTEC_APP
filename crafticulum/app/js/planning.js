/* Planning: the full sequence of learning page, as it was (unit picker, year planner, week by week lessons, build, downloads,
   share with students), shown inside the app. Opening a lesson goes to the app's own lesson page. */
import {$, icon, loadAll} from "./core.js?v=235";
import {go} from "./main.js?v=235";

let wired = false;
export function render(){
  return `<div class="cover teal"><div class="pgicon" style="background:#0F7C86">${icon("planning", 28, "#fff")}</div></div>
  <div class="ph"><div><h1>Planning</h1><div class="props"><span class="prop"><i style="background:#0F7C86"></i>Each unit's sequence of learning</span><span class="prop">Build, download and share by unit</span></div></div><a class="btn" href="#week">This week</a></div>
  <div class="planwrap"><div class="plload" id="plLoad"><span class="spin"></span> Opening planning…</div><iframe id="planFrame" title="Planning" src="../app.html?tool=planning"></iframe></div>`;
}
export function after(){
  if(wired) return; wired = true;
  window.addEventListener("message", async e => { const F = $("#planFrame"); if(e.origin !== location.origin || !e.data || !e.data.ccPlan || !F || e.source !== F.contentWindow) return; const d = e.data;
    if(d.ccPlan === "h"){ F.style.height = Math.max(d.h, 400) + "px"; }
    else if(d.ccPlan === "ready"){ const l = $("#plLoad"); if(l) l.remove(); F.classList.add("on"); }
    else if(d.ccPlan === "fail"){ const l = $("#plLoad"); if(l) l.textContent = "Planning couldn't be opened. Reload and try again."; }
    else if(d.ccPlan === "lesson"){ await loadAll().catch(() => {}); go("lesson", d.id); }
    else if(d.ccPlan === "go"){ const map = {home: "today", week: "week", results: "results", marker: "marking", tools: "tools", assistant: "crafti", library: "library", learners: "learners", timetable: "timetable", markbook: "markbook", register: "registers", settings: "settings"}; go(map[d.view] || "today"); } });
}
