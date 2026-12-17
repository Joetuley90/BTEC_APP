/* Settings, Data and backups: a backup file of your own work (and restoring from one), the server's daily backups with a copy kept off the server,
   and how long students' names and answers are kept. The same records and the same server files as the classic app (store.php, backup.php, auth.php). */
import {$, esc, toast, auth, store, S, loadAll, lessons, seqs, saveSeq, rawDoc, saveRaw, today} from "./core.js?v=322";
import {download, copy} from "./ui.js?v=322";

const KEEP = [[0, "Never"], [30, "30 days"], [60, "60 days"], [90, "90 days"], [180, "6 months"], [365, "1 year"]];
let B = null, site = null, loading = false, busy = false, offBusy = false, arm = false, armT = 0, msg = "", bad = false, working = false, repaint = () => {};
const call = async (a, body) => { const r = await fetch("../backup.php?a=" + a, {method: "POST", headers: {"Content-Type": "application/json"}, credentials: "same-origin", body: JSON.stringify(body || {})}); let j = {}; try{ j = await r.json(); }catch{} if(!r.ok){ const e = new Error(j.error || "server"); e.code = r.status === 401 ? "auth" : (j.error || "server"); throw e; } if(j && j.off && B) B.off = j.off; return j; };
const sec = (col, h, p) => `<div class="sec"><span style="background:${col}"></span><h2>${h}</h2>${p ? `<p>${p}</p>` : ""}</div>`;
const longDay = d => new Date(d + "T00:00:00Z").toLocaleDateString("en-GB", {weekday: "short", day: "numeric", month: "short", timeZone: "UTC"});
const fmtSize = n => n > 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB";
const agoDays = t => { if(!t) return ""; const d = Math.floor((Date.now() / 1000 - t) / 86400); return d <= 0 ? "today" : d === 1 ? "yesterday" : d + " days ago"; };
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
const isSA = () => !!(S.me && S.me.role === "superadmin");
/* the two cards that only say what happens are for the people who can change things: managers, leaders and the super admin */
const canSee = () => !!(S.me && (S.me.admin || S.me.role === "superadmin" || S.me.isLead));
function load(){ if(loading) return; loading = true;
  Promise.all([call("list").then(j => ({list: j.list || [], days: j.days ?? 0, off: j.off || {}, err: ""})).catch(e => ({list: [], days: 0, off: {}, err: (e && e.code) || "server"})), auth("siteget").catch(() => null)])
    .then(([b, s]) => { B = b; site = s; }).finally(() => { loading = false; repaint(); }); }
export function leave(){ B = null; site = null; busy = false; offBusy = false; arm = false; clearTimeout(armT); msg = ""; bad = false; working = false; }

/* ---------- your own backup file ---------- */
function calNow(){ const v = rawDoc("calendar"); return v && v.custom ? {custom: true, start: v.start || "", hols: Array.isArray(v.hols) ? v.hols : [], ...(v.keys ? {keys: v.keys} : {}), ...(v.themes ? {themes: v.themes} : {})} : {}; }
function groupsNow(){ const v = rawDoc("groups"); return v && Array.isArray(v.names) ? v.names.map(String) : []; }
async function backup(){ if(working) return; working = true; bad = false; msg = "Gathering everything for the backup..."; repaint();
  try{ if(!S.loaded) await loadAll();
    const byId = {}; lessons().forEach(l => { try{ const x = l.get(); if(x && x.id) byId[x.id] = x; }catch{} });
    const sq = seqs(), data = {app: "course-creator", v: 1, at: Date.now(), lessons: Object.values(byId), seqs: sq, cal: calNow(), groups: groupsNow()};
    download(`Crafticulum backup ${today()}.json`, JSON.stringify(data), "application/json");
    msg = `Backup saved: ${plural(data.lessons.length, "lesson")} and ${plural(Object.keys(sq).length, "sequence")}.`; }
  catch{ bad = true; msg = "Couldn't save the backup. Try again."; }
  working = false; repaint(); }
