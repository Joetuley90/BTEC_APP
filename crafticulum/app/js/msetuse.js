/* Settings: Integrations and Discord (tab "integrations"), Usage and cost and Activity (tab "usage").
   Native ports of the classic sections stIntegr, stDiscord, stUsage and stLog. They talk to the same server actions
   (integrate.php, share.php, auth.php) with the same bodies, and the same people see them. */
import {S, $, $$, esc, auth, toast, isLead, isSuper} from "./core.js?v=322";

let G = null, gBusy = false;                                   // integrations (integrate.php "config")
let H = null, hBusy = false;                                   // Discord channels (share.php "hookget")
let U = null, uMonth = "", uBusy = false, uOpen = false;       // usage and cost (auth.php "usage")
let L = null, lBusy = false, q = "";                           // activity (auth.php "log")
let repaint = () => {};

const post = file => async (a, body) => { const r = await fetch("../" + file + "?a=" + a, {method: "POST", headers: {"Content-Type": "application/json"}, credentials: "same-origin", body: JSON.stringify(body || {})}); let j = {}; try{ j = await r.json(); }catch{} if(!r.ok){ const e = new Error(j.error || "x"); e.code = j.error || "x"; e.status = r.status; e.j = j; throw e; } return j; };
const call = post("integrate.php"), share = post("share.php");
const sec = (col, h, p) => `<div class="sec"><span style="background:${col}"></span><h2>${h}</h2>${p ? `<p>${p}</p>` : ""}</div>`;
const wait = t => `<div class="card card-b"><span class="spin"></span> ${t}</div>`;
const fail = (t, k) => `<div class="card card-b"><p style="margin:0 0 10px">${t}</p><button class="btn sm" data-mu-retry="${k}">Try again</button></div>`;
const wrap = (k, h) => `<div data-mu="${k}">${h}</div>`;
const num = v => Number(v || 0).toLocaleString("en-GB");
const tok = n => { n = Number(n || 0); return n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + "m" : n >= 1e4 ? Math.round(n / 1e3) + "k" : num(n); };
const ms = t => (+t || 0) * (t > 1e11 ? 1 : 1000);
const day = t => new Date(ms(t)).toLocaleString("en-GB", {day: "numeric", month: "short", hour: "2-digit", minute: "2-digit"});
const mName = ym => new Date(ym + "-01T00:00:00Z").toLocaleDateString("en-GB", {month: "long", year: "numeric", timeZone: "UTC"});

export function leave(){ G = null; gBusy = false; H = null; hBusy = false; U = null; uMonth = ""; uBusy = false; uOpen = false; L = null; lBusy = false; q = ""; }

export function html(tabId){ return tabId === "integrations" ? integrHtml() + discordHtml() : tabId === "usage" ? usageHtml() + logHtml() : ""; }

/* ---------- Integrations: Google Classroom, Microsoft Teams and the institution's own links ---------- */
const canIntegr = () => { const m = S.me; return !!m && !m.demo && ["owner", "superadmin"].includes(m.role) && m.inside !== false; };
const IG_ERR = e => ({keys: "Put the keys in first, then switch it on.", link: "A link has to start with https://", noperm: "Only your institution's manager can change this."})[e && e.code] || "Couldn't save that. Try again.";
const redirect = p => `<code class="si-code">${esc(p.redirect)}</code><button type="button" class="btn sm" data-ig="copy" data-v="${esc(p.redirect)}">Copy</button>`;
const IG_HELP = {
  google: p => `<ol class="small" style="margin:10px 0;padding-left:20px"><li>In <b>Google Cloud</b> (console.cloud.google.com), make a project and switch on the <b>Google Classroom API</b>.</li><li>Under Credentials, make an <b>OAuth client ID</b> of type Web application.</li><li>Add this as an authorised redirect address: ${redirect(p)}</li><li>Paste the client ID and the client secret below. Your Google Workspace admin may need to mark the app as trusted.</li></ol>`,
  teams: p => `<ol class="small" style="margin:10px 0;padding-left:20px"><li>In <b>Microsoft Entra</b> (entra.microsoft.com), register an app.</li><li>Add this as a Web redirect address: ${redirect(p)}</li><li>Give it the delegated permissions <b>EduAssignments.ReadWrite</b> and <b>EduRoster.ReadBasic</b>, and grant admin consent.</li><li>Make a client secret. Paste the application ID, the directory (tenant) ID and the secret below.</li></ol>`};
