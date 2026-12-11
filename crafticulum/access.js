/* Crafticulum: reading and access help on every page students use (lesson and unit pages, class pages, cover pages,
   assessments, exit quizzes and hand-in). Everything is remembered on this device and nothing is sent anywhere.
   Theme and high contrast, text size, easier fonts, wider spacing, colour overlays, a reading ruler, read aloud
   (the whole page, or tap any line to hear it), calmer motion and bigger buttons. */
(function(){
  if(window.ccAccess) return; window.ccAccess = true;
  const KEY = "cc_read", root = document.documentElement, OPTS = ["theme", "size", "font", "space", "ov", "ruler", "motion", "targets", "tap"];
  let a = {}; try{ a = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; }catch{}
  if(a.theme === "light") delete a.theme;   // light is now the starting point
  if(a.size === "l2") a.size = "xl";
  const save = () => { try{ localStorage.setItem(KEY, JSON.stringify(a)); }catch{} };
  const fontsIn = {};
  function needFont(f){ const url = {easy: "https://fonts.googleapis.com/css2?family=Lexend:wght@400;600;700&display=swap", clear: "https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:ital,wght@0,400;0,700;1,400&display=swap"}[f]; if(!url || fontsIn[f]) return; fontsIn[f] = 1; const l = document.createElement("link"); l.rel = "stylesheet"; l.href = url; document.head.appendChild(l); }
  function apply(){ OPTS.forEach(k => { if(a[k]) root.dataset[k] = a[k]; else delete root.dataset[k]; });
    if(!a.theme) root.dataset.theme = "light";   // white by default, whatever the device is set to
    if(a.font) needFont(a.font); ruler(!!a.ruler); paint(); }

  const ready = f => document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", f) : f();
  ready(() => {
    const old = document.getElementById("aa"); const host = old ? old.parentElement : document.querySelector(".tools");
    if(old) old.remove();
    const main = document.getElementById("app") || document.querySelector("main") || document.querySelector(".wrap"); if(main) main.classList.add("cc-zoom");
    const w = document.createElement("div"); w.className = "cc-acc" + (host ? "" : " float"); w.id = "ccAcc";
    w.innerHTML = `<button type="button" class="cc-acc-btn" id="ccAccBtn" aria-expanded="false" aria-controls="ccAccPanel" aria-label="Reading and access help"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="4.5" r="1.8"/><path d="M5 8.5l7 1.5 7-1.5M12 10v4.5M9 21l3-6.5 3 6.5"/></svg><span>Aa</span></button>
      <div class="cc-acc-panel" id="ccAccPanel" role="dialog" aria-label="Reading and access help" hidden>
        <div class="cc-acc-h"><b>Make it work for you</b><button type="button" class="cc-x" data-close aria-label="Close">×</button></div>
        <div class="cc-acc-b">
        <h4>Listen</h4>
        <div class="cc-row"><button type="button" class="cc-big" data-say="page">▶ Read it to me</button><button type="button" class="cc-big" data-say="stop">■ Stop</button></div>
        ${seg("tap", "Tap a line to hear it", [["", "Off"], ["on", "On"]])}
        <div class="cc-row cc-rate"><label for="ccRate">Speed</label><select id="ccRate"><option value="0.75">Slower</option><option value="1">Normal</option><option value="1.25">Faster</option></select></div>
        <h4>Look</h4>
        ${seg("theme", "Colours", [["", "Light"], ["dark", "Dark"], ["contrast", "High contrast"]])}
        ${seg("size", "Text size", [["", "A"], ["l", "A+"], ["xl", "A++"], ["xxl", "A+++"]])}
        ${seg("font", "Font", [["", "Standard"], ["easy", "Easy read"], ["clear", "Clear letters"]])}
        ${seg("space", "Spacing", [["", "Normal"], ["wide", "Wider"]])}
        <div class="cc-lab">Colour overlay</div><div class="cc-ovs" role="group" aria-label="Colour overlay">${[["", "Off"], ["cream", "Cream", "#ffe9a8"], ["yellow", "Yellow", "#fff27a"], ["blue", "Blue", "#a9d4ff"], ["green", "Green", "#b9efb0"], ["pink", "Pink", "#ffc2d6"], ["peach", "Peach", "#ffd0b0"], ["grey", "Grey", "#c9ccd3"]].map(([v, n, c]) => `<button type="button" data-cc="ov" data-v="${v}" aria-label="${n}"${c ? ` style="background:${c}"` : ""}>${c ? "" : "Off"}</button>`).join("")}</div>
        <h4>Focus</h4>
        ${seg("ruler", "Reading ruler", [["", "Off"], ["on", "On"]])}
        ${seg("motion", "Movement", [["", "Normal"], ["calm", "Calm"]])}
        ${seg("targets", "Buttons", [["", "Normal"], ["big", "Bigger"]])}
        <p class="cc-tip">Need another language? Your browser can translate this page: look for Translate in its menu, or right-click and choose Translate.</p>
        <button type="button" class="cc-reset" data-cc="reset">Back to normal</button>
        </div></div>`;
    if(host) host.prepend(w); else document.body.appendChild(w);
    const btn = w.querySelector("#ccAccBtn"), panel = w.querySelector("#ccAccPanel");
    const open = on => { panel.hidden = !on; btn.setAttribute("aria-expanded", on); if(on) (panel.querySelector('[aria-pressed="true"]') || panel.querySelector("button")).focus(); };
    btn.onclick = e => { e.stopPropagation(); const dm = document.getElementById("dlMenu"); if(dm) dm.hidden = true; open(panel.hidden); };
    panel.onclick = e => { e.stopPropagation(); const b = e.target.closest("button"); if(!b) return;
      if(b.dataset.close != null) return open(false), btn.focus();
      if(b.dataset.say === "page") return readPage(); if(b.dataset.say === "stop") return stop();
      if(b.dataset.cc === "reset"){ a = {}; stop(); } else if(b.dataset.cc) a[b.dataset.cc] = b.dataset.v;
      if(b.dataset.cc === "tap" && !a.tap) stop();
      save(); apply(); };
    const rate = panel.querySelector("#ccRate"); rate.value = String(a.rate || 1); rate.onchange = () => { a.rate = +rate.value; save(); };
    document.addEventListener("click", e => { if(!e.target.closest("#ccAcc")) open(false); });
    document.addEventListener("keydown", e => { if(e.key === "Escape" && !panel.hidden){ open(false); btn.focus(); } if(e.key === "Escape") stop(); });
    paint();
  });
  function seg(k, label, list){ return `<div class="cc-lab" id="ccL-${k}">${label}</div><div class="cc-seg" role="group" aria-labelledby="ccL-${k}">${list.map(([v, n]) => `<button type="button" data-cc="${k}" data-v="${v}">${n}</button>`).join("")}</div>`; }
  function paint(){ document.querySelectorAll("#ccAccPanel [data-cc][data-v]").forEach(b => b.setAttribute("aria-pressed", String((a[b.dataset.cc] || "") === b.dataset.v))); }

  /* ---- reading ruler: a band of clear space that follows your pointer or finger ---- */
  let R = null;
  function ruler(on){ if(on && !R){ R = document.createElement("div"); R.className = "cc-ruler"; R.setAttribute("aria-hidden", "true"); R.innerHTML = "<i></i><i></i>"; document.body ? document.body.appendChild(R) : ready(() => document.body.appendChild(R)); move(innerHeight / 3); addEventListener("pointermove", pm, {passive: true}); addEventListener("touchmove", tm, {passive: true}); }
    else if(!on && R){ R.remove(); R = null; removeEventListener("pointermove", pm); removeEventListener("touchmove", tm); } }
  const pm = e => move(e.clientY), tm = e => { if(e.touches[0]) move(e.touches[0].clientY - 40); };
  function move(y){ if(!R) return; const h = 56, t = Math.max(0, y - h / 2); R.firstChild.style.height = t + "px"; R.lastChild.style.top = (t + h) + "px"; }

  /* ---- read aloud: the browser's own voice, on this device ---- */
  const S = window.speechSynthesis; let queue = [], cur = null, bar = null;
  const voice = () => { if(!S) return null; const vs = S.getVoices(); return vs.find(v => /en-GB/i.test(v.lang) && /natural|online|google/i.test(v.name)) || vs.find(v => /en-GB/i.test(v.lang)) || vs.find(v => /^en/i.test(v.lang)) || null; };
  function speakEl(el, then){ if(!S){ return note("This browser can't read aloud. Try Chrome, Edge or Safari."); } const t = (el.innerText || el.textContent || "").replace(/\s+/g, " ").trim(); if(!t) return then && then();
    mark(el); const u = new SpeechSynthesisUtterance(t.slice(0, 3000)); const v = voice(); if(v) u.voice = v; u.lang = (v && v.lang) || "en-GB"; u.rate = +a.rate || 1;
    u.onend = () => { mark(null); then && then(); }; u.onerror = () => { mark(null); }; S.speak(u); showBar(); }
  function mark(el){ if(cur) cur.classList.remove("cc-reading"); cur = el; if(el){ el.classList.add("cc-reading"); try{ el.scrollIntoView({block: "center", behavior: a.motion === "calm" ? "auto" : "smooth"}); }catch{} } }
  function readPage(){ stop(); const m = document.getElementById("app") || document.querySelector("main") || document.body;
    queue = [...m.querySelectorAll("h1,h2,h3,h4,p,li,label,.opt,td,th,.kick,.q > p,blockquote,figcaption,dt,dd")].filter(el => el.offsetParent !== null && !el.closest("#ccAcc,.cc-bar,[aria-hidden=true],script,style") && !el.querySelector("p,li,h1,h2,h3,h4,label,.opt"));
    document.getElementById("ccAccPanel") && (document.getElementById("ccAccPanel").hidden = true); next(); }
  function next(){ const el = queue.shift(); if(!el){ hideBar(); return; } speakEl(el, next); }
  function stop(){ queue = []; try{ S && S.cancel(); }catch{} mark(null); hideBar(); }
  function showBar(){ if(bar) return; bar = document.createElement("div"); bar.className = "cc-bar"; bar.setAttribute("role", "status"); bar.innerHTML = `<span>Reading aloud</span><button type="button" data-p>Pause</button><button type="button" data-s>Stop</button>`; document.body.appendChild(bar);
    bar.onclick = e => { if(e.target.dataset.s != null) stop(); else if(e.target.dataset.p != null){ if(S.paused){ S.resume(); e.target.textContent = "Pause"; } else { S.pause(); e.target.textContent = "Carry on"; } } }; }
  function hideBar(){ if(bar){ bar.remove(); bar = null; } }
  function note(t){ const n = document.createElement("div"); n.className = "cc-bar"; n.textContent = t; document.body.appendChild(n); setTimeout(() => n.remove(), 4000); }
  if(S && S.onvoiceschanged !== undefined) S.onvoiceschanged = () => {};
  /* tap to hear: with it on, tapping any text reads that line. Buttons, links and boxes still work as normal */
  document.addEventListener("click", e => { if(!a.tap || e.target.closest("#ccAcc,.cc-bar")) return; const el = e.target.closest("h1,h2,h3,h4,p,li,label,.opt,td,th,.kick,dt,dd,figcaption,blockquote"); if(!el) return;
    stop(); speakEl(el); }, true);
  addEventListener("pagehide", () => { try{ S && S.cancel(); }catch{} });
  apply();
})();