async function restore(file){ if(working) return; let d = null;
  try{ d = JSON.parse(await file.text()); if(!d || d.app !== "course-creator") throw 0; }catch{ bad = true; msg = "That file isn't a Crafticulum backup."; return repaint(); }
  const ls = (Array.isArray(d.lessons) ? d.lessons : []).filter(x => x && x.id && x.title && x.meta), qs = Object.values(d.seqs || {}).filter(q => q && q.key && Array.isArray(q.rows) && !q.isRetro);
  if(!confirm(`Restore ${plural(ls.length, "lesson")} and ${plural(qs.length, "sequence")} from this backup? Any lesson or sequence you still have is replaced by the copy in the file.`)) return;
  working = true; bad = false; msg = "Restoring from the backup. Keep this page open."; repaint();
  let n = 0, k = 0;
  try{ if(!S.loaded) await loadAll();
    for(const x of ls){ const doc = {title: x.title || "Lesson", unit: x.meta.unit || "", level: x.meta.level || "", course: x.meta.course || "", updatedAt: Date.now(), lesson: JSON.stringify(x), by: "teacher"}; if(x.meta.author && x.meta.author.name) doc.author = x.meta.author.name;
      await store("set", {path: "lessons/" + x.id, data: doc}); S.docs["lessons/" + x.id] = {...doc, status: x.meta.status || ""}; n++; }
    const mine = seqs();
    for(const q of qs){ const old = mine[q.key]; if(old && Array.isArray(old.extras) && old.extras.length && !q.extras) q.extras = old.extras;   /* a sequence brought back keeps its extras */
      await saveSeq(q); k++; }
    if(d.cal && d.cal.custom){ const c = rawDoc("calendar") || {}; await saveRaw("calendar", {custom: true, start: d.cal.start || c.start || "", hols: Array.isArray(d.cal.hols) ? d.cal.hols : (c.hols || []), keys: d.cal.keys || c.keys || {}, themes: d.cal.themes || c.themes || {}}); }
    if(Array.isArray(d.groups)){ const names = [...new Set([...groupsNow(), ...d.groups.map(String)])]; await saveRaw("groups", {names}); }
    msg = `Restored ${plural(n, "lesson")} and ${plural(k, "sequence")}.`; }
  catch{ bad = true; msg = `Couldn't restore everything: ${plural(n, "lesson")} and ${plural(k, "sequence")} went in before it stopped. Check your connection and restore the same file again.`; }
  working = false; repaint(); }

function dataHtml(){ const say = msg ? `<div class="card card-b si-note${bad ? " bad" : ""}" role="status">${working ? `<span class="spin"></span> ` : ""}${esc(msg)}</div>` : "";
  return `${sec("#2F6FDB", "Backup", "Download everything you've built in one file, and restore it on another computer or if anything is lost.")}${say}
    <div class="card card-b"><div class="si-acts"><button class="btn" data-msd="backup" ${working ? "disabled" : ""}>Download a backup</button><button class="btn" data-msd="restore" ${working ? "disabled" : ""}>Restore from a backup</button></div>
      <input type="file" id="msdFile" accept=".json,application/json" hidden>
      <p class="small muted" style="margin:10px 0 0">The file holds your lessons, your sequences of learning, your term dates and your group names.</p>
      <h3 style="font-size:16px;margin:22px 0 4px">Import a unit from a colleague</h3><p class="small muted" style="margin:0 0 10px">When a colleague sends you a unit file (in Planning, More, Save the unit as a file), bring it in here. You get their sequence and built lessons for that unit.</p>
      <button class="btn" data-msd="unit">Import a unit</button></div>`; }

