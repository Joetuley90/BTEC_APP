/* Help: keyboard shortcuts on "?", Report a problem (sends the page, the version and a note), and the light thumbs up or down
   after a build or a marked piece. One set of listeners on the document, so every page gets them. */
import {S, $, esc, icon, auth, toast, myBits, saveBits} from "./core.js?v=326";
import {sheet, closeSheet} from "./ui.js?v=326";

let VERSION = "", goTo = null;
const typing = () => { const a = document.activeElement; return !!a && (/INPUT|TEXTAREA|SELECT/.test(a.nodeName) || a.isContentEditable); };
const GO = {t: ["today", "Today"], w: ["week", "This week"], r: ["registers", "Registers"], i: ["timetable", "Timetable"], p: ["planning", "Planning"], l: ["learners", "Learners"], b: ["build", "Build a lesson"], y: ["lessons", "Your lessons"], m: ["marking", "Second Marker"], c: ["crafti", "Crafti"], s: ["settings", "Settings"]};
const kbd = k => `<kbd>${esc(k)}</kbd>`;

export function keysOpen(){ const row = (keys, what) => `<div class="xrow"><span>${esc(what)}</span><span>${keys}</span></div>`, hid = !!myBits().qsHide;
  const sh = sheet({title: "Keyboard shortcuts", sub: "Press ? on any page to see these", wide: true, body: `
    <h3 class="aw-h" style="margin-top:0">Anywhere</h3>${row(kbd("?"), "Show this list")}${row(kbd("/"), "Find a page, lesson, learner or group")}${row(kbd("N"), "Quick actions: register, build, mark and more")}${row(kbd("["), "Fold the menu away, or open it")}${row(kbd("Esc"), "Close a panel or a sheet")}
    <h3 class="aw-h">Go to a page: press G, then a letter</h3>${Object.entries(GO).map(([k, v]) => row(kbd("G") + " " + kbd(k.toUpperCase()), v[1])).join("")}
    <h3 class="aw-h">On a register</h3>${row(kbd("P") + " " + kbd("L") + " " + kbd("A"), "Mark the next learner present, late or absent")}
    <h3 class="aw-h">On the board</h3>${row(kbd("←") + " " + kbd("→"), "Last slide, next slide")}${row(kbd("D"), "Draw on the slide")}${row(kbd("B"), "Blank the screen, and bring it back")}${row(kbd("T"), "Start or pause the timer")}${row(kbd("F"), "Full screen")}
    <h3 class="aw-h">In the markbook</h3>${row(kbd("↑") + " " + kbd("↓") + " " + kbd("←") + " " + kbd("→"), "Move between cells")}${row(kbd("A") + " " + kbd("W") + " " + kbd("N") + " " + kbd("R"), "Achieved, working towards, not yet, resubmission")}${row(kbd("Ctrl") + " " + kbd("Z"), "Undo")}
    <h3 class="aw-h">In Second Marker</h3>${row(kbd("J") + " " + kbd("K"), "Next criterion, last criterion")}${row(kbd("Y") + " " + kbd("N"), "Decide the criterion you're on")}${row(kbd("F"), "Focus mode")}
    <h3 class="aw-h">Editing a lesson</h3>${row(kbd("Ctrl") + " " + kbd("Z"), "Undo")}${row(kbd("Ctrl") + " " + kbd("Y"), "Redo")}
    <div class="cl-row" style="margin-top:18px"><button class="btn" data-help="report">Report a problem</button>${hid ? `<button class="btn" data-help="qs">Show the getting started steps</button>` : ""}</div>`}); return sh; }

/* ---------- report a problem ---------- */
const where = () => { const h = location.hash.slice(1).split("?")[0] || "today", t = (document.title || "").replace(" · Crafticulum", ""); return (t + " (#" + h + ")").slice(0, 118); };
const device = () => { const u = navigator.userAgent, b = /Edg\//.test(u) ? "Edge" : /Chrome\//.test(u) ? "Chrome" : /Firefox\//.test(u) ? "Firefox" : /Safari\//.test(u) ? "Safari" : "Browser", o = /Windows/.test(u) ? "Windows" : /Android/.test(u) ? "Android" : /iPhone|iPad/.test(u) ? "iOS" : /Mac OS/.test(u) ? "Mac" : /Linux/.test(u) ? "Linux" : "", dark = document.documentElement.dataset.theme === "dark" || document.body.classList.contains("dark");
  return [b, o, innerWidth + "x" + innerHeight, dark ? "dark" : "light", "version " + VERSION].filter(Boolean).join(" · ").slice(0, 118); };
