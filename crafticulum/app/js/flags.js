/* Flags: learners who need a look, raised from registers and the markbook by the rules you switch on, then moved along as you deal with them. */
import {S, $, esc, icon, ini, AV, classes, stats, book, BASE, myBits, saveBits, toast, today, addDays, newId, nice} from "./core.js?v=330";
import {go} from "./main.js?v=330";
export const autoRefresh = true;

export const RULES = [["run3", "Absent 3 sessions in a row", true], ["att80", "Attendance below 80%", true], ["att90", "Attendance below 90%", false], ["late4", "Late 4 times in 2 weeks", true], ["notyet3", "Not yet on 3 or more criteria", true]];
const STAGES = [["new", "New", "#C8102E"], ["contacted", "Contacted", "#C25E00"], ["plan", "Plan in place", "#2F6FDB"], ["sorted", "Sorted", "#0B8A4C"]];
let noteOpen = "";
const on = (bits, k) => { const v = (bits.flagRules || {})[k]; return v == null ? RULES.find(x => x[0] === k)[2] : !!v; };
export function flags(){ const bits = myBits(), out = new Map(), cut = addDays(today(), -14);
  classes().filter(c => c.mine).forEach(c => { const st = stats(c), b = book(c.id), s = S.sets[c.id] || {};
    st.forEach(x => { const why = [];
      if(on(bits, "run3") && x.run >= 3) why.push(`Absent ${x.run} in a row`);
      if(x.att != null && on(bits, "att80") && x.att < 80) why.push(`Attendance ${x.att}%`); else if(x.att != null && on(bits, "att90") && x.att < 90) why.push(`Attendance ${x.att}%`);
      if(on(bits, "late4")){ let n = 0; Object.entries(b.sessions || {}).forEach(([k, v]) => { if(k.slice(0, 10) >= cut && BASE[(v.marks || {})[x.l.id]] === "l") n++; }); if(n >= 4) why.push(`Late ${n} times in 2 weeks`); }
      if(on(bits, "notyet3")){ let n = 0; Object.values(s.marks || {}).forEach(u => Object.values(u[x.l.id] || {}).forEach(v => { if(v === "n") n++; })); if(n >= 3) why.push(`Not yet on ${n} criteria`); }
      if(why.length) out.set(c.id + "|" + x.l.id, {key: c.id + "|" + x.l.id, c, l: x.l, why}); }); });
  (bits.manual || []).forEach(m => { const c = classes().find(x => x.id === m.cls), l = c && c.learners.find(x => x.id === m.lid); if(!l) return; const k = c.id + "|" + l.id, f = out.get(k) || {key: k, c, l, why: []}; f.why.push(m.why); f.manual = m.id; out.set(k, f); });
  const state = bits.flags || {}; return [...out.values()].map(f => ({...f, ...(state[f.key] || {stage: "new"})})); }

