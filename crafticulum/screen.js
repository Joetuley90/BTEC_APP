/* Crafticulum's free classroom screen: the plain board from the app, standing on its own. Boards are kept in this browser only. Built by mkscreen.py. */
window.CC_SCREEN = true;
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
function toast(msg, o){ o = o || {}; let box = document.getElementById("toasts"); if(!box){ box = document.createElement("div"); box.id = "toasts"; box.setAttribute("role", "status"); document.body.appendChild(box); }
  const t = document.createElement("div"); t.className = "toast-i"; t.textContent = msg; if(o.action && o.fn){ const b = document.createElement("button"); b.type = "button"; b.className = "ti-act"; b.textContent = o.action; b.onclick = () => { t.remove(); o.fn(); }; t.appendChild(b); }
  box.appendChild(t); setTimeout(() => t.remove(), o.ms || 4000); }
/* ===== round 107 (1.70): a plain board. A blank classroom board, not tied to a lesson, where a teacher puts their own tasks: a title, a numbered task
   list the class can see (tap a task to tick it off), a big timer and a notes line. Boards are saved for each person, on this device and on the server, so
   the same boards are there on the classroom computer and at home. Opens from the Menu (Plain board), Home, New on a phone, search, and the lesson's
   board, which can also copy the lesson's tasks onto a plain board. ===== */
const PB_IC = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4M7 9h6M7 12h9"/></svg>`;
let pb = null, pbData = null, pbDirty = false, pbT = {left: 0, total: 0, id: 0, end: 0};
const pbKey = () => "cc_pboards_" + ((typeof me !== "undefined" && me && me.email) || "me");
const pbNew = (name) => ({id: "pb" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: name || "My board", title: "Today's tasks", tasks: [{t: "", done: false}], note: "", mins: 10, size: 1});
function pbLoad(){ if(pbData) return pbData; try{ pbData = JSON.parse(localStorage.getItem(pbKey()) || "null"); }catch{} if(!pbData || !Array.isArray(pbData.boards) || !pbData.boards.length){ const b = pbNew(); pbData = {boards: [b], cur: b.id, at: 0}; }
  try{ if(typeof db !== "undefined" && db && typeof myId !== "undefined" && myId) db.doc("data/users/" + myId + "/settings/boards").get().then(sn => { if(!sn.exists) return; try{ const s = JSON.parse(sn.data().json); if(s && Array.isArray(s.boards) && s.boards.length && (s.at || 0) > (pbData.at || 0) && !pbDirty){ pbData = s; try{ localStorage.setItem(pbKey(), JSON.stringify(pbData)); }catch{} if(pb) pbDraw(); } }catch{} }).catch(() => {}); }catch{}
  return pbData; }
let pbSaveT = 0;
function pbSave(){ if(!pbData) return; pbDirty = true; pbData.at = Date.now(); try{ localStorage.setItem(pbKey(), JSON.stringify(pbData)); }catch{} clearTimeout(pbSaveT);
  pbSaveT = setTimeout(() => { try{ if(typeof db !== "undefined" && db && typeof myId !== "undefined" && myId) db.doc("data/users/" + myId + "/settings/boards").set({json: JSON.stringify(pbData), updatedAt: pbData.at}).catch(() => {}); }catch{} }, 600); }
const pbCur = () => { const d = pbLoad(); return d.boards.find(b => b.id === d.cur) || d.boards[0]; };
const pbFmt = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };

/* ---- the board itself ---- */
function pbOpen(opts){ opts = opts || {}; pbLoad(); if(opts.fromLesson){ const L = typeof current !== "undefined" && current; if(L && L.title){ const b = pbNew(String(L.title).slice(0, 40)); b.title = String(L.title).slice(0, 80);
      b.tasks = (L.tasks || []).map(t => ({t: String(t.title || t.name || t.task || "").slice(0, 160), done: false})).filter(t => t.t); if(!b.tasks.length) b.tasks = [{t: "", done: false}];
      pbData.boards.unshift(b); pbData.cur = b.id; pbSave(); } }
  if(!pb){ const el = document.createElement("div"); el.id = "pbBoard"; el.className = "pb"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "Plain board"); document.body.appendChild(el);
    pb = {el, edit: !!opts.edit || pbCur().tasks.every(t => !t.t), opener: document.activeElement}; document.body.classList.add("pb-open"); }
  pbTimerReset(); pbDraw(); setTimeout(() => { const f = pb && (pb.edit ? pb.el.querySelector(".pb-task-in") || pb.el.querySelector("#pbTitleIn") : pb.el.querySelector(".pb-x")); if(f) f.focus(); }, 30); }
