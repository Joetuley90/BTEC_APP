/* Institution settings. Every tab is a page of the app now (2.62). Documents, Joining and rules, Integrations, Usage and Data
   were the last parts shown from the old Settings through a background panel; they are msetjoin.js, msetuse.js and msetdata.js. */
import {S, $, esc, icon, isLead, isSuper, auth, toast, canMark, loadMe} from "./core.js?v=320";
import {go} from "./main.js?v=320";
import * as adminMod from "./admin.js?v=320";
import {markerHtml, markerEvent} from "./admin.js?v=320";
import * as mjoin from "./msetjoin.js?v=320";
import {strip as suStrip} from "./words.js?v=320";
import * as muse from "./msetuse.js?v=320";
import * as mdata from "./msetdata.js?v=320";

const TABS = [
  ["general", "Profile and departments", "Your institution's name, logo and colour, its departments, and who can use each part of Crafticulum.", null, "lead"],
  ["docs", "Documents", "Your institution's lesson plan form and PowerPoint template, used by every download.", ["stTpl"], "lead"],
  ["inst", "Joining and rules", "Requests to join, anonymous learners, house rules for Crafticulum AI, assignment dates and your institution's data.", ["stInstLink", "stAnon", "stHouse", "stAsg", "stInstData", "stRefer"], "lead"],
  ["integrations", "Integrations", "Google Classroom and Microsoft Teams, your institution's own links, and Discord channels.", ["stIntegr", "stDiscord"], "lead"],
  ["usage", "Usage", "What Crafticulum AI has been asked and roughly what it costs, and who did what.", ["stUsage", "stLog"], "lead"],
  ["data", "Data", "Backups, automatic backups and how long students' details are kept.", ["stData", "stAuto", "stPriv"], "lead"],
  ["site", "Institutions and the whole site", "Every institution, every account, messages, errors, status page, uptime, invoices and the institution directory.", ["stOverview", "stColleges", "stAllUsers", "stMerge", "stInbox", "stErrors", "stStatus", "stMonitor", "stInvoices", "stPayInv", "stInst"], "super"]];