export function render(){ const list = flags(), bits = myBits(), n = k => list.filter(f => f.stage === k).length;
  return `<div class="cover" style="background:#FBE3E7"><div class="pgicon" style="background:#C8102E">${icon("flag", 28, "#fff")}</div></div><div class="ph"><div><h1>Flags</h1><div class="props"><span class="prop"><i style="background:#C8102E"></i>${n("new")} new</span><span class="prop">${list.length - n("sorted")} open</span><span class="prop">From your registers and markbooks</span></div></div><button class="btn pri" id="fAdd">${icon("plus", 15)} Add a flag</button></div>
  <div id="fAddBox"></div>
  <div class="grid2" style="grid-template-columns:minmax(0,1fr) 280px"><div class="pipe" id="pipe">${STAGES.map(([k, name, c], si) => { const fs = list.filter(f => f.stage === k), nx = STAGES[si + 1], pv = STAGES[si - 1];
    return `<section class="pcol" data-stage="${k}"><div class="pcol-h" style="border-top-color:${c}">${name}<span>${fs.length}</span></div>${fs.map((f, i) => `<div class="fcard" draggable="true" data-key="${esc(f.key)}" data-nx="${nx ? nx[0] : ""}" data-pv="${pv ? pv[0] : ""}"><div class="grp"><span class="av" style="background:${AV[i % AV.length]}">${esc(ini(f.l.name))}</span><span><a href="#learners/${encodeURIComponent(f.c.id)}?l=${encodeURIComponent(f.l.id)}">${esc(f.l.name)}</a><small>${esc(f.c.name)}</small></span></div>
      <div class="ftags">${f.why.map(w => `<span>${esc(w)}</span>`).join("")}</div>${f.note ? `<p class="small" style="margin:6px 0 0">${esc(f.note)}</p>` : ""}
      ${noteOpen === f.key ? `<form class="fnote" data-noteform="${esc(f.key)}"><input class="in" name="n" value="${esc(f.note || "")}" maxlength="240" placeholder="What's been done (stays with you)" aria-label="Note"><button class="btn sm pri">Save</button></form>` : ""}
      <div class="fact2">${pv ? `<button class="btn sm ghost" data-to="${pv[0]}" data-k="${esc(f.key)}" aria-label="Back to ${pv[1]}" title="Back to ${pv[1]}">←</button>` : ""}<button class="btn sm" data-note="${esc(f.key)}">${f.note ? "Edit note" : "Note"}</button>${nx ? `<button class="btn sm ${nx[0] === "sorted" ? "ok" : "dark"}" data-to="${nx[0]}" data-k="${esc(f.key)}">${nx[1]} →</button>` : `<span class="pill green">Done</span>`}${f.manual ? `<button class="btn sm" data-del="${esc(f.manual)}" aria-label="Remove this flag">✕</button>` : ""}</div></div>`).join("") || `<p class="small muted pcol-none" style="margin:4px">${k === "new" ? "Nothing new. Lovely." : "Drop a card here"}</p>`}</section>`; }).join("")}</div>
  <div class="card card-b"><h2 style="margin:0;font-size:19px">What raises a flag</h2><p class="small muted" style="margin:2px 0 8px">Just for you, for now</p>${RULES.map(([k, t]) => `<label class="switch"><span>${esc(t)}</span><input type="checkbox" data-rule="${k}" ${on(bits, k) ? "checked" : ""}><i></i></label>`).join("")}</div></div>`; }

