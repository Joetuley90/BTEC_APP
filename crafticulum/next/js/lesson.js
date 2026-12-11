/* A lesson as a page, Notion style: properties, the aim in a callout, the slides, the plan you can open and close, a checklist and resources. */
import {S, $, esc, icon, lessonById, saveLesson, myBits, saveBits, toast, isLead} from "./core.js?v=209";
import {go} from "./main.js?v=209";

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

const PLAN_COL = ["#FFC94D", "#2F6FDB", "#0B8A4C", "#7E3FBF", "#0F7C86", "#D4461E", "#C25E00"];
export function render(r){ const it = lessonById(r.id); if(!it) return `<div class="empty"><b>That lesson isn't here</b>It may have been deleted, or it belongs to another department.<p><a class="btn" href="#library">Go to the library</a></p></div>`;
  const L = it.get(); if(!L) return `<div class="empty"><b>That lesson couldn't be read</b></div>`; const m = L.meta || {}, o = L.objectives || {}, st = m.status || "", bits = myBits(), prep = bits.prep[L.id] || [];
  const prop = (k, v) => `<div class="prow"><span>${k}</span><div>${v}</div></div>`;
  const slides = slidesOf(L);
  return `<article class="doc"><div class="doc-cover"></div><div class="doc-in">
  <div class="doc-icon">${icon("lessons", 34, "#fff")}</div>
  <div class="doc-top"><h1>${esc(L.title)}</h1><div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn" href="../app.html#lesson=${encodeURIComponent(L.id)}" data-classic>Edit in full</a><a class="btn pri" href="#board/${encodeURIComponent(L.id)}">${icon("play", 15)} Teach this</a></div></div>
  <div class="props-tbl">${prop("Unit", esc(m.unit || ""))}${prop("Level", esc([m.course, m.level].filter(Boolean).join(" ")))}${prop("Criteria", (m.criteria || []).map(c => `<span class="pill">${esc(c)}</span>`).join(" ") || '<span class="muted">None</span>')}${prop("Length", esc(m.length || ""))}
    ${prop("Status", `<span class="seg" role="group" aria-label="Status"><button data-st="draft" aria-pressed="${st === "draft"}">Draft</button><button data-st="ready" aria-pressed="${st !== "draft"}">Ready</button></span>${it.pending ? ' <span class="pill orange">Waiting for approval</span>' : ""}`)}${prop("Made by", esc((m.author && m.author.name) || it.author || ""))}</div>
  ${o.all ? `<div class="callout"><span>💡</span><div><b>By the end</b><ul>${["all", "most", "some"].filter(k => o[k]).map(k => `<li><b>${{all: "Everyone", most: "Most", some: "Some"}[k]}:</b> ${esc(o[k])}</li>`).join("")}</ul></div></div>` : ""}
  <h2>Slides</h2><div class="strip-slides">${slides.map((s, i) => `<a class="mini" style="background:${s.bg}" href="#board/${encodeURIComponent(L.id)}?s=${i}"><small>${esc(s.tag || "")}</small>${esc(s.h)}</a>`).join("")}</div>
  <h2>The plan</h2>${(L.plan || []).map((p, i) => `<details class="tog" ${i < 2 ? "open" : ""}><summary><i style="background:${PLAN_COL[i % PLAN_COL.length]}"></i><b>${esc(p.time || "")}</b> ${esc(p.activity.split(/[.:]/)[0].slice(0, 70))}<span>${p.mins ? p.mins + " min" : ""}${p.criteria ? " · " + esc(p.criteria) : ""}</span></summary><p>${esc(p.activity)}</p></details>`).join("")}
  ${L.starter ? `<h2>Starter</h2><details class="tog" open><summary><i style="background:#FFC94D"></i><b>${esc(L.starter.title || "Starter")}</b></summary><p>${esc(L.starter.prompt || "")}</p>${(L.starter.instructions || []).length ? `<ul>${L.starter.instructions.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}${L.starter.answers ? `<p class="muted"><b>Answers:</b> ${esc(L.starter.answers)}</p>` : ""}</details>` : ""}
  ${(L.tasks || []).length ? `<h2>Tasks</h2>${L.tasks.map((t, i) => `<details class="tog"><summary><i style="background:#0B8A4C"></i><b>Task ${i + 1}: ${esc(t.title)}</b><span>${t.mins ? t.mins + " min" : ""}${t.criteria ? " · " + esc(t.criteria) : ""}</span></summary>${t.goal ? `<p><b>Goal:</b> ${esc(t.goal)}</p>` : ""}<ol>${(t.steps || []).map(x => `<li>${esc(x)}</li>`).join("")}</ol>${(t.check || []).length ? `<p><b>Before you move on:</b> ${t.check.map(esc).join("; ")}</p>` : ""}${t.tip ? `<p><b>Tip:</b> ${esc(t.tip)}</p>` : ""}${t.stretch ? `<p><b>Stretch:</b> ${esc(t.stretch)}</p>` : ""}</details>`).join("")}` : ""}
  ${(L.quiz || []).length ? `<h2>Exit quiz</h2>${L.quiz.map((q, i) => `<details class="tog"><summary><i style="background:#7E3FBF"></i><b>${i + 1}. ${esc(q.q)}</b></summary><ol type="A">${q.options.map((x, j) => `<li ${j === q.answer ? 'style="font-weight:800;color:var(--green)"' : ""}>${esc(x)}</li>`).join("")}</ol>${q.why ? `<p class="muted">${esc(q.why)}</p>` : ""}</details>`).join("")}` : ""}
  ${L.stretch || L.support ? `<h2>Stretch and support</h2>${L.stretch ? `<div class="callout blue"><span>🚀</span><div><b>Stretch</b><p>${esc(L.stretch)}</p></div></div>` : ""}${L.support ? `<div class="callout green"><span>🤝</span><div><b>Support</b><p>${esc(L.support)}</p></div></div>` : ""}` : ""}
  ${L.study ? `<h2>Independent study</h2><details class="tog"><summary><i style="background:#0F7C86"></i><b>${esc(L.study.title || "After the lesson")}</b><span>${L.study.mins ? L.study.mins + " min" : ""}</span></summary>${L.study.goal ? `<p>${esc(L.study.goal)}</p>` : ""}<ol>${(L.study.steps || []).map(x => `<li>${esc(x)}</li>`).join("")}</ol>${L.study.bring ? `<p><b>Bring next lesson:</b> ${esc(L.study.bring)}</p>` : ""}</details>` : ""}
  <h2>Before the lesson</h2><div class="checks">${prep.map((p, i) => `<label class="chk"><input type="checkbox" data-prep="${i}" ${p.done ? "checked" : ""}><span>${esc(p.t)}</span></label>`).join("")}<form id="prepAdd" class="chk-add"><input class="in" id="prepT" placeholder="Add a job, for example: print 10 worksheets" autocomplete="off"><button class="btn sm">Add</button></form></div>
  <h2>Make something for it</h2><div class="makes">${[["worksheet", "Worksheet", "#2F6FDB"], ["quiz", "Quiz", "#7E3FBF"], ["flash", "Flashcards", "#0F7C86"], ["differ", "Easier or harder version", "#C25E00"]].map(([id, n, c]) => `<a class="make" href="#tools?tool=${id}&topic=${encodeURIComponent(L.title)}"><span style="background:${c}"></span>${n}</a>`).join("")}</div>
  </div></article>`;
}
export function after(r){ const main = $("#main"), it = lessonById(r.id); if(!it) return;
  main.onclick = async e => { const b = e.target.closest("button[data-st]"); if(!b) return; const L = it.get(); L.meta = L.meta || {}; L.meta.status = b.dataset.st === "draft" ? "draft" : "";
    try{ await saveLesson(L); toast(b.dataset.st === "draft" ? "Marked as a draft" : "Marked as ready"); go("lesson", r.id); }catch(err){ toast(err.status === 403 ? "Only the person who made it, or someone who can edit lessons, can change it." : "Couldn't save that.", true); } };
  main.onchange = async e => { const x = e.target; if(x.dataset.prep == null) return; const m = myBits(), list = m.prep[r.id] || []; if(list[+x.dataset.prep]) list[+x.dataset.prep].done = x.checked; m.prep[r.id] = list; await saveBits(m).catch(() => toast("Couldn't save that.", true)); };
  main.onsubmit = async e => { if(e.target.id !== "prepAdd") return; e.preventDefault(); const t = $("#prepT").value.trim(); if(!t) return; const m = myBits(); (m.prep[r.id] = m.prep[r.id] || []).push({t: t.slice(0, 140), done: false}); try{ await saveBits(m); go("lesson", r.id); }catch{ toast("Couldn't save that.", true); } };
}
