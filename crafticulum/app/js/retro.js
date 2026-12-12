/* The weekly retrieval quiz, on This week: questions from earlier lessons, picked more often where the class found them hard.
   Share it with students on one link that stays the same every week, show it on the board, or copy it as text.
   Only scores for the class are read here. Nobody is named. */
import {$, esc, icon, lessons, myBits, saveBits, toast, today, monday} from "./core.js?v=250";
import {sheet, qrInto, copy} from "./ui.js?v=250";

const R = () => (myBits() || {}).retro || null;
const st = {unit: null, n: 0, busy: false, open: false};
const pctOf = L => { const r = L.lastResults || L.quizOnline || L.resultsBy; return r && Array.isArray(r.pct) ? r.pct : []; };
function pool(unit){ const mon = Date.parse(monday(today()) + "T00:00:00"), mk = early => { const out = []; lessons().forEach(it => { if(unit && it.unit !== unit) return; if(early && it.at && it.at >= mon) return; const L = it.get(); if(!L || !(L.quiz || []).length) return; const pct = pctOf(L);
    L.quiz.forEach((q, i) => { if(!q || !q.q || !Array.isArray(q.options) || q.options.length < 2) return; const p = pct[i]; out.push({q: {q: q.q, options: q.options.slice(0, 4), answer: Math.min(q.answer || 0, 3), why: q.why || ""}, lid: it.id, from: it.title, w: 1 + (p == null ? 1 : (100 - p) / 25)}); }); }); return out; };
  const early = mk(true); return early.length >= 5 ? early : mk(false); }
function pickFrom(p, n){ const out = [], per = {}, left = p.slice(), cap = Math.max(2, Math.ceil(n / Math.max(1, new Set(p.map(x => x.lid)).size)));
  while(out.length < n && left.length){ const tot = left.reduce((a, x) => a + x.w, 0); let r = Math.random() * tot, k = 0; for(; k < left.length - 1; k++){ r -= left[k].w; if(r <= 0) break; } const x = left.splice(k, 1)[0]; if((per[x.lid] || 0) >= cap) continue; per[x.lid] = (per[x.lid] || 0) + 1; out.push(x); }
  return out.sort(() => Math.random() - .5); }
export const units = () => [...new Set(lessons().filter(it => it.unit && ((it.get() || {}).quiz || []).length).map(it => it.unit))].sort((a, b) => a.localeCompare(b, undefined, {numeric: true}));
/* the quiz as a lesson the board can show */
export function asLesson(){ const r = R(); if(!r || !(r.questions || []).length) return null; return {id: "retro", title: "Weekly retrieval quiz", meta: {unit: r.unit ? r.unit : "From your earlier lessons", length: r.questions.length + " questions"}, quiz: r.questions, show: {students: false}, lastResults: r.last || null}; }
export async function keepLast(last){ const m = myBits(); if(!m.retro) return; m.retro.last = last; await saveBits(m); }
const asText = r => "WEEKLY RETRIEVAL QUIZ\n\n" + r.questions.map((q, i) => `${i + 1}. ${q.q}\n${q.options.map((o, j) => `   ${"ABCD"[j]}) ${o}`).join("\n")}`).join("\n\n") + "\n\nANSWERS\n" + r.questions.map((q, i) => `${i + 1}. ${"ABCD"[q.answer]}${q.why ? "  " + q.why : ""}`).join("\n");
const linkOf = id => new URL("../student.html?id=" + encodeURIComponent(id), location.href).href;

export function card(){ const r = R(), us = units(), unit = st.unit != null ? st.unit : (r && r.unit) || "", n = st.n || (r && r.n) || 10, qs = (r && r.questions) || [];
  if(!us.length && !qs.length) return `<div class="card retro" id="retroCard"><div class="card-h"><h2>Weekly retrieval quiz</h2></div><div class="empty" style="padding:18px"><b>Nothing to quiz from yet</b>Once you've built lessons with a quiz, you can make a retrieval quiz from their questions here.</div></div>`;
  return `<div class="card retro" id="retroCard"><div class="card-h"><h2>Weekly retrieval quiz</h2>${qs.length ? `<span class="pill">${qs.length} questions${r.at ? ", made " + esc(new Date(r.at).toLocaleDateString("en-GB", {day: "numeric", month: "short"})) : ""}</span>` : ""}</div>
  <div class="card-b"><p class="small muted" style="margin:0 0 12px">Questions from your earlier lessons, picked more often where the class found them hard.</p>
  <div class="retro-f"><label class="field">From<select class="in" id="rtUnit"><option value="">Every unit</option>${us.map(u => `<option ${u === unit ? "selected" : ""}>${esc(u)}</option>`).join("")}</select></label>
    <label class="field">Questions<select class="in" id="rtN">${[5, 10, 15].map(x => `<option ${x === n ? "selected" : ""}>${x}</option>`).join("")}</select></label>
    <button class="btn ${qs.length ? "" : "pri"}" data-rt="make" ${st.busy ? "disabled" : ""}>${qs.length ? "Pick again" : "Make this week's quiz"}</button></div>
  ${qs.length ? `<div class="retro-a"><a class="btn pri" href="#board/retro">${icon("play", 14)} Show on the board</a><button class="btn" data-rt="share" ${st.busy ? "disabled" : ""}>${icon("share", 14)} Share with students</button><button class="btn" data-rt="copy">Copy as text</button><button class="btn ghost" data-rt="rm">Remove</button></div>
  <details class="retro-q" ${st.open ? "open" : ""}><summary>See the questions</summary><ol>${qs.map(q => `<li><b>${esc(q.q)}</b><span>${q.options.map((o, j) => `<i class="${j === q.answer ? "ok" : ""}">${"ABCD"[j]}) ${esc(o)}</i>`).join("")}</span></li>`).join("")}</ol></details>` : ""}</div></div>`; }