/* ---------- the server's own daily backups, and a copy off the server ---------- */
function offsiteHtml(){ if(!B || B.err) return "";
  const o = B.off || {}, c = (site && site.conf) || {}, val = k => c[k] && c[k].from === "screen" ? c[k].value : "", last = Math.max(o.sent || 0, o.pulled || 0), on = !!(o.push || o.link);
  const stale = on && (!last || Date.now() / 1000 - last > 3 * 86400);
  const state = !on ? `<div class="card card-b si-note"><b>Every backup is on this server.</b> If the server is lost, so are they. Set up one of the two ways below and a copy leaves the server each day.</div>`
    : o.err && (o.errAt || 0) >= (o.sent || 0) ? `<div class="card card-b si-note bad"><b>The last copy didn't get there.</b> ${esc(o.err)}${o.sent ? ` The last one that did was ${agoDays(o.sent)}.` : ""}</div>`
    : stale ? `<div class="card card-b si-note"><b>${last ? `No copy has left the server since ${agoDays(last)}.` : "No copy has left the server yet."}</b> ${o.push ? "One is sent the first time someone opens Crafticulum each day." : "Check the other computer is still fetching the link."}</div>`
    : `<div class="card card-b" style="margin-bottom:14px;background:#DDF1E6;border-color:#BFE3CF"><b>A copy is kept off this server.</b> ${o.sent ? `Last sent to ${esc(o.host)} ${agoDays(o.sent)}.` : ""} ${o.pulled ? `Last fetched with the link ${agoDays(o.pulled)}.` : ""}</div>`;
  return `${sec("#0F7C86", "A copy off this server", "")}${state}
    <div class="card card-b"><p style="margin:0 0 4px"><b>1. Send it to a folder you own</b></p>
      <p class="small muted" style="margin:0 0 10px">Any storage that gives you a WebDAV address works, such as Nextcloud, ownCloud, Box, pCloud or an institution file server. Today's backup is sent the first time someone opens Crafticulum each day.</p>
      <div class="pform"><label class="field" style="grid-column:1/-1">Folder address<input class="in" id="msdUrl" value="${esc(val("BACKUP_URL"))}" placeholder="https://cloud.yourinstitution.ac.uk/remote.php/dav/files/you/Crafticulum" inputmode="url"></label>
        <label class="field">User name<input class="in" id="msdUser" value="${esc(val("BACKUP_USER"))}" autocomplete="off"></label>
        <label class="field">Password or app password<input class="in" id="msdPass" type="password" autocomplete="new-password" placeholder="${c.BACKUP_PASS && c.BACKUP_PASS.set ? "Saved. Type a new one to change it" : ""}"></label></div>
      <div class="si-acts"><button class="btn pri sm" data-msd="save" ${offBusy ? "disabled" : ""}>Save</button><button class="btn sm" data-msd="send" ${offBusy || !o.push ? "disabled" : ""}>${offBusy ? "Sending..." : "Send a copy now"}</button>${o.push ? `<button class="btn sm ghost" data-msd="stop" style="color:var(--red)">Stop sending</button>` : ""}</div>
      <p style="margin:22px 0 4px"><b>2. Or have another computer fetch it</b></p>
      <p class="small muted" style="margin:0 0 10px">A private link that downloads today's backup. Put it in a scheduled task on an institution computer or a backup service so it's fetched every night. Anyone with the link can download everything, so treat it like a password.</p>
      ${o.link ? `<div class="si-copy"><input class="in" id="msdLink" readonly value="${esc(o.link)}" aria-label="Private backup link" style="font-family:monospace"><button class="btn sm" data-msd="copy">Copy</button></div>
        <p class="small muted" style="margin:8px 0 0">On a Windows or Mac computer:</p><code class="si-code">curl -fo crafticulum-backup.zip "${esc(o.link)}"</code>
        <div class="si-acts" style="margin-top:8px"><button class="btn sm" data-msd="newlink">Make a new link</button><button class="btn sm ghost" data-msd="nolink" style="color:var(--red)">Switch the link off</button></div>`
      : `<button class="btn sm" data-msd="newlink">Make a private link</button>`}
      <p class="small muted" style="margin:14px 0 0">A backup holds everything on the site, including the settings on this page. Keep it somewhere only you and your IT team can open.</p></div>`; }
