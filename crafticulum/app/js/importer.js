/* Bring your lessons in: drop in your own Word, PowerPoint or PDF lessons, see which criteria they cover and what's missing,
   then Crafticulum AI brings each one in and builds lessons for the gaps in the same style. The reading and building happen
   out of sight with the same code as before; this page is what you see. Learner names are taken out before anything goes to the AI. */
import {$, esc, icon, toast, loadAll} from "./core.js?v=247";
import {go} from "./main.js?v=247";

let F = null, units = null, st = null, fail = "";
const O = location.origin;
const send = m => { try{ F && F.contentWindow.postMessage(m, O); }catch{} };
function start(){ if(F) return; fail = ""; F = document.createElement("iframe"); F.src = "../app.html?tool=view&v=home&do=import&hide=1"; F.className = "engine"; F.title = "Bring lessons in"; F.setAttribute("aria-hidden", "true"); F.tabIndex = -1; document.body.appendChild(F);
  window.addEventListener("message", onMsg); setTimeout(() => { if(!units && F){ fail = "Bring lessons in took too long to open. Reload and try again."; redraw(); } }, 45000); }
function stop(){ window.removeEventListener("message", onMsg); if(F){ F.remove(); F = null; } units = null; st = null; }
function onMsg(e){ if(e.origin !== O || !F || e.source !== F.contentWindow || !e.data || !e.data.ccOb) return; const d = e.data;
  if(d.ccOb === "fail"){ fail = d.text; return redraw(); } if(d.ccOb === "ready") units = d.units; if(d.st) st = d.st;
  if(st && st.step === "done") loadAll().catch(() => {}); redraw(); }
const redraw = () => { if(!location.hash.startsWith("#import")) return; const y = scrollY; $("#main").innerHTML = render(); scrollTo(0, y); };
const sel = (list, v, attr) => `<select class="in" ${attr}>${list.map(x => `<option value="${esc(x)}" ${x === v ? "selected" : ""}>${esc(x)}</option>`).join("")}</select>`;
const STEPS = [["pick", "Your lessons"], ["review", "What they cover"], ["building", "Bringing them in"]];

export function render(){ start();
  const head = `<div class="cover teal"><div class="pgicon" style="background:#0F7C86">${icon("download", 28, "#fff")}</div></div><div class="ph"><div><h1>Bring your lessons in</h1><div class="props"><span class="prop"><i style="background:#0F7C86"></i>Word, PowerPoint, PDF or text</span><span class="prop">Up to 40 at a time</span></div></div><a class="btn" href="#library">Your library</a></div>`;
  if(fail) return head + `<div class="card"><div class="empty"><b>${esc(fail)}</b><p><button class="btn" id="obRetry">Try again</button></p></div></div>`;
  if(!units || !st) return head + `<div class="card"><div class="empty"><span class="spin"></span> Getting ready…</div></div>`;
  const cur = st.step === "checking" ? "pick" : st.step === "done" ? "building" : st.step, i0 = STEPS.findIndex(x => x[0] === cur);
  const steps = `<ol class="obsteps">${STEPS.map(([k, n], i) => `<li class="${i < i0 ? "done" : i === i0 ? "on" : ""}"><span>${i + 1}</span>${n}</li>`).join("")}</ol>`;
  const msg = st.msg ? `<div class="callout" style="background:${st.bad ? "#FBEBDB" : "#E3F4EA"}"><span>${st.bad ? "⚠️" : "✅"}</span><div>${esc(st.msg)}</div></div>` : "";
  return head + steps + msg + (st.step === "pick" || st.step === "checking" ? pick() : st.step === "review" ? review() : building()); }

