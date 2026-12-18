/* Crafticulum, the new app: the shell (side menu, top bar on phones), signing in, and moving between screens. */
import {S, $, $$, esc, icon, ini, AV, loadMe, loadAll, auth, store, toast, isSuper, canMark, isLead, craftiSvg, classes, lessons} from "./core.js?v=330";
import {applyWords, say} from "./words.js?v=330";
import * as FLOW from "./flow.js?v=330";
import * as today from "./today.js?v=330";
import {frame as fullFrame} from "./full.js?v=330";
import * as touch from "./touch.js?v=330";
import * as registers from "./registers.js?v=330";
import * as flags from "./flags.js?v=330";
import * as settings from "./settings.js?v=330";
import * as approve from "./approve.js?v=330";
import * as engine from "./engine.js?v=330";
import * as help from "./help.js?v=330";

export const VERSION = "3.30";
// The shell and register stay available on a first visit. Other screens load on demand.
const SCREENS = {
  today, registers, settings, flags, approve,
  setup: () => import("./setup.js?v=330"),
  seating: () => import("./seating.js?v=330"),
  import: () => import("./importer.js?v=330"),
  meetings: () => import("./meetings.js?v=330"),
  planning: () => import("./planning.js?v=330"),
  timetable: () => import("./timetable.js?v=330"),
  learners: () => import("./learners.js?v=330"),
  marking: () => import("./marking.js?v=330"),
  week: () => import("./week.js?v=330"),
  build: () => import("./build.js?v=330"),
  lesson: () => import("./lesson.js?v=330"),
  board: () => import("./board.js?v=330"),
  library: () => import("./library.js?v=330"),
  tools: () => import("./tools.js?v=330"),
  markbook: () => import("./markbook.js?v=330"),
  results: () => import("./results.js?v=330"),
  reports: () => import("./reports.js?v=330"),
  team: () => import("./team.js?v=330"),
  admin: () => import("./admin.js?v=330"),
  billing: () => import("./billing.js?v=330"),
  connections: () => import("./connections.js?v=330"),
  vt: () => import("./vt.js?v=330"),
  subjects: () => import("./subjectsui.js?v=330"),
  ttedit: () => import("./ttedit.js?v=330"),
  crafti: () => import("./crafti.js?v=330"),
  handin: () => import("./handin.js?v=330"),
  roadmap: () => import("./roadmap.js?v=330"),
  people: () => import("./people.js?v=330"),
  manage: () => import("./manage.js?v=330")
};
async function openScreen(name){
  const entry = SCREENS[name];
  if(typeof entry !== "function") return entry;
  const mod = await entry();
  SCREENS[name] = mod;
  return mod;
}

/* the menu: a few things at the top, then sections that fold away (remembered on this device), then Roadmap and Settings at the foot */
const TOP = [["today", "Today", "#D4461E", "today"]];
/* 3.17: the menu follows a teacher's day: Teach, Classes, Mark. Then the department and the institution */
const GROUPS = [
  ["teach", "Teach", [["week", "This week", "#0F7C86", "week"], ["build", "Build a lesson", "#2FA39A", "lessons"], ["planning", "Planning", "#0F7C86", "planning"], ["library", "Library", "#B8860B", "library"], ["tools", "Tools", "#676E7E", "tools"], ["crafti", "Crafti", "#D4461E", "chat"]]],
  ["class", "Classes", [["registers", "Registers", "#0B8A4C", "register"], ["timetable", "Timetable", "#2F6FDB", "timetable"], ["learners", "Learners", "#7E3FBF", "learners"], ["flags", "Flags", "#C8102E", "flag"]]],
  ["mark", "Mark", [["marking", "Second Marker", "#C25E00", "marking"], ["markbook", "Markbook", "#B83280", "markbook"], ["results", "Results", "#2F6FDB", "results"], ["handin", "Hand-in links", "#B8860B", "inbox"], ["reports", "Reports", "#0F7C86", "report"]]],
  ["dept", "Department", [["approve", "Sign-off", "#0B8A4C", "check"], ["subjects", "Subjects", "#2F6FDB", "subjects"], ["people", "Colleagues", "#7E3FBF", "team"], ["meetings", "Meetings", "#2F6FDB", "week"], ["team", "Team", "#7E3FBF", "team"]]],
  ["inst", "Institution", [["manage", "Institution settings", "#4A5060", "settings"], ["billing", "Billing", "#0B8A4C", "billing"], ["connections", "Connections", "#0F7C86", "plug"]]]];
