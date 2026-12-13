/* Crafticulum, the new app: the shell (side menu, top bar on phones), signing in, and moving between screens. */
import {S, $, $$, esc, icon, ini, AV, loadMe, loadAll, auth, store, toast, isSuper, canMark, isLead, craftiSvg} from "./core.js?v=263";
import * as today from "./today.js?v=263";
import * as planning from "./planning.js?v=263";
import {frame as fullFrame} from "./full.js?v=263";
import * as touch from "./touch.js?v=263";
import * as registers from "./registers.js?v=263";
import * as timetable from "./timetable.js?v=263";
import * as learners from "./learners.js?v=263";
import * as marking from "./marking.js?v=263";
import * as week from "./week.js?v=263";
import * as build from "./build.js?v=263";
import * as lesson from "./lesson.js?v=263";
import * as board from "./board.js?v=263";
import * as library from "./library.js?v=263";
import * as tools from "./tools.js?v=263";
import * as markbook from "./markbook.js?v=263";
import * as results from "./results.js?v=263";
import * as flags from "./flags.js?v=263";
import * as reports from "./reports.js?v=263";
import * as settings from "./settings.js?v=263";
import * as team from "./team.js?v=263";
import * as admin from "./admin.js?v=263";
import * as billing from "./billing.js?v=263";
import * as connections from "./connections.js?v=263";
import * as vt from "./vt.js?v=263";
import * as subjectsui from "./subjectsui.js?v=263";
import * as ttedit from "./ttedit.js?v=263";
import * as crafti from "./crafti.js?v=263";
import * as handin from "./handin.js?v=263";
import * as approve from "./approve.js?v=263";
import * as roadmap from "./roadmap.js?v=263";
import * as people from "./people.js?v=263";
import * as engine from "./engine.js?v=263";
import * as manage from "./manage.js?v=263";
import * as meetings from "./meetings.js?v=263";
import * as importer from "./importer.js?v=263";
import * as seating from "./seating.js?v=263";
import * as help from "./help.js?v=263";

export const VERSION = "2.63";
const SCREENS = {seating, import: importer, meetings, planning, today, registers, timetable, learners, marking, week, build, lesson, board, library, tools, markbook, results, flags, reports, settings, team, admin, billing, connections, vt, subjects: subjectsui, ttedit, crafti, handin, approve, roadmap, people, manage};
/* the menu: a few things at the top, then sections that fold away (remembered on this device), then Roadmap and Settings at the foot */
const TOP = [["today", "Today", "#D4461E", "today"], ["week", "This week", "#0F7C86", "week"], ["timetable", "Timetable", "#2F6FDB", "timetable"], ["registers", "Registers", "#0B8A4C", "register"]];
const GROUPS = [
  ["teach", "Teaching", [["build", "Build a lesson", "#2FA39A", "lessons"], ["planning", "Planning", "#0F7C86", "planning"], ["crafti", "Crafti", "#D4461E", "chat"], ["library", "Library", "#B8860B", "library"], ["tools", "Tools", "#676E7E", "tools"], ["handin", "Hand-in links", "#B8860B", "inbox"]]],
  ["track", "Tracking", [["learners", "Learners", "#7E3FBF", "learners"], ["markbook", "Markbook", "#B83280", "markbook"], ["results", "Results", "#2F6FDB", "results"], ["marking", "Second Marker", "#C25E00", "marking"], ["flags", "Flags", "#C8102E", "flag"], ["reports", "Reports", "#0F7C86", "report"]]],
  ["dept", "Department", [["approve", "Sign-off", "#0B8A4C", "check"], ["subjects", "Subjects", "#2F6FDB", "subjects"], ["people", "Colleagues", "#7E3FBF", "team"], ["meetings", "Meetings", "#2F6FDB", "week"], ["team", "Team", "#7E3FBF", "team"]]],
  ["inst", "Institution", [["manage", "Institution settings", "#4A5060", "settings"], ["billing", "Billing", "#0B8A4C", "billing"], ["connections", "Connections", "#0F7C86", "plug"]]]];
