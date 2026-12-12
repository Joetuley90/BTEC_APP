/* A whole unit as one file: its sequence of learning, every built lesson and its assignment dates. One teacher saves it,
   a colleague (in any department or institution) copies it in. The same file the classic app made, so old ones still open.
   Nothing about groups or learners travels: what's been taught, notes, results and student links are all left out. */
import {seqs, saveSeq, lessonById, saveLesson, newId, toast, esc} from "./core.js?v=250";
import {subjects, unitKey, assignmentsFor, asgOv, saveAsgOv} from "./subjects.js?v=250";
import {sheet, closeSheet, download} from "./ui.js?v=250";
import {go} from "./main.js?v=250";

const PRIVATE = ["shareId", "quizShareId", "quizOpen", "quizShowAnswers", "fileKey", "filesSig", "liveKey", "coverId", "lastResults", "resultsBy", "quizOnline", "resKey", "hist", "edited", "teachCheck"];
const clean = L => { const x = JSON.parse(JSON.stringify(L)); PRIVATE.forEach(k => delete x[k]); if(x.meta && x.meta.author) x.meta.author = {name: x.meta.author.name || ""}; return x; };

export function exportUnit(L, u, s){ const seq = JSON.parse(JSON.stringify(s)); ["taught", "notes", "g", "shareUnit", "retro", "auto", "resKey", "startWeek"].forEach(k => delete seq[k]); if(seq.test){ delete seq.test.id; delete seq.test.open; delete seq.test.showAnswers; }
  seq.extras = (seq.extras || []).filter(x => x.lessonId);
  const lessons = [...(seq.rows || []), ...seq.extras].map(r => r.lessonId && lessonById(r.lessonId)).filter(Boolean).map(l => l.get()).filter(Boolean).map(clean), ov = asgOv(), asg = {};
  assignmentsFor(L, u).forEach(a => { if(a.id && ov[a.id]) asg[a.id] = ov[a.id]; });
  const m = String(u.t).match(/^(Unit \d+|CSDF\d)/), name = ((m ? m[1] : String(u.t).slice(0, 40)) + " " + L.l + " (Crafticulum unit).json").replace(/[\\/:*?"<>|]+/g, "");
  download(name, JSON.stringify({app: "course-creator", kind: "unit", v: 1, at: Date.now(), course: L.s, level: L.l, unit: u.t, seq, lessons, asg}), "application/json");
  toast(`Saved the unit with ${lessons.length} built lesson${lessons.length === 1 ? "" : "s"}. Send the file to your colleague.`); }

export function importOpen(){ let d = null; const all = []; subjects().forEach(L => L.u.forEach((u, ui) => all.push({L, u, ui, k: unitKey(L, u)})));
  const sh = sheet({title: "Copy a colleague's unit", sub: "From a unit file they send you", body: ""});
  const paint = err => { const best = d ? (all.find(x => x.L.s === d.course && x.L.l === d.level && x.u.t === d.unit) || all.find(x => x.u.t === d.unit) || null) : null, pick = d && (d.to || (best && best.k) || "");
    const cur = pick && seqs()[pick], built = cur ? (cur.rows || []).filter(r => r.lessonId && lessonById(r.lessonId)).length : 0;
    sh.set(`<p class="small muted" style="margin-top:0">Ask your colleague to open the unit in Planning, then More, Save the unit as a file, and send it to you. You get their sequence of learning, every lesson they've built and the assignment dates, as your own copies to change.</p>
      <label class="drop" style="display:block">${d ? `<b>${esc(d.name)}</b><br>Choose a different file` : "<b>Choose the unit file</b><br>It ends in (Crafticulum unit).json"}<input type="file" id="ufFile" accept=".json,application/json" class="vh"></label>
      ${err ? `<p class="small" style="color:var(--red)">${esc(err)}</p>` : ""}
      ${d ? `<div class="cl-sum" style="margin-top:12px"><span class="pill">${esc(d.unit)}</span><span class="pill green">${d.seq.rows.length} lesson${d.seq.rows.length === 1 ? "" : "s"} in the sequence</span><span class="pill blue">${d.lessons.length} built</span></div>
        ${all.length ? `<label class="field">Put it under<select class="in" id="ufTo">${best ? "" : `<option value="">Choose a unit</option>`}${subjects().map(L => `<optgroup label="${esc(L.s + " · " + L.l)}">${L.u.map(u => `<option value="${esc(unitKey(L, u))}" ${unitKey(L, u) === pick ? "selected" : ""}>${esc(u.t)}</option>`).join("")}</optgroup>`).join("")}</select></label>
        ${best ? "" : `<p class="small muted">You don't have ${esc(d.course)} ${esc(d.level)} with this unit. Pick the unit it belongs to, or add it in <a href="#subjects" data-sheet-x>Subjects</a> first.</p>`}
        ${cur ? `<p class="small" style="color:#B4410E">You already have a sequence for this unit${built ? ` with ${built} built lesson${built === 1 ? "" : "s"}` : ""}. Copying replaces the sequence. Your own lessons stay in the library.</p>` : ""}
        <button class="btn pri" data-uf="go" ${pick ? "" : "disabled"}>${cur ? "Replace my sequence with theirs" : "Copy the unit in"}</button>` : `<p class="small muted">Add your subjects in <a href="#subjects" data-sheet-x>Subjects</a> first, so the unit has somewhere to go.</p>`}` : ""}`); };
  paint();
  sh.body.onchange = async e => { const x = e.target; if(x.id === "ufTo"){ d.to = x.value; return paint(); } if(x.id !== "ufFile" || !x.files[0]) return; const f = x.files[0]; if(f.size > 3e7) return paint("That file is too big to be a unit.");
    try{ const j = JSON.parse(await f.text()); if(!j || j.app !== "course-creator" || j.kind !== "unit" || !j.seq || !Array.isArray(j.seq.rows) || !Array.isArray(j.lessons)) throw 0; d = {...j, name: f.name, to: ""}; paint(); }catch{ d = null; paint("That isn't a Crafticulum unit file. Ask your colleague to save it again from Planning."); } };
  sh.body.onclick = async e => { const b = e.target.closest("[data-uf]"); if(!b || !d) return; const to = all.find(x => x.k === (document.getElementById("ufTo") || {}).value); if(!to) return; b.disabled = true; b.innerHTML = '<span class="spin"></span> Copying…';
    try{ const map = {}; let n = 0;
      const rowOf = {}; d.seq.rows.forEach((r, i) => { if(r.lessonId) rowOf[r.lessonId] = i; });
      for(const src of d.lessons){ if(!src || !src.id) continue; const L = clean(src), old = L.id; L.id = newId("l"); map[old] = L.id; L.meta = {...(L.meta || {}), course: to.L.s, level: to.L.l, unit: to.u.t, copyOf: old, from: {unit: d.unit, by: (src.meta && src.meta.author && src.meta.author.name) || ""}}; delete L.meta.author; if(L.meta.seq || rowOf[old] != null) L.meta.seq = rowOf[old] != null ? {key: to.k, i: rowOf[old]} : undefined; await saveLesson(L); n++; }
      const seq = JSON.parse(JSON.stringify(d.seq)); ["taught", "notes", "g", "shareUnit", "retro", "auto", "resKey", "startWeek", "author"].forEach(k => delete seq[k]); seq.key = to.k; seq.course = to.L.s; seq.level = to.L.l; seq.unit = to.u.t; seq.edited = true;
      seq.rows = seq.rows.map(r => { const x = {...r}; if(x.lessonId){ if(map[x.lessonId]) x.lessonId = map[x.lessonId]; else delete x.lessonId; } return x; }); seq.extras = (seq.extras || []).filter(x => x.lessonId && map[x.lessonId]).map(x => ({...x, lessonId: map[x.lessonId]}));
      const mine = seqs()[to.k]; if(mine){ ["taught", "notes", "g", "startWeek"].forEach(k => { if(mine[k] !== undefined) seq[k] = mine[k]; }); }
      await saveSeq(seq);
      if(d.asg && typeof d.asg === "object"){ const ov = asgOv(); let ch = false; Object.keys(d.asg).forEach(k => { if(!ov[k]){ ov[k] = d.asg[k]; ch = true; } }); if(ch) await saveAsgOv(ov).catch(() => {}); }
      closeSheet(); toast(`Copied ${to.u.t} with ${n} lesson${n === 1 ? "" : "s"}. They're yours to change.`); go("planning", "", {c: to.L.s, l: to.L.l, u: String(to.ui), g: ""}); }
    catch{ b.disabled = false; b.textContent = "Try again"; toast("Couldn't copy the unit. Check your connection.", true); } }; }