const FOOT = [["roadmap", "Roadmap", "#7E3FBF", "road"], ["admin", "Admin", "#1F2330", "admin"], ["settings", "Settings", "#4A5060", "settings"]];
const NAV = [...TOP, ...GROUPS.flatMap(g => g[2]), ...FOOT];
const LEADS = new Set(["team", "admin", "billing", "connections", "approve", "manage", "setup"]);
const ROOM = {timetable: "timetable", tools: "tools", library: "library", learners: "learners", markbook: "learners", results: "learners", flags: "learners", crafti: "assistant", handin: "handin"};
const roomOk = id => { const r = (S.me && S.me.rooms) || {}; return !ROOM[id] || r[ROOM[id]] !== false; };
const ITEMS = NAV;
const PARENT = {setup: "manage", seating: "learners", import: "library", lesson: "library", meetings: "people", board: "library", vt: "markbook", ttedit: "timetable"};
/* the department you're working in: for anyone in more than one, and for managers and super admins inside an institution */
function deptPick(){ const D = S.depts || []; if(D.length < 2) return ""; const cur = D.find(d => d.mine) || D[0];
  return `<div class="dpick"><label for="deptSel">Department</label><select id="deptSel" class="in" aria-label="The department you're working in">${D.map(d => `<option value="${esc(d.id)}" ${d.id === cur.id ? "selected" : ""}>${esc(d.name)}</option>`).join("")}</select></div>`; }
/* 2.62: the super admin working inside an institution sees where they are, with one button to step right back out */
/* 3.03: it is a bar across the top of every page now, not a note in the menu, so it can't be missed */
function saBar(){ const m = S.me || {}, on = m.role === "superadmin" && m.inside !== false && !!m.collegeName, body = document.querySelector(".body"); let el = $("#saTop"); document.body.classList.toggle("sa-in", on); if(!on){ if(el) el.remove(); return ""; }
  if(!el && body){ el = document.createElement("div"); el.id = "saTop"; el.className = "satop"; el.setAttribute("role", "status"); body.prepend(el); }
  const html = `<span class="satop-i" aria-hidden="true">${icon("admin", 16)}</span><span class="satop-t"><span class="satop-l">Super admin, working inside </span><span class="satop-s">Inside </span><b>${esc(m.collegeName)}</b></span><button type="button" class="btn sm" data-sa-leave aria-label="Exit institution">${icon("x", 14)} Exit<span class="satop-l">&nbsp;institution</span></button>`; if(el && el.dataset.h !== m.collegeName){ el.innerHTML = html; el.dataset.h = m.collegeName; } return ""; }
document.addEventListener("click", async e => { const b = e.target.closest("[data-sa-leave]"); if(!b) return; b.disabled = true; toast("Stepping out…"); try{ await auth("leave"); location.hash = "#admin/site?t=inst"; location.reload(); }catch{ b.disabled = false; toast("Couldn't step back out. Try again.", true); } });
document.addEventListener("change", async e => { if(e.target.id !== "deptSel") return; const v = e.target.value, D = S.depts || [], cur = D.find(d => d.mine); if(cur && cur.id === v) return;
  const d = D.find(x => x.id === v); toast(`Switching to ${d ? d.name : "that department"}…`); e.target.disabled = true;
  try{ await auth("dept", {id: v}); const r = route(); location.hash = ["lesson", "board", "vt", "approve"].includes(r.screen) ? "#today" : location.hash; location.reload(); }catch{ e.target.disabled = false; toast("Couldn't switch. Try again.", true); } });