const FOOT = [["roadmap", "Roadmap", "#7E3FBF", "road"], ["admin", "Admin", "#1F2330", "admin"], ["settings", "Settings", "#4A5060", "settings"]];
const NAV = [...TOP, ...GROUPS.flatMap(g => g[2]), ...FOOT];
const LEADS = new Set(["team", "admin", "billing", "connections", "approve", "manage"]);
const ROOM = {timetable: "timetable", tools: "tools", library: "library", learners: "learners", markbook: "learners", results: "learners", flags: "learners", crafti: "assistant", handin: "handin"};
const roomOk = id => { const r = (S.me && S.me.rooms) || {}; return !ROOM[id] || r[ROOM[id]] !== false; };
const ITEMS = NAV;
const PARENT = {seating: "learners", import: "library", lesson: "library", meetings: "people", board: "library", vt: "markbook", ttedit: "timetable"};
/* the department you're working in: for anyone in more than one, and for managers and super admins inside an institution */
function deptPick(){ const D = S.depts || []; if(D.length < 2) return ""; const cur = D.find(d => d.mine) || D[0];
  return `<div class="dpick"><label for="deptSel">Department</label><select id="deptSel" class="in" aria-label="The department you're working in">${D.map(d => `<option value="${esc(d.id)}" ${d.id === cur.id ? "selected" : ""}>${esc(d.name)}</option>`).join("")}</select></div>`; }
/* 2.62: the super admin working inside an institution sees where they are, with one button to step right back out */
function saBar(){ const m = S.me || {}; if(m.role !== "superadmin" || m.inside === false || !m.collegeName) return ""; return `<div class="sabar"><span>Working inside <b>${esc(m.collegeName)}</b></span><button type="button" class="btn sm" data-sa-leave>Exit institution</button></div>`; }
document.addEventListener("click", async e => { const b = e.target.closest("[data-sa-leave]"); if(!b) return; b.disabled = true; toast("Stepping out…"); try{ await auth("leave"); location.hash = "#admin/site?t=inst"; location.reload(); }catch{ b.disabled = false; toast("Couldn't step back out. Try again.", true); } });
document.addEventListener("change", async e => { if(e.target.id !== "deptSel") return; const v = e.target.value, D = S.depts || [], cur = D.find(d => d.mine); if(cur && cur.id === v) return;
  const d = D.find(x => x.id === v); toast(`Switching to ${d ? d.name : "that department"}…`); e.target.disabled = true;
  try{ await auth("dept", {id: v}); const r = route(); location.hash = ["lesson", "board", "vt", "approve"].includes(r.screen) ? "#today" : location.hash; location.reload(); }catch{ e.target.disabled = false; toast("Couldn't switch. Try again.", true); } });
const navOpen = () => { try{ return JSON.parse(localStorage.getItem("cc_nav_open") || "{}") || {}; }catch{ return {}; } };
document.addEventListener("toggle", e => { const d = e.target; if(!d.classList || !d.classList.contains("ngrp")) return; const o = navOpen(); o[d.dataset.ng] = d.open; try{ localStorage.setItem("cc_nav_open", JSON.stringify(o)); }catch{} }, true);
const badge = id => id === "today" ? (S.need || 0) : id === "flags" ? (S.flagN || 0) : id === "approve" ? approve.count() : 0;
function side(){
  const m = S.me || {}, cur = route().screen, mk = canMark(), ok = n => (n[0] !== "marking" || mk) && (n[0] !== "admin" || isSuper()) && (!LEADS.has(n[0]) || isLead()) && roomOk(n[0]);
  const item = ([id, name, col, ic]) => `<a href="#${id}" ${id === (PARENT[cur] || cur) ? 'aria-current="page"' : ""}>${id === "crafti" ? `<span class="ic ic-cr">${craftiSvg(26)}</span>` : `<span class="ic" style="background:${col}">${icon(ic, 16, "#fff")}</span>`}${name}${id === "today" && S.need ? `<span class="n" title="Things that need you">${S.need}</span>` : ""}${id === "flags" && S.flagN ? `<span class="n" title="New flags">${S.flagN}</span>` : ""}${id === "approve" && approve.count() ? `<span class="n" title="Waiting for sign-off">${approve.count()}</span>` : ""}</a>`;
  return `<a class="brand" href="#today"><svg width="30" height="30" viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" rx="24" fill="#D4461E"/><g transform="translate(19 19) scale(.62)"><path d="M22 8 H64 V36 H36 V64 H92 V78 Q92 92 78 92 H22 Q8 92 8 78 V22 Q8 8 22 8 Z" fill="#fff"/><path d="M64 8 L92 36 H64 Z" fill="#FFC94D"/></g></svg><span><b class="wm">craft<span>iculum</span></b><small>${esc([m.collegeName, m.deptName].filter(Boolean).join(" · ") || "Your department")}</small></span></a>
  ${deptPick()}${saBar()}
  <label class="find">${icon("search", 15)}<span class="vh">Find a learner or group</span><input id="find" type="search" placeholder="Search learners" aria-label="Find a learner or group" autocomplete="off"></label>
  <nav class="nav" aria-label="Main">${TOP.filter(ok).map(item).join("")}
    ${GROUPS.map(([k, t, list]) => { const its = list.filter(ok); if(!its.length) return ""; const here = its.some(x => x[0] === (PARENT[cur] || cur)), open = here || navOpen()[k] !== false, n = its.reduce((a, x) => a + badge(x[0]), 0);
      return `<details class="ngrp" data-ng="${k}" ${open ? "open" : ""}><summary><span>${t}</span>${!open && n ? `<span class="n">${n}</span>` : ""}<i class="chev" aria-hidden="true"></i></summary>${its.map(item).join("")}</details>`; }).join("")}
    <div class="nfoot">${FOOT.filter(ok).map(item).join("")}</div>
    </nav>
  <div class="side-foot"><a class="me" href="#people/me" title="My profile" aria-label="My profile: ${esc(m.name || m.email || "")}"><span class="av" style="background:${AV[0]}">${esc(ini(m.name || m.email))}</span><span><b>${esc(m.name || m.email || "")}</b>${esc(roleName(m))}</span></a>
    <a class="btn sm ghost" href="../auth.php?a=logout&go=1">Sign out</a> <div class="side-help"><button class="btn sm ghost" data-help="report">Report a problem</button><button class="btn sm ghost" data-help="keys">Shortcuts</button></div>
</div>`;
}
const roleName = m => ({superadmin: "Super admin", owner: "Manager", hod: "Head of department"}[m.role] || (m.isLead ? "Subject leader" : "Teacher"));

