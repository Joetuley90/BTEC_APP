/* The teaching board: the lesson's slides big on the screen, with a timer, Pick a name and a noise meter beside them.
   Learners' names only ever show in the room. Nothing here is sent anywhere. */
import {S, $, esc, icon, lessonById, classes, book, BASE, today} from "./core.js?v=231";
import {slidesOf} from "./lesson.js?v=231";
import * as eng from "./engine.js?v=231";

let at = 0, lid = "", reveal = false, T = {left: 0, total: 0, run: false, h: 0}, pick = {cls: "", name: "", used: []}, noise = {on: false, level: 0, stream: null, raf: 0};
/* live: students' pages follow the slide and task shown here (share.php "live", the same as before) */
const LV = {on: false, busy: false, key: "", lid: "", prev: "", h: 0, msg: ""};
function liveState(){ const it = lessonById(LV.lid); if(!it) return null; const L = it.get(), sl = slidesOf(L), s = sl[at] || {}, ti = sl.slice(0, at + 1).filter(x => x.k === "task").length - 1;
  const slide = {title: "students", obj: "objectives", starter: "starter", steps: "plan", task: "tasks", quiz: "quiz", plenary: "plenary"}[s.k] || "", t = (L.tasks || [])[Math.max(0, ti)];
  const timed = s.k === "starter" || s.k === "task"; return {slide, task: Math.max(0, ti), taskTitle: s.k === "task" && t ? t.title : "", left: timed && (T.run || T.left !== T.total) ? T.left : null, running: timed && T.run}; }
async function liveSend(force, off){ if(!LV.key) return; const st = off ? {on: false} : {on: true, ...(liveState() || {})}, sig = JSON.stringify({...st, left: st.running ? Math.round((st.left || 0) / 10) : st.left});
  if(!force && !off && sig === LV.prev && Date.now() - (LV.at || 0) < 40000) return; LV.prev = sig; LV.at = Date.now();
  try{ await fetch("../share.php?a=live", {method: "POST", headers: {"Content-Type": "application/json"}, credentials: "same-origin", body: JSON.stringify({key: LV.key, ...st})}); }catch{} }
async function liveStart(id){ if(LV.busy) return; LV.busy = true; LV.msg = "Getting the student page ready…"; redraw();
  const out = await eng.run(id, "golive"); LV.busy = false;
  if(!out.ok || !out.liveKey){ LV.msg = out.msg || "Couldn't go live. Try again."; redraw(); return; }
  LV.on = true; LV.key = out.liveKey; LV.lid = id; LV.url = (out.urls || {}).lesson || ""; LV.msg = ""; LV.prev = ""; clearInterval(LV.h); LV.h = setInterval(() => liveSend(false), 1000); liveSend(true); redraw(); eng.refreshLater(); }