function pbClose(){ if(!pb) return; clearInterval(pbT.id); pbT.id = 0; try{ pbwStopAll(); }catch{} try{ if(document.fullscreenElement) document.exitFullscreen(); }catch{} pb.el.remove(); const o = pb.opener; pb = null; document.body.classList.remove("pb-open"); try{ o && document.contains(o) && o.focus(); }catch{} }
function pbDraw(){ if(!pb) return; const d = pbLoad(), b = pbCur(), sz = b.size || 1;
  const head = `<div class="pb-bar"><span class="pb-brand">${PB_IC}<b>Plain board</b></span>
    <label class="visually-hidden" for="pbPick">Board</label><select class="form-select form-select-sm pb-pick" id="pbPick">${d.boards.map(x => `<option value="${esc(x.id)}" ${x.id === b.id ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select>
    <button type="button" class="btn btn-sm pb-b" data-pb="new">New board</button>
    <span class="pb-sp"></span>
    ${pb.edit ? "" : `<button type="button" class="btn btn-sm btn-light pb-addw" data-pbw="add">+ Add a widget</button>${pbBgSel(b)}<button type="button" class="btn btn-sm pb-b" data-pb="smaller" aria-label="Smaller text">A−</button><button type="button" class="btn btn-sm pb-b" data-pb="bigger" aria-label="Bigger text">A+</button><button type="button" class="btn btn-sm pb-b" data-pb="full">Full screen</button>`}
    <button type="button" class="btn btn-sm ${pb.edit ? "btn-light" : "pb-b"}" data-pb="${pb.edit ? "show" : "edit"}">${pb.edit ? "Show it on the board" : "Edit"}</button>
    <button type="button" class="btn-close btn-close-white pb-x" data-pb="close" aria-label="Close the board"></button></div>`;
  const timer = `<div class="pb-timer" aria-live="off"><div class="pb-time" id="pbTime">${pbFmt(pbT.left)}</div><div class="pb-tbar"><span style="width:${pbT.total ? Math.max(0, pbT.left / pbT.total * 100) : 100}%"></span></div>
    <div class="pb-tctrl"><button type="button" class="btn btn-sm pb-b" data-pb="tgo">${pbT.id ? "Pause" : "Start"}</button><button type="button" class="btn btn-sm pb-b" data-pb="treset">Reset</button>${[5, 10, 15, 20].map(m => `<button type="button" class="btn btn-sm pb-b pb-m${b.mins === m ? " on" : ""}" data-pb="mins" data-m="${m}">${m} min</button>`).join("")}</div></div>`;
  let main;
  if(pb.edit){ main = `<div class="pb-edit"><div class="row g-3"><div class="col-lg-8">
      <label class="form-label fw-semibold" for="pbNameIn">Board name <span class="text-body-secondary fw-normal small">(only you see this)</span></label><input class="form-control mb-3" id="pbNameIn" maxlength="40" value="${esc(b.name)}">
      <label class="form-label fw-semibold" for="pbTitleIn">Title on the board</label><input class="form-control form-control-lg mb-3" id="pbTitleIn" maxlength="80" value="${esc(b.title)}">
      <div class="fw-semibold mb-1" id="pbTasksH">Tasks</div><ol class="pb-elist" aria-labelledby="pbTasksH">${b.tasks.map((t, i) => `<li><input class="form-control pb-task-in" data-i="${i}" maxlength="160" value="${esc(t.t)}" placeholder="Task ${i + 1}, for example: Finish your storyboard" aria-label="Task ${i + 1}">
        <button type="button" class="btn btn-sm btn-outline-secondary" data-pb="up" data-i="${i}" aria-label="Move task ${i + 1} up" ${i ? "" : "disabled"}>↑</button><button type="button" class="btn btn-sm btn-outline-secondary" data-pb="down" data-i="${i}" aria-label="Move task ${i + 1} down" ${i < b.tasks.length - 1 ? "" : "disabled"}>↓</button><button type="button" class="btn btn-sm btn-outline-danger" data-pb="del" data-i="${i}" aria-label="Remove task ${i + 1}">✕</button></li>`).join("")}</ol>
      <button type="button" class="btn btn-sm btn-outline-primary" data-pb="add">Add a task</button> <span class="small text-body-secondary ms-2">Press Enter in a task to add the next one.</span>
      <label class="form-label fw-semibold mt-3" for="pbNoteIn">Note at the bottom <span class="text-body-secondary fw-normal small">(optional)</span></label><input class="form-control" id="pbNoteIn" maxlength="200" value="${esc(b.note)}" placeholder="For example: Save your work to OneDrive before you leave">
    </div><div class="col-lg-4"><div class="pb-side"><div class="fw-semibold mb-2">Timer</div>${timer}
      ${typeof current !== "undefined" && current && current.tasks && current.tasks.length && current !== (typeof EXAMPLE !== "undefined" ? EXAMPLE : null) ? `<hr><button type="button" class="btn btn-sm btn-outline-primary w-100" data-pb="fromlesson">Add the tasks from ${esc(String(current.title).slice(0, 40))}</button>` : ""}
      <hr><button type="button" class="btn btn-sm btn-outline-danger w-100" data-pb="delboard" ${d.boards.length > 1 ? "" : "disabled"}>${pb.delArm ? "Tap again to delete this board" : "Delete this board"}</button></div></div></div></div>`; }
  else { const tasks = b.tasks.filter(t => t.t); main = `<div class="pb-show" style="--pbs:${sz}"><h1 class="pb-title">${esc(b.title || "Tasks")}</h1>
      ${pbGrid(b, `<ol class="pb-list">${tasks.length ? tasks.map(t => { const i = b.tasks.indexOf(t); return `<li class="${t.done ? "done" : ""}"><button type="button" data-pb="tick" data-i="${i}" aria-pressed="${t.done}"><span class="pb-n" aria-hidden="true">${t.done ? "✓" : tasks.indexOf(t) + 1}</span><span class="pb-t">${esc(t.t)}</span></button></li>`; }).join("") : `<li class="pb-empty">No tasks yet. Press Edit to add some, or add widgets.</li>`}</ol>`, timer)}
      ${b.note ? `<p class="pb-note">${esc(b.note)}</p>` : ""}</div>`; }
  pb.el.className = "pb" + (pb.edit ? " pb-editing" : " pbbg-" + (b.bg || "night")); pb.el.innerHTML = head + main; try{ pbAfterDraw(b); }catch(e){ console.error(e); } }
/* ---- the timer ---- */
function pbTimerReset(){ const b = pbCur(); clearInterval(pbT.id); pbT = {left: (b.mins || 10) * 60, total: (b.mins || 10) * 60, id: 0, end: 0}; }
function pbTick(){ pbT.left = (pbT.end - Date.now()) / 1000; if(pbT.left <= 0){ pbT.left = 0; clearInterval(pbT.id); pbT.id = 0; try{ apBuzz(); }catch{} if(pb) pb.el.classList.add("pb-ding"); setTimeout(() => pb && pb.el.classList.remove("pb-ding"), 4000); if(pb) pbDraw(); return; }
  const t = document.getElementById("pbTime"), bar = document.querySelector(".pb-tbar span"); if(t) t.textContent = pbFmt(pbT.left); if(bar) bar.style.width = Math.max(0, pbT.left / pbT.total * 100) + "%"; }
function pbTimerGo(){ if(pbT.id){ clearInterval(pbT.id); pbT.id = 0; } else { if(pbT.left <= 0) pbTimerReset(); pbT.end = Date.now() + pbT.left * 1000; pbT.id = setInterval(pbTick, 250); } pbDraw(); }
/* ---- what the buttons do ---- */
document.addEventListener("click", e => { const t = e.target.closest && e.target.closest("[data-pb]"); if(!t) return; const a = t.dataset.pb;
  if(a === "open"){ e.preventDefault(); return pbOpen(); }
  if(a === "openlesson"){ e.preventDefault(); return pbOpen({fromLesson: true, edit: true}); }
  if(!pb) return; const d = pbLoad(), b = pbCur(), i = +t.dataset.i;
  if(a !== "delboard") pb.delArm = false;
  if(a === "close") return pbClose();
  if(a === "edit"){ pb.edit = true; pbDraw(); const f = pb.el.querySelector(".pb-task-in"); return f && f.focus(); }
  if(a === "show"){ b.tasks = b.tasks.filter((x, k) => x.t.trim() || k === 0); pbSave(); pb.edit = false; pbDraw(); return; }
  if(a === "new"){ const nb = pbNew("Board " + (d.boards.length + 1)); d.boards.push(nb); d.cur = nb.id; pbSave(); pb.edit = true; pbTimerReset(); pbDraw(); const f = pb.el.querySelector("#pbTitleIn"); if(f){ f.focus(); f.select(); } return; }
  if(a === "tick"){ b.tasks[i].done = !b.tasks[i].done; pbSave(); pbDraw(); const n = pb.el.querySelector(`[data-pb="tick"][data-i="${i}"]`); return n && n.focus(); }
  if(a === "add"){ b.tasks.push({t: "", done: false}); pbSave(); pbDraw(); const ins = pb.el.querySelectorAll(".pb-task-in"); return ins.length && ins[ins.length - 1].focus(); }
  if(a === "del"){ b.tasks.splice(i, 1); if(!b.tasks.length) b.tasks.push({t: "", done: false}); pbSave(); pbDraw(); const ins = pb.el.querySelectorAll(".pb-task-in"); const f = ins[Math.min(i, ins.length - 1)]; return f && f.focus(); }
  if(a === "up" || a === "down"){ const j = a === "up" ? i - 1 : i + 1; if(j < 0 || j >= b.tasks.length) return; [b.tasks[i], b.tasks[j]] = [b.tasks[j], b.tasks[i]]; pbSave(); pbDraw(); const n = pb.el.querySelector(`[data-pb="${a}"][data-i="${j}"]`) || pb.el.querySelector(`.pb-task-in[data-i="${j}"]`); return n && n.focus(); }
  if(a === "fromlesson"){ const L = current; const add = (L.tasks || []).map(x => ({t: String(x.title || x.name || x.task || "").slice(0, 160), done: false})).filter(x => x.t); b.tasks = b.tasks.filter(x => x.t.trim()).concat(add); if(!b.tasks.length) b.tasks = [{t: "", done: false}]; pbSave(); pbDraw(); return; }
  if(a === "delboard"){ if(d.boards.length < 2) return; if(!pb.delArm){ pb.delArm = true; pbDraw(); setTimeout(() => { if(pb && pb.delArm){ pb.delArm = false; pbDraw(); } }, 4000); return; } d.boards = d.boards.filter(x => x.id !== b.id); d.cur = d.boards[0].id; pb.delArm = false; pbSave(); pbTimerReset(); pbDraw(); return; }
  if(a === "tgo") return pbTimerGo();
  if(a === "treset"){ pbTimerReset(); return pbDraw(); }
  if(a === "mins"){ b.mins = +t.dataset.m; pbSave(); pbTimerReset(); return pbDraw(); }
  if(a === "bigger" || a === "smaller"){ b.size = Math.max(.7, Math.min(1.8, Math.round(((b.size || 1) + (a === "bigger" ? .15 : -.15)) * 100) / 100)); pbSave(); return pbDraw(); }
  if(a === "full"){ try{ document.fullscreenElement ? document.exitFullscreen() : pb.el.requestFullscreen(); }catch{} return; } });
document.addEventListener("change", e => { if(!pb || !e.target) return; if(e.target.id === "pbPick"){ pbLoad().cur = e.target.value; pbSave(); pbTimerReset(); pb.edit = pbCur().tasks.every(t => !t.t); pbDraw(); const s = document.getElementById("pbPick"); if(s) s.focus(); } });
document.addEventListener("input", e => { if(!pb || !e.target) return; const b = pbCur(), t = e.target;
  if(t.classList.contains("pb-task-in")){ b.tasks[+t.dataset.i].t = t.value; pbSave(); }
  else if(t.id === "pbTitleIn"){ b.title = t.value; pbSave(); }
  else if(t.id === "pbNameIn"){ b.name = t.value || "My board"; pbSave(); const o = pb.el.querySelector(`#pbPick option[value="${b.id}"]`); if(o) o.textContent = b.name; }
  else if(t.id === "pbNoteIn"){ b.note = t.value; pbSave(); } });