function autoHtml(){ if(!canSee()) return "";
  const head = sec("#0B8A4C", "Automatic backups", "Copies of everything, made by your server without you doing anything.");
  if(!isSA()) return `${head}<div class="card card-b"><p class="small muted" style="margin:0">Your super admin looks after the daily backups. They run on their own.</p></div>`;
  if(!B){ load(); return `${head}<div class="card card-b" data-msd="wait"><span class="spin"></span> Checking your backups…</div>`; }
  if(B.err === "nozip") return `${head}<div class="card card-b"><p class="small" style="margin:0 0 10px">Your server doesn't have PHP's zip extension switched on, so it can't make backups. Turn on <b>zip</b> in cPanel, Select PHP Version, Extensions. Until then, use Download a backup.</p><button class="btn sm" data-msd="retry">Check again</button></div>`;
  if(B.err === "auth") return `${head}<div class="card card-b"><p class="small" style="margin:0 0 10px">Sign in again to see the backups.</p><button class="btn sm" data-msd="retry">Check again</button></div>`;
  return `${head}<div class="card"><div class="si-row"><p class="small muted" style="margin:0">Your server saves a copy of everything the first time Crafticulum is opened each day, and keeps the last 14. Downloads for students are left out because they rebuild themselves.</p></div>
      ${B.list.length ? B.list.slice(0, 14).map(b => `<div class="si-row"><div class="si-main"><b>${esc(longDay(b.day))}</b></div><div class="si-stats"><span>${fmtSize(b.size)}</span></div><div class="si-acts"><a class="btn sm" href="../backup.php?a=get&amp;f=${encodeURIComponent(b.name)}" download>Download</a></div></div>`).join("") : `<div class="si-row"><p class="small" style="margin:0">No backups yet.</p></div>`}
      <div class="si-row"><button class="btn sm pri" data-msd="now" ${busy ? "disabled" : ""}>${busy ? "Backing up..." : "Back up now"}</button></div></div>${offsiteHtml()}`; }

/* ---------- students' names and answers ---------- */
function privHtml(){ if(!canSee()) return "";
  const head = sec("#7E3FBF", "Student data", "How long students' names and answers are kept on your server.");
  if(!isSA()) return `${head}<div class="card card-b"><p class="small muted" style="margin:0">Your super admin sets how long students' names and answers are kept.</p></div>`;
  if(!B){ load(); return `${head}<div class="card card-b" data-msd="wait"><span class="spin"></span> Loading…</div>`; }
  const d = B.days ?? 0;
  return `${head}<div class="card card-b"><label class="field" style="max-width:340px">Delete students' names and answers after<select class="in" id="msdDays">${KEEP.map(([v, t]) => `<option value="${v}" ${v === d ? "selected" : ""}>${t}</option>`).join("")}</select></label>
      <p class="small muted" style="margin:0 0 14px">This covers assessment and quiz hand-ins and live lesson progress. Scores already counted on the Results page stay, because they're percentages with no names. Live lesson progress is always cleared after a day.</p>
      <button class="btn sm danger" data-msd="purge">${arm ? "Delete every student answer now? This can't be undone" : "Delete all student answers now"}</button></div>`; }

export function html(tabId){ if(tabId !== "data" || !S.me) return ""; return dataHtml() + autoHtml() + privHtml(); }

