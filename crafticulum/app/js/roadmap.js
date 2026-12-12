/* The roadmap: what's coming, what's out, votes and ideas. The list is the same as the classic app's; this site's state comes from roadmap.php. */
import {S, $, esc, icon, toast, isSuper} from "./core.js?v=249";
import {RM_Q, RM_LIVE, RM_TOOL_WHEN, RM_KIND, RM_FEATURES} from "./rmdata.js?v=249";
import {TK_TOOLS} from "./tools-data.js?v=249";
import {go} from "./main.js?v=249";

export let rm = null; let busy = false;
export async function loadRm(force){ if(rm && !force) return rm; try{ const r = await fetch("../roadmap.php?a=list", {credentials: "same-origin"}); rm = await r.json(); }catch{ rm = {released: {}, when: {}, custom: [], counts: {}, mine: []}; } S.rm = rm; return rm; }
export const toolLive = id => !rm || RM_LIVE.includes(id) || !!rm.all || !!((rm.released || {})[id]);
const call = async (a, body) => { const r = await fetch("../roadmap.php?a=" + a, {method: "POST", headers: {"Content-Type": "application/json"}, credentials: "same-origin", body: JSON.stringify(body || {})}); const j = await r.json().catch(() => ({})); if(!r.ok){ const e = new Error(j.error || "roadmap"); e.code = j.error; throw e; } return j; };
function items(){ const s = rm || {}, out = [];
  TK_TOOLS.forEach(t => { if(RM_LIVE.includes(t.id)) return; out.push({id: t.id, kind: "tool", title: t.name, blurb: t.desc, when: (s.when || {})[t.id] || RM_TOOL_WHEN[t.id] || "later", tool: true}); });
  RM_FEATURES.forEach(f => out.push({...f, when: (s.when || {})[f.id] || f.when}));
  (s.custom || []).forEach(c => out.push({id: c.id, kind: c.kind || "feature", title: c.title, blurb: c.blurb, when: (s.when || {})[c.id] || c.when || "later"}));
  out.forEach(x => { x.votes = +((s.counts || {})[x.id] || 0); x.mine = (s.mine || []).includes(x.id); x.out = x.tool ? toolLive(x.id) : !!(s.released || {})[x.id]; }); return out; }
export function render(){ if(!rm){ if(!busy){ busy = true; loadRm().finally(() => { busy = false; if(location.hash.startsWith("#roadmap")) go("roadmap"); }); } return `<div class="empty"><span class="spin"></span> Loading…</div>`; }
  const all = items(), sup = isSuper(), out = all.filter(x => x.out), soon = all.filter(x => !x.out);
  const card = x => `<div class="rmi ${x.out ? "out" : ""}"><div><span class="pill ${x.kind === "tool" ? "blue" : x.kind === "link" ? "green" : ""}">${esc(RM_KIND[x.kind] || "Feature")}</span>${x.out ? ' <span class="pill green">Out now</span>' : ""}<b>${esc(x.title)}</b><p>${esc(x.blurb || "")}</p></div><div class="rmv">${x.out ? "" : `<button class="vote ${x.mine ? "on" : ""}" data-vote="${esc(x.id)}" data-on="${x.mine ? 0 : 1}" aria-pressed="${x.mine}" aria-label="${x.mine ? "Take back your vote for" : "Vote for"} ${esc(x.title)}">▲<span>${x.votes}</span></button>`}${sup ? `<button class="btn sm ghost" data-rel="${esc(x.id)}" data-on="${x.out ? 0 : 1}">${x.out ? "Put back" : "Release"}</button>` : ""}</div></div>`;
  return `<div class="cover" style="background:#EEE3FA"><div class="pgicon" style="background:#7E3FBF">${icon("road", 28, "#fff")}</div></div><div class="ph"><div><h1>Roadmap</h1><div class="props"><span class="prop"><i style="background:#7E3FBF"></i>${soon.length} coming</span><span class="prop">${out.length} out now</span><span class="prop">Vote for what you want first</span></div></div></div>
  <form id="rmIdea" class="card card-b" style="display:flex;gap:8px;align-items:flex-end;margin-bottom:16px"><label class="field" style="flex:1;margin:0">Got an idea?<input class="in" name="text" minlength="8" maxlength="400" placeholder="Tell us what would help" required></label><button class="btn pri">Send</button></form>
  ${RM_Q.map(([q, name]) => { const xs = soon.filter(x => x.when === q).sort((a, b) => b.votes - a.votes); return xs.length ? `<div class="sec"><span style="background:#7E3FBF"></span><h2>${esc(name)}</h2><p>${xs.length}</p></div><div class="rmgrid">${xs.map(card).join("")}</div>` : ""; }).join("")}
  ${out.length ? `<div class="sec"><span style="background:#0B8A4C"></span><h2>Out now</h2></div><div class="rmgrid">${out.map(card).join("")}</div>` : ""}
  ${sup && rm.ideas && rm.ideas.length ? `<div class="sec"><span style="background:#C25E00"></span><h2>Ideas sent in</h2></div><div class="card card-b">${rm.ideas.slice(0, 40).map(i => `<div class="kvrow"><span>${esc(i.text)}</span><span class="small muted">${esc(i.name || "")}${i.college ? ", " + esc(i.college) : ""}</span></div>`).join("")}</div>` : ""}`; }
export function after(){ const main = $("#main");
  main.onclick = async e => { const b = e.target.closest("button"); if(!b) return;
    if(b.dataset.vote){ try{ rm = await call("vote", {id: b.dataset.vote, on: b.dataset.on === "1"}); S.rm = rm; }catch{ toast("Couldn't count that.", true); } return go("roadmap"); }
    if(b.dataset.rel){ try{ rm = await call("release", {id: b.dataset.rel, on: b.dataset.on === "1"}); S.rm = rm; toast(b.dataset.on === "1" ? "Released. It shows for everyone now." : "Put back on the roadmap"); }catch{ toast("Couldn't change that.", true); } return go("roadmap"); } };
  main.onsubmit = async e => { if(e.target.id !== "rmIdea") return; e.preventDefault(); const t = new FormData(e.target).get("text"); try{ await call("idea", {text: t}); toast("Thanks, sent."); e.target.reset(); }catch(x){ toast(x.code === "many" ? "That's a lot of ideas today. Try again tomorrow." : x.code === "short" ? "Say a bit more." : "Couldn't send it.", true); } };
}
