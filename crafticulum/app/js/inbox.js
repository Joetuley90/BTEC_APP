/* Admin, for super admins: the reports people send with Report a problem, and the thumbs up or down after builds and marking. */
import {$, esc, icon, auth, toast, isSuper} from "./core.js?v=250";

let box = null, fb = null, loading = false, err = "", showDone = false, replyTo = "";
const when = t => { const d = new Date((t > 2e10 ? t : t * 1000)); return isNaN(d) ? "" : d.toLocaleDateString("en-GB", {day: "numeric", month: "short"}) + ", " + d.toLocaleTimeString("en-GB", {hour: "2-digit", minute: "2-digit"}); };
const KIND = {problem: ["Problem", "red"], feedback: ["Idea", "blue"], support: ["Help", "orange"], enquiry: ["Enquiry", ""]};
const WHY = {basic: "Too basic", hard: "Too hard", criteria: "Missed the criteria", wrong: "Something was wrong", long: "Too long", other: "Something else", harsh: "Too harsh", generous: "Too generous", missed: "Missed evidence"};

async function load(){ loading = true; try{ const [a, b] = await Promise.all([auth("inbox"), auth("feedbacklist").catch(() => null)]); box = (a.inbox || []).slice().sort((x, y) => (y.at || 0) - (x.at || 0)); fb = b; err = ""; }catch{ err = "Couldn't load the reports just now."; box = []; } loading = false; paint(); }
const paint = () => { const c = $("#inboxCard"); if(c) c.outerHTML = card(); };

export function card(){ if(!isSuper()) return ""; if(!box){ if(!loading) load(); return `<div id="inboxCard"><div class="sec"><span style="background:#C8102E"></span><h2>Reports and feedback</h2></div><div class="card card-b"><span class="spin"></span> Loading…</div></div>`; }
  const open = box.filter(m => !m.done), list = showDone ? box : open;
  const thumbs = fb && fb.n ? `<div class="card card-b" style="margin-bottom:12px"><div class="ib-h"><b>Thumbs in the last 30 days</b><span class="pill green">👍 ${fb.good}</span><span class="pill ${fb.n - fb.good ? "red" : ""}">👎 ${fb.n - fb.good}</span></div>
      ${(fb.kinds || []).length ? `<p class="small muted" style="margin:8px 0 0">${fb.kinds.map(k => `${esc(k.kind === "marking" ? "Marking" : k.kind === "lesson" ? "Lessons" : k.kind)}: ${k.good} of ${k.n} up`).join(" · ")}</p>` : ""}
      ${Object.keys(fb.why || {}).length ? `<div class="cl-sum">${Object.entries(fb.why).sort((a, b) => b[1] - a[1]).map(([k, n]) => `<span class="pill">${esc(WHY[k] || k)} ${n}</span>`).join("")}</div>` : ""}
      ${(fb.recent || []).length ? `<div class="ib-notes">${fb.recent.map(r => `<div class="xrow"><span><b>${esc(r.note)}</b><small class="muted">${esc(WHY[r.why] || "")}${r.subject ? " · " + esc(r.subject) + (r.level ? " " + esc(r.level) : "") : ""} · ${esc(when(r.t))}</small></span></div>`).join("")}</div>` : ""}
      <p class="small muted" style="margin:10px 0 0">Notes that people ticked for the roadmap are under Ideas sent in on the <a href="#roadmap">Roadmap</a>.</p></div>` : `<div class="card card-b" style="margin-bottom:12px"><span class="small muted">No thumbs up or down in the last 30 days. People see the question after a lesson is built and after a piece is marked.</span></div>`;
  return `<div id="inboxCard"><div class="sec"><span style="background:#C8102E"></span><h2>Reports and feedback</h2><p>${open.length} to look at</p></div>${thumbs}
    <div class="card card-b"><div class="ib-h"><b>Reports</b>${open.length ? `<span class="pill red">${open.length} open</span>` : `<span class="pill green">All done</span>`}<label class="rgk small" style="padding:0;margin-left:auto"><input type="checkbox" id="ibDone" ${showDone ? "checked" : ""}> Show done</label><button class="btn sm ghost" data-ib="reload" aria-label="Check for new reports">Check again</button></div>
    ${err ? `<p class="small" style="color:#B4410E">${esc(err)}</p>` : ""}
    ${list.length ? list.map(m => { const k = KIND[m.kind] || KIND.enquiry; return `<div class="ib-row ${m.done ? "done" : ""}"><div class="ib-top"><span class="pill ${k[1]}">${k[0]}</span><b>${esc(m.name || m.email || "Someone")}</b><span class="small muted">${esc(m.org || "")}${m.org ? " · " : ""}${esc(when(m.at))}</span></div>
        <p class="ib-msg">${esc(m.msg || "").replace(/\n/g, "<br>")}</p><p class="small muted ib-meta">${m.page ? "Page: " + esc(m.page) : ""}${m.page && m.browser ? "<br>" : ""}${m.browser ? esc(m.browser) : ""}</p>
        ${(m.replies || []).map(r => `<p class="ib-reply"><b>You replied</b> ${esc(when(r.at || 0))}<br>${esc(r.text || "").replace(/\n/g, "<br>")}</p>`).join("")}
        ${replyTo === m.id ? `<form class="ib-form" data-ibform="${esc(m.id)}"><label class="vh" for="ibText">Your reply</label><textarea class="in" id="ibText" rows="4" maxlength="4000" required placeholder="It's emailed to ${esc(m.email || "them")}"></textarea><div class="cl-row"><button class="btn sm pri">Send the reply</button><button type="button" class="btn sm ghost" data-ib="noreply">Cancel</button></div></form>` :
        `<div class="cl-row">${m.shot ? `<a class="btn sm" href="../auth.php?a=shot&id=${encodeURIComponent(m.id)}" target="_blank" rel="noopener">Screenshot</a>` : ""}${m.email ? `<button class="btn sm" data-ib="reply" data-id="${esc(m.id)}">Reply</button>` : ""}<button class="btn sm" data-ib="${m.done ? "undo" : "done"}" data-id="${esc(m.id)}">${m.done ? "Open again" : "Done"}</button><button class="btn sm ghost" data-ib="del" data-id="${esc(m.id)}">Delete</button></div>`}</div>`; }).join("") : `<p class="small muted" style="margin:12px 0 0">${box.length ? "Nothing open. Tick Show done to see the rest." : "No reports yet. People send them from Report a problem in the menu."}</p>`}</div></div>`; }