function integrLoad(){ if(gBusy) return; gBusy = true; call("config").then(j => { G = j; }).catch(() => { G = {failed: true}; }).finally(() => { gBusy = false; repaint(); }); }
function integrHtml(){ if(!canIntegr()) return "";
  const head = sec("#2F6FDB", "Integrations", "Connect Crafticulum to what your institution already uses. Everything here is off until you switch it on, and it only applies to your institution. Keys are kept encrypted and are never shown again once saved.");
  if(!G){ integrLoad(); return wrap("integr", head + wait("Loading…")); }
  if(G.failed) return wrap("integr", head + fail("Couldn't load the integrations. Try again in a moment.", "integr"));
  const card = (k, what) => { const p = (G.providers || {})[k]; if(!p) return "";
    return `<div class="card card-b" data-igp="${k}" style="margin-bottom:14px"><div class="si-row" style="padding:0;border:0"><div class="si-main"><b>${esc(p.name)}</b> ${p.on ? (p.ready ? `<span class="pill green">On</span>` : `<span class="pill orange">On, but the keys are missing</span>`) : `<span class="pill">Off</span>`}<small>${what}</small></div>
        <label class="switch" style="border:0;padding:0"><span class="vh">Switch ${esc(p.name)} on or off</span><input type="checkbox" id="igOn_${k}" ${p.on ? "checked" : ""}><i></i></label></div>
      <details ${p.on || p.id ? "open" : ""} style="margin-top:10px"><summary style="font-weight:700;cursor:pointer">Set it up</summary>${IG_HELP[k](p)}
        <div class="pform"><label class="field">${k === "google" ? "Client ID" : "Application (client) ID"}<input class="in" id="igId_${k}" value="${esc(p.id || "")}" autocomplete="off" spellcheck="false"></label>
          ${k === "teams" ? `<label class="field">Directory (tenant) ID<input class="in" id="igTenant_${k}" value="${esc(p.tenant || "")}" autocomplete="off" spellcheck="false"></label>` : ""}
          <label class="field">Client secret<input class="in" id="igSecret_${k}" type="password" autocomplete="new-password" placeholder="${p.secretSet ? "Saved. Type a new one to replace it" : "Paste it here"}"></label></div>
        <button type="button" class="btn pri sm" data-ig="save" data-p="${k}">Save</button></details></div>`; };
  const links = (G.links || []).concat([{name: "", url: ""}]).slice(0, 4);
  return wrap("integr", `${head}${G.curl ? "" : `<div class="card card-b si-note" role="status">This server is missing something these need (curl or OpenSSL). Ask whoever hosts the site.</div>`}
    ${card("google", "After a phone quiz, send each learner's score into the class's Google Classroom gradebook.")}${card("teams", "After a phone quiz, send each learner's score into the class's Assignments in Teams.")}
    <div class="card card-b"><div class="si-main"><b>Your own links</b><small>Places your staff post work, like Moodle, Canvas or a SharePoint site. They show as buttons under the link when a lesson is shared.</small></div>
      <div id="igLinks" style="margin-top:10px">${links.map((l, i) => `<div class="si-copy" style="margin-bottom:6px"><input class="in" data-igl="${i}:name" value="${esc(l.name || "")}" placeholder="Name, like Moodle" aria-label="Name of the link"><input class="in" data-igl="${i}:url" value="${esc(l.url || "")}" placeholder="https://" aria-label="Address of the link" type="url"></div>`).join("")}</div>
      <button type="button" class="btn pri sm" data-ig="links" style="margin-top:6px">Save the links</button></div>
    <p class="small muted" style="margin:12px 0 0">How the marks work: the phone quiz only knows initials. After the quiz, the teacher picks the class, matches each set of initials to a learner on the class list, and presses send. Learners' names come from your own Classroom or Teams and are not kept by Crafticulum.</p>`); }
function igSet(k, withOn){ const c = $(`[data-igp="${k}"]`), v = id => ($("#" + id + "_" + k, c) || {}).value, set = {}; if(withOn !== undefined) set.on = withOn; set.id = v("igId") || ""; const s = v("igSecret"); if(s) set.secret = s; if($("#igTenant_" + k, c)) set.tenant = v("igTenant") || ""; return set; }

