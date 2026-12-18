/* The teaching board: the lesson's slides big on the screen, with widgets beside them (timer, Pick a name, noise meter, tally, clock, a QR for the
   lesson and the seating plan). Which widgets show is remembered for each teacher. #board/plain is a plain board for your own tasks, with no lesson.
   Learners' names only ever show in the room. The anonymous phone quiz takes initials only, and its answers are deleted the moment it ends. */
import {$, $$, esc, icon, lessonById, classes, book, BASE, today, myBits, saveBits, saveLesson, toast, newId} from "./core.js?v=330";
import {slidesOf} from "./lesson.js?v=330";
import * as eng from "./engine.js?v=330";
import {qrInto, sheet, closeSheet} from "./ui.js?v=330";
import {planFor, absentToday, isSeat} from "./seating.js?v=330";
import * as retro from "./retro.js?v=330";
import * as BX from "./boardx.js?v=330";
/* a lesson by its id. "retro" is the weekly retrieval quiz, shown as a lesson with only a quiz. */
const getL = id => { if(id === "retro") return retro.asLesson(); const it = lessonById(id); return it ? it.get() : null; };

let at = 0, lid = "", reveal = false, T = {left: 0, total: 0, run: false, h: 0}, pick = {cls: "", name: "", used: []}, noise = {on: false, level: 0, stream: null, raf: 0};
/* which widgets, the tally and the plain boards: kept with your own settings, so the board comes back the way you left it */
const WIDGETS = [["timer", "Timer", "Counts down, with +1 minute"], ["pick", "Pick a name", "Skips anyone absent today"], ["noise", "Noise meter", "Listens in the room, records nothing"], ["tally", "Tally", "Count points, hands or anything else"], ["clock", "Clock", "The time, big"], ["qr", "QR for the lesson", "Students scan it to open the lesson's page"], ["seats", "Seating plan", "Show who sits where"]];
let C = null, keepT = 0, armDel = false, dirty = false;
function conf(){ if(C) return C; const b = (myBits() || {}).board || {}; C = {w: Array.isArray(b.w) ? b.w.filter(k => WIDGETS.some(x => x[0] === k)) : ["timer", "pick", "noise"], tally: Array.isArray(b.tally) && b.tally.length ? b.tally.slice(0, 4).map(x => ({n: String(x.n || "Tally").slice(0, 24), v: +x.v || 0})) : [{n: "Tally", v: 0}], plain: Array.isArray(b.plain) ? b.plain.slice(0, 12) : [], cur: b.cur || ""}; return C; }
const flush = () => { clearTimeout(keepT); if(!dirty || !C) return; dirty = false; const m = myBits(); m.board = C; saveBits(m).catch(() => {}); };
const keep = () => { dirty = true; clearTimeout(keepT); keepT = setTimeout(flush, 900); };
const plainCur = () => { const c = conf(); if(!c.plain.length) c.plain.push({id: newId("b"), title: "", lines: ""}); const p = c.plain.find(x => x.id === c.cur) || c.plain[0]; c.cur = p.id; return p; };

/* live: students' pages follow the slide and task shown here (share.php "live", the same as before) */
const LV = {on: false, busy: false, key: "", lid: "", prev: "", h: 0, msg: ""};
const SB = {busy: false, msg: ""};
function liveState(){ const it = lessonById(LV.lid); if(!it) return null; const L = it.get(), sl = slidesOf(L), s = sl[at] || {}, ti = sl.slice(0, at + 1).filter(x => x.k === "task").length - 1;
  const slide = {title: "students", students: "students", obj: "objectives", starter: "starter", steps: "plan", task: "tasks", quiz: "quiz", phone: "quiz", results: "quiz", plenary: "plenary"}[s.k] || "", t = (L.tasks || [])[Math.max(0, ti)];
  const timed = s.k === "starter" || s.k === "task"; return {slide, task: Math.max(0, ti), taskTitle: s.k === "task" && t ? t.title : "", left: timed && (T.run || T.left !== T.total) ? T.left : null, running: timed && T.run}; }
async function liveSend(force, off){ if(!LV.key) return; const st = off ? {on: false} : {on: true, ...(liveState() || {})}, sig = JSON.stringify({...st, left: st.running ? Math.round((st.left || 0) / 10) : st.left});
  if(!force && !off && sig === LV.prev && Date.now() - (LV.at || 0) < 40000) return; LV.prev = sig; LV.at = Date.now();
  try{ await fetch("../share.php?a=live", {method: "POST", headers: {"Content-Type": "application/json"}, credentials: "same-origin", body: JSON.stringify({key: LV.key, ...st})}); }catch{} }
