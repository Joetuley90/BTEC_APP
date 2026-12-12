/* Institution settings. Second Marker is built here; the other tabs show parts of the old Settings in the app's look.
   Those come from one panel (app.html?tool=settings) that loads once, in the background, and stays loaded: switching tabs
   only changes which parts it shows, so it's instant after the first time. */
import {S, $, esc, icon, isLead, isSuper, auth, toast, canMark, loadMe} from "./core.js?v=260";
import {go} from "./main.js?v=260";
import * as adminMod from "./admin.js?v=260";
import {markerHtml, markerEvent} from "./admin.js?v=260";

const TABS = [
  ["general", "Profile and departments", "Your institution's name, logo and colour, its departments, and who can use each part of Crafticulum.", null, "lead"],
  ["marker", "Second Marker", "How Second Marker checks work in your department.", null, "lead"],
  ["docs", "Documents", "Your institution's lesson plan form and PowerPoint template, used by every download.", ["stTpl"], "lead"],
  ["inst", "Joining and rules", "Requests to join, anonymous learners, house rules for Crafticulum AI, assignment dates and your institution's data.", ["stInstLink", "stAnon", "stHouse", "stAsg", "stInstData", "stRefer"], "lead"],
  ["integrations", "Integrations", "Discord, Teams and other tools that hear about what happens here.", ["stIntegr", "stDiscord"], "lead"],
  ["usage", "Usage", "What Crafticulum AI has been asked and roughly what it costs, and who did what.", ["stUsage", "stLog"], "lead"],
  ["data", "Data", "Backups, automatic backups and how long students' details are kept.", ["stData", "stAuto", "stPriv"], "lead"],
  ["site", "Institutions and the whole site", "Every institution, every account, messages, errors, status page, uptime, invoices and the institution directory.", ["stOverview", "stColleges", "stAllUsers", "stMerge", "stInbox", "stErrors", "stStatus", "stMonitor", "stInvoices", "stPayInv", "stInst"], "super"]];
/* 2.52: the whole-site tab is the super admin's, so it lives in Admin (#admin/site), not here */
const SITE = TABS[TABS.length - 1];
export const siteHtml = () => `<div class="mload" id="mLoad"><span class="spin"></span> Loading…</div><div id="mSlot" style="height:${ready ? Math.max(H, 120) : 60}px"></div><div class="empty" id="mEmpty" hidden><b>Nothing here for your account</b>This is for the super admin.</div>`;
export const siteShow = () => show(SITE);
const tabsFor = () => TABS.filter(t => t[4] !== "super" && isLead());
const ALL = () => TABS.filter(t => t[4] === "super" ? isSuper() : isLead()).flatMap(t => t[3] || []);

/* the panel: one iframe on the page itself, laid over the slot in the page, and moved out of sight when you're elsewhere */
let F = null, ready = false, H = 0, cur = null, shown = null, present = null;
function frame(){ if(F) return F; F = document.createElement("iframe"); F.className = "mframe"; F.title = "Institution settings"; F.tabIndex = -1;
  F.src = "../app.html?tool=settings&secs=" + encodeURIComponent(ALL().join(",")) + "&show="; document.body.appendChild(F); hide(); return F; }
export function preload(){ if(isLead()) frame(); }
function hide(){ if(!F) return; F.style.cssText = "position:absolute;left:-10000px;top:0;width:900px;height:200px;visibility:hidden"; F.setAttribute("aria-hidden", "true"); }
function place(){ const slot = $("#mSlot"); if(!F || !slot || !cur || !cur[3]) return hide(); const r = slot.getBoundingClientRect();
  F.style.cssText = `position:absolute;left:${r.left + scrollX}px;top:${r.top + scrollY}px;width:${r.width}px;height:${Math.max(H, 120)}px;border:0;z-index:5;background:transparent;visibility:${ready && present && present.length ? "visible" : "hidden"}`; F.removeAttribute("aria-hidden"); }
function show(t){ cur = t; present = null; frame(); if(!t[3]){ hide(); return; } if(ready){ shown = t[3]; F.contentWindow.postMessage({ccPanelShow: t[3]}, location.origin); } place(); }
window.addEventListener("message", e => { if(e.origin !== location.origin || !e.data || !e.data.ccPanel || !F || e.source !== F.contentWindow) return; const d = e.data;
  if(d.ccPanel === "secs"){ if(!ready){ ready = true; if(cur && cur[3]){ shown = cur[3]; F.contentWindow.postMessage({ccPanelShow: cur[3]}, location.origin); } return; }
    if(!cur || !cur[3] || String(d.showing) !== String(cur[3])) return; present = d.present; const l = $("#mLoad"), m = $("#mEmpty"); if(l) l.hidden = true; if(m) m.hidden = present.length > 0; place(); }
  else if(d.ccPanel === "h"){ H = d.h; const slot = $("#mSlot"); if(slot && cur && cur[3]) slot.style.height = Math.max(H, 120) + "px"; place(); }
  else if(d.ccPanel === "switched"){ location.hash = "#today"; location.reload(); }
  else if(d.ccPanel === "go"){ const map = {home: "today", week: "week", lesson: "library", seq: "week", results: "results", marker: "marking", tools: "tools", assistant: "crafti", library: "library", learners: "learners", roadmap: "roadmap", team: "team", timetable: "timetable", markbook: "markbook", register: "registers"}; go(map[d.view] || "today"); }
  else if(d.ccPanel === "fail"){ const l = $("#mLoad"); if(l){ l.classList.add("bad"); l.textContent = "This couldn't be opened. Reload and try again."; } } });