/* ---------- Discord: the channels a Share window can post to ---------- */
function hooksLoad(){ if(hBusy) return; hBusy = true; share("hookget", {}).then(r => { H = r.hooks || []; }).catch(() => { H = H || []; }).finally(() => { hBusy = false; repaint(); }); }
function discordHtml(){ if(!S.me) return "";
  const head = sec("#5865F2", "Discord", "Post student links, quizzes and QR codes straight to your class channels from any Share window.");
  if(!H){ hooksLoad(); return wrap("discord", head + wait("Loading your channels…")); }
  return wrap("discord", `${head}<div class="card">${H.map((h, i) => `<div class="si-row"><div class="si-main"><b>${esc(h.name)}</b><small>webhook ${esc(h.tail)}</small></div><div class="si-acts"><button type="button" class="btn sm ghost" data-dc="del" data-i="${i}" style="color:var(--red)">Remove</button></div></div>`).join("") || `<div class="empty"><b>No channels yet</b>Add one below.</div>`}</div>
    <div class="card card-b" style="margin-top:14px"><div class="pform"><label class="field">Channel name<input class="in" id="dcName" maxlength="40" placeholder="Name, e.g. Level 3 Year 1"></label>
        <label class="field">Webhook URL<input class="in" id="dcUrl" placeholder="https://discord.com/api/webhooks/..." autocomplete="off" spellcheck="false"></label></div>
      <button type="button" class="btn pri" data-dc="add">Add</button></div>
    <details class="card si-fold"><summary>How to get a webhook URL</summary><ol class="small" style="margin:10px 0 0;padding-left:20px"><li>In Discord, open the channel's settings (the cog next to its name).</li><li>Go to Integrations, then Webhooks, then New Webhook.</li><li>Press Copy Webhook URL and paste it here.</li></ol><p class="small" style="margin:10px 0 0">The URL is kept on your server only. Anyone with it can post in that channel, so don't share it.</p></details>`); }

