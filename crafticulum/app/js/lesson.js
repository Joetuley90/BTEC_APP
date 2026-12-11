/* A lesson as a page, Notion style: properties, the aim in a callout, the slides, the plan you can open and close, a checklist and resources. */
import {S, $, $$, esc, icon, lessonById, saveLesson, myBits, saveBits, toast, isLead} from "./core.js?v=238";
import {go} from "./main.js?v=238";
import * as eng from "./engine.js?v=238";
import * as imp from "./improve.js?v=238";

/* the slides for the board, worked out from the lesson */
export function slidesOf(L){ const out = [], o = L.objectives || {};
  out.push({k: "title", bg: "#1F2330", h: L.title, sub: [L.meta && L.meta.unit, L.meta && L.meta.length].filter(Boolean).join(" · ")});
  if(o.all) out.push({k: "obj", bg: "#2F6FDB", h: "Today you will", list: [o.all, o.most, o.some].filter(Boolean)});
  if(L.starter) out.push({k: "starter", bg: "#D4461E", tag: "Starter · 5 minutes", h: L.starter.title || "Starter", body: L.starter.prompt, list: L.starter.instructions || [], timer: 300});
  if((L.steps || []).length) out.push({k: "steps", bg: "#0F7C86", h: "What to do", list: L.steps, done: L.doneBy || []});
  (L.tasks || []).forEach((t, i) => out.push({k: "task", bg: "#0B8A4C", tag: `Task ${i + 1}${t.mins ? " · " + t.mins + " minutes" : ""}`, h: t.title, body: t.goal, list: t.steps || [], tip: t.tip, stretch: t.stretch, timer: (t.mins || 0) * 60}));
  (L.quiz || []).forEach((q, i) => out.push({k: "quiz", bg: "#7E3FBF", tag: `Quick quiz · ${i + 1} of ${L.quiz.length}`, h: q.q, opts: q.options, ans: q.answer, why: q.why}));
  if(L.plenary) out.push({k: "plenary", bg: "#C25E00", tag: "Plenary", h: L.plenary.title || "Plenary", body: L.plenary.prompt, list: L.plenary.instructions || []});
  return out; }

let draftL = null;
const PLAN_COL = ["#FFC94D", "#2F6FDB", "#0B8A4C", "#7E3FBF", "#0F7C86", "#D4461E", "#C25E00"];
/* ---------- Download and Share. The files and links are made by the same code as always (engine.js); everything you see is here ---------- */
const DL = [["deck", "PowerPoint", "On your institution's template, with the quiz QR", "slides"], ["lp", "Lesson plan form", "Your institution's Word form, filled in from this lesson", "doc"], ["sheets", "Worksheets", "A task sheet for each task, in Word", "doc"], ["support", "Support worksheets", "Simpler steps and sentence starters, in Word", "doc"], ["cover", "Cover lesson pack", "A word-for-word script a cover teacher can follow, in Word", "doc"]];
const SH = [["lesson", "Student page", "The objectives, tasks and independent study, with the downloads. A link and a QR code."], ["lquiz", "Quiz for students", "The exit quiz as a link. Marked straight away, with every result here."], ["cover", "Cover teacher view", "Your plan, the answers, worksheets and a simple board view. Read-only, and not for students."], ["live", "Go live on the board", "Students' pages follow the slide and task you're showing."]];
function menus(L){ const has = k => k === "sheets" || k === "support" ? (L.tasks || []).length : k === "lquiz" ? (L.quiz || []).length : true;
  const item = (k, t, d, kind) => `<button class="mi" data-${kind}="${k}"><b>${t}</b><small>${d}</small></button>`;
  return `<details class="ddm"><summary class="btn">${icon("download", 15)} Download</summary><div class="ddm-p">${DL.filter(x => has(x[0])).map(x => item(x[0], x[1], x[2], "dl")).join("")}</div></details>
    <details class="ddm"><summary class="btn">${icon("share", 15)} Share</summary><div class="ddm-p">${SH.filter(x => has(x[0])).map(x => item(x[0], x[1], x[2], "sh")).join("")}</div></details>`; }