document.addEventListener("keydown", e => { if(!pb) return;
  if(e.key === "Escape"){ if(document.fullscreenElement) return; e.preventDefault(); return pbClose(); }
  if(e.key === "Enter" && e.target.classList && e.target.classList.contains("pb-task-in")){ e.preventDefault(); const b = pbCur(), i = +e.target.dataset.i; b.tasks.splice(i + 1, 0, {t: "", done: false}); pbSave(); pbDraw(); const n = pb.el.querySelector(`.pb-task-in[data-i="${i + 1}"]`); return n && n.focus(); }
  if(pb.edit || /input|textarea|select/i.test(e.target.tagName)) return;
  if(e.key === " "){ e.preventDefault(); return pbTimerGo(); }
  if(/^[1-9]$/.test(e.key)){ const b = pbCur(), shown = b.tasks.filter(t => t.t), x = shown[+e.key - 1]; if(x){ x.done = !x.done; pbSave(); pbDraw(); } }
  if(e.key === "e" || e.key === "E"){ pb.edit = true; pbDraw(); }
  /* keep Tab inside the board */
  if(e.key === "Tab"){ const f = [...pb.el.querySelectorAll("button, input, select, textarea, summary")].filter(x => !x.disabled && x.offsetParent); if(!f.length) return; const first = f[0], last = f[f.length - 1]; if(e.shiftKey && document.activeElement === first){ e.preventDefault(); last.focus(); } else if(!e.shiftKey && document.activeElement === last){ e.preventDefault(); first.focus(); } } });

/* ---- ways in ---- */
function pbEntries(){ try{
  const side = document.querySelector('aside.side .side-link[data-nav="week"]'); if(side && !document.querySelector('aside.side [data-pb="open"]')) side.insertAdjacentHTML("afterend", `<button type="button" class="side-link" data-pb="open" aria-label="Plain board">${PB_IC}<span class="lbl">Plain board</span></button>`);
  const hl = document.querySelector("#out .home-links"); if(hl && !hl.querySelector('[data-pb="open"]')) hl.insertAdjacentHTML("beforeend", `<button type="button" class="btn btn-outline-primary pb-in" data-pb="open">${PB_IC} Plain board</button>`);
  const bt = document.getElementById("bTabs"); if(bt && !bt.querySelector('[data-pb="openlesson"]')) bt.insertAdjacentHTML("beforeend", `<button type="button" class="pb-fromboard" data-pb="openlesson" title="Copy this lesson's tasks onto a plain board you can change">Plain board</button>`);
}catch(e){ console.error(e); } }
new MutationObserver(() => { if((document.querySelector("#out .home-links") && !document.querySelector('#out .home-links [data-pb="open"]')) || (document.getElementById("bTabs") && !document.querySelector('#bTabs [data-pb="openlesson"]')) || (document.querySelector('aside.side .side-link[data-nav="week"]') && !document.querySelector('aside.side [data-pb="open"]'))) pbEntries(); }).observe(document.body, {childList: true, subtree: true});
setTimeout(pbEntries, 1200);
if(typeof apNewSheet === "function"){ const _ans107 = apNewSheet; apNewSheet = function(){ const r = _ans107.apply(this, arguments); try{ if(!apSheetRows.some(x => x.t === "Plain board")){ const i = apSheetRows.findIndex(x => /AI tool/i.test(x.t)); apSheetRows.splice(i >= 0 ? i + 1 : apSheetRows.length, 0, {t: "Plain board", sub: "Your own tasks and a timer on the board", ic: PB_IC, go: () => pbOpen()}); apSheet("New", apSheetRows.slice()); } }catch(e){ console.error(e); } return r; }; }
/* search finds it too */
if(typeof cmdItems === "function"){ const _ci107 = cmdItems; cmdItems = function(){ const r = _ci107.apply(this, arguments); try{ if(Array.isArray(r) && !r.some(x => x && x.t === "Plain board")){ const i = r.findIndex(x => x && x.t === "Show on board"); r.splice(i >= 0 ? i + 1 : 0, 0, {g: "Pages", t: "Plain board", s: "A blank board for your own tasks, with a timer", k: "", run: () => pbOpen()}); } }catch{} return r; }; }