/* ---------- Usage and cost ---------- */
function usageLoad(month){ if(uBusy) return; uBusy = true; uMonth = month || ""; auth("usage", {month: uMonth}).then(r => { U = r; }).catch(() => { U = {error: true}; }).finally(() => { uBusy = false; repaint(); }); }
function usageHtml(){ if(!isLead()) return "";
  const sup = isSuper(), role = (S.me || {}).role;
  const head = sec("#0B8A4C", "Usage and cost", sup ? "How much each department and person has asked of Crafticulum AI, what it roughly costs, and a limit for the month." : role === "owner" ? "How much each department and person in your institution has asked of Crafticulum AI this month." : "How much your department has asked of Crafticulum AI this month.");
  if(!U){ usageLoad(""); return wrap("usage", head + wait("Loading…")); }
  if(U.error) return wrap("usage", head + fail("Couldn't load the figures.", "usage"));
  const u = U, s = u.set || {}, t = u.total || {}, priced = t.cost != null, money = v => esc(s.cur || "£") + Number(v || 0).toLocaleString("en-GB", {minimumFractionDigits: 2, maximumFractionDigits: 2});
  const month = u.month || uMonth || new Date().toISOString().slice(0, 7);
  const meter = (label, now, cap, fmt) => { const p = Math.min(100, Math.round(now / cap * 100)); return `<div style="margin-top:12px"><div class="small" style="display:flex;gap:10px;justify-content:space-between;margin-bottom:4px"><b>${label}</b><span class="muted">${fmt(now)} of ${fmt(cap)}</span></div><div role="progressbar" aria-label="${label}" aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="100" style="height:10px;border-radius:5px;background:var(--chip);overflow:hidden"><div style="height:100%;width:${p}%;background:var(--${p >= 100 ? "red" : p >= 80 ? "orange" : "green"})"></div></div></div>`; };
  const top = Math.max(1, ...(u.depts || []).map(d => d.calls), ...(u.users || []).map(d => d.calls));
  const rows = (list, withDept) => list.map(r => `<div class="si-row"><div class="si-main"><b>${esc(r.name)}</b>${withDept && r.dept && sup ? `<small>${esc(r.dept)}</small>` : ""}<div aria-hidden="true" style="height:6px;border-radius:3px;background:var(--chip);margin-top:6px;overflow:hidden"><div style="height:100%;width:${Math.max(2, Math.round(r.calls / top * 100))}%;background:var(--blue)"></div></div></div><div class="si-stats"><span><b>${num(r.calls)}</b> request${r.calls === 1 ? "" : "s"}</span><span>${tok((+r.in || 0) + (+r.out || 0))} tokens</span>${priced ? `<span><b>${money(r.cost)}</b></span>` : ""}</div></div>`).join("");
  const days = Object.entries(u.days || {}).sort((x, y) => x[0].localeCompare(y[0])), dMax = Math.max(1, ...days.map(d => d[1]));
  const box = (id, label, v, ph, help) => `<label class="field">${label}<input class="in" id="${id}" inputmode="decimal" value="${v ? esc(String(v)) : ""}" placeholder="${ph}"><span class="muted small" style="font-weight:400">${help}</span></label>`;
  return wrap("usage", `${head}${u.blocked ? `<div class="card card-b si-note bad" role="status">${esc(u.blocked)}</div>` : ""}
    <div class="si-acts" style="margin-bottom:12px"><label class="small" for="useMonth"><b>Month</b></label><select class="in" id="useMonth" style="width:auto" ${uBusy ? "disabled" : ""}>${(u.months || [month]).map(m => `<option value="${esc(m)}" ${m === month ? "selected" : ""}>${mName(m)}</option>`).join("")}</select>${uBusy ? `<span class="spin"></span>` : ""}${u.model && sup ? `<span class="small muted">Model: ${esc(u.model)}</span>` : ""}</div>
    <div class="kpis"><div class="kpi"><b>${num(t.calls)}</b><span>Requests to Crafticulum AI</span></div><div class="kpi"><b>${tok(t.in)}</b><span>Tokens sent</span></div><div class="kpi"><b>${tok(t.out)}</b><span>Tokens written</span></div><div class="kpi"><b>${priced ? money(t.cost) : "–"}</b><span>Rough cost${priced ? "" : sup ? " (add the prices below)" : " (not set up)"}</span></div></div>
    ${u.marker ? `<p class="small muted" style="margin:0 0 10px">Of these, Second Marker made ${num(u.marker.calls)} request${u.marker.calls === 1 ? "" : "s"} (${tok((+u.marker.in || 0) + (+u.marker.out || 0))} tokens${u.marker.cost != null ? ", about " + money(u.marker.cost) : ""}).</p>` : ""}
    ${sup && (s.capCalls || (s.capCost && priced)) ? `<div class="card card-b" style="margin-bottom:14px;padding-top:4px">${s.capCalls ? meter("Requests this month", +t.calls || 0, s.capCalls, num) : ""}${s.capCost && priced ? meter("Spend this month", +t.cost || 0, s.capCost, money) : ""}</div>` : ""}
    ${!t.calls ? `<div class="card"><div class="empty"><b>Nothing yet</b>Nothing has been built with Crafticulum AI in ${mName(month)} yet.</div></div>` : `
      ${sup && days.length > 1 ? `<div class="card card-b" style="margin-bottom:14px"><b class="small">Requests each day</b><div role="img" aria-label="Requests each day in ${mName(month)}" style="display:flex;align-items:flex-end;gap:2px;margin-top:8px;overflow:hidden">${days.map(([d, n]) => `<span title="${+d} ${mName(month).split(" ")[0]}: ${num(n)} request${n === 1 ? "" : "s"}" style="flex:1 1 0;min-width:0;display:flex;flex-direction:column;align-items:center"><i style="display:block;width:100%;height:${Math.max(3, Math.round(n / dMax * 64))}px;background:var(--blue);border-radius:3px 3px 0 0"></i><small class="muted" style="font-size:9px;line-height:14px">${+d === 1 || +d % 5 === 0 ? +d : "&nbsp;"}</small></span>`).join("")}</div></div>` : ""}
      ${sup && (u.depts || []).length ? `<h3 class="small muted" style="margin:0 0 6px">Department</h3><div class="card" style="margin-bottom:14px">${rows(u.depts)}</div>` : ""}
      <h3 class="small muted" style="margin:0 0 6px">Person</h3><div class="card">${rows(u.users || [], true) || `<div class="empty">Nobody yet.</div>`}</div>`}
    <p class="small muted" style="margin:10px 0 0">A request is one thing asked of Crafticulum AI. A full lesson is one request, and reading a specification is several. Tokens are how Crafticulum AI counts text: about four letters each.</p>
    ${sup ? `<details class="card si-fold" id="useSet" ${uOpen || !(priced || s.capCalls || s.capCost || s.capDept) ? "open" : ""}><summary>Prices and limits</summary>
      <p class="small muted" style="margin:10px 0">Type in what Crafticulum AI charges for the model you use and the cost is worked out for you. The prices are on Anthropic's pricing page, per million tokens. Your Anthropic bill is always the real figure.</p>
      <div class="pform">${box("usIn", "Price per million tokens sent", s.in, "0.00", "Listed as input")}${box("usOut", "Price per million tokens written", s.out, "0.00", "Listed as output")}<label class="field">Currency sign<input class="in" id="usCur" maxlength="3" value="${esc(s.cur || "£")}"><span class="muted small" style="font-weight:400">Anthropic prices are in US dollars</span></label>
        ${box("usCapCost", "Most to spend in a month", s.capCost, "No limit", "Needs the prices above")}${box("usCapCalls", "Most requests in a month", s.capCalls, "No limit", "For the whole site")}${box("usCapDept", "Most requests for each department", s.capDept, "No limit", "In a month")}</div>
      <button type="button" class="btn pri sm" data-use="save">Save prices and limits</button>
      <p class="small muted" style="margin:10px 0 0">When a limit is reached, building with Crafticulum AI stops until the 1st of next month, or until you raise the limit. Everything already built still works.</p></details>` : ""}`); }