const DONE_RX = /saved|couldn'?t|didn'?t|blocked|isn'?t available|failed|not accepted/i;
async function download(id, k){ const t = DL.find(x => x[0] === k), j = eng.job(t[1], k === "deck" ? "Building the PowerPoint…" : k === "cover" ? "Writing the cover lesson pack. This can take up to a minute…" : "Making the Word file…");
  let last = ""; const obs = new MutationObserver(() => { last = ($("#jobSay") || {}).textContent || ""; if(waiting && DONE_RX.test(last)){ obs.disconnect(); j.end(!/couldn'?t|didn'?t|blocked|isn'?t|failed|not accepted/i.test(last)); } });
  let waiting = false; const box = $("#jobSay"); if(box) obs.observe(box, {childList: true, characterData: true, subtree: true});
  try{ const out = await eng.run(id, k === "support" ? "sheets" : k, k === "support" ? {support: true} : {});
    if(!out.ok){ obs.disconnect(); return j.end(false, out.msg || "That didn't work. Try again."); }
    if(out.later && !DONE_RX.test(last)){ waiting = true; setTimeout(() => { if(waiting){ obs.disconnect(); j.end(true, DONE_RX.test(last) ? "" : "Your download should have started."); } }, 90000); return; }
    obs.disconnect(); j.end(!/couldn'?t|didn'?t|failed|not accepted/i.test(last), DONE_RX.test(last) ? "" : t[1] + " saved."); if(k === "support") eng.refreshLater(); }
  catch(e){ obs.disconnect(); j.end(false, e.message || "That didn't work."); } }

/* the share panel */
let SS = null;
function qrInto(box, text){ if(!box || !text) return; const draw = () => { box.innerHTML = ""; try{ new window.QRCode(box, {text, width: 168, height: 168}); }catch{ box.textContent = ""; } };
  if(window.QRCode) return draw(); const sc = document.createElement("script"); sc.src = "https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js"; sc.onload = draw; document.head.appendChild(sc); }
const shareCall = async (a, id, body) => { const r = await fetch("../share.php?a=" + a + "&id=" + encodeURIComponent(id), {method: "POST", headers: {"Content-Type": "application/json"}, credentials: "same-origin", body: JSON.stringify(body || {})}); const j = await r.json().catch(() => ({})); if(!r.ok) throw new Error(j.error || "share"); return j; };
function shareHtml(){ const s = SS, t = SH.find(x => x[0] === s.kind), I = eng.info() || {}, url = (I.urls || {})[s.kind] || "", quiz = s.kind === "lquiz";
  const msg = s.msg ? `<p class="small" style="margin:10px 0 0;color:${s.bad ? "var(--red)" : "var(--green)"}" role="status">${esc(s.msg)}</p>` : "";
  let body;
  if(s.busy) body = `<div class="empty"><span class="spin"></span><b style="margin-top:10px">${esc(s.busyText || "Making the link…")}</b></div>`;
  else if(!url) body = `<div class="empty"><b>${s.draft ? "Not shared yet" : "No link yet"}</b>${esc(s.msg || "")}${s.draft ? "" : `<p><button class="btn pri" data-sx="make">Make the link</button></p>`}</div>`;
  else body = `<div class="sh-grid"><div><label class="field">The link<div class="hurl" style="margin:4px 0 0"><input class="in" readonly value="${esc(url)}" aria-label="The link"><button class="btn sm pri" data-sx="copy">Copy</button><a class="btn sm" href="${esc(url)}" target="_blank" rel="noopener">Open</a></div></label>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px"><button class="btn sm" data-sx="msg">Copy a message with it</button><button class="btn sm" data-sx="make">Update the page</button><button class="btn sm ${s.arm ? "danger" : "ghost"}" data-sx="stop">${s.arm ? "Press again to stop sharing" : "Stop sharing"}</button></div>
      ${quiz ? `<div class="srow" style="margin-top:10px"><div><b>Taking answers</b><small>Turn off to stop hand-ins</small></div><label class="switch" style="border:0;padding:0"><span class="vh">Taking answers</span><input type="checkbox" id="sxOpen" ${I.quizOpen !== false ? "checked" : ""}><i></i></label></div>
      <div class="srow"><div><b>Show the right answers after handing in</b></div><label class="switch" style="border:0;padding:0"><span class="vh">Show the right answers</span><input type="checkbox" id="sxShow" ${I.quizShowAnswers ? "checked" : ""}><i></i></label></div>` : ""}</div>
      <div class="sh-qr"><div id="sxQr"></div><small class="muted">Put this on the board</small></div></div>
    ${quiz ? `<div class="sh-rh"><b>Results</b><span class="muted small">${s.results ? s.results.length : 0} handed in</span><span style="margin-left:auto;display:flex;gap:6px;flex-wrap:wrap"><button class="btn sm" data-sx="refresh">Refresh</button>${(s.results || []).length ? `<button class="btn sm" data-sx="csv">Download</button><button class="btn sm ${s.armClear ? "danger" : "ghost"}" data-sx="clear">${s.armClear ? "Press again to clear" : "Clear"}</button>` : ""}</span></div>
      ${(s.results || []).length ? `<div class="card tblwrap"><table class="tbl"><thead><tr><th>Name</th><th>Score</th><th>Handed in</th></tr></thead><tbody>${s.results.map(r => `<tr><td>${esc(r.name)}</td><td><b>${r.score}</b> / ${r.of}</td><td class="small muted">${esc(new Date(r.at * 1000).toLocaleString("en-GB", {day: "numeric", month: "short", hour: "2-digit", minute: "2-digit"}))}</td></tr>`).join("")}</tbody></table></div>` : `<p class="small muted">Nobody has handed in yet.</p>`}` : ""}`;
  return `<div class="smodal-in"><div class="tsheet-h"><div style="flex:1"><b>${esc(t[1])}</b><div class="small muted">${esc(t[2])}</div></div><button class="btn sm" id="sxClose">Close</button></div><div class="smodal-b">${body}${msg}</div></div>`; }
function sharePaint(){ const m = $("#shareSheet"); if(!m || !SS) return; m.innerHTML = shareHtml(); const I = eng.info() || {}, url = (I.urls || {})[SS.kind]; if(url && !SS.busy) qrInto($("#sxQr"), url);
  $("#sxClose").onclick = closeShare; }
function closeShare(){ $("#shareWrap")?.remove(); SS = null; }
async function publish(){ const s = SS; s.busy = true; s.busyText = s.kind === "lesson" ? "Getting the PowerPoint and worksheets ready for students…" : s.kind === "cover" ? "Getting the plan, answers and downloads ready…" : "Making the link…"; s.msg = ""; sharePaint();
  const out = await eng.run(s.lid, "publish", {kind: s.kind}); s.busy = false; s.bad = !out.ok; s.draft = !!out.draft; s.msg = out.ok ? "" : out.msg || "Couldn't make the link."; if(out.ok) eng.refreshLater(); sharePaint(); if(out.ok && s.kind === "lquiz") results(); }
async function results(){ const I = eng.info() || {}; if(!SS || !I.quizShareId) return; try{ const r = await shareCall("results", I.quizShareId); SS.results = r.results || []; }catch{ SS.results = SS.results || []; } sharePaint(); }
async function openShare(id, kind){ closeShare(); SS = {lid: id, kind, busy: true, busyText: "Opening…", msg: "", results: null};
  document.body.insertAdjacentHTML("beforeend", `<div class="tsheet" id="shareWrap" role="dialog" aria-modal="true"><div class="smodal" id="shareSheet"></div></div>`);
  const wrap = $("#shareWrap"); wrap.onclick = e => { if(e.target.id === "shareWrap") closeShare(); };
  wrap.addEventListener("click", shareClick); wrap.addEventListener("change", shareChange); sharePaint();
  try{ await eng.prepare(id); }catch(e){ SS.busy = false; SS.bad = true; SS.msg = e.message; return sharePaint(); }
  const I = eng.info() || {}; SS.busy = false;
  if(!(I.urls || {})[kind] || kind === "lquiz") return publish();   // a quiz is always sent fresh, so its questions match the lesson
  sharePaint(); }
async function shareClick(e){ const b = e.target.closest("[data-sx]"); if(!b || !SS) return; const s = SS, k = b.dataset.sx, I = eng.info() || {}, url = (I.urls || {})[s.kind] || "", L = (lessonById(s.lid) || {get: () => ({})}).get() || {};
  if(k === "make") return publish();
  if(k === "copy" || k === "msg"){ const text = k === "copy" ? url : s.kind === "cover" ? `Cover for "${L.title}". The plan, answers, worksheets and a board view are all here:\n${url}` : s.kind === "lesson" ? `Here's today's lesson, "${L.title}", with the tasks and independent study:\n${url}` : `Here's the quiz for "${L.title}". Type your name, answer every question and hand in:\n${url}`;
    try{ await navigator.clipboard.writeText(text); s.msg = k === "copy" ? "Link copied." : "Message copied."; s.bad = false; }catch{ s.msg = "Select the link and copy it."; s.bad = true; } return sharePaint(); }
  if(k === "stop"){ if(!s.arm){ s.arm = true; sharePaint(); setTimeout(() => { if(SS === s && s.arm){ s.arm = false; sharePaint(); } }, 4000); return; } s.arm = false; s.busy = true; s.busyText = "Stopping…"; sharePaint();
    const out = await eng.run(s.lid, "stop", {kind: s.kind}); s.busy = false; s.msg = out.ok ? "Sharing stopped. The old link no longer works." : out.msg; s.bad = !out.ok; eng.refreshLater(); return sharePaint(); }
  if(k === "refresh") return results();
  if(k === "csv"){ const rows = [["Name", "Score", "Out of", "Handed in"], ...(s.results || []).map(r => [r.name, r.score, r.of, new Date(r.at * 1000).toLocaleString("en-GB")])];
    const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n"), a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], {type: "text/csv"})); a.download = (L.title || "Quiz") + " results.csv"; a.click(); return; }
  if(k === "clear"){ if(!s.armClear){ s.armClear = true; sharePaint(); setTimeout(() => { if(SS === s && s.armClear){ s.armClear = false; sharePaint(); } }, 4000); return; } s.armClear = false;
    try{ await shareCall("clear", I.quizShareId); s.results = []; s.msg = "Results cleared."; s.bad = false; }catch{ s.msg = "Couldn't clear the results."; s.bad = true; } return sharePaint(); } }
async function shareChange(e){ if(!SS || !["sxOpen", "sxShow"].includes(e.target.id)) return; const body = e.target.id === "sxOpen" ? {open: e.target.checked} : {showAnswers: e.target.checked};
  const out = await eng.run(SS.lid, "settings", {body}); SS.msg = out.ok ? (e.target.id === "sxOpen" ? (e.target.checked ? "Taking answers again." : "Closed. Students can't hand in until you open it.") : (e.target.checked ? "Students will see the right answers after handing in." : "Right answers are hidden.")) : "Couldn't change that."; SS.bad = !out.ok; sharePaint(); }
document.addEventListener("keydown", e => { if(e.key === "Escape" && SS) closeShare(); });
document.addEventListener("click", e => { if(!e.target.closest(".ddm")) $$(".ddm[open]").forEach(d => d.removeAttribute("open")); });
export function render(r){ if(r.q.get("edit")) return editor(r); draftL = null; const it = lessonById(r.id); if(!it) return `<div class="empty"><b>That lesson isn't here</b>It may have been deleted, or it belongs to another department.<p><a class="btn" href="#library">Go to the library</a></p></div>`;
  const L = it.get(); if(!L) return `<div class="empty"><b>That lesson couldn't be read</b></div>`; const m = L.meta || {}, o = L.objectives || {}, st = m.status || "", bits = myBits(), prep = bits.prep[L.id] || [];
  const prop = (k, v) => `<div class="prow"><span>${k}</span><div>${v}</div></div>`;
  const slides = slidesOf(L);
  return `<article class="doc"><div class="doc-cover"></div><div class="doc-in">
  <div class="doc-icon">${icon("lessons", 34, "#fff")}</div>
  <div class="doc-top"><h1>${esc(L.title)}</h1><div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn" href="#lesson/${encodeURIComponent(L.id)}?edit=1">${icon("edit", 15)} Edit</a><a class="btn pri" href="#board/${encodeURIComponent(L.id)}">${icon("play", 15)} Teach this</a>${menus(L)}</div></div>
  <div class="props-tbl">${prop("Unit", esc(m.unit || ""))}${prop("Level", esc([m.course, m.level].filter(Boolean).join(" ")))}${prop("Criteria", (m.criteria || []).map(c => `<span class="pill">${esc(c)}</span>`).join(" ") || '<span class="muted">None</span>')}${prop("Length", esc(m.length || ""))}
    ${prop("Status", `<span class="seg" role="group" aria-label="Status"><button data-st="draft" aria-pressed="${st === "draft"}">Draft</button><button data-st="ready" aria-pressed="${st !== "draft"}">Ready</button></span>${it.pending ? ' <span class="pill orange">Waiting for approval</span>' : ""}`)}${prop("Made by", esc((m.author && m.author.name) || it.author || ""))}</div>
  ${o.all ? `<div class="callout"><span>💡</span><div><b>By the end</b><ul>${["all", "most", "some"].filter(k => o[k]).map(k => `<li><b>${{all: "Everyone", most: "Most", some: "Some"}[k]}:</b> ${esc(o[k])}</li>`).join("")}</ul></div></div>` : ""}
  ${imp.card(L, (L.tasks || []).length > 0)}
  <h2>Slides</h2><div class="strip-slides">${slides.map((s, i) => `<a class="mini" style="background:${s.bg}" href="#board/${encodeURIComponent(L.id)}?s=${i}"><small>${esc(s.tag || "")}</small>${esc(s.h)}</a>`).join("")}</div>
  <h2>The plan</h2>${(L.plan || []).map((p, i) => `<details class="tog" ${i < 2 ? "open" : ""}><summary><i style="background:${PLAN_COL[i % PLAN_COL.length]}"></i><b>${esc(p.time || "")}</b> ${esc(p.activity.split(/[.:]/)[0].slice(0, 70))}<span>${p.mins ? p.mins + " min" : ""}${p.criteria ? " · " + esc(p.criteria) : ""}</span></summary><p>${esc(p.activity)}</p></details>`).join("")}
  ${L.starter ? `<h2>Starter</h2><details class="tog" open><summary><i style="background:#FFC94D"></i><b>${esc(L.starter.title || "Starter")}</b></summary><p>${esc(L.starter.prompt || "")}</p>${(L.starter.instructions || []).length ? `<ul>${L.starter.instructions.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}${L.starter.answers ? `<p class="muted"><b>Answers:</b> ${esc(L.starter.answers)}</p>` : ""}</details>` : ""}
  ${(L.teach || []).length ? `<h2>Teaching</h2>${L.teach.map(t => `<details class="tog"><summary><i style="background:#2F6FDB"></i><b>${esc(t.title || "Teaching")}</b><span>${t.mins ? t.mins + " min" : ""}${t.criteria ? " · " + esc(t.criteria) : ""}</span></summary>${t.explain ? `<p>${esc(t.explain)}</p>` : ""}${(t.points || []).length ? `<ul>${t.points.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}${(t.terms || []).length ? `<p><b>Key words:</b> ${t.terms.map(k => `<b>${esc(k.term)}</b>: ${esc(k.meaning)}`).join("; ")}</p>` : ""}${t.example ? `<p><b>Example:</b> ${esc(t.example)}</p>` : ""}${t.ask ? `<p><b>Ask:</b> ${esc(t.ask)}${t.answer ? ` <span class="muted">(${esc(t.answer)})</span>` : ""}</p>` : ""}</details>`).join("")}` : ""}
  ${(L.tasks || []).length ? `<h2>Tasks</h2>${L.tasks.map((t, i) => `<details class="tog"><summary><i style="background:#0B8A4C"></i><b>Task ${i + 1}: ${esc(t.title)}</b><span>${t.mins ? t.mins + " min" : ""}${t.criteria ? " · " + esc(t.criteria) : ""}</span></summary>${t.goal ? `<p><b>Goal:</b> ${esc(t.goal)}</p>` : ""}<ol>${(t.steps || []).map(x => `<li>${esc(x)}</li>`).join("")}</ol>${(t.check || []).length ? `<p><b>Before you move on:</b> ${t.check.map(esc).join("; ")}</p>` : ""}${t.tip ? `<p><b>Tip:</b> ${esc(t.tip)}</p>` : ""}${t.stretch ? `<p><b>Stretch:</b> ${esc(t.stretch)}</p>` : ""}${t.support && (t.support.steps || []).length ? `<div class="supv"><b>Support version</b><ol>${t.support.steps.map(x => `<li>${esc(x)}</li>`).join("")}</ol>${(t.support.starters || []).length ? `<p><b>Sentence starters:</b> ${t.support.starters.map(esc).join(" / ")}</p>` : ""}${(t.support.words || []).length ? `<p><b>Word bank:</b> ${t.support.words.map(w => `<b>${esc(w.term)}</b> ${esc(w.meaning)}`).join("; ")}</p>` : ""}</div>` : ""}</details>`).join("")}` : ""}
  ${(L.quiz || []).length ? `<h2>Exit quiz</h2>${L.quiz.map((q, i) => `<details class="tog"><summary><i style="background:#7E3FBF"></i><b>${i + 1}. ${esc(q.q)}</b></summary><ol type="A">${q.options.map((x, j) => `<li ${j === q.answer ? 'style="font-weight:800;color:var(--green)"' : ""}>${esc(x)}</li>`).join("")}</ol>${q.why ? `<p class="muted">${esc(q.why)}</p>` : ""}</details>`).join("")}` : ""}
  ${L.stretch || L.support ? `<h2>Stretch and support</h2>${L.stretch ? `<div class="callout blue"><span>🚀</span><div><b>Stretch</b><p>${esc(L.stretch)}</p></div></div>` : ""}${L.support ? `<div class="callout green"><span>🤝</span><div><b>Support</b><p>${esc(L.support)}</p></div></div>` : ""}` : ""}
  ${L.study ? `<h2>Independent study</h2><details class="tog"><summary><i style="background:#0F7C86"></i><b>${esc(L.study.title || "After the lesson")}</b><span>${L.study.mins ? L.study.mins + " min" : ""}</span></summary>${L.study.goal ? `<p>${esc(L.study.goal)}</p>` : ""}<ol>${(L.study.steps || []).map(x => `<li>${esc(x)}</li>`).join("")}</ol>${L.study.bring ? `<p><b>Bring next lesson:</b> ${esc(L.study.bring)}</p>` : ""}</details>` : ""}
  <h2>Before the lesson</h2><div class="checks">${prep.map((p, i) => `<label class="chk"><input type="checkbox" data-prep="${i}" ${p.done ? "checked" : ""}><span>${esc(p.t)}</span></label>`).join("")}<form id="prepAdd" class="chk-add"><input class="in" id="prepT" placeholder="Add a job, for example: print 10 worksheets" autocomplete="off"><button class="btn sm">Add</button></form></div>
  <h2>Make something for it</h2><div class="makes">${[["worksheet", "Worksheet", "#2F6FDB"], ["quiz", "Quiz", "#7E3FBF"], ["flash", "Flashcards", "#0F7C86"], ["differ", "Easier or harder version", "#C25E00"]].map(([id, n, c]) => `<a class="make" href="#tools?tool=${id}&topic=${encodeURIComponent(L.title)}"><span style="background:${c}"></span>${n}</a>`).join("")}</div>
  </div></article>`;
}
export function after(r){ if(r.q.get("edit")) return editAfter(r); const main = $("#main"), it = lessonById(r.id); if(!it) return;
  setTimeout(() => { if(location.hash.startsWith("#lesson/") && !r.q.get("edit")) eng.prepare(it.id).catch(() => {}); }, 1200);   // the downloads are ready before you ask
  main.addEventListener("click", e => { const b = e.target.closest("[data-dl],[data-sh]"); if(!b) return; b.closest("details")?.removeAttribute("open");
    if(b.dataset.dl) return download(it.id, b.dataset.dl); if(b.dataset.sh === "live") return go("board", it.id, {live: 1}); openShare(it.id, b.dataset.sh); });
  main.onclick = async e => { const ib = e.target.closest("[data-imp],[data-undo],[data-ver]");
    if(ib){ const L = it.get(); const redraw = () => { const c = $("#improve"); if(c) c.outerHTML = imp.card(it.get(), (it.get().tasks || []).length > 0); };
      if(ib.dataset.imp){ const steer = ($("#impSteer") || {}).value || ""; await imp.run(ib.dataset.imp, L, steer.trim(), redraw); if(!imp.isBusy()) go("lesson", r.id); return; }
      try{ await imp.restore(L, ib.dataset.ver != null ? +ib.dataset.ver : 0); toast("Brought back. The version you had is in Earlier versions."); go("lesson", r.id); }catch{ toast("Couldn't bring that back.", true); } return; }
    const b = e.target.closest("button[data-st]"); if(!b) return; const L = it.get(); L.meta = L.meta || {}; L.meta.status = b.dataset.st === "draft" ? "draft" : "";
    try{ await saveLesson(L); toast(b.dataset.st === "draft" ? "Marked as a draft" : "Marked as ready"); go("lesson", r.id); }catch(err){ toast(err.status === 403 ? "Only the person who made it, or someone who can edit lessons, can change it." : "Couldn't save that.", true); } };
  main.onchange = async e => { const x = e.target; if(x.dataset.prep == null) return; const m = myBits(), list = m.prep[r.id] || []; if(list[+x.dataset.prep]) list[+x.dataset.prep].done = x.checked; m.prep[r.id] = list; await saveBits(m).catch(() => toast("Couldn't save that.", true)); };
  main.onsubmit = async e => { if(e.target.id !== "prepAdd") return; e.preventDefault(); const t = $("#prepT").value.trim(); if(!t) return; const m = myBits(); (m.prep[r.id] = m.prep[r.id] || []).push({t: t.slice(0, 140), done: false}); try{ await saveBits(m); go("lesson", r.id); }catch{ toast("Couldn't save that.", true); } };
}

/* ---------- editing the whole lesson ---------- */
const lines = a => (a || []).join("\n"), unlines = t => String(t || "").split("\n").map(x => x.trim()).filter(Boolean);
const ta = (name, val, rows, label) => `<label class="field">${label}<textarea class="in" name="${name}" rows="${rows || 2}">${esc(val || "")}</textarea></label>`;
const inp = (name, val, label, type) => `<label class="field">${label}<input class="in" name="${name}" ${type ? `type="${type}"` : ""} value="${esc(val ?? "")}"></label>`;
function editor(r){ const it = lessonById(r.id); if(!it) return `<div class="empty"><b>That lesson isn't here</b></div>`; if(!draftL || draftL.id !== r.id) draftL = JSON.parse(JSON.stringify(it.get())); const L = draftL, o = L.objectives || {}, st = L.starter || {}, pl = L.plenary || {};
  return `<div class="ph" style="margin-top:6px"><div><h1>Editing: ${esc(L.title)}</h1><p>Change anything, then save. One line for each step or option.</p></div><div style="display:flex;gap:8px"><a class="btn" href="#lesson/${encodeURIComponent(L.id)}">Cancel</a><button class="btn pri" form="lEdit">Save the lesson</button></div></div>
  <form id="lEdit" class="stack">
  <div class="card card-b">${inp("title", L.title, "Title")}${ta("o_all", o.all, 1, "Everyone will (Pass)")}${ta("o_most", o.most, 1, "Most will (Merit)")}${ta("o_some", o.some, 1, "Some will (Distinction)")}</div>
  <div class="card card-b"><h2 class="eh">Starter</h2>${inp("s_title", st.title, "Title")}${ta("s_prompt", st.prompt, 2, "What students see")}${ta("s_ins", lines(st.instructions), 3, "Instructions")}${ta("s_ans", st.answers, 2, "Answers")}</div>
  <div class="card card-b"><h2 class="eh">The plan</h2><div id="planRows">${(L.plan || []).map((p, i) => `<div class="erow"><input class="in" name="p_time_${i}" value="${esc(p.time || "")}" aria-label="Time" style="width:80px"><input class="in num" type="number" name="p_mins_${i}" value="${p.mins || ""}" aria-label="Minutes"><input class="in" name="p_crit_${i}" value="${esc(p.criteria || "")}" aria-label="Criteria" style="width:90px"><textarea class="in" name="p_act_${i}" rows="2" aria-label="Activity">${esc(p.activity || "")}</textarea><button type="button" class="btn sm ghost" data-rm="plan" data-i="${i}" aria-label="Remove this row">✕</button></div>`).join("")}</div><button type="button" class="btn sm" data-add="plan">${icon("plus", 14)} Add a row</button></div>
  <div class="card card-b"><h2 class="eh">What to do</h2>${ta("steps", lines(L.steps), 4, "Steps on the board")}${ta("doneBy", lines(L.doneBy), 3, "Done by the end")}</div>
  ${(L.tasks || []).map((t, i) => `<div class="card card-b"><h2 class="eh">Task ${i + 1} <button type="button" class="btn sm ghost" data-rm="task" data-i="${i}">Remove</button></h2>${inp("t_title_" + i, t.title, "Title")}<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">${inp("t_mins_" + i, t.mins, "Minutes", "number")}${inp("t_crit_" + i, t.criteria, "Criteria")}</div>${ta("t_goal_" + i, t.goal, 2, "Goal")}${ta("t_steps_" + i, lines(t.steps), 4, "Steps")}${ta("t_check_" + i, lines(t.check), 2, "Before you move on")}${ta("t_tip_" + i, t.tip, 1, "Tip")}${ta("t_stretch_" + i, t.stretch, 1, "Stretch")}</div>`).join("")}
  <button type="button" class="btn" data-add="task">${icon("plus", 15)} Add a task</button>
  <div class="card card-b"><h2 class="eh">Exit quiz</h2>${(L.quiz || []).map((q, i) => `<div class="qedit">${ta("q_q_" + i, q.q, 1, "Question " + (i + 1))}${ta("q_o_" + i, lines(q.options), 4, "Options, one on each line")}<div style="display:grid;grid-template-columns:160px 1fr auto;gap:10px;align-items:end"><label class="field">Right answer<select class="in" name="q_a_${i}">${(q.options || []).map((x, j) => `<option value="${j}" ${j === q.answer ? "selected" : ""}>${"ABCD"[j] || j + 1}</option>`).join("")}</select></label>${ta("q_w_" + i, q.why, 1, "Why")}<button type="button" class="btn sm ghost" data-rm="quiz" data-i="${i}" style="margin-bottom:10px">Remove</button></div></div>`).join("")}<button type="button" class="btn sm" data-add="quiz">${icon("plus", 14)} Add a question</button></div>
  <div class="card card-b"><h2 class="eh">Plenary, stretch and support</h2>${inp("pl_title", pl.title, "Plenary title")}${ta("pl_prompt", pl.prompt, 2, "Plenary prompt")}${ta("pl_ins", lines(pl.instructions), 2, "Plenary instructions")}${ta("stretch", L.stretch, 2, "Stretch")}${ta("support", L.support, 2, "Support")}</div>
  <div style="display:flex;gap:8px;justify-content:flex-end"><a class="btn" href="#lesson/${encodeURIComponent(L.id)}">Cancel</a><button class="btn pri">Save the lesson</button></div></form>`; }
function collect(L, f){ const g = k => (f.get(k) ?? "").toString().trim();
  L.title = g("title") || L.title; L.objectives = {all: g("o_all"), most: g("o_most"), some: g("o_some")};
  L.starter = {...(L.starter || {}), title: g("s_title"), prompt: g("s_prompt"), instructions: unlines(g("s_ins")), answers: g("s_ans")};
  L.plan = (L.plan || []).map((p, i) => ({time: g("p_time_" + i), mins: +g("p_mins_" + i) || 0, criteria: g("p_crit_" + i), activity: g("p_act_" + i)})).filter(p => p.activity);
  L.steps = unlines(g("steps")); L.doneBy = unlines(g("doneBy"));
  L.tasks = (L.tasks || []).map((t, i) => ({...t, title: g("t_title_" + i), mins: +g("t_mins_" + i) || 0, criteria: g("t_crit_" + i), goal: g("t_goal_" + i), steps: unlines(g("t_steps_" + i)), check: unlines(g("t_check_" + i)), tip: g("t_tip_" + i), stretch: g("t_stretch_" + i)})).filter(t => t.title);
  L.quiz = (L.quiz || []).map((q, i) => ({q: g("q_q_" + i), options: unlines(g("q_o_" + i)).slice(0, 4), answer: +g("q_a_" + i) || 0, why: g("q_w_" + i)})).filter(q => q.q && q.options.length >= 2);
  L.plenary = {...(L.plenary || {}), title: g("pl_title"), prompt: g("pl_prompt"), instructions: unlines(g("pl_ins"))}; L.stretch = g("stretch"); L.support = g("support"); return L; }
function editAfter(r){ const main = $("#main"), it = lessonById(r.id); if(!it || !draftL) return;
  main.onclick = e => { const b = e.target.closest("button[data-add],button[data-rm]"); if(!b) return; const f = new FormData($("#lEdit")); collect(draftL, f);
    if(b.dataset.add === "plan") (draftL.plan = draftL.plan || []).push({time: "", mins: 10, criteria: "", activity: "New activity"});
    if(b.dataset.add === "task") (draftL.tasks = draftL.tasks || []).push({title: "New task", mins: 20, criteria: "", goal: "", steps: [], check: [], tip: "", stretch: ""});
    if(b.dataset.add === "quiz") (draftL.quiz = draftL.quiz || []).push({q: "New question", options: ["A", "B", "C", "D"], answer: 0, why: ""});
    if(b.dataset.rm) draftL[b.dataset.rm === "plan" ? "plan" : b.dataset.rm === "task" ? "tasks" : "quiz"].splice(+b.dataset.i, 1);
    const y = scrollY; main.innerHTML = editor(r); scrollTo(0, y); };
  main.onsubmit = async e => { e.preventDefault(); const L = collect(draftL, new FormData($("#lEdit"))); try{ await saveLesson(L); draftL = null; toast("Lesson saved"); go("lesson", r.id); }catch(x){ toast(x.status === 403 ? "Only the person who made it, or someone who can edit the department's lessons, can change it." : "Couldn't save the lesson.", true); } }; }
