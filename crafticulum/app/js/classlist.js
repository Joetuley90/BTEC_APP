/* Two things for a group: get the class list (paste it or choose a CSV, matched to the learners already there so nobody is added twice),
   and make the markbook for a unit. All of it happens on this device and in your own records; names never go to Crafticulum AI. */
import {S, $, esc, saveSet, newId, toast} from "./core.js?v=313";
import {subjects, unitKey, unitOf} from "./subjects.js?v=313";
import {sheet, closeSheet, download} from "./ui.js?v=313";
import {go} from "./main.js?v=313";

const cells = (line, separator) => { const out = []; let cur = "", q = false; for(let i = 0; i < line.length; i++){ const ch = line[i]; if(q){ if(ch === '"'){ if(line[i + 1] === '"'){ cur += '"'; i++; } else q = false; } else cur += ch; } else if(ch === '"') q = true; else if(ch === separator){ out.push(cur.trim()); cur = ""; } else cur += ch; } out.push(cur.trim()); return out; };
/* a name; a name and an ID; first name, last name and an ID; or a spreadsheet's own headings */
export function parseList(txt){ const lines = String(txt || "").replace(/^﻿/, "").split(/\r\n?|\n/).filter(l => l.trim()); if(!lines.length) return [];
  // Pick one separator for the sheet. Commas in a tab-separated name are data.
  const separator = ["\t", ";", ","].find(ch => cells(lines[0], ch).length > 1) || ",";
  let rows = lines.map(line => cells(line, separator)); const head = rows[0].map(h => h.toLowerCase()), col = {first: -1, last: -1, name: -1, ref: -1}, hasHead = head.some(h => /^(?:(?:first|last|given|family|full|student|learner|sur|fore)\s*)?name$|^(?:learner|student)$/.test(h));
  if(hasHead){ head.forEach((h, i) => { if(/^(first|fore|given)/.test(h)) col.first = i; else if(/^(last|sur|family)/.test(h)) col.last = i; else if(/\bref|\bid\b|number|\bno\b|code/.test(h)) col.ref = i; else if(/^(?:(?:full|student|learner)\s*)?name$|^(?:learner|student)$/.test(h) && col.name < 0) col.name = i; }); rows = rows.slice(1); }
  return rows.map(r => { let first = "", last = "", name = "", ref = "";
    if(hasHead){ first = r[col.first] || ""; last = r[col.last] || ""; name = col.name >= 0 ? r[col.name] || "" : ""; ref = col.ref >= 0 ? r[col.ref] || "" : ""; }
    else if(r.length >= 3) [first, last, ref] = r;
    else if(r.length === 2){ if(/\d/.test(r[1])){ name = r[0]; ref = r[1]; } else if(/\d/.test(r[0])){ ref = r[0]; name = r[1]; } else { first = r[0]; last = r[1]; } }
    else name = r[0];
    if(!name) name = [first, last].filter(Boolean).join(" "); name = name.replace(/\s+/g, " ").trim().slice(0, 80); if(!name) return null;
    return {name, ...(first && last ? {first: first.slice(0, 40), last: last.slice(0, 40)} : {}), ...(ref ? {ref: String(ref).slice(0, 30)} : {})}; }).filter(Boolean); }
const norm = n => String(n || "").toLowerCase().normalize("NFD").replace(/\p{M}/gu, "")
  .replace(/[^\p{L}\p{N} ]/gu, "").split(" ").filter(Boolean).sort().join(" ");
const reference = x => String(x.ref ?? "").trim().toLowerCase();