let wired = null;
export function wire(main){ if(wired === main && main.dataset.wiredi) return; wired = main; main.dataset.wiredi = "1";
  main.addEventListener("change", e => { if(e.target.id === "ibDone"){ showDone = e.target.checked; paint(); } });
  main.addEventListener("submit", async e => { const f = e.target.closest("form.ib-form"); if(!f) return; e.preventDefault(); e.stopPropagation(); const id = f.dataset.ibform, text = f.querySelector("textarea").value.trim(); if(text.length < 2) return;
    try{ const j = await auth("inboxreply", {id, text, done: true}); if(j.inbox) box = j.inbox.slice().sort((x, y) => (y.at || 0) - (x.at || 0)); else { const m = box.find(x => x.id === id); if(m){ m.replies = [...(m.replies || []), {at: Date.now() / 1000, text}]; m.done = true; } } replyTo = ""; toast("Reply sent by email."); }
    catch(x){ toast(x.code === "nomail" ? "Email isn't set up on this site, so replies can't be sent from here." : x.code === "many" ? "That's a lot of replies. Email them instead." : "Couldn't send the reply.", true); } paint(); }, true);
  main.addEventListener("click", async e => { const b = e.target.closest("#inboxCard button[data-ib]"); if(!b) return; const k = b.dataset.ib, id = b.dataset.id;
    if(k === "reload"){ box = null; return paint(); } if(k === "reply"){ replyTo = id; paint(); const t = $("#ibText"); if(t) t.focus(); return; } if(k === "noreply"){ replyTo = ""; return paint(); }
    if(k === "del" && !confirm("Delete this report for good? This can't be undone.")) return;
    try{ const j = await auth("inboxset", k === "del" ? {id, del: true} : {id, done: k === "done"}); if(j.inbox) box = j.inbox.slice().sort((x, y) => (y.at || 0) - (x.at || 0)); else if(k === "del") box = box.filter(m => m.id !== id); else { const m = box.find(x => x.id === id); if(m) m.done = k === "done"; } toast(k === "del" ? "Deleted" : k === "done" ? "Marked as done" : "Open again"); }
    catch{ toast("Couldn't save that.", true); } paint(); }); }
export function leave(){ box = null; fb = null; replyTo = ""; }