function pick(){ const C = [...new Set(units.map(x => x.s))], L = units.filter(x => x.s === st.course).map(x => x.l), U = (units.find(x => x.s === st.course && x.l === st.level) || {u: []}).u, busy = st.step === "checking";
  return `<div class="card card-b pform" style="grid-template-columns:repeat(auto-fill,minmax(180px,1fr))"><label class="field">Course${sel(C, st.course, `data-ob="course" ${busy ? "disabled" : ""}`)}</label><label class="field">Level${sel(L, st.level, `data-ob="level" ${busy ? "disabled" : ""}`)}</label><label class="field">Unit (for all of them)${sel(U, st.files[0] ? st.files[0].unit : U[0], `data-ob="unit" ${busy ? "disabled" : ""}`)}</label></div>
  <label class="obdrop ${busy ? "off" : ""}" id="obDrop"><input type="file" id="obFiles" multiple accept=".docx,.pptx,.pdf,.txt,.md,.zip" ${busy ? "disabled" : ""}>${icon("download", 30)}<b>Drop your lessons here, or tap to choose</b><span class="small muted">Word, PowerPoint, PDF, text, or a zip of them. Learner names are taken out before anything goes to Crafticulum AI.</span></label>
  ${st.files.length ? `<div class="card" style="margin-top:12px">${st.files.map((f, i) => `<div class="need"><span class="dot" style="background:${f.err ? "var(--red)" : "var(--teal, #0F7C86)"}"></span><div style="flex:1;min-width:0"><b style="overflow-wrap:anywhere">${esc(f.name)}</b>${f.err ? `<span style="color:var(--red)">${esc(f.err)}</span>` : ""}${U.length > 1 ? `<select class="in" data-obu="${i}" aria-label="Unit for ${esc(f.name)}" style="margin-top:6px;max-width:100%" ${busy ? "disabled" : ""}>${U.map(u => `<option ${u === f.unit ? "selected" : ""}>${esc(u)}</option>`).join("")}</select>` : ""}</div><button class="btn sm ghost" data-obrm="${i}" aria-label="Take out ${esc(f.name)}" ${busy ? "disabled" : ""}>×</button></div>`).join("")}</div>` : ""}
  <div style="display:flex;justify-content:flex-end;margin-top:14px"><button class="btn pri" id="obCheck" ${st.files.length && !busy ? "" : "disabled"}>${busy ? `<span class="spin"></span> Reading them and checking the criteria…` : `Check what they cover`}</button></div>`; }

function review(){ const M = st.map, nSug = M.units.reduce((a, u) => a + u.suggest.length, 0);
  return `${M.summary ? `<p class="lead" style="font-size:16px">${esc(M.summary)}</p>` : ""}
  <div class="sec"><span style="background:#0F7C86"></span><h2>Your lessons</h2></div><div class="card">${M.lessons.map((l, i) => `<div class="need"><span class="dot" style="background:${l.covers.length ? "var(--green)" : "var(--orange)"}"></span><div><b>${esc(l.title)}</b><span>${l.covers.length ? "Covers " + esc(l.covers.join(", ")) : "Doesn't match any criteria"} · ${esc((st.files[i] || {}).name || "")}</span></div></div>`).join("")}</div>
  ${M.units.map(u => `<div class="sec"><span style="background:#B83280"></span><h2>${esc(u.unit)}</h2></div><div class="card card-b"><div class="obcrit">${u.crit.map(c => `<span class="pill ${c.by.length ? "green" : "red"}" title="${c.by.length ? "Lesson " + c.by.join(", ") : "No lesson covers this yet"}">${esc(c.c)}</span>`).join("")}</div>
    ${u.holes.length ? `<p class="small" style="margin:10px 0 6px"><b>${u.holes.length} ${u.holes.length === 1 ? "criterion has" : "criteria have"} no lesson yet.</b> Crafticulum AI can build these, in your style:</p><ul class="small" style="margin:0">${u.suggest.map(x => `<li>${esc(x.title)} <span class="muted">(${esc(x.criteria.join(", "))})</span></li>`).join("")}</ul>` : `<p class="small" style="margin:10px 0 0;color:var(--green)"><b>Every criterion is covered.</b></p>`}</div>`).join("")}
  <div class="card card-b" style="margin-top:14px"><label class="chk" style="display:flex"><input type="checkbox" data-ob="doAll" ${st.doAll ? "checked" : ""}> Bring in my ${M.lessons.length} ${M.lessons.length === 1 ? "lesson" : "lessons"}</label>${nSug ? `<label class="chk" style="display:flex;margin-top:6px"><input type="checkbox" data-ob="doHoles" ${st.doHoles ? "checked" : ""}> Build ${nSug} new ${nSug === 1 ? "lesson" : "lessons"} for the gaps</label>` : ""}
    ${M.style ? `<p class="small muted" style="margin:10px 0 0">How you write lessons: ${esc(M.style)}</p>` : ""}</div>
  <div style="display:flex;justify-content:space-between;gap:8px;margin-top:14px;flex-wrap:wrap"><button class="btn" id="obBack">${icon("back", 14)} Back</button><button class="btn pri" id="obGo" ${st.doAll || (st.doHoles && nSug) ? "" : "disabled"}>Bring them in</button></div>`; }

