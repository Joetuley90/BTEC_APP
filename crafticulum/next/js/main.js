/* Crafticulum, the new app: the shell (side menu, top bar on phones), signing in, and moving between screens. */
import {S, $, $$, esc, icon, ini, AV, loadMe, loadAll, auth, toast, isSuper, canMark, isLead} from "./core.js?v=217";
import * as today from "./today.js?v=217";
import * as registers from "./registers.js?v=217";
import * as timetable from "./timetable.js?v=217";
import * as learners from "./learners.js?v=217";
import * as marking from "./marking.js?v=217";
import * as week from "./week.js?v=217";
import * as build from "./build.js?v=217";
import * as lesson from "./lesson.js?v=217";
import * as board from "./board.js?v=217";
import * as library from "./library.js?v=217";
import * as tools from "./tools.js?v=217";
import * as markbook from "./markbook.js?v=217";
import * as results from "./results.js?v=217";
import * as flags from "./flags.js?v=217";
import * as reports from "./reports.js?v=217";
import * as settings from "./settings.js?v=217";
import * as team from "./team.js?v=217";
import * as admin from "./admin.js?v=217";
import * as billing from "./billing.js?v=217";
import * as connections from "./connections.js?v=217";
import * as vt from "./vt.js?v=217";
import * as subjectsui from "./subjectsui.js?v=217";
import * as ttedit from "./ttedit.js?v=217";
import * as crafti from "./crafti.js?v=217";
import * as handin from "./handin.js?v=217";
import * as approve from "./approve.js?v=217";
import * as roadmap from "./roadmap.js?v=217";
import * as people from "./people.js?v=217";

export const VERSION = "2.17";
const SCREENS = {today, registers, timetable, learners, marking, week, build, lesson, board, library, tools, markbook, results, flags, reports, settings, team, admin, billing, connections, vt, subjects: subjectsui, ttedit, crafti, handin, approve, roadmap, people};
const NAV = [
  ["today", "Today", "#D4461E", "today"], ["week", "This week", "#0F7C86", "week"], ["timetable", "Timetable", "#2F6FDB", "timetable"], ["registers", "Registers", "#0B8A4C", "register"],
  "Teaching", ["build", "Build a lesson", "#2FA39A", "lessons"], ["crafti", "Crafti", "#D4461E", "chat"], ["library", "Library", "#B8860B", "library"], ["tools", "Tools", "#676E7E", "tools"], ["handin", "Hand-in links", "#B8860B", "inbox"],
  "Tracking", ["learners", "Learners", "#7E3FBF", "learners"], ["markbook", "Markbook", "#B83280", "markbook"], ["results", "Results", "#2F6FDB", "results"], ["flags", "Flags", "#C8102E", "flag"], ["reports", "Reports", "#0F7C86", "report"], ["marking", "Marking", "#C25E00", "marking"],
  "Running it", ["approve", "Sign-off", "#0B8A4C", "check"], ["subjects", "Subjects", "#2F6FDB", "subjects"], ["people", "Colleagues", "#7E3FBF", "team"], ["team", "Team", "#7E3FBF", "team"], ["admin", "Admin", "#1F2330", "admin"], ["billing", "Billing", "#0B8A4C", "billing"], ["connections", "Connections", "#0F7C86", "plug"], ["roadmap", "Roadmap", "#7E3FBF", "road"], ["settings", "Settings", "#4A5060", "settings"]];
const LEADS = new Set(["team", "admin", "billing", "connections", "approve"]);
const ROOM = {timetable: "timetable", tools: "tools", library: "library", learners: "learners", markbook: "learners", results: "learners", flags: "learners", crafti: "assistant", handin: "handin"};
const roomOk = id => { const r = (S.me && S.me.rooms) || {}; return !ROOM[id] || r[ROOM[id]] !== false; };
const ITEMS = NAV.filter(x => Array.isArray(x));
const PARENT = {lesson: "library", board: "library", vt: "markbook", ttedit: "timetable"};
function side(){
  const m = S.me || {}, cur = route().screen, mk = canMark();
  const item = ([id, name, col, ic]) => `<a href="#${id}" ${id === (PARENT[cur] || cur) ? 'aria-current="page"' : ""}><span class="ic" style="background:${col}">${icon(ic, 16, "#fff")}</span>${name}${id === "today" && S.need ? `<span class="n" title="Things that need you">${S.need}</span>` : ""}${id === "flags" && S.flagN ? `<span class="n" title="New flags">${S.flagN}</span>` : ""}${id === "approve" && approve.count() ? `<span class="n" title="Waiting for sign-off">${approve.count()}</span>` : ""}</a>`;
  return `<a class="brand" href="#today"><svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><rect width="30" height="30" rx="9" fill="#D4461E"/><path d="M20 10.5h-6.5a4.5 4.5 0 0 0 0 9H20" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round"/><circle cx="21.5" cy="8.5" r="2.5" fill="#FFC94D"/></svg><span><b>crafticulum</b><small>${esc([m.collegeName, m.deptName].filter(Boolean).join(" · ") || "Your department")}</small></span></a>
  <label class="find">${icon("search", 15)}<span class="vh">Find a learner or group</span><input id="find" type="search" placeholder="Find a learner or group" autocomplete="off"></label>
  <nav class="nav" aria-label="Main">${NAV.filter(n => !Array.isArray(n) || ((n[0] !== "marking" || mk) && (!LEADS.has(n[0]) || isLead()) && roomOk(n[0]))).map(n => Array.isArray(n) ? item(n) : `<h2>${n}</h2>`).join("")}
    </nav>
  <div class="side-foot"><div class="me"><span class="av" style="background:${AV[0]}">${esc(ini(m.name || m.email))}</span><span><b>${esc(m.name || m.email || "")}</b>${esc(roleName(m))}</span></div>
    <a class="btn sm" href="../app.html" data-classic="stay">${icon("classic", 14)} Back to the classic app</a>
    <a class="btn sm ghost" href="../auth.php?a=logout&go=1">Sign out</a>
    <div class="made">Version ${VERSION} · Created by <a href="https://nlb.visualize.agency" target="_blank" rel="noopener">Next Level Labs</a></div></div>`;
}
const roleName = m => ({superadmin: "Super admin", owner: "Manager", hod: "Head of department"}[m.role] || (m.isLead ? "Subject leader" : "Teacher"));