export function route(){ const h = decodeURIComponent(location.hash.slice(1)), [path, q] = h.split("?"), parts = path.split("/"), p = new URLSearchParams(q || "");
  return {screen: SCREENS[parts[0]] ? parts[0] : "today", id: parts[1] || "", q: p}; }
export const go = (screen, id, q) => { const s = "#" + screen + (id ? "/" + encodeURIComponent(id) : "") + (q ? "?" + new URLSearchParams(q) : ""); if(location.hash === s) draw(); else location.hash = s; };

let drawing = 0, last = "";
/* every page with more in the classic version gets a switch to it, so nothing from before is missing */
const FULL = {};
const fullBar = r => { const f = FULL[r.screen]; if(!f || (r.screen === "lesson" && !r.id) || r.q.get("edit")) return ""; const on = r.q.get("full") === "1", q = new URLSearchParams(r.q); if(on) q.delete("full"); else q.set("full", "1");
  const href = "#" + r.screen + (r.id ? "/" + encodeURIComponent(r.id) : "") + (q.toString() ? "?" + q : "");
  return `<div class="fullbar ${on ? "on" : ""}"><span>${on ? `<b>${esc(f[1])}</b> · everything the page had before` : `<b>${esc(f[1])}:</b> ${esc(f[2])}`}</span><a class="btn sm ${on ? "" : "dark"}" href="${href}">${on ? "Back to the new page" : "Open it"}</a></div>`; };
export async function draw(keep){ const r = route(), mod = SCREENS[r.screen], n = ++drawing; try{ S.flagN = flags.flags().filter(f => f.stage === "new").length; }catch{} if(last && last !== r.screen && SCREENS[last].leave) SCREENS[last].leave(); last = r.screen; if(!["lesson", "board"].includes(r.screen)) engine.stop();
  $("#side").innerHTML = side(); { const me = S.me || {}, nm = (ITEMS.find(x => x[0] === r.screen) || ITEMS.find(x => x[0] === PARENT[r.screen]) || [])[1] || "", inits = String(me.name || me.email || "?").replace(/[^\p{L}\s]/gu, " ").split(/\s+/).filter(Boolean).map(w => w[0]).slice(0, 2).join("").toUpperCase() || "?";
  $("#top").innerHTML = `<button class="top-menu" id="menuBtn" aria-label="Open the menu" aria-expanded="false">${icon("menu", 20)}</button><a class="top-brand" href="#today" aria-label="Crafticulum, go to Today"><svg width="32" height="32" viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" rx="24" fill="#D4461E"/><g transform="translate(19 19) scale(.62)"><path d="M22 8 H64 V36 H36 V64 H92 V78 Q92 92 78 92 H22 Q8 92 8 78 V22 Q8 8 22 8 Z" fill="#fff"/><path d="M64 8 L92 36 H64 Z" fill="#FFC94D"/></g></svg></a><span class="top-t"><small>craft<i>iculum</i></small><b>${esc(nm || "Crafticulum")}</b></span><a class="top-me" href="#settings" aria-label="Your settings" title="${esc(me.name || me.email || "")}">${esc(inits)}</a>`; }
  $("#side").classList.remove("on");
  let fab = $("#crFab"); const showFab = roomOk("crafti") && !["crafti", "board", "today"].includes(r.screen);
  if(showFab && !fab){ document.body.insertAdjacentHTML("beforeend", `<a href="#crafti" class="cr-fab" id="crFab" aria-label="Chat with Crafti" title="Chat with Crafti">${craftiSvg(58, true)}</a>`); } else if(!showFab && fab) fab.remove();
  try{ if(r.q.get("full") === "1" && FULL[r.screen]){ const f = FULL[r.screen]; $("#main").innerHTML = fullBar(r) + fullFrame(f[0], r.screen === "lesson" ? r.id : "", f[1].toLowerCase()); }
    else { const html = await mod.render(r); if(n !== drawing) return; $("#main").innerHTML = fullBar(r) + html; if(mod.after) mod.after(r); }
    const pf = $("#pfoot"); if(pf){ pf.hidden = r.screen === "board"; if(!pf.innerHTML) pf.innerHTML = `<span>© ${new Date().getFullYear()} Crafticulum. All rights reserved.</span><span class="pf-r"><a class="pf-nll" href="https://nlb.visualize.agency" target="_blank" rel="noopener"><span>Powered by</span><img src="../assets/nll-logo.svg?v=2" width="126" height="20" alt="Next Level Labs"></a><span class="pf-v">Version ${VERSION}</span></span>`; }
    try{ touch.tabbar(r.screen); if(keep !== true) touch.entered(touch.direction()); }catch{} }
  catch(e){ console.error(e); $("#main").innerHTML = `<div class="empty"><b>That screen didn't open</b>${esc(e.message || e)}<p><button class="btn" onclick="location.reload()">Try again</button></p></div>`; }
  document.title = ((ITEMS.find(x => x[0] === (PARENT[r.screen] || r.screen)) || [])[1] || "Crafticulum") + " · Crafticulum"; if(keep !== true) scrollTo(0, 0); }