async function liveStart(id){ if(LV.busy) return; LV.busy = true; LV.msg = "Getting the student page ready…"; redraw();
  const out = await eng.run(id, "golive"); LV.busy = false;
  if(!out.ok || !out.liveKey){ LV.msg = out.msg || "Couldn't go live. Try again."; redraw(); return; }
  LV.on = true; LV.key = out.liveKey; LV.lid = id; LV.url = (out.urls || {}).lesson || ""; LV.msg = ""; LV.prev = ""; clearInterval(LV.h); LV.h = setInterval(() => liveSend(false), 1000); liveSend(true); redraw(); eng.refreshLater(); }
function liveStop(){ if(!LV.on) return; liveSend(true, true); clearInterval(LV.h); LV.on = false; LV.key = ""; LV.msg = ""; }
const pageUrl = id => (LV.on && LV.lid === id && LV.url) || ((eng.info() && eng.forId && eng.forId() === id && (eng.info().urls || {}).lesson) || "");
async function makePage(id){ if(SB.busy) return; SB.busy = true; SB.msg = ""; redraw(); const out = await eng.run(id, "publish", {kind: "lesson"}); SB.busy = false; SB.msg = out.ok ? "" : (out.msg || "Couldn't make the page. Try again."); if(out.ok) eng.refreshLater(); redraw(); }

/* the exit quiz in the room: hands up (tap an answer to count a hand), or anonymously on phones. Counts only live here until you save them. */
const QT = {};   // lesson id → {c: [[n, n, n, n], …], log: [[q, o], …], from: "hands" | "phones", n}
const tallyOf = (id, L) => { const q = L.quiz || [], t = QT[id] || (QT[id] = {c: [], log: [], from: "hands", n: 0}); while(t.c.length < q.length) t.c.push([]); q.forEach((x, i) => { while(t.c[i].length < x.options.length) t.c[i].push(0); }); return t; };
const PQ = {lid: "", room: "", secret: "", count: 0, busy: false, msg: "", h: 0};
const hex = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, "0")).join("");
const quizApi = async (a, body) => { const r = await fetch("../quiz/api.php?a=" + a, {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(body)}); const j = await r.json().catch(() => ({})); if(!r.ok) throw new Error(j.error || "The phone quiz didn't answer."); return j; };
const phoneUrl = () => new URL("../quiz/?r=" + PQ.room, location.href).href;
async function phoneStart(id){ const L = getL(id); if(!L) return; if(PQ.busy || PQ.room) return; PQ.busy = true; PQ.msg = ""; redraw();
  const room = [...crypto.getRandomValues(new Uint8Array(8))].map(b => "abcdefghjkmnpqrstuvwxyz23456789"[b % 31]).join(""), secret = hex(16);
  try{ await quizApi("open", {room, secret, quiz: {title: L.title, questions: (L.quiz || []).slice(0, 10).map(q => ({q: q.q, options: q.options, answer: q.answer, why: q.why || ""}))}}); Object.assign(PQ, {lid: id, room, secret, count: 0});
    clearInterval(PQ.h); PQ.h = setInterval(async () => { try{ const s = await quizApi("status", {room: PQ.room, secret: PQ.secret}); if(s.count !== PQ.count){ PQ.count = s.count || 0; const e = $("#pqCount"); if(e) e.textContent = PQ.count; } }catch{} }, 3000); }
  catch(e){ PQ.msg = e.message === "Failed to fetch" ? "No connection. Try again." : (e.message || "Couldn't start the phone quiz."); }
  PQ.busy = false; redraw(); }
async function phoneEnd(quiet){ if(!PQ.room) return; const id = PQ.lid; clearInterval(PQ.h); const room = PQ.room, secret = PQ.secret; PQ.room = ""; PQ.secret = ""; PQ.busy = !quiet; if(!quiet) redraw();
  try{ const out = await quizApi("end", {room, secret}), L = getL(id); if(L && (out.responses || []).length){ delete QT[id]; const t = tallyOf(id, L); t.from = "phones"; t.n = out.responses.length; out.responses.forEach(r => (r.answers || []).forEach((a, i) => { if(a != null && t.c[i] && t.c[i][a] != null) t.c[i][a]++; })); await keepResults(id, true); }
    else if(!quiet) PQ.msg = "Nobody answered, so there's nothing to show."; }
  catch(e){ if(!quiet) PQ.msg = "Couldn't end the quiz. Check your connection."; }
  PQ.busy = false; if(quiet) return; const L2 = getL(id), sl = L2 ? slidesOf(L2) : [], ri = sl.findIndex(x => x.k === "results"); if(ri >= 0 && QT[id] && QT[id].from === "phones") at = ri; redraw(); }