/* ===== round 108 (1.71): classroom widgets on the plain board, in the spirit of classroomscreen.com. Next to the task list and timer a teacher can add a
   clock, stopwatch, name picker and group maker (from their own class lists or typed names), dice and random numbers, a sound level meter, work symbols,
   a traffic light, a scoreboard, an exit poll, a QR code, a text box and a drawing pad, move them about, make them wide, and pick a background. Class
   lists stay on the device: a board only remembers which list to use, and the sound meter listens on the device and never records or sends anything. ===== */
const PBW = {
  clock: ["Clock", "The time and date", "🕒"], stopwatch: ["Stopwatch", "Counts up", "⏱️"], names: ["Name picker", "Picks someone at random", "🎯"],
  groups: ["Group maker", "Splits a class into groups", "👥"], dice: ["Dice and numbers", "Roll dice or pick a number", "🎲"], sound: ["Sound level", "Shows how loud the room is", "🔊"],
  work: ["Work symbol", "Silence, whisper, partners, groups", "🤫"], traffic: ["Traffic light", "Stop, wait, go", "🚦"], score: ["Scoreboard", "Points for teams", "🏆"],
  poll: ["Exit poll", "How did today go?", "📊"], qr: ["QR code", "A link learners scan", "🔳"], text: ["Text box", "Anything you want to say", "📝"], draw: ["Drawing pad", "Sketch or write by hand", "✏️"], timer: ["Timer", "Counts down", "⏳"]};
const PBW_ORDER = ["timer", "clock", "stopwatch", "names", "groups", "dice", "sound", "work", "traffic", "score", "poll", "qr", "text", "draw"];
const PB_BG = [["night", "Night"], ["purple", "Purple"], ["chalk", "Chalkboard"], ["sky", "Sky"], ["light", "Light"]];
const WORK = [["silence", "Silence", "🤫"], ["whisper", "Whisper", "🗣️"], ["partner", "Ask a partner", "👫"], ["group", "Work together", "👥"], ["teacher", "Ask the teacher", "🙋"], ["eyes", "Eyes on me", "👀"]];
let pbwLive = {sw: {}, names: {}, used: {}, groups: {}, sound: null, clockT: 0, draw: {}}, pbwPick = false;
const pbwId = () => "w" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
function pbWidgets(b){ if(!Array.isArray(b.widgets)) b.widgets = [{id: pbwId(), type: "timer"}]; return b.widgets; }
function pbBgSel(b){ return `<label class="visually-hidden" for="pbBg">Background</label><select class="form-select form-select-sm pb-bgsel" id="pbBg">${PB_BG.map(([v, n]) => `<option value="${v}" ${(b.bg || "night") === v ? "selected" : ""}>${n}</option>`).join("")}</select>`; }
/* class lists, from Learners */
function pbwLists(){ try{ const seen = new Set(); return Object.values(typeof lnSets !== "undefined" && lnSets || {}).filter(s => s && s.learners && s.learners.length && !seen.has(s.name) && seen.add(s.name)).map(s => ({id: s.id, name: s.name, n: s.learners.length})); }catch{ return []; } }
function pbwNames(w){ if(w.src && w.src !== "typed"){ const s = typeof lnSets !== "undefined" && lnSets && lnSets[w.src]; if(s && s.learners) return s.learners.map(l => l.name).filter(Boolean); return []; }
  return String(w.typed || "").split(/[\n,]+/).map(x => x.trim()).filter(Boolean); }
function pbwSrcHtml(w){ const ls = pbwLists(); return `<div class="pbw-src"><label class="visually-hidden" for="src-${w.id}">Names from</label><select class="form-select form-select-sm" id="src-${w.id}" data-pbw-set="src" data-w="${w.id}">${ls.map(l => `<option value="${esc(l.id)}" ${w.src === l.id ? "selected" : ""}>${esc(l.name)} (${l.n})</option>`).join("")}<option value="typed" ${!w.src || w.src === "typed" ? "selected" : ""}>Type the names</option></select>
  ${!w.src || w.src === "typed" ? `<textarea class="form-control form-control-sm mt-1" rows="2" data-pbw-set="typed" data-w="${w.id}" aria-label="Names, one per line or with commas" placeholder="Names, one per line or with commas">${esc(w.typed || "")}</textarea>` : ""}</div>`; }

