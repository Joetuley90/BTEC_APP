/* Institution settings: the parts of the old Settings the app hasn't rebuilt on its own pages yet, shown here in the app's look.
   Each tab is a panel of those settings (app.html?tool=settings), so they work exactly as before. */
import {S, $, esc, icon, isLead, isSuper} from "./core.js?v=229";
import {go} from "./main.js?v=229";

const TABS = [
  ["docs", "Documents", "Your institution's lesson plan form and PowerPoint template, used by every download.", ["stTpl"], "lead"],
  ["inst", "Institution", "Requests to join, anonymous learners, house rules for Crafticulum AI, assignment dates and your institution's data.", ["stInstLink", "stAnon", "stHouse", "stAsg", "stInstData", "stRefer"], "lead"],
  ["people", "People", "Add several people at once, every account on the site, institutions and merging.", ["stBulk", "stAllUsers", "stColleges", "stMerge"], "lead"],
  ["integrations", "Integrations", "Discord, Teams and other tools that hear about what happens here.", ["stIntegr", "stDiscord"], "lead"],
  ["usage", "Usage", "What Crafticulum AI has been asked and roughly what it costs, and who did what.", ["stUsage", "stLog"], "lead"],
  ["data", "Data", "Backups, automatic backups and how long students' details are kept.", ["stData", "stAuto", "stPriv"], "lead"],
  ["site", "Site", "The whole site: overview, messages, errors, status page, uptime, invoices and the institution directory.", ["stOverview", "stInbox", "stErrors", "stStatus", "stMonitor", "stInvoices", "stPayInv", "stInst"], "super"]];
const tabsFor = () => TABS.filter(t => t[4] === "super" ? isSuper() : isLead());
let empty = {};
export function render(r){ const ts = tabsFor(); if(!ts.length) return `<div class="empty"><b>Institution settings are for heads of department and managers</b></div>`;
  const cur = ts.find(t => t[0] === r.id) || ts[0];
  return `<div class="cover" style="background:#E7E8EE"><div class="pgicon" style="background:#4A5060">${icon("settings", 28, "#fff")}</div></div>
  <div class="ph"><div><h1>Institution settings</h1><div class="props"><span class="prop"><i style="background:#4A5060"></i>${esc(cur[1])}</span><span class="prop">${esc(cur[2])}</span></div></div></div>
  <div class="mtabs" role="tablist">${ts.map(t => `<a href="#manage/${t[0]}" role="tab" aria-selected="${t === cur}" class="${t === cur ? "on" : ""}">${esc(t[1])}</a>`).join("")}</div>
  <div class="mpanel"><div class="mload" id="mLoad"><span class="spin"></span> Loading…</div><iframe id="mFrame" title="${esc(cur[1])}" src="../app.html?tool=settings&secs=${encodeURIComponent(cur[3].join(","))}" style="height:200px"></iframe>
  <div class="empty" id="mEmpty" hidden><b>Nothing here for your account</b>These settings are for the institution's manager or the super admin.</div></div>`; }
function onMsg(e){ if(e.origin !== location.origin || !e.data || !e.data.ccPanel) return; const f = $("#mFrame"); if(!f || e.source !== f.contentWindow) return; const d = e.data;
  if(d.ccPanel === "h"){ f.style.height = Math.max(160, d.h + 4) + "px"; }
  else if(d.ccPanel === "secs"){ $("#mLoad")?.remove(); const none = !d.present.length; f.hidden = none; const m = $("#mEmpty"); if(m) m.hidden = !none; }
  else if(d.ccPanel === "switched"){ location.hash = "#today"; location.reload(); }
  else if(d.ccPanel === "go"){ const map = {home: "today", week: "week", lesson: "library", seq: "week", results: "results", marker: "marking", tools: "tools", assistant: "crafti", library: "library", learners: "learners", roadmap: "roadmap", team: "team", timetable: "timetable", markbook: "markbook", register: "registers"}; go(map[d.view] || "today"); }
  else if(d.ccPanel === "fail"){ $("#mLoad") && ($("#mLoad").textContent = "This couldn't be opened. Reload and try again."); } }
export function after(){ window.removeEventListener("message", onMsg); window.addEventListener("message", onMsg); }
export function leave(){ window.removeEventListener("message", onMsg); }