function liveStop(){ if(!LV.on) return; liveSend(true, true); clearInterval(LV.h); LV.on = false; LV.key = ""; LV.msg = ""; }
export function render(r){ const it = lessonById(r.id); if(!it) return `<div class="empty"><b>That lesson isn't here</b><p><a class="btn" href="#library">Go to the library</a></p></div>`;
  const L = it.get(), sl = slidesOf(L); if(lid !== r.id){ lid = r.id; at = 0; reveal = false; } if(r.q.has("s")) at = Math.max(0, Math.min(sl.length - 1, +r.q.get("s") || 0)); const s = sl[at];
  if(s.timer && !T.run && T.total !== s.timer){ T.total = T.left = s.timer; }
  const cs = classes(); if(!pick.cls && cs[0]) pick.cls = cs[0].id;
  document.body.classList.add("teaching");
  return `<div class="board"><div class="board-top"><span><b>${esc(L.title)}</b> · slide ${at + 1} of ${sl.length}</span><span style="display:flex;gap:8px">${LV.on && LV.lid === r.id ? `<span class="pill green" title="${esc(LV.url || "")}">● Live</span><button class="btn sm" data-b="liveoff">Stop live</button>` : `<button class="btn sm" data-b="live" ${LV.busy ? "disabled" : ""}>${LV.busy ? '<span class="spin"></span> Going live…' : "Go live"}</button>`}${LV.msg && !LV.busy ? `<span class="small" style="color:var(--red);align-self:center">${esc(LV.msg)}</span>` : ""}<button class="btn sm" data-b="full">${icon("expand", 14)} Full screen</button><a class="btn sm" href="#lesson/${encodeURIComponent(r.id)}" data-b="stop">Stop teaching</a></span></div>
  <div class="board-main"><section class="slide" style="--c:${s.bg}" aria-live="polite">${slideHtml(s)}</section>
  <aside class="widgets"><div class="wg timer" style="background:var(--coral)"><small>${esc(s.k === "starter" ? "Starter" : s.k === "task" ? "Task" : "Timer")}</small><b id="tLeft">${fmt(T.left)}</b><div class="wg-row">${[60, 300, 600].map(n => `<button data-t="${n}">${n / 60}m</button>`).join("")}<button data-b="go">${T.run ? "Pause" : "Start"}</button></div></div>
    <div class="wg"><small>Pick a name</small><b id="pickName">${esc(pick.name || "Ready")}</b><div class="wg-row"><select id="pickCls" aria-label="Group">${cs.map(c => `<option value="${esc(c.id)}" ${c.id === pick.cls ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select><button data-b="pick">Pick</button></div><small class="hint">${pick.used.length ? pick.used.length + " picked so far. Absent learners are skipped." : "Absent learners are skipped."}</small></div>
    <div class="wg"><small>Noise</small><div class="meter"><i id="nLvl" style="width:${noise.level}%"></i></div><div class="wg-row"><button data-b="noise">${noise.on ? "Stop listening" : "Listen"}</button></div><small class="hint">Uses the microphone in the room. Nothing is recorded.</small></div></aside></div>
  <div class="board-bar"><button class="btn" data-b="prev" ${at ? "" : "disabled"} aria-label="Previous slide">${icon("back", 16)}</button>${sl.map((x, i) => `<button class="dot ${i === at ? "on" : ""}" data-go="${i}" style="--c:${x.bg}" aria-label="Slide ${i + 1}"></button>`).join("")}<button class="btn" data-b="next" ${at < sl.length - 1 ? "" : "disabled"} aria-label="Next slide">${icon("next", 16)}</button></div></div>`;
}
const fmt = n => String(Math.floor(n / 60)).padStart(2, "0") + ":" + String(n % 60).padStart(2, "0");
function slideHtml(s){ if(s.k === "title") return `<div class="s-title"><h2>${esc(s.h)}</h2><p>${esc(s.sub || "")}</p></div>`;
  if(s.k === "quiz") return `<small class="s-tag">${esc(s.tag)}</small><h2>${esc(s.h)}</h2><div class="s-opts">${s.opts.map((o, i) => `<div class="${reveal && i === s.ans ? "right" : reveal ? "dim" : ""}"><b>${"ABCD"[i]}</b>${esc(o)}</div>`).join("")}</div>${reveal && s.why ? `<p class="s-why">${esc(s.why)}</p>` : ""}<button class="btn" data-b="reveal" style="margin-top:18px">${reveal ? "Hide the answer" : "Show the answer"}</button>`;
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
let route = null; const redraw = () => { if(route && location.hash.startsWith("#board")){ $("#main").innerHTML = render(route); } };

export function after(r){ const wantLive = r.q.get("live") === "1"; route = {...r, q: new URLSearchParams()}; const main = $("#main"); tick(); if(wantLive && !(LV.on && LV.lid === r.id) && !LV.busy){ history.replaceState(null, "", "#board/" + encodeURIComponent(r.id)); liveStart(r.id); }
  main.onclick = e => { const b = e.target.closest("button, a[data-b]"); if(!b) return; const L = lessonById(r.id).get(), n = slidesOf(L).length;
    if(b.dataset.go != null){ at = +b.dataset.go; reveal = false; T.run = false; T.total = 0; return redraw(); }
    if(b.dataset.t){ T.total = T.left = +b.dataset.t; T.run = false; tick(); return redraw(); }
    switch(b.dataset.b){ case "prev": at = Math.max(0, at - 1); reveal = false; T.run = false; T.total = 0; return redraw(); case "next": at = Math.min(n - 1, at + 1); reveal = false; T.run = false; T.total = 0; return redraw();
      case "live": return liveStart(r.id); case "liveoff": liveStop(); return redraw();
      case "reveal": reveal = !reveal; return redraw(); case "go": if(!T.left) T.left = T.total || 300; T.run = !T.run; tick(); return redraw(); case "pick": choose(); return redraw(); case "noise": return listen();
      case "full": return document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}); case "stop": T.run = false; clearInterval(T.h); if(noise.on) listen(); document.body.classList.remove("teaching"); return; } };
  main.onchange = e => { if(e.target.id === "pickCls"){ pick.cls = e.target.value; pick.used = []; pick.name = ""; redraw(); } };
  document.onkeydown = e => { if(!location.hash.startsWith("#board") || /INPUT|SELECT|TEXTAREA/.test(e.target.nodeName)) return; if(e.key === "ArrowRight" || e.key === "PageDown" || e.key === " "){ e.preventDefault(); main.querySelector('[data-b="next"]')?.click(); } if(e.key === "ArrowLeft" || e.key === "PageUp"){ e.preventDefault(); main.querySelector('[data-b="prev"]')?.click(); } };
}
export function leave(){ liveStop(); document.body.classList.remove("teaching"); T.run = false; clearInterval(T.h); if(noise.on) listen(); }