export function wire(main, paint){ repaint = () => { if($("[data-msd]")) paint(); };
  if(main.dataset.wiredmsd) return; main.dataset.wiredmsd = "1";
  main.addEventListener("change", async e => { const t = e.target;
    if(t.id === "msdFile"){ const f = t.files && t.files[0]; t.value = ""; if(f) restore(f); return; }
    if(t.id !== "msdDays") return; const days = +t.value, label = t.selectedOptions[0].textContent;
    try{ const j = await call("retention", {days}); if(B) B.days = j.days; toast(days ? `Students' names and answers will be deleted after ${label}.${j.removed ? ` ${j.removed} older answer${j.removed === 1 ? " was" : "s were"} deleted now.` : ""}` : "Students' answers will be kept until you clear them."); }
    catch{ toast("Couldn't save that. Try again.", true); repaint(); } });
  main.addEventListener("click", async e => { const b = e.target.closest("[data-msd]"); if(!b) return; const k = b.dataset.msd, v = id => (($("#" + id) || {}).value || "").trim();
    if(k === "backup") return backup();
    if(k === "restore"){ const i = $("#msdFile"); if(i) i.click(); return; }
    if(k === "unit") return import("./unitfile.js?v=322").then(m => m.importOpen()).catch(() => toast("Couldn't open that. Reload the page and try again.", true));
    if(k === "retry"){ B = null; site = null; return repaint(); }
    if(k === "now"){ if(busy) return; busy = true; repaint();
      try{ const j = await call("now"); B.list = j.list || B.list; B.err = ""; toast("Backup made."); }
      catch(x){ B.err = (x && x.code) || "server"; toast(x && x.code === "nozip" ? "Your server can't make zip files. Turn on the zip extension in cPanel." : "Couldn't make the backup. Check the data folder can be written to.", true); }
      busy = false; return repaint(); }
    if(k === "purge"){
      /* press once to arm it, press again within four seconds to delete, the same two steps as the classic app. The text is swapped in place so nothing typed elsewhere on the page is lost */
      if(!arm){ arm = true; b.textContent = "Delete every student answer now? This can't be undone"; clearTimeout(armT); armT = setTimeout(() => { arm = false; const p = $('[data-msd="purge"]'); if(p) p.textContent = "Delete all student answers now"; }, 4000); return; }
      arm = false; clearTimeout(armT); b.disabled = true;
      try{ const j = await call("purge"); toast(`Deleted ${j.removed || 0} student answer${j.removed === 1 ? "" : "s"}.`); }catch{ toast("Couldn't delete them. Try again.", true); }
      return repaint(); }
    /* a copy off this server */
    if(k === "copy") return copy(v("msdLink"), "Link copied.");
    if(!["save", "stop", "send", "newlink", "nolink"].includes(k) || !B) return;
    try{
      if(k === "save"){ const url = v("msdUrl"), conf = {BACKUP_URL: url, BACKUP_USER: v("msdUser")}, pass = ($("#msdPass") || {}).value || ""; if(!url) return toast("Add the folder's address first.", true); if(pass) conf.BACKUP_PASS = pass;
        site = await auth("siteset", {conf}); const j = await call("list"); B.list = j.list || B.list; toast("Saved. Press Send a copy now to check it works."); }
      if(k === "stop"){ site = await auth("siteset", {conf: {BACKUP_URL: "", BACKUP_USER: "", BACKUP_PASS: ""}, clear: {BACKUP_PASS: 1}}); await call("list"); toast("Stopped. Copies are no longer sent."); }
      if(k === "send"){ offBusy = true; repaint(); const j = await call("send"); if(j.list) B.list = j.list; if(j.off && j.off.err) toast("That didn't work. " + j.off.err, true); else toast("Sent. Check the file is in your folder."); }
      if(k === "newlink" || k === "nolink"){ await call("token", {off: k === "nolink"}); toast(k === "nolink" ? "The link is switched off." : "New link made. Any old link has stopped working."); }
    }catch(x){ toast(x && x.code === "backupurl" ? "The address has to start with https://" : "Couldn't do that. Try again.", true); }
    offBusy = false; repaint(); }); }