/* ---------- Activity: who did what, with a search and a spreadsheet to take away ---------- */
function logLoad(){ if(lBusy) return; lBusy = true; auth("log").then(r => { L = r.log || []; }).catch(() => { L = L || []; }).finally(() => { lBusy = false; repaint(); }); }
const logText = l => (day(l.at) + " " + (l.by || "Someone") + " " + (l.act || "") + " " + (l.what || "")).toLowerCase();
function logHtml(){ if(!isLead()) return "";
  const head = sec("#C2410C", "Activity", "Who built, edited, signed off or removed what, and changes to the team. Newest first.");
  if(!L){ logLoad(); return wrap("log", head + wait("Loading…")); }
  const k = q.trim().toLowerCase();
  return wrap("log", `${head}${L.length ? `<div class="si-copy" style="margin-bottom:10px"><input class="in" id="lgQ" type="search" value="${esc(q)}" placeholder="Find a person or what they did" aria-label="Find in the activity"><button type="button" class="btn sm" data-lg="csv">Download as a spreadsheet</button></div>
      <div class="card card-b" style="padding-top:6px;padding-bottom:6px"><ul class="si-log" id="lgList" style="margin:0;max-height:460px;overflow:auto">${L.slice(0, 150).map(l => `<li${k && !logText(l).includes(k) ? " hidden" : ""}><small>${esc(day(l.at))}</small><b>${esc(l.by || "Someone")}</b> ${esc(l.act || "")}${l.what ? ` <span class="muted">${esc(l.what)}</span>` : ""}</li>`).join("")}</ul></div>` : `<div class="card"><div class="empty"><b>Nothing recorded yet</b>Activity is kept from now on.</div></div>`}
    <div class="si-acts" style="margin-top:10px"><button type="button" class="btn sm ghost" data-lg="refresh">Refresh</button></div>`); }
async function logCsv(){ const c = v => `"${String(v == null ? "" : v).replace(/"/g, '""')}"`; let rows = L || [];
  try{ const j = await auth("log", {n: 1500}); if(j && j.log) rows = j.log; }catch{}
  const text = [["When", "Who", "Email", "What they did", "To what"]].concat(rows.map(l => [new Date(ms(l.at)).toISOString().replace("T", " ").slice(0, 16), l.by || "", l.email || "", l.act || "", l.what || ""])).map(r => r.map(c).join(",")).join("\r\n");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["﻿" + text], {type: "text/csv"})); a.download = "crafticulum-activity-" + new Date().toISOString().slice(0, 10) + ".csv"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }

export function wire(main, paint){ repaint = () => { if($("[data-mu]")) paint(); };
  if(main.dataset.wiredmu) return; main.dataset.wiredmu = "1";
  main.addEventListener("input", e => { const t = e.target; if(t.id !== "lgQ") return; q = t.value; const k = q.trim().toLowerCase(); $$("#lgList li").forEach(r => { r.hidden = !!k && !r.textContent.toLowerCase().includes(k); }); });
  main.addEventListener("keydown", e => { if(e.key === "Enter" && (e.target.id === "dcName" || e.target.id === "dcUrl")){ e.preventDefault(); const b = $('[data-dc="add"]'); if(b) b.click(); } });
  main.addEventListener("change", async e => { const t = e.target; if(!t || !t.id) return;
    if(t.id === "useMonth") return usageLoad(t.value);
    if(t.id.indexOf("igOn_") === 0){ const k = t.id.slice(5), on = t.checked; t.disabled = true;
      try{ G = await call("configset", {set: {[k]: igSet(k, on)}}); toast(on ? G.providers[k].name + " is on for your institution." : G.providers[k].name + " is off."); }catch(err){ toast(IG_ERR(err), true); }
      repaint(); } });
  main.addEventListener("click", async e => { const r = e.target.closest("[data-mu-retry]");
    if(r){ const k = r.dataset.muRetry; if(k === "integr") G = null; if(k === "usage"){ U = null; uMonth = ""; } return repaint(); }
    const b = e.target.closest("[data-ig],[data-dc],[data-use],[data-lg]"); if(!b) return;
    if(b.dataset.ig){ const k = b.dataset.ig;
      if(k === "copy"){ try{ await navigator.clipboard.writeText(b.dataset.v); toast("Copied."); }catch{ toast("Select it and press Ctrl and C."); } return; }
      if(k === "save"){ const p = b.dataset.p; b.disabled = true;
        try{ G = await call("configset", {set: {[p]: igSet(p)}}); toast(G.providers[p].on ? "Saved." : "Saved. Switch it on when you're ready."); }catch(err){ toast(IG_ERR(err), true); } return repaint(); }
      if(k === "links"){ const rows = {}; $$("#igLinks [data-igl]").forEach(el => { const [i, f] = el.dataset.igl.split(":"); (rows[i] = rows[i] || {})[f] = el.value.trim(); }); b.disabled = true;
        try{ G = await call("configset", {set: {links: Object.values(rows).filter(l => l.url)}}); toast("Saved."); }catch(err){ toast(IG_ERR(err), true); } return repaint(); }
      return; }
    if(b.dataset.dc){ const k = b.dataset.dc;
      if(k === "add"){ const name = (($("#dcName") || {}).value || "").trim(), url = (($("#dcUrl") || {}).value || "").trim(); if(!name){ toast("Give the channel a name first.", true); const i = $("#dcName"); if(i) i.focus(); return; }
        b.disabled = true;
        try{ const j = await share("hookadd", {name, url}); H = j.hooks || []; toast(`Added ${name}. Use Post to Discord in any Share window.`); repaint(); }
        catch(err){ b.disabled = false; toast(err.code === "url" ? "That doesn't look like a Discord webhook URL. It starts https://discord.com/api/webhooks/" : err.status === 401 ? "Sign in again first." : "Couldn't add the channel. Try again.", true); }
        return; }
      if(k === "del"){ if(!confirm("Remove this channel?")) return;
        try{ const j = await share("hookdel", {i: +b.dataset.i}); H = j.hooks || []; toast("Channel removed."); }catch{ toast("Couldn't remove it. Try again.", true); } return repaint(); }
      return; }
    if(b.dataset.use === "save"){ const v = id => (($("#" + id) || {}).value || "").trim(); b.disabled = true; uOpen = true;
      try{ U = await auth("usageset", {month: uMonth, in: v("usIn"), out: v("usOut"), cur: v("usCur"), capCost: v("usCapCost"), capCalls: v("usCapCalls"), capDept: v("usCapDept")}); toast("Saved."); }
      catch{ toast("Couldn't save that. Try again.", true); }
      return repaint(); }
    if(b.dataset.lg === "refresh"){ L = null; return repaint(); }
    if(b.dataset.lg === "csv"){ b.disabled = true; try{ await logCsv(); }finally{ b.disabled = false; } } }); }