const navOpen = () => { try{ return JSON.parse(localStorage.getItem("cc_nav_open") || "{}") || {}; }catch{ return {}; } };
document.addEventListener("toggle", e => { const d = e.target; if(!d.classList || !d.classList.contains("ngrp")) return; const o = navOpen(); o[d.dataset.ng] = d.open; try{ localStorage.setItem("cc_nav_open", JSON.stringify(o)); }catch{} }, true);
const badge = id => id === "today" ? (S.need || 0) : id === "flags" ? (S.flagN || 0) : id === "approve" ? approve.count() : 0;
/* 3.12: the side menu folds down to icons. Remembered on this device */
export const navMini = () => { try{ return localStorage.getItem("cc_navmini") === "1"; }catch{ return false; } };
function setNavMini(on){ try{ localStorage.setItem("cc_navmini", on ? "1" : "0"); }catch{} document.body.classList.toggle("nav-mini", on); const s = document.getElementById("side"); if(s) s.innerHTML = side(); }
document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("#sideTog"); if(!b) return; e.preventDefault(); setNavMini(!navMini()); });
document.addEventListener("keydown", e => { if(e.key === "[" && !/INPUT|TEXTAREA|SELECT/.test((e.target.tagName || "")) && !e.target.isContentEditable && !e.ctrlKey && !e.metaKey){ setNavMini(!navMini()); } });
if(typeof document !== "undefined" && navMini()) document.body.classList.add("nav-mini");
function side(){
  const m = S.me || {}, cur = route().screen, ok = available;
  const item = ([id, name, col, ic]) => `<a href="#${id}" title="${esc(name)}" ${id === (PARENT[cur] || cur) ? 'aria-current="page"' : ""}>${id === "crafti" ? `<span class="ic ic-cr">${craftiSvg(26)}</span>` : `<span class="ic" style="background:${col}">${icon(ic, 16, "#fff")}</span>`}<span class="nl">${name}</span>${id === "today" && S.need ? `<span class="n" title="Things that need you">${S.need}</span>` : ""}${id === "flags" && S.flagN ? `<span class="n" title="New flags">${S.flagN}</span>` : ""}${id === "approve" && approve.count() ? `<span class="n" title="Waiting for sign-off">${approve.count()}</span>` : ""}</a>`;
  return `<a class="brand" href="#today"><svg width="30" height="30" viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" rx="24" fill="#D4461E"/><g transform="translate(19 19) scale(.62)"><path d="M22 8 H64 V36 H36 V64 H92 V78 Q92 92 78 92 H22 Q8 92 8 78 V22 Q8 8 22 8 Z" fill="#fff"/><path d="M64 8 L92 36 H64 Z" fill="#FFC94D"/></g></svg><span><b class="wm">craft<span>iculum</span></b><small>${esc([m.collegeName, m.deptName].filter(Boolean).join(" · ") || "Your department")}</small></span></a>
  ${deptPick()}${saBar()}
  <button class="find" id="quickOpen" type="button" data-finder>${icon("search", 15)} Quick find <kbd>Ctrl K</kbd></button>
  <button class="newbtn" type="button" data-quick title="Quick actions (N)"><i>+</i><span class="nl">Quick actions</span><kbd class="nl">N</kbd></button>
  <nav class="nav" aria-label="Main">${TOP.filter(ok).map(item).join("")}
    ${GROUPS.map(([k, t, list]) => { const its = list.filter(ok); if(!its.length) return ""; const here = its.some(x => x[0] === (PARENT[cur] || cur)), open = here || navMini() || navOpen()[k] !== false, n = its.reduce((a, x) => a + badge(x[0]), 0);
      return `<details class="ngrp" data-ng="${k}" ${open ? "open" : ""}><summary><span>${t}</span>${!open && n ? `<span class="n">${n}</span>` : ""}<i class="chev" aria-hidden="true"></i></summary>${its.map(item).join("")}</details>`; }).join("")}
    <div class="nfoot">${FOOT.filter(ok).map(item).join("")}</div>
    </nav>
  <button class="side-tog" id="sideTog" type="button" aria-pressed="${navMini()}" title="${navMini() ? "Open the menu" : "Fold the menu away"} ( [ )">${navMini() ? "»" : "«"}<span class="nl">${navMini() ? "Open the menu" : "Fold the menu"}</span></button>
  <div class="side-foot"><a class="me" href="#people/me" title="My profile" aria-label="My profile: ${esc(m.name || m.email || "")}"><span class="av" style="background:${AV[0]}">${esc(ini(m.name || m.email))}</span><span><b>${esc(m.name || m.email || "")}</b>${esc(roleName(m))}</span></a>
    <a class="btn sm ghost so" href="../auth.php?a=logout&go=1" title="Sign out">Sign out</a> <div class="side-help"><button class="btn sm ghost" data-help="report">Report a problem</button><button class="btn sm ghost" data-help="keys">Shortcuts</button></div>
</div>`;
}
const roleName = m => ({superadmin: "Super admin", owner: "Manager", hod: "Head of department"}[m.role] || (m.isLead ? "Subject leader" : "Teacher"));