let px = 0, py = 0;
async function keep(m, msg){ px = document.getElementById("pipe")?.scrollLeft || 0; py = scrollY; try{ await saveBits(m); if(msg) toast(msg); go("flags"); }catch{ toast("Couldn't save that.", true); } }
const move = (key, stage) => { if(!stage) return; const m = myBits(); m.flags = m.flags || {}; if((m.flags[key] || {stage: "new"}).stage === stage) return; m.flags[key] = {...(m.flags[key] || {}), stage, at: Date.now()}; if(stage === "sorted") import("./flow.js?v=330").then(f => f.party()).catch(() => {}); return keep(m, stage === "sorted" ? "Sorted. Nice one." : "Moved"); };
export function after(){ const main = $("#main");
  if(px || py){ const x = px, y = py; px = py = 0; setTimeout(() => { const pp = $("#pipe"); if(pp) pp.scrollLeft = x; scrollTo(0, y); }, 0); }
  /* 3.19: drag a card to another column, or swipe it right to move it on and left to move it back */
  main.ondragstart = e => { const c = e.target.closest && e.target.closest(".fcard"); if(!c) return; e.dataTransfer.setData("text/plain", c.dataset.key); e.dataTransfer.effectAllowed = "move"; c.classList.add("dragging"); };
  main.ondragend = e => { e.target.classList && e.target.classList.remove("dragging"); main.querySelectorAll(".pcol.over").forEach(x => x.classList.remove("over")); };
  main.ondragover = e => { const col = e.target.closest && e.target.closest(".pcol"); if(!col) return; e.preventDefault(); main.querySelectorAll(".pcol.over").forEach(x => x !== col && x.classList.remove("over")); col.classList.add("over"); };
  main.ondrop = e => { const col = e.target.closest && e.target.closest(".pcol"); if(!col) return; e.preventDefault(); const k = e.dataTransfer.getData("text/plain"); if(k) move(k, col.dataset.stage); };
  if(!main._flagsw){ main._flagsw = true; let g = null;
    main.addEventListener("touchstart", e => { const c = e.target.closest(".fcard"); if(!c || e.target.closest("input,select,button,a")) { g = null; return; } g = {c, x: e.touches[0].clientX, y: e.touches[0].clientY, on: false}; }, {passive: true});
    main.addEventListener("touchmove", e => { if(!g) return; const dx = e.touches[0].clientX - g.x, dy = e.touches[0].clientY - g.y; if(!g.on){ if(Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)){ g = null; return; } if(Math.abs(dx) < 12) return; g.on = true; } g.c.style.transform = `translateX(${dx}px) rotate(${dx / 30}deg)`; g.c.style.opacity = String(Math.max(.4, 1 - Math.abs(dx) / 300)); }, {passive: true});
    main.addEventListener("touchend", e => { if(!g) return; const G = g, dx = e.changedTouches[0].clientX - G.x; g = null; G.c.style.transform = ""; G.c.style.opacity = ""; if(!G.on) return; if(dx > 80 && G.c.dataset.nx) move(G.c.dataset.key, G.c.dataset.nx); else if(dx < -80 && G.c.dataset.pv) move(G.c.dataset.key, G.c.dataset.pv); }); }
  main.onsubmit = e => { const f = e.target.closest("[data-noteform]"); if(!f) return; e.preventDefault(); const m = myBits(); m.flags = m.flags || {}; const k = f.dataset.noteform; m.flags[k] = {stage: "new", ...(m.flags[k] || {}), note: f.n.value.trim().slice(0, 240)}; noteOpen = ""; return keep(m, "Note saved"); };
  main.onchange = e => { const x = e.target, m = myBits(); m.flags = m.flags || {};
    if(x.dataset.move){ m.flags[x.dataset.move] = {...(m.flags[x.dataset.move] || {}), stage: x.value, at: Date.now()}; return keep(m, "Moved"); }
    if(x.dataset.rule){ m.flagRules = {...(m.flagRules || {}), [x.dataset.rule]: x.checked}; return keep(m); } };
  main.onclick = e => { const b = e.target.closest("button"); if(!b) return; const m = myBits(); m.flags = m.flags || {};
    if(b.dataset.to) return move(b.dataset.k, b.dataset.to);
    if(b.dataset.note){ noteOpen = noteOpen === b.dataset.note ? "" : b.dataset.note; go("flags"); setTimeout(() => main.querySelector(".fnote input")?.focus(), 60); return; }
    if(b.dataset.del){ m.manual = (m.manual || []).filter(x => x.id !== b.dataset.del); return keep(m, "Removed"); }
    if(b.id === "fAdd"){ const cs = classes().filter(c => c.mine); $("#fAddBox").innerHTML = `<div class="card card-b" style="margin-bottom:14px;display:grid;grid-template-columns:1fr 1fr 2fr auto;gap:8px;align-items:end"><label class="field">Group<select class="in" id="faC">${cs.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("")}</select></label><label class="field">Learner<select class="in" id="faL"></select></label><label class="field">Why<input class="in" id="faW" placeholder="For example: worried about wellbeing"></label><button class="btn pri" id="faGo" style="margin-bottom:10px">Add</button></div>`;
      const fill = () => { const c = cs.find(x => x.id === $("#faC").value); $("#faL").innerHTML = c ? c.learners.map(l => `<option value="${esc(l.id)}">${esc(l.name)}</option>`).join("") : ""; }; fill(); $("#faC").onchange = fill; return; }
    if(b.id === "faGo"){ const w = $("#faW").value.trim(); if(!w) return toast("Say why.", true); (m.manual = m.manual || []).push({id: newId("f"), cls: $("#faC").value, lid: $("#faL").value, why: w.slice(0, 80), at: Date.now()}); return keep(m, "Flag added"); } };
}
