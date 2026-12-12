/* Saved prompts for Crafti: keep the questions you ask often, and share the good ones with your department.
   Yours live in your own settings. Shared ones are department documents: everyone reads them, the person who shared (or a leader) removes them. */
import {S, esc, icon, myBits, saveBits, store, toast, newId, meEmail, isLead} from "./core.js?v=250";
import {sheet, closeSheet} from "./ui.js?v=250";

const MAX = 20, LEN = 600;
export const mineList = () => (myBits().prompts || []).filter(p => p && p.id && p.t);
export const deptList = () => (S.dept || []).map(d => { if(!/\/prompts\/[^/]+$/.test(d.path || "")) return null; try{ const x = JSON.parse(d.data.json); return x && x.t ? {id: x.id, t: String(x.t), path: d.path, owner: String(d.data.owner || "").toLowerCase(), ownerName: d.data.ownerName || ""} : null; }catch{ return null; } }).filter(Boolean);
export const all = () => { const mine = mineList(), seen = new Set(mine.map(p => p.t)); return [...mine.map(p => ({...p, mine: true})), ...deptList().filter(p => !seen.has(p.t)).map(p => ({...p, shared: true}))]; };
const isShared = t => deptList().some(p => p.t === t);

export async function save(text){ const t = String(text || "").trim().slice(0, LEN); if(t.length < 4){ toast("Type the prompt in the box first, then save it.", true); return false; } const m = myBits(); m.prompts = (m.prompts || []).filter(p => p && p.t && p.t !== t); if(m.prompts.length >= MAX){ toast(`You can keep ${MAX}. Remove one first.`, true); return false; } m.prompts.push({id: newId("p"), t}); try{ await saveBits(m); toast("Saved. It's under Saved prompts."); return true; }catch{ toast("Couldn't save it. Check your connection.", true); return false; } }
async function remove(id){ const m = myBits(); m.prompts = (m.prompts || []).filter(p => p.id !== id); await saveBits(m); }
async function share(p){ if(/\b[A-Z][a-z]+ [A-Z][a-z]+\b/.test(p.t) && !confirm("Check there are no learners' names in this prompt before you share it. Share it?")) return; const id = newId("p"), path = "data/users/teacher/prompts/" + id, data = {json: JSON.stringify({id, t: p.t}), title: p.t.slice(0, 60), updatedAt: Date.now(), owner: meEmail(), ownerName: (S.me && S.me.name) || meEmail(), editors: []}; await store("set", {path, data}); S.dept = [...(S.dept || []), {path, data}]; toast("Shared. Everyone in your department sees it in Crafti."); }
async function unshare(p){ await store("del", {path: p.path}); S.dept = (S.dept || []).filter(d => d.path !== p.path); toast("No longer shared."); }

/* open({use(text), current}) */
export function open({use, current}){ const sh = sheet({title: "Saved prompts", sub: "Tap one to use it", body: ""});
  const paint = () => { const mine = mineList(), dept = deptList(), me = meEmail(), cur = String(current || "").trim();
    sh.set(`${cur.length >= 4 ? `<button class="btn pri" data-pr="keep" style="width:100%;margin-bottom:14px">${icon("plus", 15)} Save what's in the box</button>` : `<p class="small muted" style="margin-top:0">To save one, type it in the box under the chat, then come back here.</p>`}
      <h3 class="aw-h" style="margin-top:0">Yours</h3>${mine.length ? mine.map(p => `<div class="pr-row"><button class="pr-t" data-pr="use" data-t="${esc(p.t)}">${esc(p.t)}</button><span>${isShared(p.t) ? `<span class="pill green">Shared</span>` : `<button class="btn sm" data-pr="share" data-id="${esc(p.id)}">Share with my department</button>`}<button class="btn sm ghost" data-pr="del" data-id="${esc(p.id)}">Remove</button></span></div>`).join("") : `<p class="small muted">None yet.</p>`}
      <h3 class="aw-h">From your department</h3>${dept.length ? dept.map(p => `<div class="pr-row"><button class="pr-t" data-pr="use" data-t="${esc(p.t)}">${esc(p.t)}</button><span><small class="muted">${esc(p.owner === me ? "You shared this" : "From " + (p.ownerName || "a colleague"))}</small>${p.owner === me || isLead() ? `<button class="btn sm ghost" data-pr="unshare" data-path="${esc(p.path)}">Stop sharing</button>` : ""}</span></div>`).join("") : `<p class="small muted">Nobody has shared one yet.</p>`}`); };
  paint();
  sh.body.onclick = async e => { const b = e.target.closest("[data-pr]"); if(!b) return; const k = b.dataset.pr;
    try{ if(k === "use"){ closeSheet(); return use(b.dataset.t); }
      if(k === "keep"){ if(await save(current)){ current = ""; paint(); } return; }
      if(k === "del"){ await remove(b.dataset.id); return paint(); }
      if(k === "share"){ const p = mineList().find(x => x.id === b.dataset.id); if(p) await share(p); return paint(); }
      if(k === "unshare"){ const p = deptList().find(x => x.path === b.dataset.path); if(p) await unshare(p); return paint(); } }
    catch{ toast("Couldn't do that. Check your connection.", true); } }; }
