/* A full page from the classic app shown inside the app (Planning, the full Second Marker, every report, team meetings,
   the lesson's extra tools). Links inside go to the app's own pages. */
import {$, loadAll, toast} from "./core.js?v=249";
import {go} from "./main.js?v=249";

let wired = false;
export function frame(v, id, label){ const src = v === "seq" ? "../app.html?tool=planning" : `../app.html?tool=view&v=${encodeURIComponent(v)}${id ? "&id=" + encodeURIComponent(id) : ""}`;
  wire(); return `<div class="planwrap"><div class="plload" id="plLoad"><span class="spin"></span> Opening ${label || "the page"}…</div><iframe id="planFrame" title="${label || "Page"}" src="${src}"></iframe></div>`; }
function wire(){ if(wired) return; wired = true;
  window.addEventListener("message", async e => { const F = $("#planFrame"); if(e.origin !== location.origin || !e.data || !e.data.ccPlan || !F || e.source !== F.contentWindow) return; const d = e.data;
    if(d.ccPlan === "h"){ F.style.height = Math.max(d.h, 400) + "px"; }
    else if(d.ccPlan === "ready"){ const l = $("#plLoad"); if(l) l.remove(); F.classList.add("on"); }
    else if(d.ccPlan === "fail"){ const l = $("#plLoad"); if(l){ l.classList.add("bad"); l.textContent = d.text || "This couldn't be opened. Reload and try again."; } }
    else if(d.ccPlan === "lesson"){ await loadAll().catch(() => {}); go("lesson", d.id); }
    else if(d.ccPlan === "go"){ const map = {home: "today", week: "week", seq: "planning", results: "results", marker: "marking", tools: "tools", assistant: "crafti", library: "library", lessons: "library", learners: "learners", timetable: "timetable", markbook: "markbook", register: "registers", settings: "settings", team: "team"}; go(map[d.view] || "today"); } }); }
/* a window over the page holding a part of the old app (downloads, sharing, the importer); closing it runs onClose */
export function openWin(src, title, onClose){ if($("#ccWin")) return; document.body.insertAdjacentHTML("beforeend", `<div class="bwin" id="ccWin" role="dialog" aria-modal="true" aria-label="${title}"><div class="bwin-in"><div class="bwin-h"><b>${title}</b><button class="btn sm ghost" id="ccWinX" aria-label="Close">×</button></div><iframe src="${src}" title="${title}"></iframe></div></div>`);
  const shut = () => { const w = $("#ccWin"); if(w) w.remove(); window.removeEventListener("message", on); document.removeEventListener("keydown", esc); if(onClose) onClose(); };
  const esc = e => { if(e.key === "Escape") shut(); };
  const on = e => { const F = $("#ccWin iframe"); if(e.origin !== location.origin || !e.data || !e.data.ccPlan || !F || e.source !== F.contentWindow) return; const d = e.data;
    if(d.ccPlan === "lesson"){ shut(); loadAll().catch(() => {}).finally(() => go("lesson", d.id)); }
    else if(d.ccPlan === "go"){ const map = {home: "today", week: "week", seq: "planning", results: "results", marker: "marking", tools: "tools", assistant: "crafti", library: "library", lessons: "library", learners: "learners", timetable: "timetable", markbook: "markbook", register: "registers", settings: "settings", team: "team"}; shut(); go(map[d.view] || "today"); }
    else if(d.ccPlan === "closed") shut(); };
  window.addEventListener("message", on); document.addEventListener("keydown", esc); $("#ccWinX").onclick = shut; }

/* 2.42: run a download from before quietly. The old page loads out of sight, makes the file and hands it back here to save. */
export function runQuiet(src, label, opts = {}){ return new Promise(done => { const id = "q" + Date.now(), f = document.createElement("iframe"); f.src = src + (src.includes("?") ? "&" : "?") + "hide=1"; f.title = label; f.setAttribute("aria-hidden", "true"); f.tabIndex = -1; f.style.cssText = "position:fixed;left:-9999px;top:0;width:1200px;height:800px;opacity:0;pointer-events:none"; f.id = id;
  const tst = document.createElement("div"); tst.className = "qrun"; tst.innerHTML = `<span class="spin"></span><span>${label}…</span>`; document.body.appendChild(tst); document.body.appendChild(f);
  let got = 0; const end = (ok, msg) => { clearTimeout(tm); window.removeEventListener("message", on); setTimeout(() => f.remove(), 1500); tst.remove(); if(msg) toast(msg, !ok); done(ok); };
  const on = e => { if(e.origin !== location.origin || e.source !== f.contentWindow || !e.data || !e.data.ccPlan) return; const d = e.data;
    if(d.ccPlan === "file" && d.blob){ got++; const a = document.createElement("a"), u = URL.createObjectURL(d.blob); a.href = u; a.download = d.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000); clearTimeout(tm); tm = setTimeout(() => end(true, got > 1 ? `${got} files downloaded` : "Downloaded"), 2500); }
    else if(d.ccPlan === "clicked" && opts.file){ try{ f.contentWindow.postMessage({ccFileIn: opts.file}, location.origin); }catch{} }
    else if(d.ccPlan === "msg"){ const s = tst.querySelector("span:last-child"); if(s) s.textContent = d.t; if(d.bad) end(false, d.t); } };
  let tm = setTimeout(() => end(false, "That took too long. Try again."), 180000);
  window.addEventListener("message", on); }); }

/* 2.43: a quiet copy of the page from before for sharing a unit or its end of unit assessment. The panel is drawn by the caller. */
export function shareBridge(src, onState){ const f = document.createElement("iframe"); f.src = src + "&hide=1"; f.className = "engine"; f.title = "Sharing"; f.setAttribute("aria-hidden", "true"); f.tabIndex = -1; document.body.appendChild(f);
  const on = e => { if(e.origin !== location.origin || e.source !== f.contentWindow || !e.data) return; if(e.data.ccSh === "state") onState(e.data.st); else if(e.data.ccPlan === "msg" && e.data.bad) onState({fail: e.data.t}); else if(e.data.ccPlan === "file" && e.data.blob){ const a = document.createElement("a"), u = URL.createObjectURL(e.data.blob); a.href = u; a.download = e.data.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000); } };
  window.addEventListener("message", on);
  return {send: m => { try{ f.contentWindow.postMessage(m, location.origin); }catch{} }, stop: () => { window.removeEventListener("message", on); f.remove(); }}; }