const shrink = file => new Promise((ok, no) => { const img = new Image(), url = URL.createObjectURL(file); img.onload = () => { let w = img.naturalWidth, h = img.naturalHeight, out = ""; for(const [max, q] of [[1400, .72], [1100, .6], [800, .5]]){ const k = Math.min(1, max / Math.max(w, h)), c = document.createElement("canvas"); c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); out = c.toDataURL("image/jpeg", q); if(out.length < 800000) break; } URL.revokeObjectURL(url); out.length < 860000 ? ok(out) : no(new Error("big")); }; img.onerror = () => { URL.revokeObjectURL(url); no(new Error("img")); }; img.src = url; });

export function reportOpen(){ if(S.me && S.me.demo) return toast("Reports can't be sent from the demo.", true); const f = {kind: "problem", msg: "", shot: "", shotName: ""}, page = where(), dev = device(); let busy = false, sent = false;
  const sh = sheet({title: "Report a problem", sub: "It goes straight to the person who looks after Crafticulum", body: ""});
  const paint = () => sh.set(sent ? `<div class="empty" style="padding:26px 0"><b>Sent. Thank you.</b>You'll get a reply by email if one's needed.<p><button class="btn pri" data-sheet-x>Done</button></p></div>` :
    `<form id="rpForm"><span class="seg" role="group" aria-label="What kind"><button type="button" data-rk="problem" aria-pressed="${f.kind === "problem"}">Something's wrong</button><button type="button" data-rk="feedback" aria-pressed="${f.kind === "feedback"}">An idea or a request</button></span>
      <label class="field" style="margin-top:12px">${f.kind === "problem" ? "What happened, and what did you expect?" : "What would help?"}<textarea class="in" id="rpMsg" rows="5" maxlength="4000" required placeholder="${f.kind === "problem" ? "For example: I pressed Save on the register and nothing happened" : "For example: a way to copy last week's plan"}">${esc(f.msg)}</textarea></label>
      <div class="cl-row"><label class="btn sm">${icon("folder", 14)} ${f.shot ? "Change the screenshot" : "Add a screenshot"}<input type="file" id="rpFile" accept="image/*" hidden></label>${f.shot ? `<span class="small muted" style="align-self:center">${esc(f.shotName)} <button type="button" class="btn sm ghost" data-rk="noshot">Remove</button></span>` : ""}</div>
      <p class="small muted">Sent with your note: the page you're on (${esc(page)}) and your set-up (${esc(dev)}). Leave learners' names out of the note and the screenshot.</p>
      <button class="btn pri" ${busy ? "disabled" : ""}>${busy ? "Sending…" : "Send it"}</button></form>`);
  paint();
  sh.body.oninput = e => { if(e.target.id === "rpMsg") f.msg = e.target.value; };
  sh.body.onchange = async e => { if(e.target.id !== "rpFile") return; const file = e.target.files[0]; if(!file) return; try{ f.shot = await shrink(file); f.shotName = file.name.slice(0, 40); }catch{ toast("That picture couldn't be used. Try a smaller one.", true); } paint(); };
  sh.body.onclick = e => { const b = e.target.closest("[data-rk]"); if(!b) return; if(b.dataset.rk === "noshot"){ f.shot = ""; f.shotName = ""; } else f.kind = b.dataset.rk; paint(); };
  sh.body.onsubmit = async e => { e.preventDefault(); if(busy) return; const msg = f.msg.trim(); if(msg.length < 5) return toast("Say a little more, so it can be looked into.", true); busy = true; paint();
    try{ const j = await auth("report", {kind: f.kind, msg, page, browser: dev, ...(f.shot ? {shot: f.shot} : {})}); if(j && j.queued){ toast("You're offline. It'll send when you're back on."); } sent = true; }
    catch(x){ toast(x.status === 429 || x.code === "slow" ? "You've sent a few just now. Try again in a minute." : x.code === "demo" ? "Reports can't be sent from the demo." : x.code === "shot" ? "The screenshot couldn't be used. Send it without, or try a smaller one." : "Couldn't send it. Check your connection and try again.", true); }
    busy = false; paint(); }; }