/* the class's score on each question goes onto the lesson, where Results, Quiz results reads it. Counts only, never who answered what. */
async function keepResults(id, quiet){ const L = getL(id); if(!L) return; const t = tallyOf(id, L), pct = (L.quiz || []).map((q, i) => { const tot = t.c[i].reduce((a, b) => a + b, 0); return tot ? Math.round(t.c[i][q.answer] / tot * 100) : null; }); if(!pct.some(p => p != null)) return;
  L.lastResults = {pct, at: Date.now(), from: t.from, n: t.n || Math.max(...t.c.map(c => c.reduce((a, b) => a + b, 0)))};
  try{ if(id === "retro") await retro.keepLast(L.lastResults); else await saveLesson(L); t.saved = true; if(id === "retro"){ if(!quiet) toast("Saved. Next week's quiz leans on what they found hard."); return; } if(!quiet) toast("Saved. It's in Results, under Quiz results."); }catch{ if(!quiet) toast("Couldn't save the results. You can still see them here.", true); } }

export function render(r){ const c = conf(), plain = r.id === "plain", isR = r.id === "retro", L = plain ? null : getL(r.id);
  if(!plain && !L){ document.body.classList.remove("teaching"); return isR ? `<div class="empty"><b>No retrieval quiz yet</b>Make this week's quiz first.<p><a class="btn" href="#week">Go to This week</a></p></div>` : `<div class="empty"><b>That lesson isn't here</b><p><a class="btn" href="#library">Go to the library</a></p></div>`; }
  const  sl = plain ? [{k: "plain", bg: "#1F2330"}] : slidesOf(L); if(lid !== r.id){ lid = r.id; at = 0; reveal = false; } if(r.q.has("s")) at = Math.max(0, Math.min(sl.length - 1, +r.q.get("s") || 0)); at = Math.min(at, sl.length - 1); const s = sl[at];
  if(s.timer && !T.run && T.total !== s.timer){ T.total = T.left = s.timer; }
  const cs = classes(); if(!pick.cls && cs[0]) pick.cls = cs[0].id;
  document.body.classList.add("teaching");
  const P = plain ? plainCur() : null;
  const top = plain ? `<span class="bd-plain"><b>Plain board</b>${c.plain.length > 1 ? `<select id="pbPick" aria-label="Which board">${c.plain.map((x, i) => `<option value="${esc(x.id)}" ${x.id === P.id ? "selected" : ""}>${esc(x.title || "Board " + (i + 1))}</option>`).join("")}</select>` : ""}</span>`
    : `<span><b>${esc(L.title)}</b> · slide ${at + 1} of ${sl.length}</span>`;
  const btns = (plain ? `<button class="btn sm" data-b="newboard">${icon("plus", 14)} New board</button>${c.plain.length > 1 ? `<button class="btn sm ${armDel ? "danger" : ""}" data-b="delboard">${armDel ? "Press again to delete" : "Delete"}</button>` : ""}`
    : isR ? "" : (LV.on && LV.lid === r.id ? `<span class="pill green" title="${esc(LV.url || "")}">● Live</span><button class="btn sm" data-b="liveoff">Stop live</button>` : `<button class="btn sm" data-b="live" ${LV.busy ? "disabled" : ""}>${LV.busy ? '<span class="spin"></span> Going live…' : "Go live"}</button>`) + (LV.msg && !LV.busy ? `<span class="small" style="color:#FFB4A8;align-self:center">${esc(LV.msg)}</span>` : ""))
    + `<a class="btn sm" href="${plain ? "#today" : isR ? "#week" : "#lesson/" + encodeURIComponent(r.id)}" data-b="stop">${plain ? "Close" : isR ? "Finish" : "Stop teaching"}</a>`;
  return `<div class="board ${c.w.length ? "" : "no-wg"}${BX.X.draw ? " drawing" : ""}"><div class="board-top">${top}<span class="bd-btns">${btns}</span></div>${plain ? "" : BX.progress(at, sl.length)}
  <div class="board-main"><section class="slide ${plain ? "plain" : "k-" + s.k}" style="--c:${s.bg}" aria-live="polite">${plain ? plainHtml(P) : slideHtml(s, L, r.id)}${BX.inkHtml()}</section>
  ${c.w.length ? `<aside class="widgets" aria-label="Widgets">${c.w.map(k => widget(k, s, cs, plain ? "" : r.id)).join("")}</aside>` : ""}</div>
  ${BX.dock({plain, at, sl: plain ? [] : sl, on: c.w})}${BX.blankHtml()}</div>`;
}
const fmt = n => String(Math.floor(n / 60)).padStart(2, "0") + ":" + String(n % 60).padStart(2, "0");
const clock = () => new Date().toLocaleTimeString("en-GB", {hour: "2-digit", minute: "2-digit"});
function widget(k, s, cs, id){ const c = conf();
  if(k === "timer") return `<div class="wg timer" style="background:var(--coral)"><small>${esc(s.k === "starter" ? "Starter" : s.k === "task" ? "Task" : "Timer")}</small><b id="tLeft">${fmt(T.left)}</b><div class="wg-row">${[60, 300, 600].map(n => `<button data-t="${n}">${n / 60}m</button>`).join("")}<button data-b="plus" aria-label="Add one minute">+1 min</button></div><div class="wg-row"><button data-b="go">${T.run ? "Pause" : "Start"}</button><button data-b="reset">Reset</button></div></div>`;
  if(k === "pick") return `<div class="wg"><small>Pick a name</small><b id="pickName">${esc(pick.name || "Ready")}</b><div class="wg-row"><select id="pickCls" aria-label="Group">${cs.map(x => `<option value="${esc(x.id)}" ${x.id === pick.cls ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select><button data-b="pick">Pick</button></div><small class="hint">${pick.used.length ? pick.used.length + " picked so far. Absent learners are skipped." : "Absent learners are skipped."}</small></div>`;
  if(k === "noise") return `<div class="wg"><small>Noise</small><div class="meter"><i id="nLvl" style="width:${noise.level}%"></i></div><div class="wg-row"><button data-b="noise">${noise.on ? "Stop listening" : "Listen"}</button></div><small class="hint">Uses the microphone in the room. Nothing is recorded.</small></div>`;
  if(k === "tally") return `<div class="wg tally"><small>Tally</small>${c.tally.map((t, i) => `<div class="tl-row"><input value="${esc(t.n)}" data-tn="${i}" maxlength="24" aria-label="What this counts"><button data-tv="${i}" data-d="-1" aria-label="Take one off ${esc(t.n)}">−</button><b id="tv${i}">${t.v}</b><button data-tv="${i}" data-d="1" aria-label="Add one to ${esc(t.n)}">+</button></div>`).join("")}<div class="wg-row">${c.tally.length < 4 ? `<button data-b="tladd">Add another</button>` : ""}${c.tally.length > 1 ? `<button data-b="tlrm">Remove one</button>` : ""}<button data-b="tlzero">Back to 0</button></div></div>`;
  if(k === "clock") return `<div class="wg"><small>${esc(new Date().toLocaleDateString("en-GB", {weekday: "long", day: "numeric", month: "long"}))}</small><b id="wClock" style="font-size:52px">${clock()}</b></div>`;
  if(k === "qr"){ const url = id ? pageUrl(id) : ""; return `<div class="wg wqr"><small>QR for the lesson</small>${!id ? `<small class="hint">Open a lesson and teach it to show its QR code here.</small>` : url ? `<div class="qrbox" data-qr="${esc(url)}" data-size="150"></div><small class="hint">Scan to open today's lesson.</small>` : `<div class="wg-row"><button data-b="mkpage" ${SB.busy ? "disabled" : ""}>${SB.busy ? "Making the page…" : "Make the student page"}</button></div><small class="hint">Its QR code shows here once the page is made.</small>`}</div>`; }
  if(k === "seats"){ const p = pick.cls ? planFor(pick.cls) : null; return `<div class="wg"><small>Seating plan</small><div class="wg-row">${k === "seats" && !c.w.includes("pick") ? `<select id="pickCls" aria-label="Group">${cs.map(x => `<option value="${esc(x.id)}" ${x.id === pick.cls ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select>` : ""}<button data-b="seats" ${p ? "" : "disabled"}>Show who sits where</button></div><small class="hint">${p ? esc(p.cls.name + ", " + p.room.name) : "No plan for this group yet. Make one from the group's page in Learners."}</small></div>`; }
  return ""; }
const plainHtml = P => `<div class="pb"><input class="pb-t" id="pbTitle" value="${esc(P.title || "")}" placeholder="Give it a title" aria-label="Board title" maxlength="80"><textarea class="pb-l" id="pbLines" placeholder="Write today's tasks here, one on each line." aria-label="What's on the board">${esc(P.lines || "")}</textarea></div>`;
function slideHtml(s, L, id){
  if(s.k === "title") return `<div class="s-title"><h2>${esc(s.h)}</h2><p>${esc(s.sub || "")}</p></div>`;
  if(s.k === "students"){ const url = pageUrl(id), on = LV.on && LV.lid === id;
    return `<small class="s-tag">Students</small><h2>${url ? "Today's lesson on your screens" : "Put this lesson on their screens"}</h2>${url ? `<div class="s-qr"><div class="qrbox" data-qr="${esc(url)}" data-size="230"></div><div><p class="s-body">Scan the code, or type the address:</p><p class="s-url">${esc(url.replace(/^https?:\/\//, ""))}</p>${on ? `<p class="s-done"><b>● Live.</b> Their pages follow the slide and task you're showing.</p>` : `<button class="btn" data-b="live" ${LV.busy ? "disabled" : ""}>${LV.busy ? "Going live…" : "Go live, so their pages follow yours"}</button>`}</div></div>`
      : `<p class="s-body">Make a page with the objectives, tasks and downloads, then show its QR code here for the class to scan.</p><div class="s-btns"><button class="btn" data-b="mkpage" ${SB.busy || LV.busy ? "disabled" : ""}>${SB.busy ? '<span class="spin"></span> Making the page…' : "Make the student page"}</button><button class="btn" data-b="live" ${SB.busy || LV.busy ? "disabled" : ""}>${LV.busy ? '<span class="spin"></span> Going live…' : "Make it and go live"}</button></div>${SB.msg ? `<p class="s-tip">${esc(SB.msg)}</p>` : ""}`}`; }
  if(s.k === "quiz"){ const t = tallyOf(id, L).c[s.qi] || [], any = t.some(Boolean);
    return `<small class="s-tag">${esc(s.tag)}</small><h2>${esc(s.h)}</h2><div class="s-opts">${s.opts.map((o, i) => `<button type="button" data-hand="${i}" class="${reveal && i === s.ans ? "right" : reveal ? "dim" : ""}" aria-label="${"ABCD"[i]}: ${esc(o)}. ${t[i] || 0} counted. Press to count a hand."><b>${"ABCD"[i]}</b><span>${esc(o)}</span>${t[i] ? `<i class="cnt">${t[i]}</i>` : ""}</button>`).join("")}</div>${reveal && s.why ? `<p class="s-why">${esc(s.why)}</p>` : ""}
      <div class="s-btns"><button class="btn" data-b="reveal">${reveal ? "Hide the answer" : "Show the answer"}</button>${any ? `<button class="btn" data-b="unhand">Take one off</button>` : ""}</div><p class="s-note">Hands up for each answer: press it once for each hand. Nothing is saved unless you choose to.</p>`; }
  if(s.k === "phone"){ const live = PQ.room && PQ.lid === id;
    return `<small class="s-tag">Exit quiz · on phones</small><h2>${live ? "Scan to answer" : "Answer on your phone"}</h2>${live ? `<div class="s-qr"><div class="qrbox" data-qr="${esc(phoneUrl())}" data-size="230"></div><div><p class="s-body">Anonymous. You only type your initials.</p><p class="s-big"><b id="pqCount">${PQ.count}</b> answered</p><button class="btn" data-b="pqend" ${PQ.busy ? "disabled" : ""}>End the quiz and show how we did</button></div></div>`
      : `<p class="s-body">${Math.min(10, (L.quiz || []).length)} questions on their own phones. They type initials only, see their own score, and the answers are deleted when you end the quiz.</p><div class="s-btns"><button class="btn" data-b="pqstart" ${PQ.busy || PQ.room ? "disabled" : ""}>${PQ.busy ? '<span class="spin"></span> Starting…' : "Start the phone quiz"}</button></div>${PQ.room && PQ.lid !== id ? `<p class="s-tip">A phone quiz is still open for another lesson. End that one first.</p>` : ""}${PQ.msg ? `<p class="s-tip">${esc(PQ.msg)}</p>` : ""}`}`; }
  if(s.k === "results"){ const t = tallyOf(id, L), per = (L.quiz || []).map((q, i) => { const c = t.c[i], tot = c.reduce((a, b) => a + b, 0); return {q, c, tot, pct: tot ? Math.round(c[q.answer] / tot * 100) : null}; }), got = per.filter(p => p.tot), avg = got.length ? Math.round(got.reduce((a, p) => a + p.pct, 0) / got.length) : 0, worst = got.slice().sort((a, b) => a.pct - b.pct)[0];
    return `<small class="s-tag">Exit quiz · ${t.from === "phones" ? `from ${t.n} ${t.n === 1 ? "phone" : "phones"}` : "from hands up"}</small><h2>How did we do?</h2>${got.length ? `<div class="res-top"><p class="s-big"><b>${avg}%</b> right on average</p>${worst && worst.pct < 100 ? `<p class="res-call"><b>Let's go over question ${per.indexOf(worst) + 1}:</b> ${esc(worst.q.q)}<br>Answer: <b>${"ABCD"[worst.q.answer]}) ${esc(worst.q.options[worst.q.answer])}</b>${worst.q.why ? " · " + esc(worst.q.why) : ""}</p>` : `<p class="res-call"><b>Every answer right.</b> Nothing to go over.</p>`}</div>
      <div class="res-grid">${per.map((p, i) => `<div class="res-q"><p><b>${i + 1}.</b> ${esc(p.q.q)} <span>${p.pct == null ? "" : p.pct + "%"}</span></p>${p.q.options.map((o, j) => `<div class="res-bar ${j === p.q.answer ? "ok" : ""}"><b>${"ABCD"[j]}</b><div><i style="width:${p.tot ? Math.round(p.c[j] / p.tot * 100) : 0}%"></i></div><span>${p.c[j]}</span></div>`).join("")}</div>`).join("")}</div>
      <div class="s-btns"><button class="btn" data-b="keepres" ${t.saved ? "disabled" : ""}>${t.saved ? "Saved to Results" : "Save to Results"}</button><button class="btn" data-b="clearres">Clear the counts</button></div><p class="s-note">Only the class's score on each question is saved. Never who answered what.</p>`
      : `<p class="s-body">No answers counted yet. Go back to the questions and count hands, or run the quiz on phones.</p>`}`; }
  return `${s.tag ? `<small class="s-tag">${esc(s.tag)}</small>` : ""}<h2>${esc(s.h)}</h2>${s.body ? `<p class="s-body">${esc(s.body)}</p>` : ""}${(s.list || []).length ? `<${s.k === "obj" ? "ul" : "ol"} class="s-list">${s.list.map(x => `<li>${esc(x)}</li>`).join("")}</${s.k === "obj" ? "ul" : "ol"}>` : ""}${(s.done || []).length ? `<p class="s-done"><b>Done by the end:</b> ${s.done.map(esc).join(" · ")}</p>` : ""}${s.tip ? `<p class="s-tip"><b>Tip:</b> ${esc(s.tip)}</p>` : ""}${s.stretch ? `<p class="s-tip"><b>Stretch:</b> ${esc(s.stretch)}</p>` : ""}`; }

function tick(){ clearInterval(T.h); if(!T.run) return; T.h = setInterval(() => { T.left = Math.max(0, T.left - 1); const e = $("#tLeft"); if(e) e.textContent = fmt(T.left); if(!T.left){ T.run = false; clearInterval(T.h); beep(); redraw(); } }, 1000); }
function beep(){ try{ const a = new AudioContext(), o = a.createOscillator(), g = a.createGain(); o.frequency.value = 880; o.connect(g); g.connect(a.destination); g.gain.setValueAtTime(.2, a.currentTime); o.start(); o.stop(a.currentTime + .6); }catch{} }
function choose(){ const c = classes().find(x => x.id === pick.cls); if(!c || !c.learners.length) return; const ses = Object.entries(book(c.id).sessions || {}).filter(([k]) => k.startsWith(today())).map(([, v]) => v.marks || {}), away = new Set();
  ses.forEach(m => Object.entries(m).forEach(([id, v]) => { if(BASE[v] === "a" || BASE[v] === "x") away.add(id); }));
  let pool = c.learners.filter(l => !away.has(l.id) && !pick.used.includes(l.id)); if(!pool.length){ pick.used = []; pool = c.learners.filter(l => !away.has(l.id)); } if(!pool.length) return;
  const l = pool[Math.floor(Math.random() * pool.length)]; pick.used.push(l.id); pick.name = l.name; }
async function listen(){ if(noise.on){ noise.on = false; cancelAnimationFrame(noise.raf); (noise.stream && noise.stream.getTracks() || []).forEach(t => t.stop()); noise.level = 0; return redraw(); }
  try{ noise.stream = await navigator.mediaDevices.getUserMedia({audio: true}); const a = new AudioContext(), an = a.createAnalyser(); a.createMediaStreamSource(noise.stream).connect(an); an.fftSize = 512; const d = new Uint8Array(an.fftSize); noise.on = true; redraw();
    const loop = () => { if(!noise.on) return; an.getByteTimeDomainData(d); let s = 0; d.forEach(v => { s += (v - 128) ** 2; }); noise.level = Math.min(100, Math.round(Math.sqrt(s / d.length) * 4)); const e = $("#nLvl"); if(e){ e.style.width = noise.level + "%"; e.style.background = noise.level > 70 ? "var(--red)" : noise.level > 40 ? "var(--orange)" : "var(--green)"; } noise.raf = requestAnimationFrame(loop); }; loop(); }
  catch{ alertish("The microphone isn't available. Allow it in the browser to use the noise meter."); } }
const alertish = m => { const e = $("#nLvl"); if(e) e.parentElement.insertAdjacentHTML("afterend", `<small class="hint" style="color:#FFC94D">${esc(m)}</small>`); };
let route = null, clockH = 0;
const paintQr = () => $$("#main [data-qr]").forEach(b => qrInto(b, b.dataset.qr, +b.dataset.size || 168));
const inkKey = () => lid + ":" + (lid === "plain" ? conf().cur : at);
const redraw = () => { if(route && location.hash.startsWith("#board")){ const a = document.activeElement, keepId = a && a.id && ["pbTitle", "pbLines"].includes(a.id) ? a.id : "", pos = keepId ? a.selectionStart : 0; $("#main").classList.remove("pg-in"); $("#main").innerHTML = render(route); paintQr(); BX.mount(inkKey()); if(keepId){ const n = $("#" + keepId); if(n){ n.focus(); try{ n.setSelectionRange(pos, pos); }catch{} } } } };
/* the widget tray: switch each one on or off. The choice is saved with your settings. */
function tray(){ const c = conf(), el = sheet({title: "Widgets", sub: "Choose what sits beside the board. It's remembered for you.", body: ""});
  const paint = () => el.set(`<div class="wtray">${WIDGETS.map(([k, n, d]) => `<label class="srow"><div><b>${n}</b><small>${d}</small></div><span class="switch" style="border:0;padding:0"><input type="checkbox" data-w="${k}" ${c.w.includes(k) ? "checked" : ""}><i></i></span></label>`).join("")}</div><p class="small muted" style="margin:12px 0 0">Learners' names only ever show in the room.</p>`);
  paint(); el.addEventListener("change", e => { const k = e.target.dataset.w; if(!k) return; const set = new Set(c.w); e.target.checked ? set.add(k) : set.delete(k); c.w = WIDGETS.map(x => x[0]).filter(x => set.has(x)); keep(); redraw(); }); }
function seatsSheet(){ const p = planFor(pick.cls); if(!p) return; const away = absentToday(p.cls.id), nm = id => { const l = p.cls.learners.find(x => x.id === id), a = String((l && l.name) || "").trim().split(/\s+/); return a[0] + (a[1] ? " " + a[1][0] + "." : ""); };
  sheet({title: p.cls.name, sub: p.room.name, wide: true, body: `<div class="sp-room"><div class="sp-front">Front of the room</div><div class="sp-grid" style="grid-template-columns:repeat(${p.room.cols},minmax(0,1fr));--cols:${p.room.cols}">${p.room.cells.map((c, i) => !isSeat(c) ? (c === "t" ? `<span class="sp-teach">Teacher</span>` : `<span class="sp-gap"></span>`) : `<span class="sp-seat ${c}${p.plan[i] ? "" : " empty"}${p.plan[i] && away.has(p.plan[i]) ? " away" : ""}"><span>${esc(p.plan[i] ? nm(p.plan[i]) : "")}</span></span>`).join("")}</div></div><p style="margin:12px 0 0"><a class="btn" href="#seating/${encodeURIComponent(p.cls.id)}?show=1">Fill the screen with it</a></p>`}); }

export function after(r){ const wantLive = r.q.get("live") === "1", plain = r.id === "plain"; route = {...r, q: new URLSearchParams()}; const main = $("#main"); tick(); paintQr(); BX.mount(inkKey());
  clearInterval(clockH); clockH = setInterval(() => { const e = $("#wClock"); if(e) e.textContent = clock(); }, 15000);
  if(wantLive && !plain && !(LV.on && LV.lid === r.id) && !LV.busy){ history.replaceState(null, "", "#board/" + encodeURIComponent(r.id)); liveStart(r.id); }
  /* know the lesson's student link as soon as the board opens, for the Students slide and the QR widget */
  if(!plain && lessonById(r.id)) setTimeout(() => { if(location.hash.startsWith("#board/" + encodeURIComponent(r.id)) || location.hash.startsWith("#board/" + r.id)) eng.prepare(r.id).then(() => { if(pageUrl(r.id)) redraw(); }).catch(() => {}); }, 900);
  main.onclick = e => { const b = e.target.closest("button, a[data-b]"); if(!b) return; const c = conf(), L = plain ? null : getL(r.id), sl = L ? slidesOf(L) : [], n = sl.length, s = sl[at] || {};
    if(b.dataset.wg){ const set = new Set(c.w); set.has(b.dataset.wg) ? set.delete(b.dataset.wg) : set.add(b.dataset.wg); c.w = WIDGETS.map(x => x[0]).filter(x => set.has(x)); keep(); return redraw(); }
    if(b.dataset.go != null){ at = +b.dataset.go; reveal = false; T.run = false; T.total = 0; return redraw(); }
    if(b.dataset.t){ T.total = T.left = +b.dataset.t; T.run = false; tick(); return redraw(); }
    if(b.dataset.tv != null){ const t = c.tally[+b.dataset.tv]; if(!t) return; t.v = Math.max(0, t.v + (+b.dataset.d)); const e2 = $("#tv" + b.dataset.tv); if(e2) e2.textContent = t.v; return keep(); }
    if(b.dataset.hand != null && L){ if(reveal) return; const t = tallyOf(r.id, L); if(t.from === "phones"){ delete QT[r.id]; } const t2 = tallyOf(r.id, L); t2.c[s.qi][+b.dataset.hand]++; t2.log.push([s.qi, +b.dataset.hand]); t2.saved = false; return redraw(); }
    if(armDel && b.dataset.b !== "delboard") armDel = false;
    switch(b.dataset.b){ case "prev": at = Math.max(0, at - 1); reveal = false; T.run = false; T.total = 0; return redraw(); case "next": at = Math.min(n - 1, at + 1); reveal = false; T.run = false; T.total = 0; return redraw();
      case "live": return liveStart(r.id); case "liveoff": liveStop(); return redraw(); case "mkpage": return makePage(r.id);
      case "reveal": reveal = !reveal; return redraw(); case "go": if(!T.left) T.left = T.total || 300; T.run = !T.run; tick(); return redraw(); case "pick": choose(); return redraw(); case "noise": return listen();
      case "plus": T.left += 60; T.total = Math.max(T.total, T.left); { const e2 = $("#tLeft"); if(e2) e2.textContent = fmt(T.left); } return;
      case "reset": T.run = false; clearInterval(T.h); T.left = T.total = s.timer || T.total || 300; return redraw();
      case "tray": return tray(); case "seats": return seatsSheet();
      case "draw": BX.X.draw = !BX.X.draw; redraw(); if(BX.X.draw){ const sd = main.querySelector(".board .slide"); if(sd && sd.getBoundingClientRect().top < 0) sd.scrollIntoView({block: "start"}); } return; case "blank": BX.X.blank = !BX.X.blank; return redraw();
      case "inkcol": BX.X.col = b.dataset.col; return redraw(); case "inkundo": return BX.undo(); case "inkclear": return BX.clear();
      case "tladd": if(c.tally.length < 4) c.tally.push({n: "Tally " + (c.tally.length + 1), v: 0}); keep(); return redraw(); case "tlrm": if(c.tally.length > 1) c.tally.pop(); keep(); return redraw(); case "tlzero": c.tally.forEach(t => { t.v = 0; }); keep(); return redraw();
      case "unhand": { const t = tallyOf(r.id, L), last = t.log.pop(); if(last && t.c[last[0]][last[1]] > 0) t.c[last[0]][last[1]]--; return redraw(); }
      case "pqstart": return phoneStart(r.id); case "pqend": return phoneEnd(false);
      case "keepres": return keepResults(r.id).then(redraw); case "clearres": delete QT[r.id]; return redraw();
      case "newboard": { const p = {id: newId("b"), title: "", lines: ""}; c.plain.unshift(p); c.plain = c.plain.slice(0, 12); c.cur = p.id; keep(); redraw(); const t = $("#pbTitle"); if(t) t.focus(); return; }
      case "delboard": if(!armDel){ armDel = true; return redraw(); } armDel = false; c.plain = c.plain.filter(x => x.id !== c.cur); c.cur = ""; keep(); return redraw();
      case "full": return document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}); case "stop": T.run = false; clearInterval(T.h); if(noise.on) listen(); document.body.classList.remove("teaching"); return; } };
  main.onchange = e => { const x = e.target, c = conf(); if(x.id === "pickCls"){ pick.cls = x.value; pick.used = []; pick.name = ""; return redraw(); } if(x.id === "pbPick"){ c.cur = x.value; keep(); return redraw(); } if(x.dataset.tn != null){ const t = c.tally[+x.dataset.tn]; if(t){ t.n = x.value.trim().slice(0, 24) || "Tally"; keep(); } } };
  main.oninput = e => { const x = e.target; if(x.id !== "pbTitle" && x.id !== "pbLines") return; const p = plainCur(); if(x.id === "pbTitle") p.title = x.value.slice(0, 80); else p.lines = x.value.slice(0, 4000); keep(); };
  document.onkeydown = e => { if(!location.hash.startsWith("#board") || /INPUT|SELECT|TEXTAREA/.test(e.target.nodeName) || e.target.closest(".tsheet")) return; if(e.key === "ArrowRight" || e.key === "PageDown" || e.key === " "){ e.preventDefault(); main.querySelector('[data-b="next"]')?.click(); } if(e.key === "ArrowLeft" || e.key === "PageUp"){ e.preventDefault(); main.querySelector('[data-b="prev"]')?.click(); }
    if(e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase(), hit = q => { const x = main.querySelector(q); if(x){ e.preventDefault(); x.click(); } };
    if(k === "escape"){ if(BX.X.blank) return hit(".bd-blank"); if(BX.X.draw) return hit('.dk-tools [data-b="draw"]'); return; }
    if(k === "b" || k === ".") return hit(BX.X.blank ? ".bd-blank" : '.dk-tools [data-b="blank"]'); if(k === "d") return hit('.dk-tools [data-b="draw"]'); if(k === "f") return hit('[data-b="full"]');
    if(k === "t") return hit(main.querySelector('[data-b="go"]') ? '[data-b="go"]' : '[data-wg="timer"]');
    if(k === "home") return hit('.dk-s[data-go="0"]'); if(k === "end"){ const a = main.querySelectorAll(".dk-s"); if(a.length){ e.preventDefault(); a[a.length - 1].click(); } } };
}
export function leave(){ BX.leave(); liveStop(); phoneEnd(true); closeSheet(); clearInterval(clockH); flush(); document.body.classList.remove("teaching"); T.run = false; clearInterval(T.h); if(noise.on) listen(); }