export function parseRoute(hash){
  const raw = hash.replace(/^#/, ""), split = raw.indexOf("?");
  const [name, value = ""] = (split === -1 ? raw : raw.slice(0,split)).split("/");
  let id = value;
  try{ id = decodeURIComponent(value); }catch{ /* Preserve malformed pasted IDs. */ }
  return {screen:Object.hasOwn(SCREENS,name) ? name : "today", id,
    q:new URLSearchParams(split === -1 ? "" : raw.slice(split+1))};
}
export const route = () => parseRoute(location.hash);
export const go = (screen, id, q) => { const s = "#" + screen + (id ? "/" + encodeURIComponent(id) : "") + (q ? "?" + new URLSearchParams(q) : ""); if(location.hash === s) draw(); else location.hash = s; };

let drawing = 0, last = "";
/* every page with more in the classic version gets a switch to it, so nothing from before is missing */
const FULL = {};
const fullBar = r => { const f = FULL[r.screen]; if(!f || (r.screen === "lesson" && !r.id) || r.q.get("edit")) return ""; const on = r.q.get("full") === "1", q = new URLSearchParams(r.q); if(on) q.delete("full"); else q.set("full", "1");
  const href = "#" + r.screen + (r.id ? "/" + encodeURIComponent(r.id) : "") + (q.toString() ? "?" + q : "");
  return `<div class="fullbar ${on ? "on" : ""}"><span>${on ? `<b>${esc(f[1])}</b> · everything the page had before` : `<b>${esc(f[1])}:</b> ${esc(f[2])}`}</span><a class="btn sm ${on ? "" : "dark"}" href="${href}">${on ? "Back to the new page" : "Open it"}</a></div>`; };
export async function draw(keep){ const r = route(), n = ++drawing; try{ S.flagN = flags.flags().filter(f => f.stage === "new").length; }catch{} if(last && last !== r.screen && SCREENS[last].leave) SCREENS[last].leave(); last = r.screen; if(!["lesson", "board"].includes(r.screen)) engine.stop();
  $("#side").innerHTML = side(); { const me = S.me || {}, nm = (ITEMS.find(x => x[0] === r.screen) || ITEMS.find(x => x[0] === PARENT[r.screen]) || [])[1] || "", inits = String(me.name || me.email || "?").replace(/[^\p{L}\s]/gu, " ").split(/\s+/).filter(Boolean).map(w => w[0]).slice(0, 2).join("").toUpperCase() || "?";
  $("#top").innerHTML = `<button class="top-menu" id="menuBtn" aria-label="Open the menu" aria-expanded="false">${icon("menu", 20)}</button><a class="top-brand" href="#today" aria-label="Crafticulum, go to Today"><svg width="32" height="32" viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" rx="24" fill="#D4461E"/><g transform="translate(19 19) scale(.62)"><path d="M22 8 H64 V36 H36 V64 H92 V78 Q92 92 78 92 H22 Q8 92 8 78 V22 Q8 8 22 8 Z" fill="#fff"/><path d="M64 8 L92 36 H64 Z" fill="#FFC94D"/></g></svg></a><span class="top-t"><small>craft<i>iculum</i></small><b>${esc(nm || "Crafticulum")}</b></span><a class="top-me" href="#settings" aria-label="Your settings" title="${esc(me.name || me.email || "")}">${esc(inits)}</a>`; }
  $("#side").classList.remove("on");
  let fab = $("#crFab"); const showFab = roomOk("crafti") && !["crafti", "board", "today"].includes(r.screen);
  if(showFab && !fab){ document.body.insertAdjacentHTML("beforeend", `<a href="#crafti" class="cr-fab" id="crFab" aria-label="Chat with Crafti" title="Chat with Crafti">${craftiSvg(58, true)}</a>`); } else if(!showFab && fab) fab.remove();
  try{
    if(typeof SCREENS[r.screen] === "function") $("#main").innerHTML = '<div class="empty" role="status">Opening page…</div>';
    const mod = await openScreen(r.screen);
    if(n !== drawing) return;
    if(r.q.get("full") === "1" && FULL[r.screen]){ const f = FULL[r.screen]; $("#main").innerHTML = fullBar(r) + fullFrame(f[0], r.screen === "lesson" ? r.id : "", f[1].toLowerCase()); }
    else { const html = await mod.render(r); if(n !== drawing) return; $("#main").innerHTML = fullBar(r) + html; if(mod.after) await mod.after(r); if(n !== drawing) return; }
    /* 3.27: the tab you're on is brought into view when the row of tabs is wider than a phone, and a link with ?j= goes to that setting */
    { const on = $("#main .mtabs a.on, #main .stabs a[aria-current=page]"), sc = on && on.parentElement; if(sc && sc.scrollWidth > sc.clientWidth + 2) sc.scrollLeft = on.offsetLeft - sc.offsetLeft - (sc.clientWidth - on.offsetWidth) / 2;
      const j = r.q && r.q.get && r.q.get("j"); if(j) helper("jump").then(m => m.arrive(j)).catch(() => {}); }
    { const hb = $("#hubs"); if(hb){ const h = FLOW.strip(r.screen, NAV, available); hb.innerHTML = h; hb.hidden = !h; hb.querySelector(".on")?.scrollIntoView({block: "nearest", inline: "center"}); } }
    const pf = $("#pfoot"); if(pf){ pf.hidden = r.screen === "board"; if(!pf.innerHTML) pf.innerHTML = `<span>© ${new Date().getFullYear()} Crafticulum. All rights reserved.</span><span class="pf-r"><a class="pf-nll" href="https://nlb.visualize.agency" target="_blank" rel="noopener"><span>Powered by</span><img src="../assets/nll-logo.svg?v=2" width="126" height="20" alt="Next Level Labs"></a><span class="pf-v">Version ${VERSION}</span></span>`; }
    try{ touch.tabbar(r.screen); if(keep !== true) touch.entered(touch.direction()); }catch{} }
  catch(e){ if(n !== drawing) return; console.error(e); $("#main").innerHTML = `<div class="empty"><b>That screen didn't open</b>${esc(e.message || e)}<p><button class="btn" onclick="location.reload()">Try again</button></p></div>`; }
  document.title = ((ITEMS.find(x => x[0] === (PARENT[r.screen] || r.screen)) || [])[1] || "Crafticulum") + " · Crafticulum"; try{ document.title = say(document.title); }catch{} if(keep !== true){ scrollTo(0, 0); if(!document.querySelector("dialog[open], .tsheet") && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.nodeName)) $("#main").focus({preventScroll:true}); } }