async function share(){ const m = myBits(), r = m.retro; if(!r) return; st.busy = true; paint();
  try{ const res = await fetch("../share.php?a=publish" + (r.shareId ? "&id=" + encodeURIComponent(r.shareId) : ""), {method: "POST", headers: {"Content-Type": "application/json"}, credentials: "same-origin", body: JSON.stringify({kind: "test", data: {title: "Weekly retrieval quiz", questions: r.questions}, open: true, showAnswers: true})}), j = await res.json().catch(() => ({}));
    if(!res.ok || !j.id) throw new Error(j.error || "Couldn't share it. Try again.");
    const fresh = r.shareId !== j.id || r.sharedAt !== r.at; r.shareId = j.id; r.sharedAt = r.at; await saveBits(m); st.busy = false; paint();
    const url = linkOf(j.id), el = sheet({title: "Weekly retrieval quiz", sub: "The link stays the same every week, so students can keep it.", body: `<div class="rt-share"><div class="qrbox" id="rtQr"></div><div><p class="s-url" style="font-size:16px">${esc(url.replace(/^https?:\/\//, ""))}</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn pri" data-rtc>Copy the link</button><a class="btn" href="${esc(url)}" target="_blank" rel="noopener">Open it</a></div><p class="small muted" id="rtRes" style="margin:12px 0 0">${fresh ? "Students see this week's questions now." : ""}</p></div></div>`});
    qrInto(el.querySelector("#rtQr"), url, 170); el.addEventListener("click", e => { if(e.target.closest("[data-rtc]")) copy(url, "Link copied"); });
    /* how it's going: a count and an average only, and it feeds next week's picks */
    fetch("../share.php?a=results&id=" + encodeURIComponent(j.id), {credentials: "same-origin"}).then(x => x.json()).then(async x => { const list = Array.isArray(x.results) ? x.results : Object.values(x.results || {}), sc = list.map(y => y && y.total ? y.score / y.total * 100 : null).filter(v => v != null && isFinite(v)); if(!sc.length) return; const e = el.querySelector("#rtRes"); if(e) e.textContent = `${sc.length} ${sc.length === 1 ? "student has" : "students have"} answered. Average ${Math.round(sc.reduce((a, b) => a + b, 0) / sc.length)}%.`; }).catch(() => {}); }
  catch(e){ st.busy = false; paint(); toast(e.message === "Failed to fetch" ? "No connection. Try again when you're back online." : e.message, true); } }
const paint = () => { const c = $("#retroCard"); if(c) c.outerHTML = card(); };
export function wire(main){
  main.addEventListener("change", e => { if(e.target.id === "rtUnit") st.unit = e.target.value; if(e.target.id === "rtN") st.n = +e.target.value; });
  main.addEventListener("toggle", e => { if(e.target.classList && e.target.classList.contains("retro-q")) st.open = e.target.open; }, true);
  main.addEventListener("click", async e => { const b = e.target.closest("[data-rt]"); if(!b) return; const m = myBits(), r = m.retro;
    if(b.dataset.rt === "make"){ const unit = $("#rtUnit").value, n = +$("#rtN").value, p = pool(unit); if(!p.length) return toast("No quiz questions in those lessons yet.", true); const picked = pickFrom(p, n);
      m.retro = {questions: picked.map(x => x.q), unit, n, at: Date.now(), shareId: (r && r.shareId) || "", sharedAt: (r && r.sharedAt) || 0}; st.unit = unit; st.n = n; st.open = true;
      try{ await saveBits(m); toast(picked.length < n ? `Only ${picked.length} questions to pick from, so that's the quiz.` : "This week's quiz is ready."); }catch{ toast("Couldn't save the quiz. Check your connection.", true); } return paint(); }
    if(!r) return;
    if(b.dataset.rt === "copy") return copy(asText(r), "Quiz copied, with the answers at the end");
    if(b.dataset.rt === "share") return share();
    if(b.dataset.rt === "rm"){ if(b.dataset.sure !== "1"){ b.dataset.sure = "1"; b.textContent = "Press again to remove"; b.classList.add("danger"); return; } const id = r.shareId; delete m.retro; try{ await saveBits(m); if(id) fetch("../share.php?a=unpublish&id=" + encodeURIComponent(id), {method: "POST", credentials: "same-origin"}).catch(() => {}); toast("Quiz removed."); }catch{ toast("Couldn't remove it. Check your connection.", true); } st.open = false; return paint(); } }); }