function building(){ const it = st.items, done = it.filter(x => x.state === "done").length, bad = it.filter(x => x.state === "bad").length, pc = it.length ? Math.round((done + bad) / it.length * 100) : 0, fin = st.step === "done";
  return `<div class="card card-b"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><b>${fin ? `Done. ${done} of ${it.length} brought in.` : `Working on ${Math.min(done + bad + 1, it.length)} of ${it.length}`}</b><span class="muted small">${pc}%</span></div><div class="obbar"><i style="width:${pc}%"></i></div>${fin ? "" : `<p class="small muted" style="margin:8px 0 0">Keep this page open. Each lesson takes about a minute.</p>`}</div>
  <div class="card" style="margin-top:12px">${it.map(x => `<div class="need"><span class="dot" style="background:${x.state === "done" ? "var(--green)" : x.state === "bad" ? "var(--red)" : x.state === "now" ? "var(--blue)" : "#C9CDD6"}"></span><div><b>${esc(x.label)}</b><span>${x.kind === "hole" ? "New lesson for a gap" : "Your lesson"}${x.state === "now" ? " · building now" : x.note ? " · " + esc(x.note) : ""}</span></div>${x.state === "now" ? `<span class="spin"></span>` : x.state === "done" && x.id ? `<a class="btn sm" href="#lesson/${encodeURIComponent(x.id)}">Open</a>` : ""}</div>`).join("")}</div>
  ${fin ? `<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px;flex-wrap:wrap"><button class="btn" id="obMore">Bring more in</button><a class="btn pri" href="#library">See them in your library</a></div>` : ""}`; }

export function after(){ const main = $("#main");
  main.onchange = e => { const x = e.target;
    if(x.id === "obFiles"){ send({ccOb: "add", files: [...x.files]}); x.value = ""; return; }
    if(x.dataset.obu != null) return send({ccOb: "fileunit", i: +x.dataset.obu, unit: x.value});
    const k = x.dataset.ob; if(!k) return;
    if(k === "course"){ const L = units.find(u => u.s === x.value); return send({ccOb: "set", course: x.value, level: L.l, unit: L.u[0]}); }
    if(k === "level"){ const L = units.find(u => u.s === st.course && u.l === x.value); return send({ccOb: "set", level: x.value, unit: L.u[0]}); }
    if(k === "unit") return send({ccOb: "set", unit: x.value});
    if(k === "doAll" || k === "doHoles") return send({ccOb: "set", [k]: x.checked}); };
  main.ondragover = e => { const d = e.target.closest("#obDrop"); if(d){ e.preventDefault(); d.classList.add("on"); } };
  main.ondragleave = e => { const d = e.target.closest("#obDrop"); if(d) d.classList.remove("on"); };
  main.ondrop = e => { const d = e.target.closest("#obDrop"); if(!d) return; e.preventDefault(); d.classList.remove("on"); send({ccOb: "add", files: [...e.dataTransfer.files]}); };
  main.onclick = e => { const b = e.target.closest("button"); if(!b) return;
    if(b.dataset.obrm != null) return send({ccOb: "rm", i: +b.dataset.obrm});
    if(b.id === "obCheck") return send({ccOb: "check"}); if(b.id === "obBack") return send({ccOb: "back"}); if(b.id === "obGo") return send({ccOb: "go"});
    if(b.id === "obMore" || b.id === "obRetry"){ stop(); go("import"); } }; }
export function leave(){ if(st && ["checking", "building"].includes(st.step)) toast("Still working on your lessons in the background. Come back to Bring lessons in to see how it's going."); else stop(); }