/* ---- what each widget shows ---- */
function pbwBody(w, b, timerHtml){ const id = w.id;
  switch(w.type){
  case "timer": return timerHtml;
  case "clock": { const d = new Date(); return `<div class="pbw-big pbw-clock" data-clock>${d.toLocaleTimeString("en-GB", {hour: "2-digit", minute: "2-digit"})}</div><div class="pbw-sub" data-clockd>${d.toLocaleDateString("en-GB", {weekday: "long", day: "numeric", month: "long"})}</div>`; }
  case "stopwatch": { const s = pbwLive.sw[id] || {acc: 0, start: 0}; const ms = s.acc + (s.start ? Date.now() - s.start : 0);
    return `<div class="pbw-big" data-sw="${id}">${pbwSw(ms)}</div><div class="pbw-row"><button type="button" class="btn btn-sm pb-b" data-pbw="swgo" data-w="${id}">${s.start ? "Pause" : "Start"}</button><button type="button" class="btn btn-sm pb-b" data-pbw="swreset" data-w="${id}">Reset</button></div>`; }
  case "names": { const all = pbwNames(w), live = pbwLive.names[id] || {}, used = pbwLive.used[id] || [], left = w.noRepeat ? all.filter(n => !used.includes(n)) : all;
    return `<div class="pbw-big pbw-name" data-name="${id}" aria-live="polite">${esc(live.shown || (all.length ? "Ready" : "Add some names"))}</div>
      <div class="pbw-row"><button type="button" class="btn btn-light btn-sm pbw-main" data-pbw="pick" data-w="${id}" ${left.length ? "" : "disabled"}>Pick someone</button>${w.noRepeat ? `<span class="pbw-sub">${left.length} of ${all.length} left</span><button type="button" class="btn btn-sm pb-b" data-pbw="namesreset" data-w="${id}">Start again</button>` : ""}</div>
      <details class="pbw-set"><summary>Settings</summary>${pbwSrcHtml(w)}<div class="form-check form-switch mt-1"><input class="form-check-input" type="checkbox" id="nr-${id}" data-pbw-set="noRepeat" data-w="${id}" ${w.noRepeat ? "checked" : ""}><label class="form-check-label small" for="nr-${id}">Don't pick the same person twice</label></div></details>`; }
  case "groups": { const res = pbwLive.groups[id] || [];
    return `${res.length ? `<div class="pbw-groups">${res.map((g, i) => `<div class="pbw-g"><b>Group ${i + 1}</b>${g.map(n => `<span>${esc(n)}</span>`).join("")}</div>`).join("")}</div>` : `<div class="pbw-sub">Pick a class list, then make groups.</div>`}
      <div class="pbw-row"><label class="small" for="gs-${id}">Groups of</label><input class="form-control form-control-sm pbw-num" type="number" min="2" max="10" id="gs-${id}" value="${w.size || 3}" data-pbw-set="size" data-w="${id}"><button type="button" class="btn btn-light btn-sm pbw-main" data-pbw="mkgroups" data-w="${id}">Make groups</button></div>
      <details class="pbw-set"><summary>Settings</summary>${pbwSrcHtml(w)}</details>`; }
  case "dice": { const mode = w.mode || "dice";
    return `<div class="pbw-big pbw-dice" data-dice="${id}" aria-live="polite">${mode === "dice" ? (w.last || [1]).map(n => "⚀⚁⚂⚃⚄⚅"[n - 1]).join(" ") : esc(String(w.lastN || "?"))}</div>
      <div class="pbw-row"><button type="button" class="btn btn-light btn-sm pbw-main" data-pbw="roll" data-w="${id}">${mode === "dice" ? "Roll" : "Pick a number"}</button>
      <select class="form-select form-select-sm w-auto" data-pbw-set="mode" data-w="${id}" aria-label="Dice or number"><option value="dice" ${mode === "dice" ? "selected" : ""}>Dice</option><option value="num" ${mode === "num" ? "selected" : ""}>Number</option></select>
      ${mode === "dice" ? `<select class="form-select form-select-sm w-auto" data-pbw-set="count" data-w="${id}" aria-label="How many dice">${[1, 2, 3].map(n => `<option ${+(w.count || 1) === n ? "selected" : ""}>${n}</option>`).join("")}</select>` : `<span class="small">1 to</span><input class="form-control form-control-sm pbw-num" type="number" min="2" max="999" value="${w.max || 30}" data-pbw-set="max" data-w="${id}" aria-label="Highest number">`}</div>`; }
  case "sound": { const on = pbwLive.sound && pbwLive.sound.w === id;
    return `<div class="pbw-meter"><span data-lvl="${id}" style="width:0%"></span><i style="left:${w.limit || 70}%" title="Too loud above here"></i></div><div class="pbw-sub" data-lvlt="${id}">${on ? "Listening..." : "Press Start to show how loud the room is."}</div>
      <div class="pbw-row"><button type="button" class="btn btn-light btn-sm pbw-main" data-pbw="${on ? "soundstop" : "soundgo"}" data-w="${id}">${on ? "Stop" : "Start"}</button><label class="small" for="sl-${id}">Too loud at</label><input type="range" class="form-range pbw-range" min="30" max="95" id="sl-${id}" value="${w.limit || 70}" data-pbw-set="limit" data-w="${id}"></div>
      <div class="pbw-tiny">It listens on this device only. Nothing is recorded or sent.</div>`; }
  case "work": { const cur = WORK.find(x => x[0] === w.sym) || WORK[0];
    return `<div class="pbw-work"><span class="pbw-emoji" aria-hidden="true">${cur[2]}</span><b>${cur[1]}</b></div><div class="pbw-row pbw-wrap">${WORK.map(x => `<button type="button" class="btn btn-sm ${x[0] === cur[0] ? "btn-light" : "pb-b"}" data-pbw="work" data-v="${x[0]}" data-w="${id}" aria-pressed="${x[0] === cur[0]}">${x[2]} ${x[1]}</button>`).join("")}</div>`; }
  case "traffic": { const on = w.light || "green";
    return `<div class="pbw-traffic" role="group" aria-label="Traffic light">${[["red", "Stop"], ["amber", "Wait"], ["green", "Go"]].map(([c, l]) => `<button type="button" class="pbw-tl ${c}${on === c ? " on" : ""}" data-pbw="light" data-v="${c}" data-w="${id}" aria-pressed="${on === c}"><span class="visually-hidden">${l}</span></button>`).join("")}</div><div class="pbw-sub text-center">${{red: "Stop", amber: "Wait", green: "Go"}[on]}</div>`; }
  case "score": { const teams = w.teams || [{n: "Team A", s: 0}, {n: "Team B", s: 0}];
    return `<div class="pbw-score">${teams.map((t, i) => `<div class="pbw-team"><input class="pbw-tname" value="${esc(t.n)}" data-pbw-team="${i}" data-w="${id}" aria-label="Team name"><div class="pbw-pts">${t.s}</div><div class="pbw-row"><button type="button" class="btn btn-sm pb-b" data-pbw="pt" data-d="-1" data-i="${i}" data-w="${id}" aria-label="Take a point from ${esc(t.n)}">−</button><button type="button" class="btn btn-light btn-sm" data-pbw="pt" data-d="1" data-i="${i}" data-w="${id}" aria-label="Give ${esc(t.n)} a point">+1</button></div></div>`).join("")}</div>
      <div class="pbw-row"><button type="button" class="btn btn-sm pb-b" data-pbw="addteam" data-w="${id}" ${teams.length >= 6 ? "disabled" : ""}>Add a team</button><button type="button" class="btn btn-sm pb-b" data-pbw="scorereset" data-w="${id}">Reset scores</button></div>`; }
  case "poll": { const v = w.votes || [0, 0, 0, 0], tot = v.reduce((a, b) => a + b, 0), faces = ["😀", "🙂", "😐", "🙁"];
    return `<input class="pbw-q" value="${esc(w.q || "How did today go?")}" data-pbw-set="q" data-w="${id}" aria-label="Question">
      <div class="pbw-poll">${faces.map((f, i) => `<button type="button" class="pbw-face" data-pbw="vote" data-i="${i}" data-w="${id}" aria-label="Vote ${f}"><span>${f}</span><i style="height:${tot ? Math.round(v[i] / tot * 100) : 0}%"></i><b>${v[i]}</b></button>`).join("")}</div>
      <div class="pbw-row"><span class="pbw-sub">${tot} ${tot === 1 ? "vote" : "votes"}. Learners tap a face on the way out.</span><button type="button" class="btn btn-sm pb-b" data-pbw="pollreset" data-w="${id}">Clear</button></div>`; }
  case "qr": return `<div class="pbw-qr" data-qr="${id}">${w.url ? "" : `<span class="pbw-sub">Paste a link below.</span>`}</div><input class="form-control form-control-sm mt-2" value="${esc(w.url || "")}" placeholder="https://..." data-pbw-set="url" data-w="${id}" aria-label="Link for the QR code">`;
  case "text": return `<textarea class="pbw-text" data-pbw-set="text" data-w="${id}" aria-label="Text on the board" placeholder="Type here...">${esc(w.text || "")}</textarea>`;
  case "draw": return `<canvas class="pbw-canvas" data-draw="${id}" aria-label="Drawing pad"></canvas><div class="pbw-row">${["#ffffff", "#facc15", "#22c55e", "#38bdf8", "#f43f5e"].map(c => `<button type="button" class="pbw-col${(pbwLive.draw[id] || {}).c === c ? " on" : ""}" style="background:${c}" data-pbw="pen" data-v="${c}" data-w="${id}" aria-label="Pen colour"></button>`).join("")}<button type="button" class="btn btn-sm pb-b" data-pbw="clear" data-w="${id}">Clear</button></div>`;
  } return ""; }