const tabsFor = () => TABS.filter(t => t[4] !== "super" && isLead());
const NATIVE = {docs: mjoin, inst: mjoin, integrations: muse, usage: muse, data: mdata};
const nowTab = () => { const m = /^#manage\/([a-z]+)/.exec(location.hash); return m ? m[1] : ""; };
const NONE = `<div class="empty"><b>Nothing here for your account</b>These settings are for the institution's manager or the super admin.</div>`;
const boxHtml = id => { let h = ""; try{ h = NATIVE[id].html(id) || ""; }catch(e){ console.error(e); h = `<div class="empty"><b>This couldn't be opened</b>Reload and try again.</div>`; } return h.trim() ? h : NONE; };
const paint = () => { const b = $("#msBox"), id = nowTab(); if(b && NATIVE[id]) b.innerHTML = boxHtml(id); };

/* Second Marker for the whole institution: on unless the institution's manager (or the super admin) switches it off */
let RM = null, rmBusy = false;
function instMarker(){ const role = (S.me || {}).role; if(!["owner", "superadmin"].includes(role)) return "";
  if(!RM && !rmBusy){ rmBusy = true; auth("roomsget").then(j => { RM = j; }).catch(() => { RM = {failed: true}; }).finally(() => { rmBusy = false; if(location.hash.startsWith("#manage") && (location.hash === "#manage" || location.hash.startsWith("#manage/general"))) go("manage", "general"); }); }
  if(!RM || RM.failed || !RM.college) return "";
  const on = !(RM.collegeOff || []).includes("marker"), siteOff = (RM.siteOff || []).includes("marker");
  return `<div class="sec"><span style="background:#1F2330"></span><h2>For the whole institution</h2><p>${esc(RM.collegeName || "Your institution")}</p></div><div class="card card-b" style="margin-bottom:18px">
    <div class="srow" style="padding-top:0"><div><b>Second Marker in this institution</b><small>${siteOff ? "It's switched off for the whole site." : on ? "Every department has it, unless a department switches it off below." : "Off for every department. Nobody in the institution sees it."}</small></div><label class="switch" style="border:0;padding:0"><span class="vh">Second Marker in this institution</span><input type="checkbox" id="instMk" ${on ? "checked" : ""} ${siteOff ? "disabled" : ""}><i></i></label></div></div>`; }
function mkStatus(){ const m = (S.conf && S.conf.marker) || {}; const can = canMark();
  return `<div class="callout" style="margin-bottom:16px;background:${can ? "#DDF1E6" : "#FFF3C8"}"><span>${can ? "✓" : "!"}</span><div>${can ? "Second Marker is in your menu, under Tracking." + ((S.me || {}).role === "superadmin" && RM && (RM.collegeOff || []).includes("marker") ? " You still see it as super admin, but nobody in the institution does." : "") : !m.on ? "Second Marker is switched off for this department. Switch it on below." : m.who !== "all" && !isLead() ? "Only heads of department and subject leaders can use it here." : "It's switched off for your institution, or for your role. Check the switch above, or Parts of Crafticulum in Profile and departments."}</div></div>`; }
export function render(r){ if(r.id === "marker"){ setTimeout(() => go("manage", "general")); return `<div class="empty"><span class="spin"></span> Loading…</div>`; } if(r.id === "people"){ setTimeout(() => go("team")); return `<div class="empty"><span class="spin"></span> Loading…</div>`; } if(r.id === "site" && isSuper()){ setTimeout(() => go("admin", "site")); return `<div class="empty"><span class="spin"></span> Loading…</div>`; } const ts = tabsFor(); if(!ts.length) return `<div class="empty"><b>Institution settings are for heads of department and managers</b></div>`;
  const t = ts.find(x => x[0] === r.id) || ts[0];
  return `<div class="cover" style="background:#E7E8EE"><div class="pgicon" style="background:#4A5060">${icon("settings", 28, "#fff")}</div></div>
  <div class="ph"><div><h1>Institution settings</h1><div class="props"><span class="prop"><i style="background:#4A5060"></i>${esc(t[1])}</span><span class="prop">${esc(t[2])}</span></div></div></div>
  <div class="mtabs" role="tablist">${ts.map(x => `<a href="#manage/${x[0]}" role="tab" aria-selected="${x === t}" class="${x === t ? "on" : ""}">${esc(x[1])}</a>`).join("")}</div>
  ${t[0] === "general" ? suStrip() + adminMod.render(r, true) + `<div id="mkSet"><div class="sec"><span style="background:#C25E00"></span><h2>Second Marker</h2><p>How Second Marker checks work in your department</p></div>${instMarker()}${mkStatus()}${markerHtml()}</div>` : `<div id="msBox">${boxHtml(t[0])}</div>`}`; }
export function after(r){ if(r.id === "marker" || r.id === "people" || (r.id === "site" && isSuper())) return; const ts = tabsFor(), t = ts.find(x => x[0] === r.id) || ts[0]; if(!t) return;
  if(t[0] === "general"){ adminMod.after(r); /* 3.08: Second Marker's settings share this tab. Anything inside #mkSet is theirs, the rest is the profile page's */
    const main = $("#main"), oc = main.onclick, och = main.onchange, os = main.onsubmit, mine = e => e.target && e.target.closest && e.target.closest("#mkSet");
    main.onclick = e => mine(e) ? markerEvent(e) : oc && oc.call(main, e); main.onsubmit = e => mine(e) ? markerEvent(e) : os && os.call(main, e);
    main.onchange = async e => { if(!mine(e)) return och && och.call(main, e); if(e.target.id === "instMk"){ try{ RM = await auth("roomsset", {room: "marker", on: e.target.checked, scope: "college"}); await loadMe().catch(() => {}); toast(e.target.checked ? "Second Marker is on for the institution" : "Second Marker is off for the whole institution"); }catch{ toast("Couldn't change that.", true); } return go("manage", "general"); } return markerEvent(e); };
    return; }
  { const main = $("#main"); main.onchange = main.onclick = main.onsubmit = null; NATIVE[t[0]].wire(main, paint); } }
export function leave(){ for(const m of [mjoin, muse, mdata]){ try{ m.leave(); }catch{} } }