document.addEventListener("click", e => {
  const t = e.target.closest("#menuBtn"); if(t){ const s = $("#side"), on = !s.classList.contains("on"); s.classList.toggle("on", on); t.setAttribute("aria-expanded", on); return; }

  if(!e.target.closest("#side") && !e.target.closest("#menuBtn") && !e.target.closest("#tabMenu")) $("#side")?.classList.remove("on");
});
// Keep searches on this device. Only show destinations available in this workspace.
const available = ([id]) => (id !== "marking" || canMark()) && (id !== "admin" || isSuper())
  && (!LEADS.has(id) || isLead()) && roomOk(id);

/* helpers that aren't pages (the release check expects every plain import("./…") here to be a page with a render) */
const helper = name => import(`./${name}.js?v=330`);
export function findItems(query, pages, groups, library, settings = []){
  const normal = v => String(v ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
  const terms = normal(query).split(/\s+/).filter(Boolean);
  const found = [];
  function add(title, detail, href, extra = ""){
    let own = ""; try{ own = normal(say(title + " " + detail)); }catch{}   /* 3.29: found by the institution's own words too */
    const name = normal(title), text = name + " " + normal(detail + " " + extra) + " " + own;
    if(terms.every(w => text.includes(w))) found.push({title, detail, href, rank: name.startsWith(terms[0]) ? 0 : 1});
  }
  for(const [id, name] of pages) add(name, "Page", "#" + id);
  if(terms.length){
    for(const c of groups){
      const url = "#learners/" + encodeURIComponent(c.id);
      add(c.name, "Group", url);
      for(const l of c.learners) add(l.name, c.name, url + "?l=" + encodeURIComponent(l.id), l.ref);
    }
    for(const l of library) add(l.title, l.unit || "Lesson", "#lesson/" + encodeURIComponent(l.id), l.course);
    for(const [title, where, href, extra] of settings) add(title, where, href, extra);   /* 3.27: every setting, wherever it lives */
  }
  return found.sort((a,b) => a.rank - b.rank).slice(0, 12);
}

function finder(){
  if(!S.me || $("#finder")) return;
  const panel = document.createElement("dialog");
  panel.id = "finder";
  panel.setAttribute("aria-label", "Find in Crafticulum");
  panel.innerHTML = `<form method="dialog"><label for="quickFind">Find in Crafticulum</label>
    <button class="btn sm" aria-label="Close search">Esc</button></form>
    <input type="search" id="quickFind" class="in" autocomplete="off" placeholder="Search pages, settings, lessons, groups or learners" aria-label="Search pages, settings, lessons, groups or learners" autofocus>
    <div class="vh" role="status" id="findCount"></div><div id="findResults"></div>`;
  document.body.append(panel);
  const input = $("#quickFind"), box = $("#findResults");
  const pages = [...NAV, ["setup", "Set up your institution", "#0F7C86", "subjects"]].filter(available);
  const groups = roomOk("learners") ? classes() : [], library = roomOk("library") ? lessons() : [];
  let setIdx = []; helper("setfind").then(m => { setIdx = m.index({lead: isLead(), sup: isSuper()}); if(input.value.trim()) paint(); }).catch(() => {});
  function paint(){
    const list = findItems(input.value, pages, groups, library, setIdx);
    $("#findCount").textContent = list.length + " results";
    box.innerHTML = list.map(x => `<a href="${esc(x.href)}"><b>${esc(x.title)}</b><small>${esc(x.detail)}</small></a>`).join("")
      || '<p class="muted">No matches. Try a shorter name or student ID.</p>';
  }
  input.oninput = paint;
  panel.addEventListener("keydown", e => {
    const links = [...box.querySelectorAll("a")];
    if(e.key === "Enter" && e.target === input){ e.preventDefault(); links[0]?.click(); }
    if(e.key === "ArrowDown" || e.key === "ArrowUp"){
      e.preventDefault();
      const index = links.indexOf(e.target) + (e.key === "ArrowDown" ? 1 : -1);
      (links[index] || input).focus();
    }
  });
  panel.onclick = e => { if(e.target.closest("a")) panel.close(); };
  panel.onclose = () => panel.remove();
  panel.showModal();
  paint();
}
document.addEventListener("click", e => { if(e.target.closest("[data-finder]")) finder(); });
document.addEventListener("keydown", e => {
  if(e.defaultPrevented || e.isComposing || document.querySelector("dialog[open], .tsheet, .vd")) return;
  const typing = e.target.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(e.target.nodeName);
  if(((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") || (e.key === "/" && !typing)){
    e.preventDefault(); finder();
  }
});
window.addEventListener("hashchange", draw); touch.init(); help.init(VERSION, s => go(s));

/* refresh in the background so registers taken elsewhere show up */
let busy = false;
export async function refresh(){ if(busy) return; busy = true; try{ const complete = await loadAll(); if(!complete) return; const r = route(); if(!/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).nodeName || "") && SCREENS[r.screen].autoRefresh) draw(true); }catch{} busy = false; }
setInterval(() => { if(document.visibilityState === "visible") refresh(); }, 60000);

settings.applyLook();
/* install as an app: the browser offers it once, and Settings keeps the offer for a button */
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); window.ccInstall = e; });
(async function start(){
  try{ await loadMe(); }catch(e){ if(e.status === 401 || e.code === "sign_in"){ location.replace("../app.html#signin"); return; } }
  if(!S.me){ location.replace("../app.html#signin"); return; }
  try{ localStorage.removeItem("cc_app"); }catch{}
  applyWords();   /* 3.20: the institution's own words for learners and teachers */
  try{ if(!await loadAll()) toast("Some records are unavailable. Check your connection.", true); }catch(e){ toast("Couldn't load everything. Some screens may be empty.", true); }
  draw();
  /* 2.62: the server's hourly and daily jobs (notifications, tidying, the daily backup and its copy off the server). The old Settings panel used to set these off from the background; nothing loads that now, so the app asks itself, at most once an hour on each device */
  setTimeout(() => { try{ if(!S.me || S.me.demo || !navigator.onLine) return; const k = "cc_jobs_at", last = +localStorage.getItem(k) || 0; if(Date.now() - last < 36e5) return; localStorage.setItem(k, String(Date.now())); auth("tick").catch(() => {}); fetch("../backup.php?a=auto", {method: "POST", headers: {"Content-Type": "application/json"}, credentials: "same-origin", body: "{}"}).catch(() => {}); }catch{} }, 15000);
  store("deptsubjects").then(j => { S.depts = Array.isArray(j.depts) ? j.depts.map(d => ({id: d.id, name: d.name, mine: !!d.mine})) : []; if(S.depts.length > 1) $("#side").innerHTML = side(); }).catch(() => {});
})();
/* 2.42: keep the app on this device so it opens and takes registers with no signal */
if("serviceWorker" in navigator) addEventListener("load", () => { navigator.serviceWorker.register("../sw.js").catch(() => {}); });