const pbwSw = ms => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}<small>.${Math.floor(ms % 1000 / 100)}</small>`; };
/* ---- the grid: the task list first, then the widgets ---- */
function pbGrid(b, listHtml, timerHtml){ const ws = pbWidgets(b); const hasTasks = b.tasks.some(t => t.t);
  return `<div class="pb-wgrid">${hasTasks || !ws.length ? `<section class="pbw pbw-wide pbw-tasks" aria-label="Tasks">${listHtml}</section>` : ""}
    ${ws.map((w, i) => `<section class="pbw pbwt-${w.type}${w.wide ? " pbw-wide" : ""}" data-wid="${w.id}" aria-label="${esc((PBW[w.type] || [""])[0])}"><div class="pbw-h"><span>${(PBW[w.type] || [""])[0]}</span><span class="pbw-ctl">
      <button type="button" data-pbw="left" data-w="${w.id}" aria-label="Move ${(PBW[w.type] || [""])[0]} earlier" ${i ? "" : "disabled"}>‹</button><button type="button" data-pbw="right" data-w="${w.id}" aria-label="Move ${(PBW[w.type] || [""])[0]} later" ${i < ws.length - 1 ? "" : "disabled"}>›</button><button type="button" data-pbw="wide" data-w="${w.id}" aria-label="${w.wide ? "Make it narrower" : "Make it wider"}" aria-pressed="${!!w.wide}">⇔</button><button type="button" data-pbw="rm" data-w="${w.id}" aria-label="Remove ${(PBW[w.type] || [""])[0]}">✕</button></span></div>
      <div class="pbw-b">${pbwBody(w, b, timerHtml)}</div></section>`).join("")}</div>
    ${pbwPick ? `<div class="pbw-picker" role="dialog" aria-label="Add a widget"><div class="pbw-pk"><div class="d-flex align-items-center mb-2"><b class="me-auto">Add a widget</b><button type="button" class="btn-close" data-pbw="pickclose" aria-label="Close"></button></div><div class="pbw-pklist">${PBW_ORDER.filter(k => k !== "timer" || !ws.some(w => w.type === "timer")).map(k => `<button type="button" data-pbw="addw" data-v="${k}"><span aria-hidden="true">${PBW[k][2]}</span><b>${PBW[k][0]}</b><small>${PBW[k][1]}</small></button>`).join("")}</div></div></div>` : ""}`; }
/* after drawing: QR codes, drawing pads, the clock ticking */
function pbAfterDraw(b){ clearInterval(pbwLive.clockT); if(pb.edit) return; const ws = pbWidgets(b);
  ws.filter(w => w.type === "qr" && w.url).forEach(w => { const box = pb.el.querySelector(`[data-qr="${w.id}"]`); if(!box || typeof QRCode === "undefined") return; box.innerHTML = ""; try{ new QRCode(box, {text: w.url, width: 220, height: 220, colorDark: "#111111", colorLight: "#ffffff", correctLevel: QRCode.CorrectLevel.M}); }catch{} });
  ws.filter(w => w.type === "draw").forEach(w => pbwCanvas(w));
  if(ws.some(w => w.type === "clock" || w.type === "stopwatch")) pbwLive.clockT = setInterval(pbwTick, 200); }
function pbwTick(){ if(!pb){ clearInterval(pbwLive.clockT); return; } const d = new Date();
  pb.el.querySelectorAll("[data-clock]").forEach(e => e.textContent = d.toLocaleTimeString("en-GB", {hour: "2-digit", minute: "2-digit"}));
  pb.el.querySelectorAll("[data-sw]").forEach(e => { const s = pbwLive.sw[e.dataset.sw]; if(s && s.start) e.innerHTML = pbwSw(s.acc + Date.now() - s.start); }); }
function pbwCanvas(w){ const c = pb.el.querySelector(`[data-draw="${w.id}"]`); if(!c) return; const r = c.getBoundingClientRect(), dpr = window.devicePixelRatio || 1; c.width = Math.max(10, r.width * dpr); c.height = Math.max(10, r.height * dpr); const g = c.getContext("2d"); g.scale(dpr, dpr); g.lineCap = "round"; g.lineJoin = "round"; g.lineWidth = 4;
  const st = pbwLive.draw[w.id] = pbwLive.draw[w.id] || {c: "#ffffff"}; if(st.img){ const im = new Image(); im.onload = () => g.drawImage(im, 0, 0, r.width, r.height); im.src = st.img; }
  let down = false, lx = 0, ly = 0; const pos = e => { const b = c.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  c.onpointerdown = e => { down = true; [lx, ly] = pos(e); c.setPointerCapture(e.pointerId); };
  c.onpointermove = e => { if(!down) return; const [x, y] = pos(e); g.strokeStyle = st.c; g.beginPath(); g.moveTo(lx, ly); g.lineTo(x, y); g.stroke(); lx = x; ly = y; };
  c.onpointerup = c.onpointercancel = () => { if(!down) return; down = false; try{ st.img = c.toDataURL("image/png"); }catch{} }; }
/* the sound meter: listens on the device, never records or sends */
async function pbwSoundGo(w){ pbwSoundStop(); try{ const stream = await navigator.mediaDevices.getUserMedia({audio: true}); const ctx = new (window.AudioContext || window.webkitAudioContext)(), src = ctx.createMediaStreamSource(stream), an = ctx.createAnalyser(); an.fftSize = 1024; src.connect(an);
    const buf = new Uint8Array(an.fftSize); let loud = 0; pbwLive.sound = {w: w.id, stream, ctx, raf: 0};
    const loop = () => { if(!pbwLive.sound || !pb) return; an.getByteTimeDomainData(buf); let sum = 0; for(const v of buf){ const x = (v - 128) / 128; sum += x * x; } const lvl = Math.min(100, Math.round(Math.sqrt(sum / buf.length) * 320));
      const bar = pb.el.querySelector(`[data-lvl="${w.id}"]`), tx = pb.el.querySelector(`[data-lvlt="${w.id}"]`), lim = w.limit || 70; if(bar){ bar.style.width = lvl + "%"; bar.className = lvl >= lim ? "hot" : lvl >= lim * .7 ? "warm" : ""; }
      loud = lvl >= lim ? loud + 1 : Math.max(0, loud - 2); if(tx) tx.textContent = loud > 30 ? "Too loud!" : lvl >= lim * .7 ? "Getting louder" : "Nice and calm"; const card = pb.el.querySelector(`[data-wid="${w.id}"]`); if(card) card.classList.toggle("pbw-alarm", loud > 30);
      pbwLive.sound.raf = requestAnimationFrame(loop); }; loop(); pbDraw(); }
  catch(e){ const tx = pb && pb.el.querySelector(`[data-lvlt="${w.id}"]`); if(tx) tx.textContent = "The microphone isn't available. Allow it in the browser to use this."; } }
function pbwSoundStop(){ const s = pbwLive.sound; if(!s) return; pbwLive.sound = null; try{ cancelAnimationFrame(s.raf); s.stream.getTracks().forEach(t => t.stop()); s.ctx.close(); }catch{} }
function pbwStopAll(){ pbwSoundStop(); clearInterval(pbwLive.clockT); pbwPick = false; }
const pbwShuffle = (a) => { a = a.slice(); for(let i = a.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pbwReduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/* ---- what the widget buttons do ---- */
document.addEventListener("click", e => { const t = e.target.closest && e.target.closest("[data-pbw]"); if(!t || !pb) return; const a = t.dataset.pbw, b = pbCur(), ws = pbWidgets(b), i = ws.findIndex(w => w.id === t.dataset.w), w = ws[i];
  const keep = sel => { pbDraw(); const n = sel && pb.el.querySelector(sel); if(n) n.focus(); };
  if(a === "add"){ pbwPick = true; return keep('[data-pbw="addw"]'); }
  if(a === "pickclose"){ pbwPick = false; return keep('[data-pbw="add"]'); }
  if(a === "addw"){ const nw = {id: pbwId(), type: t.dataset.v}; if(nw.type === "draw" || nw.type === "groups" || nw.type === "score" || nw.type === "seats") nw.wide = true; const ls = pbwLists(); if((nw.type === "names" || nw.type === "groups") && ls.length) nw.src = ls[0].id; ws.push(nw); pbwPick = false; pbSave(); return keep(`[data-wid="${nw.id}"] .pbw-b button, [data-wid="${nw.id}"] .pbw-b input, [data-wid="${nw.id}"] .pbw-b textarea, [data-wid="${nw.id}"]`); }
  if(!w) return;
  if(a === "rm"){ if(w.type === "sound") pbwSoundStop(); ws.splice(i, 1); pbSave(); pbDraw(); try{ toast(`${PBW[w.type][0]} removed.`, {action: "Undo", fn: () => { ws.splice(i, 0, w); pbSave(); pbDraw(); }, ms: 6000}); }catch{} return; }
  if(a === "left" || a === "right"){ const j = a === "left" ? i - 1 : i + 1; if(j < 0 || j >= ws.length) return; [ws[i], ws[j]] = [ws[j], ws[i]]; pbSave(); return keep(`[data-pbw="${a}"][data-w="${w.id}"]`); }
  if(a === "wide"){ w.wide = !w.wide; pbSave(); return keep(`[data-pbw="wide"][data-w="${w.id}"]`); }
  if(a === "swgo"){ const s = pbwLive.sw[w.id] = pbwLive.sw[w.id] || {acc: 0, start: 0}; if(s.start){ s.acc += Date.now() - s.start; s.start = 0; } else s.start = Date.now(); return keep(`[data-pbw="swgo"][data-w="${w.id}"]`); }
  if(a === "swreset"){ pbwLive.sw[w.id] = {acc: 0, start: 0}; return keep(`[data-pbw="swreset"][data-w="${w.id}"]`); }
  if(a === "pick"){ const all = pbwNames(w), used = pbwLive.used[w.id] || [], left = w.noRepeat ? all.filter(n => !used.includes(n)) : all; if(!left.length) return; const pickN = left[Math.floor(Math.random() * left.length)]; const live = pbwLive.names[w.id] = {};
    const done = () => { live.shown = pickN; if(w.noRepeat) pbwLive.used[w.id] = used.concat(pickN); keep(`[data-pbw="pick"][data-w="${w.id}"]`); };
    if(pbwReduce()) return done(); let n = 0; const el = pb.el.querySelector(`[data-name="${w.id}"]`); const iv = setInterval(() => { if(!pb){ clearInterval(iv); return; } n++; if(el) el.textContent = left[Math.floor(Math.random() * left.length)]; if(n > 12){ clearInterval(iv); done(); } }, 60); return; }
  if(a === "namesreset"){ pbwLive.used[w.id] = []; pbwLive.names[w.id] = {}; return keep(`[data-pbw="pick"][data-w="${w.id}"]`); }
  if(a === "mkgroups"){ const names = pbwShuffle(pbwNames(w)), size = Math.max(2, Math.min(10, +w.size || 3)), n = Math.max(1, Math.round(names.length / size)), out = Array.from({length: n}, () => []); names.forEach((x, k) => out[k % n].push(x)); pbwLive.groups[w.id] = names.length ? out : []; return keep(`[data-pbw="mkgroups"][data-w="${w.id}"]`); }
  if(a === "roll"){ if((w.mode || "dice") === "dice") w.last = Array.from({length: +(w.count || 1)}, () => 1 + Math.floor(Math.random() * 6)); else w.lastN = 1 + Math.floor(Math.random() * Math.max(2, +w.max || 30)); pbSave(); return keep(`[data-pbw="roll"][data-w="${w.id}"]`); }
  if(a === "soundgo") return pbwSoundGo(w);
  if(a === "soundstop"){ pbwSoundStop(); return keep(`[data-pbw="soundgo"][data-w="${w.id}"]`); }
  if(a === "work"){ w.sym = t.dataset.v; pbSave(); return keep(`[data-pbw="work"][data-v="${w.sym}"][data-w="${w.id}"]`); }
  if(a === "light"){ w.light = t.dataset.v; pbSave(); return keep(`[data-pbw="light"][data-v="${w.light}"][data-w="${w.id}"]`); }
  if(a === "pt"){ w.teams = w.teams || [{n: "Team A", s: 0}, {n: "Team B", s: 0}]; w.teams[+t.dataset.i].s += +t.dataset.d; pbSave(); return keep(`[data-pbw="pt"][data-d="${t.dataset.d}"][data-i="${t.dataset.i}"][data-w="${w.id}"]`); }
  if(a === "addteam"){ w.teams = w.teams || [{n: "Team A", s: 0}, {n: "Team B", s: 0}]; w.teams.push({n: "Team " + "ABCDEF"[w.teams.length], s: 0}); pbSave(); return keep(`[data-pbw="addteam"][data-w="${w.id}"]`); }
  if(a === "scorereset"){ (w.teams || []).forEach(x => x.s = 0); pbSave(); return keep(`[data-pbw="scorereset"][data-w="${w.id}"]`); }
  if(a === "vote"){ w.votes = w.votes || [0, 0, 0, 0]; w.votes[+t.dataset.i]++; pbSave(); try{ apBuzz(); }catch{} return keep(`[data-pbw="vote"][data-i="${t.dataset.i}"][data-w="${w.id}"]`); }
  if(a === "pollreset"){ w.votes = [0, 0, 0, 0]; pbSave(); return keep(`[data-pbw="pollreset"][data-w="${w.id}"]`); }
  if(a === "pen"){ (pbwLive.draw[w.id] = pbwLive.draw[w.id] || {}).c = t.dataset.v; return keep(`[data-pbw="pen"][data-v="${t.dataset.v}"][data-w="${w.id}"]`); }
  if(a === "clear"){ (pbwLive.draw[w.id] = pbwLive.draw[w.id] || {c: "#ffffff"}).img = ""; return keep(`[data-pbw="clear"][data-w="${w.id}"]`); } });
/* settings typed or picked inside a widget */
function pbwSet(e, redraw){ const t = e.target; if(!pb || !t || !t.dataset) return; const b = pbCur();
  if(t.id === "pbBg"){ b.bg = t.value; pbSave(); pbDraw(); const s = document.getElementById("pbBg"); if(s) s.focus(); return; }
  const w = pbWidgets(b).find(x => x.id === t.dataset.w); if(!w) return;
  if(t.dataset.pbwTeam != null){ w.teams = w.teams || [{n: "Team A", s: 0}, {n: "Team B", s: 0}]; w.teams[+t.dataset.pbwTeam].n = t.value; pbSave(); return; }
  const k = t.dataset.pbwSet; if(!k) return; w[k] = t.type === "checkbox" ? t.checked : t.value;
  if(k === "src" || k === "typed"){ pbwLive.used[w.id] = []; pbwLive.groups[w.id] = []; }
  if(k === "limit"){ const m = pb.el.querySelector(`[data-wid="${w.id}"] .pbw-meter i`); if(m) m.style.left = t.value + "%"; }
  pbSave(); if(redraw){ const sel = t.id ? "#" + t.id : `[data-pbw-set="${k}"][data-w="${w.id}"]`; const open = !!t.closest("details[open]"); pbDraw(); const n = pb.el.querySelector(sel); if(n){ if(open){ const d = n.closest("details"); if(d) d.open = true; } n.focus(); } } }
document.addEventListener("change", e => { if(e.target && (e.target.dataset && (e.target.dataset.pbwSet || e.target.dataset.pbwTeam != null) || e.target.id === "pbBg")) pbwSet(e, !["text", "q", "typed", "url"].includes(e.target.dataset.pbwSet)); });
document.addEventListener("input", e => { if(e.target && e.target.dataset && ["text", "q", "typed", "url"].includes(e.target.dataset.pbwSet)){ pbwSet(e, false); if(e.target.dataset.pbwSet === "url"){ clearTimeout(window.__pbqT); window.__pbqT = setTimeout(() => { if(!pb) return; const b = pbCur(); pbAfterDraw(b); }, 400); } if(e.target.dataset.pbwSet === "typed"){ clearTimeout(window.__pbnT); window.__pbnT = setTimeout(() => { if(!pb) return; const ta = e.target, pos = ta.selectionStart; pbDraw(); const n = pb.el.querySelector(`[data-pbw-set="typed"][data-w="${ta.dataset.w}"]`); if(n){ const d = n.closest("details"); if(d) d.open = true; n.focus(); try{ n.setSelectionRange(pos, pos); }catch{} } }, 700); } } else if(e.target && e.target.dataset && e.target.dataset.pbwTeam != null) pbwSet(e, false); });
/* Escape closes the widget picker first */
document.addEventListener("keydown", e => { if(e.key === "Escape" && pb && pbwPick){ e.preventDefault(); e.stopImmediatePropagation(); pbwPick = false; pbDraw(); const a = pb.el.querySelector('[data-pbw="add"]'); if(a) a.focus(); } }, true);
/* Space on a widget's own button presses that button, and Space does nothing when the board has no timer */
document.addEventListener("keydown", e => { if(!pb || pb.edit || e.key !== " ") return; const inW = e.target.closest && e.target.closest(".pbw:not(.pbw-tasks):not(.pbwt-timer)"); if(inW || !pbWidgets(pbCur()).some(w => w.type === "timer")){ e.stopPropagation(); if(!inW && !/input|textarea|select|button/i.test(e.target.tagName)) e.preventDefault(); } }, true);

/* on its own page the board is called Classroom screen, and offers a way to keep boards everywhere */
{ const _pbDrawCs = pbDraw; pbDraw = function(){ const r = _pbDrawCs.apply(this, arguments); try{ if(pb){ pb.el.setAttribute("aria-label", "Classroom screen"); const n = pb.el.querySelector(".pb-brand b"); if(n) n.textContent = "Classroom screen";
    const sp = pb.el.querySelector(".pb-sp"); if(sp && !pb.el.querySelector(".cs-save")) sp.insertAdjacentHTML("beforebegin", '<a class="btn btn-sm pb-b cs-save" href="' + (document.querySelector('a[href="app"]') ? "app" : "app.html") + '" title="Sign in to keep your boards on every computer and use your class lists">Save everywhere</a>'); } }catch(e){} return r; }; }
if(location.hash === "#open") addEventListener("DOMContentLoaded", () => pbOpen());
addEventListener("hashchange", () => { if(location.hash === "#open" && !pb) pbOpen(); });