/* ---------- thumbs up or down ---------- */
const WHY = {lesson: [["basic", "Too basic"], ["hard", "Too hard"], ["criteria", "Missed the criteria"], ["wrong", "Something was wrong"], ["long", "Too long"], ["other", "Something else"]], marking: [["harsh", "Too harsh"], ["generous", "Too generous"], ["missed", "Missed evidence"], ["wrong", "Wrong about a criterion"], ["other", "Something else"]]};
const Q = {lesson: "Was this a good lesson?", marking: "Did Crafticulum AI get this about right?"};
/* thumbs(kind, {subject, level, id}): the bar. Shows once for each id. */
const seenKey = "cc_thumbed"; const seen = () => { try{ return JSON.parse(sessionStorage.getItem(seenKey) || "[]"); }catch{ return []; } };
export const thumbed = id => seen().includes(id);
export function thumbs(kind, o){ o = o || {}; if((S.me && S.me.demo) || (o.id && thumbed(o.id))) return ""; return `<div class="thumbs" data-tkind="${esc(kind)}" data-tid="${esc(o.id || "")}" data-tsub="${esc(o.subject || "")}" data-tlev="${esc(o.level || "")}"><span>${Q[kind] || Q.lesson}</span><button type="button" class="btn sm" data-thumb="1" aria-label="Yes, thumbs up">👍 Yes</button><button type="button" class="btn sm" data-thumb="0" aria-label="No, thumbs down">👎 Needs work</button></div>`; }
const mark = id => { if(!id) return; try{ sessionStorage.setItem(seenKey, JSON.stringify([...seen(), id].slice(-60))); }catch{} };
async function send(bar, body){ try{ await auth("feedback", {kind: bar.dataset.tkind, subject: bar.dataset.tsub, level: bar.dataset.tlev, ...body}); mark(bar.dataset.tid); return true; }catch{ toast("Couldn't send that. Try again.", true); return false; } }
async function thumbClick(b){ const bar = b.closest(".thumbs"); if(!bar) return; const kind = bar.dataset.tkind;
  if(b.dataset.thumb === "1"){ if(await send(bar, {good: true})) bar.innerHTML = `<span>Thanks. That helps.</span>`; return; }
  if(b.dataset.thumb === "0"){ bar.classList.add("open"); bar.innerHTML = `<span>What was off?</span><div class="thumbs-w">${(WHY[kind] || WHY.lesson).map(([k, t]) => `<button type="button" class="chipb" data-twhy="${k}" aria-pressed="false">${t}</button>`).join("")}</div><label class="vh" for="thNote">Anything to add</label><input class="in" id="thNote" maxlength="300" placeholder="Anything to add? (optional, no learners' names)"><label class="rgk small" style="padding:2px 0"><input type="checkbox" id="thIdea"> Also put my note on the roadmap as an idea</label><button type="button" class="btn sm pri" data-thumb="send">Send</button>`; return; }
  if(b.dataset.twhy){ bar.querySelectorAll("[data-twhy]").forEach(x => x.setAttribute("aria-pressed", x === b ? "true" : "false")); return; }
  if(b.dataset.thumb === "send"){ const why = (bar.querySelector('[data-twhy][aria-pressed="true"]') || {dataset: {}}).dataset.twhy || "other", note = (bar.querySelector("#thNote").value || "").trim(), idea = bar.querySelector("#thIdea").checked;
    if(!(await send(bar, {good: false, why, note}))) return; let extra = "";
    if(idea && note.length >= 8){ try{ const r = await fetch("../roadmap.php?a=idea", {method: "POST", headers: {"Content-Type": "application/json"}, credentials: "same-origin", body: JSON.stringify({text: note.slice(0, 400)})}); extra = r.ok ? " Your note is on the roadmap as an idea." : ""; }catch{} }
    else if(idea) extra = " Add a longer note next time to put it on the roadmap.";
    bar.classList.remove("open"); bar.innerHTML = `<span>Thanks. That's been passed on.${extra}</span>`; } }

/* ---------- wiring: once, from main.js ---------- */
export function init(version, go){ VERSION = version; goTo = go; let gAt = 0;
  document.addEventListener("keydown", e => { if(e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || typing()) return; const board = location.hash.startsWith("#board");
    if(e.key === "?"){ e.preventDefault(); return keysOpen(); }
    if(board || document.querySelector(".tsheet, .vd")) return;
    const k = e.key.toLowerCase(); if(k === "g"){ gAt = Date.now(); return; }
    if(gAt && Date.now() - gAt < 1500 && GO[k]){ gAt = 0; e.preventDefault(); e.stopPropagation(); return goTo(GO[k][0]); } gAt = 0; }, true);
  document.addEventListener("click", e => { const t = e.target.closest ? e.target.closest("[data-help],[data-thumb],[data-twhy]") : null; if(!t) return;
    if(t.dataset.help === "report"){ $("#side")?.classList.remove("on"); return reportOpen(); } if(t.dataset.help === "keys"){ $("#side")?.classList.remove("on"); return keysOpen(); }
    if(t.dataset.help === "qs"){ const m = myBits(); m.qsHide = false; saveBits(m).then(() => { closeSheet(); goTo("today"); toast("The getting started steps are back on Today."); }).catch(() => toast("Couldn't save that.", true)); return; }
    thumbClick(t); }); }