export function match(c, list){
  const byRef = new Map(), byName = new Map(), incoming = new Map();
  const seenRefs = new Set(), seenLearners = new Set(), seenNames = new Set();
  for(const learner of c.learners){
    const id = reference(learner), name = norm(learner.name);
    if(id) byRef.set(id, byRef.has(id) ? null : learner);
    if(!byName.has(name)) byName.set(name, []);
    byName.get(name).push(learner);
  }
  for(const x of list){
    const name = norm(x.name);
    if(!incoming.has(name)) incoming.set(name, new Set());
    if(reference(x)) incoming.get(name).add(reference(x));
  }
  return list.map(x => {
    const id = reference(x), name = norm(x.name);
    if(id && seenRefs.has(id)) return {x, dup:true};
    if(id) seenRefs.add(id);
    let l = null;
    if(id && byRef.has(id)){
      l = byRef.get(id);
      if(!l) return {x, conflict:true};
    }else{
      // A different ID means a different learner, even with an identical name.
      const candidates = (byName.get(name) || []).filter(person => !id || !reference(person));
      if(!name || candidates.length > 1 || (incoming.get(name).size > 1 && (!id || candidates.length)))
        return {x, conflict:true};
      if(!id && incoming.get(name).size) return {x, dup:true};
      l = candidates[0] || null;
    }
    if(l && seenLearners.has(l.id) || !id && seenNames.has(name)) return {x, dup:true};
    if(l) seenLearners.add(l.id);
    seenNames.add(name);
    return {x, l, fill:!!(l && id && !reference(l))};
  });
}

export function listOpen(c){ let rows = [];
  const sh = sheet({title: "Get the class list", sub: c.name, wide: true, body: `<p class="small muted" style="margin-top:0">Paste the list from your records system or a spreadsheet, or choose a CSV file. One learner on each line: a name, a name and an ID, or first name, last name and ID. Anyone already in the group is matched, so nobody is added twice.</p>
    <label class="vh" for="clPaste">The class list</label><textarea class="in" id="clPaste" rows="6" placeholder="Amira Khan, 231001&#10;Ben Taylor, 231002"></textarea>
    <div class="cl-row"><label class="btn sm">Choose a CSV file<input type="file" id="clFile" accept=".csv,.txt,text/csv,text/plain" class="vh"></label><button type="button" class="btn sm ghost" data-clx="tpl">Download a template</button></div><div id="clPrev"></div>`});
  const paint = () => { rows = match(c, parseList($("#clPaste").value)); const nu = rows.filter(r => !r.dup && !r.conflict && !r.l), here = rows.filter(r => r.l), fill = rows.filter(r => r.fill), conflicts = rows.filter(r => r.conflict), dup = rows.filter(r => r.dup), on = new Set(rows.filter(r => r.l).map(r => r.l.id)), gone = c.learners.filter(l => !on.has(l.id)).length, todo = nu.length + fill.length;
    $("#clPrev").innerHTML = !rows.length ? "" : `<div class="cl-sum"><span class="pill green">${nu.length} new</span><span class="pill">${here.length} already here</span>${fill.length ? `<span class="pill blue">${fill.length} ID${fill.length === 1 ? "" : "s"} to fill in</span>` : ""}${dup.length ? `<span class="pill orange">${dup.length} repeated</span>` : ""}</div>
      ${conflicts.length ? `<p role="status">${conflicts.length} left out. Check matching names and IDs before importing. Each learner needs a unique ID.</p>` : ""}
      <div class="cl-list">${rows.slice(0, 80).map(r => `<div class="kvrow"><span><b>${esc(r.x.name)}</b>${r.x.ref ? `<small class="muted">${esc(r.x.ref)}</small>` : ""}</span><span class="pill ${r.dup || r.conflict ? "orange" : r.l ? (r.fill ? "blue" : "") : "green"}">${r.conflict ? "Check name and ID" : r.dup ? "Repeated, left out" : r.l ? (r.fill ? "Here, ID added" : "Already here") : "New"}</span></div>`).join("")}${rows.length > 80 ? `<p class="small muted">and ${rows.length - 80} more</p>` : ""}</div>
      ${here.length && gone ? `<p class="small muted">${gone} learner${gone === 1 ? "" : "s"} in the group ${gone === 1 ? "isn't" : "aren't"} on this list. They stay where they are.</p>` : ""}
      <button class="btn pri" data-clx="go" ${todo ? "" : "disabled"}>${todo ? [nu.length ? `Add ${nu.length} learner${nu.length === 1 ? "" : "s"}` : "", fill.length ? `${nu.length ? "and fill" : "Fill"} in ${fill.length} ID${fill.length === 1 ? "" : "s"}` : ""].filter(Boolean).join(" ") : conflicts.length ? "Check names and IDs" : "Everyone's already in the group"}</button>`; };
  sh.body.oninput = e => { if(e.target.id === "clPaste") paint(); };
  sh.body.onchange = async e => { const f = e.target.id === "clFile" && e.target.files[0]; if(!f) return; if(f.size > 2e6) return toast("That file is too big for a class list.", true); $("#clPaste").value = await f.text(); paint(); if(!rows.length) toast("No names could be read from that file.", true); };
  sh.body.onclick = async e => { const b = e.target.closest("[data-clx]"); if(!b) return; if(b.dataset.clx === "tpl") return download("class-list-template.csv", "﻿First Name,Last Name,Student Ref\r\nAmira,Khan,231001\r\n", "text/csv;charset=utf-8");
    const previous = S.sets[c.id]; if(!previous) return; const s = {...previous, learners:previous.learners.map(l => ({...l}))}; let added = 0, filled = 0; rows.forEach(r => { if(r.dup || r.conflict) return; if(r.l){ const l = s.learners.find(z => z.id === r.l.id); if(l && r.fill){ l.ref = r.x.ref; filled++; } if(l && r.x.first && !l.first){ l.first = r.x.first; l.last = r.x.last; } } else { s.learners.push({id: newId("l"), ...r.x}); added++; } });
    b.disabled = true; try{ await saveSet(s); toast([added ? `${added} learner${added === 1 ? "" : "s"} added` : "", filled ? `${filled} ID${filled === 1 ? "" : "s"} filled in` : ""].filter(Boolean).join(", ") + "."); closeSheet(); go("learners", c.id); }catch{ if(S.sets[c.id] === s) S.sets[c.id] = previous; b.disabled = false; toast("Couldn't save. Check your connection and device storage.", true); } }; }

