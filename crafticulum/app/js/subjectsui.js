/* Subjects: the qualifications your department teaches. The built-in ones plus any you add, by typing the criteria in or by pasting a
   specification for Crafticulum AI to set out. Saved in the same place as the classic app, so lessons, markbooks and marking all use them. */
import {S, $, esc, icon, store, toast, isLead, ai, json} from "./core.js?v=249";
import {subjects} from "./subjects.js?v=249";
import {UNITS as BUILTIN} from "./units.js?v=249";
import {go} from "./main.js?v=249";
import * as sm from "./subjmove.js?v=249";

const cfgPath = () => Object.keys(S.docs).find(k => /\/settings\/courses$/.test(k)) || "data/users/teacher/settings/courses";
const cfg = () => { try{ return JSON.parse((S.docs[cfgPath()] || {}).json || "null") || {list: []}; }catch{ return {list: []}; } };
async function save(c){ const data = {json: JSON.stringify(c), updatedAt: Date.now()}; S.docs[cfgPath()] = data; await store("set", {path: "data/users/teacher/settings/courses", data}); }
const parseCrit = t => String(t || "").split("\n").map(l => l.trim()).filter(Boolean).map(l => { const m = /^([A-Za-z]{0,3}\.?[PMD]\d+[a-z]?)\s*[:.\-–]?\s*(.+)$/.exec(l); return m ? [m[1], m[2]] : null; }).filter(Boolean);
let busy = false, err = "", openAdd = "";
export function render(){ const c = cfg(), list = c.list || [], lead = isLead(), plain = !!(S.conf && S.conf.site && S.conf.site.plain);
  const L = (x, own, i) => `<div class="card card-b subj"><div class="srow" style="padding-top:0"><div><b style="font-size:18px">${esc(x.s)} · ${esc(x.l)}</b><small>${x.u.length} unit${x.u.length === 1 ? "" : "s"} · ${own ? "Added by your department" : "Built in"}</small></div>${own && lead ? `<span style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end"><button class="btn sm" data-addunit="${i}">${icon("plus", 14)} Unit</button><button class="btn sm" data-sm="move" data-i="${i}">Move or rename</button><button class="btn sm ghost" data-delsubj="${i}">Remove</button></span>` : ""}</div>
    ${x.u.map((u, j) => `<details class="tog"><summary><i style="background:#2F6FDB"></i><b>${esc(u.t)}</b><span>${u.c.length} criteria</span></summary><ul class="crit-list">${u.c.map(cr => `<li><b>${esc(cr[0])}</b> ${esc(cr[1])}</li>`).join("")}</ul>${own && lead ? `<p><button class="btn sm ghost" data-delunit="${i}:${j}">Remove this unit</button></p>` : ""}</details>`).join("")}${openAdd === "u" + i ? addUnitForm(i) : ""}</div>`;
  return `<div class="cover blue"><div class="pgicon" style="background:#2F6FDB">${icon("subjects", 28, "#fff")}</div></div><div class="ph"><div><h1>Subjects</h1><div class="props"><span class="prop"><i style="background:#2F6FDB"></i>${subjects().length} subject${subjects().length === 1 ? "" : "s"}</span><span class="prop">Used by lessons, markbooks and marking</span></div></div>${lead ? `<button class="btn pri" id="sAdd">${icon("plus", 15)} Add a subject</button>` : ""}</div>
  ${openAdd === "new" ? addForm() : ""}
  ${!plain && lead ? `<div class="card card-b" style="margin-bottom:14px"><div class="srow" style="border:0;padding:0"><div><b>Built-in Esports and IT subjects</b><small>Turn off if your department doesn't teach them</small></div><label class="switch" style="border:0;padding:0"><span class="vh">Built-in subjects</span><input type="checkbox" id="sBuiltin" ${c.builtin !== false ? "checked" : ""}><i></i></label></div></div>` : ""}
  ${list.map((x, i) => L(x, true, i)).join("")}${!plain && c.builtin !== false ? BUILTIN.map(x => L(x, false)).join("") : ""}${sm.card()}
  ${!list.length && (plain || c.builtin === false) ? `<div class="card"><div class="empty"><b>No subjects yet</b>${lead ? "Add the qualifications your department teaches." : "Your head of department adds them."}</div></div>` : ""}`; }
function addForm(){ return `<form id="sNew" class="card card-b" style="margin-bottom:14px"><h2 class="eh">Add a subject</h2><div class="pform"><label class="field">Subject<input class="in" name="s" required placeholder="For example, Esports"></label><label class="field">Qualification and level<input class="in" name="l" required placeholder="For example, BTEC Level 3 National Diploma"></label></div>
  <div class="seg" role="group" style="margin:6px 0 12px"><button type="button" data-how="type" aria-pressed="${busy !== "spec"}">Type the criteria</button><button type="button" data-how="spec" aria-pressed="false">Paste the specification</button></div>
  <div id="howType">${unitFields()}</div><div id="howSpec" hidden><label class="field">The specification's unit pages<span class="small muted" style="font-weight:500">Copy the units and their assessment criteria from the PDF and paste them here. Crafticulum AI sets them out for you to check.</span><textarea class="in" name="spec" rows="10"></textarea></label></div>
  ${err ? `<p class="small" style="color:var(--red)">${esc(err)}</p>` : ""}<button class="btn pri" ${busy ? "disabled" : ""}>${busy ? '<span class="spin"></span> Reading the specification…' : "Add the subject"}</button> <button type="button" class="btn ghost" data-cancel>Cancel</button></form>`; }
const unitFields = () => `<label class="field">First unit<input class="in" name="ut" placeholder="Unit 1: Esports Games, Teams and Tournaments"></label><label class="field">Its criteria, one on each line<textarea class="in" name="uc" rows="6" placeholder="A.P1 Explain the main features of esports games&#10;A.P2 Describe team roles&#10;A.M1 Analyse..."></textarea></label>`;
const addUnitForm = i => `<form class="addunit" data-i="${i}" style="margin-top:10px">${unitFields().replace("First unit", "Unit")}<button class="btn pri sm">Add the unit</button> <button type="button" class="btn sm ghost" data-cancel>Cancel</button></form>`;

export function after(){ const main = $("#main"); sm.after();
  main.onclick = async e => { const b = e.target.closest("button"); if(!b) return;
    if(b.id === "sAdd"){ openAdd = "new"; err = ""; return go("subjects"); }
    if(b.dataset.cancel != null){ openAdd = ""; return go("subjects"); }
    if(b.dataset.how){ $("#howType").hidden = b.dataset.how !== "type"; $("#howSpec").hidden = b.dataset.how !== "spec"; b.parentElement.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", String(x === b))); return; }
    if(b.dataset.addunit != null){ openAdd = "u" + b.dataset.addunit; return go("subjects"); }
    if(b.dataset.sm) return sm.click(b, cfg().list || []); const c = cfg(); c.list = c.list || []; if(b.dataset.delsubj != null){ if(!confirm("Remove this subject? Lessons and marks made with it stay.")) return; c.list.splice(+b.dataset.delsubj, 1); }
    else if(b.dataset.delunit){ const [i, j] = b.dataset.delunit.split(":").map(Number); if(!confirm("Remove this unit?")) return; c.list[i].u.splice(j, 1); if(!c.list[i].u.length) c.list.splice(i, 1); }
    else return;
    try{ await save(c); toast("Saved"); }catch{ toast("Couldn't save that. Only heads of department can change subjects.", true); } go("subjects"); };
  main.onchange = async e => { if(e.target.id !== "sBuiltin") return; const c = cfg(); c.builtin = e.target.checked; try{ await save(c); toast("Saved"); }catch{ toast("Couldn't save that.", true); } go("subjects"); };
  main.onsubmit = async e => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)), c = cfg(); c.list = c.list || [];
    if(e.target.classList.contains("addunit")){ const crit = parseCrit(f.uc); if(!f.ut || !crit.length) return toast("Give the unit a title and at least one criterion, like A.P1 Explain…", true); c.list[+e.target.dataset.i].u.push({t: f.ut.slice(0, 160), c: crit}); openAdd = ""; }
    else if(e.target.id === "sNew"){ const subj = {s: f.s.trim().slice(0, 60), l: f.l.trim().slice(0, 80), u: []};
      if(!$("#howSpec").hidden){ if((f.spec || "").trim().length < 80) return toast("Paste the unit pages from the specification first.", true); busy = "spec"; err = ""; go("subjects");
        try{ const r = json(await ai(`Set out the units and assessment criteria from this qualification specification text. Use the exact criterion codes and wording. Do not invent anything that is not in the text.\n\nReply with JSON only: {"units": [{"title": "Unit 1: Title", "criteria": [["A.P1", "Explain ..."]]}]}\n\nSpecification text:\n${f.spec.slice(0, 60000)}`, {tool: "spec", mins: 5}));
          subj.u = (r.units || []).filter(u => u && u.title && Array.isArray(u.criteria)).map(u => ({t: String(u.title).slice(0, 160), c: u.criteria.filter(x => Array.isArray(x) && x[0] && x[1]).map(x => [String(x[0]).slice(0, 16), String(x[1]).slice(0, 400)])})).filter(u => u.c.length); busy = false;
          if(!subj.u.length){ err = "No units with criteria were found in that text. Try pasting the unit pages, including the assessment criteria tables."; return go("subjects"); } }
        catch(x){ busy = false; err = x.message || "That didn't work."; return go("subjects"); } }
      else { const crit = parseCrit(f.uc); if(!f.ut || !crit.length) return toast("Add a first unit with at least one criterion, like A.P1 Explain…", true); subj.u.push({t: f.ut.slice(0, 160), c: crit}); }
      c.list.push(subj); openAdd = ""; }
    try{ await save(c); toast("Saved. Check the units and criteria below."); }catch{ toast("Couldn't save that. Only heads of department can change subjects.", true); } go("subjects"); };
}
export function leave(){ openAdd = ""; err = ""; }
