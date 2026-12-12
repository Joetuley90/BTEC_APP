/* The engine behind Download and Share: a hidden copy of the sign-in page's lesson tools (app.html?tool=engine) that makes the
   PowerPoint, the Word files and the share links with the same code as always. It's never shown; what it's doing shows in a card here. */
import {$, esc, icon, loadAll} from "./core.js?v=249";

let E = null, card = null, hideT = 0;
const O = location.origin;
function engine(id){ if(E && E.id === id) return E; stop(); const f = document.createElement("iframe");
  f.src = "../app.html?tool=engine#lesson=" + encodeURIComponent(id); f.className = "engine"; f.title = "Lesson tools"; f.setAttribute("aria-hidden", "true"); f.tabIndex = -1;
  let ok, bad; E = {id, frame: f, pending: {}, info: null, ready: new Promise((a, b) => { ok = a; bad = b; })}; E.ok = ok; E.bad = bad; document.body.appendChild(f); return E; }
export function stop(){ if(E){ E.frame.remove(); Object.values(E.pending).forEach(p => p({ok: false, msg: "Stopped."})); E = null; } }
window.addEventListener("message", e => { if(e.origin !== O || !e.data || !E) return; const d = e.data;
  if(d.ccTool === "ready"){ E.info = d; E.ok(d); }
  else if(d.ccTool === "fail"){ E.bad(new Error(d.text)); }
  else if(d.ccTool === "status"){ if(card && !card.done) say(d.text); }
  else if(d.ccTool === "done" && E.pending[d.rid]){ E.info = {...E.info, ...d}; E.pending[d.rid](d); delete E.pending[d.rid]; } });
export async function prepare(id){ const e = engine(id); const t = new Promise((_, b) => setTimeout(() => b(new Error("The lesson tools took too long to open. Try again.")), 45000)); return Promise.race([e.ready, t]); }
export async function run(id, act, opts){ await prepare(id); const rid = Math.random().toString(36).slice(2);
  return new Promise(res => { E.pending[rid] = res; E.frame.contentWindow.postMessage({ccRun: true, rid, act, opts}, O); setTimeout(() => { if(E && E.pending[rid]){ delete E.pending[rid]; res({ok: false, msg: "That took too long. Try again."}); } }, 240000); }); }
export const info = () => (E && E.info) || null;
export const forId = () => (E && E.id) || "";

/* the progress card, bottom right */
function say(t){ const s = $("#jobSay"); if(s) s.textContent = t; }
export function job(title, first){ clearTimeout(hideT); $("#jobCard")?.remove(); card = {done: false};
  document.body.insertAdjacentHTML("beforeend", `<div class="jobcard" id="jobCard" role="status" aria-live="polite"><span class="jc-ic" id="jobIc"><span class="spin"></span></span><div><b>${esc(title)}</b><small id="jobSay">${esc(first || "Getting it ready…")}</small></div><button class="btn sm ghost" id="jobX" aria-label="Close">${icon("close", 14)}</button></div>`);
  $("#jobX").onclick = () => { $("#jobCard")?.remove(); card = null; };
  return {say, end(ok, msg, keep){ if(!card) return; card.done = !keep; const ic = $("#jobIc"); if(ic) ic.innerHTML = ok ? icon("check", 16, "#fff") : "!"; $("#jobCard")?.classList.add(ok ? "ok" : "bad"); if(msg) say(msg); if(!keep) hideT = setTimeout(() => { $("#jobCard")?.remove(); card = null; }, ok ? 6000 : 12000); }}; }
export const refreshLater = () => setTimeout(() => loadAll().catch(() => {}), 800);