export function route(){ const h = decodeURIComponent(location.hash.slice(1)), [path, q] = h.split("?"), parts = path.split("/"), p = new URLSearchParams(q || "");
  return {screen: SCREENS[parts[0]] ? parts[0] : "today", id: parts[1] || "", q: p}; }
export const go = (screen, id, q) => { const s = "#" + screen + (id ? "/" + encodeURIComponent(id) : "") + (q ? "?" + new URLSearchParams(q) : ""); if(location.hash === s) draw(); else location.hash = s; };

let drawing = 0, last = "";
export async function draw(keep){ const r = route(), mod = SCREENS[r.screen], n = ++drawing; try{ S.flagN = flags.flags().filter(f => f.stage === "new").length; }catch{} if(last && last !== r.screen && SCREENS[last].leave) SCREENS[last].leave(); last = r.screen;
  $("#side").innerHTML = side(); $("#top").innerHTML = `<button class="btn sm ghost" id="menuBtn" aria-label="Open the menu" aria-expanded="false">${icon("menu", 18)}</button><b>${esc((ITEMS.find(x => x[0] === r.screen) || [])[1] || "Crafticulum")}</b><a class="btn sm" href="../app.html" data-classic="stay">Classic</a>`;
  $("#side").classList.remove("on");
  try{ const html = await mod.render(r); if(n !== drawing) return; $("#main").innerHTML = html; if(mod.after) mod.after(r); }
  catch(e){ console.error(e); $("#main").innerHTML = `<div class="empty"><b>That screen didn't open</b>${esc(e.message || e)}<p><button class="btn" onclick="location.reload()">Try again</button></p></div>`; }
  document.title = ((ITEMS.find(x => x[0] === (PARENT[r.screen] || r.screen)) || [])[1] || "Crafticulum") + " · Crafticulum"; if(keep !== true) scrollTo(0, 0); }

document.addEventListener("click", e => {
  const t = e.target.closest("#menuBtn"); if(t){ const s = $("#side"), on = !s.classList.contains("on"); s.classList.toggle("on", on); t.setAttribute("aria-expanded", on); return; }
  const c = e.target.closest("[data-classic=stay]"); if(c){ try{ localStorage.setItem("cc_app", "classic"); }catch{} }
  if(!e.target.closest("#side") && !e.target.closest("#menuBtn")) $("#side")?.classList.remove("on");
});
/* find a learner or group from anywhere */
document.addEventListener("keydown", e => { if(e.key === "Enter" && e.target.id === "find"){ const q = e.target.value.trim(); if(q) go("learners", "", {q}); } if(e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.nodeName)){ e.preventDefault(); $("#find")?.focus(); } });
window.addEventListener("hashchange", draw);

/* refresh in the background so registers taken elsewhere show up */
let busy = false;
export async function refresh(){ if(busy) return; busy = true; try{ await loadAll(); const r = route(); if(!/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).nodeName || "") && SCREENS[r.screen].autoRefresh) draw(true); }catch{} busy = false; }
setInterval(() => { if(document.visibilityState === "visible") refresh(); }, 60000);

settings.applyLook();
(async function start(){
  try{ await loadMe(); }catch(e){ if(e.status === 401 || e.code === "sign_in"){ location.replace("../app.html#signin"); return; } }
  if(!S.me){ location.replace("../app.html#signin"); return; }
  try{ localStorage.setItem("cc_app", "next"); }catch{}
  try{ await loadAll(); }catch(e){ toast("Couldn't load everything. Some screens may be empty.", true); }
  draw();
})();
