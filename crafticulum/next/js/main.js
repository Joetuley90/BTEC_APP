/* Crafticulum, the new app: the shell (side menu, top bar on phones), signing in, and moving between screens. */
import {S, $, $$, esc, icon, ini, AV, loadMe, loadAll, auth, toast, isSuper, canMark} from "./core.js";
import * as today from "./today.js";
import * as registers from "./registers.js";
import * as timetable from "./timetable.js";
import * as learners from "./learners.js";
import * as marking from "./marking.js";

export const VERSION = "2.08";
const SCREENS = {today, registers, timetable, learners, marking};
const NAV = [
  ["today", "Today", "#D4461E", "today"], ["timetable", "Timetable", "#2F6FDB", "timetable"], ["registers", "Registers", "#0B8A4C", "register"],
  ["learners", "Learners", "#7E3FBF", "learners"], ["marking", "Marking", "#C25E00", "marking"]];
const CLASSIC = [["Lessons", "#home", "#0F7C86", "lessons"], ["Planning", "#seq", "#676E7E", "planning"]];

function side(){
  const m = S.me || {}, cur = route().screen, mk = canMark();
  const item = ([id, name, col, ic]) => `<a href="#${id}" ${id === cur ? 'aria-current="page"' : ""}><span class="ic" style="background:${col}">${icon(ic, 16, "#fff")}</span>${name}${id === "today" && S.need ? `<span class="n" title="Things that need you">${S.need}</span>` : ""}</a>`;
  return `<a class="brand" href="#today"><svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><rect width="30" height="30" rx="9" fill="#D4461E"/><path d="M20 10.5h-6.5a4.5 4.5 0 0 0 0 9H20" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round"/><circle cx="21.5" cy="8.5" r="2.5" fill="#FFC94D"/></svg><span><b>crafticulum</b><small>${esc([m.collegeName, m.deptName].filter(Boolean).join(" · ") || "Your department")}</small></span></a>
  <label class="find">${icon("search", 15)}<span class="vh">Find a learner or group</span><input id="find" type="search" placeholder="Find a learner or group" autocomplete="off"></label>
  <nav class="nav" aria-label="Main">${NAV.filter(n => n[0] !== "marking" || mk).map(item).join("")}
    <h2>In the classic app for now</h2>${CLASSIC.map(([name, h, col, ic]) => `<a href="../app.html${h}" data-classic><span class="ic" style="background:${col}">${icon(ic, 16, "#fff")}</span>${name}</a>`).join("")}</nav>
  <div class="side-foot"><div class="me"><span class="av" style="background:${AV[0]}">${esc(ini(m.name || m.email))}</span><span><b>${esc(m.name || m.email || "")}</b>${esc(roleName(m))}</span></div>
    <a class="btn sm" href="../app.html" data-classic>${icon("classic", 14)} Back to the classic app</a>
    <a class="btn sm ghost" href="../auth.php?a=logout&go=1">Sign out</a>
    <div class="made">Version ${VERSION} · Created by <a href="https://nlb.visualize.agency" target="_blank" rel="noopener">Next Level Labs</a></div></div>`;
}
const roleName = m => ({superadmin: "Super admin", owner: "Manager", hod: "Head of department"}[m.role] || (m.isLead ? "Subject leader" : "Teacher"));

export function route(){ const h = decodeURIComponent(location.hash.slice(1)), [path, q] = h.split("?"), parts = path.split("/"), p = new URLSearchParams(q || "");
  return {screen: SCREENS[parts[0]] ? parts[0] : "today", id: parts[1] || "", q: p}; }
export const go = (screen, id, q) => { const s = "#" + screen + (id ? "/" + encodeURIComponent(id) : "") + (q ? "?" + new URLSearchParams(q) : ""); if(location.hash === s) draw(); else location.hash = s; };

let drawing = 0;
export async function draw(){ const r = route(), mod = SCREENS[r.screen], n = ++drawing;
  $("#side").innerHTML = side(); $("#top").innerHTML = `<button class="btn sm ghost" id="menuBtn" aria-label="Open the menu" aria-expanded="false">${icon("menu", 18)}</button><b>${esc((NAV.find(x => x[0] === r.screen) || [])[1] || "Crafticulum")}</b><a class="btn sm" href="../app.html" data-classic>Classic</a>`;
  $("#side").classList.remove("on");
  try{ const html = await mod.render(r); if(n !== drawing) return; $("#main").innerHTML = html; if(mod.after) mod.after(r); }
  catch(e){ console.error(e); $("#main").innerHTML = `<div class="empty"><b>That screen didn't open</b>${esc(e.message || e)}<p><button class="btn" onclick="location.reload()">Try again</button></p></div>`; }
  document.title = ((NAV.find(x => x[0] === r.screen) || [])[1] || "Crafticulum") + " · Crafticulum"; }

document.addEventListener("click", e => {
  const t = e.target.closest("#menuBtn"); if(t){ const s = $("#side"), on = !s.classList.contains("on"); s.classList.toggle("on", on); t.setAttribute("aria-expanded", on); return; }
  const c = e.target.closest("[data-classic]"); if(c){ try{ localStorage.setItem("cc_app", "classic"); }catch{} }
  if(!e.target.closest("#side") && !e.target.closest("#menuBtn")) $("#side")?.classList.remove("on");
});
/* find a learner or group from anywhere */
document.addEventListener("keydown", e => { if(e.key === "Enter" && e.target.id === "find"){ const q = e.target.value.trim(); if(q) go("learners", "", {q}); } if(e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.nodeName)){ e.preventDefault(); $("#find")?.focus(); } });
window.addEventListener("hashchange", draw);

/* refresh in the background so registers taken elsewhere show up */
let busy = false;
export async function refresh(){ if(busy) return; busy = true; try{ await loadAll(); const r = route(); if(!/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).nodeName || "") && SCREENS[r.screen].autoRefresh) draw(); }catch{} busy = false; }
setInterval(() => { if(document.visibilityState === "visible") refresh(); }, 60000);

(async function start(){
  try{ await loadMe(); }catch(e){ if(e.status === 401 || e.code === "sign_in"){ location.replace("../app.html#signin"); return; } }
  if(!S.me){ location.replace("../app.html#signin"); return; }
  try{ localStorage.setItem("cc_app", "next"); }catch{}
  try{ await loadAll(); }catch(e){ toast("Couldn't load everything. Some screens may be empty.", true); }
  draw();
})();