document.addEventListener("click", e => {
  const t = e.target.closest("#menuBtn"); if(t){ const s = $("#side"), on = !s.classList.contains("on"); s.classList.toggle("on", on); t.setAttribute("aria-expanded", on); return; }

  if(!e.target.closest("#side") && !e.target.closest("#menuBtn") && !e.target.closest("#tabMenu")) $("#side")?.classList.remove("on");
});
/* find a learner or group from anywhere */
document.addEventListener("keydown", e => { if(e.key === "Enter" && e.target.id === "find"){ const q = e.target.value.trim(); if(q) go("learners", "", {q}); } if(e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.nodeName)){ e.preventDefault(); $("#find")?.focus(); } });
window.addEventListener("hashchange", draw); touch.init(); help.init(VERSION, s => go(s));

/* refresh in the background so registers taken elsewhere show up */
let busy = false;
export async function refresh(){ if(busy) return; busy = true; try{ await loadAll(); const r = route(); if(!/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).nodeName || "") && SCREENS[r.screen].autoRefresh) draw(true); }catch{} busy = false; }
setInterval(() => { if(document.visibilityState === "visible") refresh(); }, 60000);

settings.applyLook();
/* install as an app: the browser offers it once, and Settings keeps the offer for a button */
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); window.ccInstall = e; });
(async function start(){
  try{ await loadMe(); }catch(e){ if(e.status === 401 || e.code === "sign_in"){ location.replace("../app.html#signin"); return; } }
  if(!S.me){ location.replace("../app.html#signin"); return; }
  try{ localStorage.removeItem("cc_app"); }catch{}
  try{ await loadAll(); }catch(e){ toast("Couldn't load everything. Some screens may be empty.", true); }
  draw();
  /* 2.62: the server's hourly and daily jobs (notifications, tidying, the daily backup and its copy off the server). The old Settings panel used to set these off from the background; nothing loads that now, so the app asks itself, at most once an hour on each device */
  setTimeout(() => { try{ if(!S.me || S.me.demo || !navigator.onLine) return; const k = "cc_jobs_at", last = +localStorage.getItem(k) || 0; if(Date.now() - last < 36e5) return; localStorage.setItem(k, String(Date.now())); auth("tick").catch(() => {}); fetch("../backup.php?a=auto", {method: "POST", headers: {"Content-Type": "application/json"}, credentials: "same-origin", body: "{}"}).catch(() => {}); }catch{} }, 15000);
  store("deptsubjects").then(j => { S.depts = Array.isArray(j.depts) ? j.depts.map(d => ({id: d.id, name: d.name, mine: !!d.mine})) : []; if(S.depts.length > 1) $("#side").innerHTML = side(); }).catch(() => {});
})();
/* 2.42: keep the app on this device so it opens and takes registers with no signal */
if("serviceWorker" in navigator) addEventListener("load", () => { navigator.serviceWorker.register("../sw.js").catch(() => {}); });