export function bookOpen(c){ const s = S.sets[c.id] || {marks: {}}, have = Object.keys(s.marks || {}).filter(k => unitOf(k)), free = subjects().map(L => ({L, us: L.u.filter(u => !have.includes(unitKey(L, u)))})).filter(x => x.us.length);
  const sh = sheet({title: "Make the markbook", sub: c.name, body: `${have.length ? `<p class="small muted" style="margin-top:0">This group's markbooks</p><div class="cl-list">${have.map(k => `<div class="kvrow"><span><b>${esc(unitOf(k).u.t)}</b></span><a class="btn sm" href="#markbook/${encodeURIComponent(c.id)}?u=${encodeURIComponent(k)}" data-sheet-x>Open</a></div>`).join("")}</div>` : ""}
    ${!c.mine ? `<p class="small muted">${esc(c.owner || "A colleague")} shares this group with you, so they make its markbooks.</p>` : !free.length ? `<p class="small muted">${have.length ? "Every unit already has a markbook for this group." : `Add your subjects first, in <a href="#subjects" data-sheet-x>Subjects</a>.`}</p>` : `<label class="field">Unit<select class="in" id="mbUnit">${free.map(x => `<optgroup label="${esc(x.L.s + " · " + x.L.l)}">${x.us.map(u => `<option value="${esc(unitKey(x.L, u))}">${esc(u.t)}</option>`).join("")}</optgroup>`).join("")}</select></label>
    <p class="small muted">All ${c.learners.length} learners get a row, with a column for each of the unit's criteria. Tap a box to mark it achieved, working towards, not yet or resubmission.</p><button class="btn pri" data-mb="make">Make the markbook</button>`}
    <p class="small" style="margin:16px 0 0"><button class="btn sm" data-mb="vt">Marks and grades markbook instead</button> <span class="muted">for tests, exams and practicals</span></p>`});
  sh.body.onclick = async e => { const b = e.target.closest("[data-mb]"); if(!b) return; if(b.dataset.mb === "vt"){ closeSheet(); return go("vt", "", {new: "1", cls: c.name}); }
    const k = ($("#mbUnit") || {}).value, set = S.sets[c.id]; if(!k || !set) return; set.marks = set.marks || {}; set.marks[k] = set.marks[k] || {}; b.disabled = true; try{ await saveSet(set); closeSheet(); toast("Markbook made"); go("markbook", c.id, {u: k}); }catch{ b.disabled = false; toast("Couldn't save. Check your connection.", true); } }; }