window.addEventListener("resize", () => { if(location.hash.startsWith("#manage") || location.hash.startsWith("#admin")) place(); });

/* Second Marker for the whole institution: on unless the institution's manager (or the super admin) switches it off */
let RM = null, rmBusy = false;
function instMarker(){ const role = (S.me || {}).role; if(!["owner", "superadmin"].includes(role)) return "";
  if(!RM && !rmBusy){ rmBusy = true; auth("roomsget").then(j => { RM = j; }).catch(() => { RM = {failed: true}; }).finally(() => { rmBusy = false; if(location.hash.startsWith("#manage") && (location.hash === "#manage" || location.hash.startsWith("#manage/marker"))) go("manage", "marker"); }); }
  if(!RM || RM.failed || !RM.college) return "";
  const on = !(RM.collegeOff || []).includes("marker"), siteOff = (RM.siteOff || []).includes("marker");
  return `<div class="sec"><span style="background:#1F2330"></span><h2>For the whole institution</h2><p>${esc(RM.collegeName || "Your institution")}</p></div><div class="card card-b" style="margin-bottom:18px">
    <div class="srow" style="padding-top:0"><div><b>Second Marker in this institution</b><small>${siteOff ? "It's switched off for the whole site." : on ? "Every department has it, unless a department switches it off below." : "Off for every department. Nobody in the institution sees it."}</small></div><label class="switch" style="border:0;padding:0"><span class="vh">Second Marker in this institution</span><input type="checkbox" id="instMk" ${on ? "checked" : ""} ${siteOff ? "disabled" : ""}><i></i></label></div></div>`; }
function mkStatus(){ const m = (S.conf && S.conf.marker) || {}; const can = canMark();
  return `<div class="callout" style="margin-bottom:16px;background:${can ? "#DDF1E6" : "#FFF3C8"}"><span>${can ? "✓" : "!"}</span><div>${can ? "Second Marker is in your menu, under Tracking." + ((S.me || {}).role === "superadmin" && RM && (RM.collegeOff || []).includes("marker") ? " You still see it as super admin, but nobody in the institution does." : "") : !m.on ? "Second Marker is switched off for this department. Switch it on below." : m.who !== "all" && !isLead() ? "Only heads of department and subject leaders can use it here." : "It's switched off for your institution, or for your role. Check the switch above, or Parts of Crafticulum in Admin."}</div></div>`; }
export function render(r){ if(r.id === "people"){ setTimeout(() => go("team")); return `<div class="empty"><span class="spin"></span> Loading…</div>`; } if(r.id === "site" && isSuper()){ setTimeout(() => go("admin", "site")); return `<div class="empty"><span class="spin"></span> Loading…</div>`; } const ts = tabsFor(); if(!ts.length) return `<div class="empty"><b>Institution settings are for heads of department and managers</b></div>`;
  const t = ts.find(x => x[0] === r.id) || ts[0];
  return `<div class="cover" style="background:#E7E8EE"><div class="pgicon" style="background:#4A5060">${icon("settings", 28, "#fff")}</div></div>
  <div class="ph"><div><h1>Institution settings</h1><div class="props"><span class="prop"><i style="background:#4A5060"></i>${esc(t[1])}</span><span class="prop">${esc(t[2])}</span></div></div></div>
  <div class="mtabs" role="tablist">${ts.map(x => `<a href="#manage/${x[0]}" role="tab" aria-selected="${x === t}" class="${x === t ? "on" : ""}">${esc(x[1])}</a>`).join("")}</div>
  ${t[0] === "general" ? adminMod.render(r, true) : t[3] ? `<div class="mload" id="mLoad"><span class="spin"></span> Loading…</div><div id="mSlot" style="height:${ready ? Math.max(H, 120) : 60}px"></div><div class="empty" id="mEmpty" hidden><b>Nothing here for your account</b>These settings are for the institution's manager or the super admin.</div>` : instMarker() + mkStatus() + markerHtml()}`; }
export function after(r){ if(r.id === "people" || (r.id === "site" && isSuper())) return; const ts = tabsFor(), t = ts.find(x => x[0] === r.id) || ts[0]; if(!t) return; show(t);
  if(t[0] === "general") return adminMod.after(r);
  if(!t[3]){ const main = $("#main"); main.onclick = e => markerEvent(e); main.onsubmit = e => markerEvent(e);
    main.onchange = async e => { if(e.target.id === "instMk"){ try{ RM = await auth("roomsset", {room: "marker", on: e.target.checked, scope: "college"}); await loadMe().catch(() => {}); toast(e.target.checked ? "Second Marker is on for the institution" : "Second Marker is off for the whole institution"); }catch{ toast("Couldn't change that.", true); } return go("manage", "marker"); } markerEvent(e); }; }
  else { const main = $("#main"); main.onchange = main.onclick = main.onsubmit = null; } }
export function leave(){ cur = null; hide(); }
