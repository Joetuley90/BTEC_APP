/* Build a lesson with Crafticulum AI. The lesson is the same shape the classic app makes, so it opens, teaches and downloads there too. */
import {S, $, esc, icon, ai, json, saveLesson, myBits, saveBits, seqs, toast, live, on, groupOf, nice, needsBlock, classes, groupSubj, loadEp, epLine} from "./core.js?v=250";
import {subjects, assignmentsFor} from "./subjects.js?v=250";
import {go} from "./main.js?v=250";
import {EX_KINDS, exSteer, place} from "./extras.js?v=250";

const LENGTHS = ["1 hour", "1.5 hours", "2 hours", "2.5 hours", "3 hours"], KINDS = ["Teaching new content", "Practical", "Assignment workshop", "Revision / catch-up"];
let F = null, busy = false, err = "";
function units(){ const out = []; subjects().forEach((L, li) => L.u.forEach((u, ui) => out.push({id: li + ":" + ui, L, u}))); return out; }
function start(r){ const us = units(), seqKey = r.q.get("seq"), si = +r.q.get("i"), s = seqKey ? seqs()[seqKey] : null, row = s && s.rows[si];
  let unit = us.find(x => s && x.L.s === s.course && x.L.l === s.level && x.u.t === s.unit) || null;
  if(!unit && r.q.get("g") && groupSubj(r.q.get("g"))){ const k = groupSubj(r.q.get("g")); unit = us.find(x => x.L.s + "|" + x.L.l === k) || null; }
  if(!unit && r.q.get("g")){ const g = r.q.get("g").toLowerCase(); unit = us.find(x => g.includes(x.L.s.toLowerCase())) || null; }
  if(!unit && r.q.get("u")){ const k = r.q.get("u"); unit = us.find(x => (x.L.s + "|" + x.L.l + "|" + x.u.t).slice(0, 160) === k) || null; }
  unit = unit || us[0] || null;
  F = {slot: r.q.get("slot") || "", g: r.q.get("g") || "", d: r.q.get("d") || "", unit: unit ? unit.id : "", codes: row ? row.criteria.slice() : (r.q.get("codes") ? r.q.get("codes").split(",").filter(Boolean) : []), aim: row ? row.focus : (r.q.get("aim") || ""), title: row ? row.title : "", length: (myBits().defaults || {}).length || "1.5 hours", kind: row ? row.kind || KINDS[0] : (KINDS.includes(r.q.get("kind")) ? r.q.get("kind") : ((myBits().defaults || {}).kind || KINDS[0])), notes: "", seq: s ? {key: s.key, i: si, week: si + 1, title: row.title, n: si + 1, total: s.rows.length, before: s.rows.slice(0, si).map(x => x.title), after: s.rows[si + 1] ? s.rows[si + 1].title : ""} : null,
    mode: !row && (r.q.get("mode") === "describe" || r.q.get("aim")) ? "describe" : "criteria", desc: !row ? (r.q.get("aim") || "").slice(0, 1200) : "", auto: !row && !!r.q.get("aim") && !r.q.get("u") && !r.q.get("g"), extra: EX_KINDS.some(k => k[0] === r.q.get("extra")) ? r.q.get("extra") : "", xkey: r.q.get("xkey") || ""};
  if(F.mode === "describe") F.aim = ""; }

export function render(r){ loadEp(); const sig = location.hash; if(!F || F._sig !== sig){ start(r); F._sig = sig; err = ""; }
  const us = units(), cur = us.find(x => x.id === F.unit), subj = [...new Set(us.map(x => x.L.s + " · " + x.L.l))];
  const asg = cur ? assignmentsFor(cur.L, cur.u) : []; window.__ccAsg = asg; const asgOf = c => asg.filter(a => a.codes.includes(c)).map(a => String(a.a).replace(/^Assignment\s*/i, "A"));
  const crit = cur ? cur.u.c.map(([c, d]) => { const t = asgOf(c); return `<button class="cchip" data-c="${esc(c)}" aria-pressed="${F.codes.includes(c)}" title="${esc(d)}${t.length ? " · " + esc(t.join(", ")) : ""}">${esc(c)}${t.length ? `<small class="casg">${esc(t.join(" "))}</small>` : ""}</button>`; }).join("") : "";
  const asgHtml = asg.length ? `<div class="field">Assignments for this unit<div class="asgs">${asg.map((a, i) => { const on = a.codes.every(c => F.codes.includes(c)); return `<button class="asgb" data-asg="${i}" aria-pressed="${on}"><b>${esc(a.a)}</b>${a.t ? `<span>${esc(a.t)}</span>` : ""}<small>${esc(a.codes.join(", "))}${a.multi ? " · shared with another unit" : ""}</small></button>`; }).join("")}</div><span class="small muted">Pick an assignment to choose all of its criteria, or pick criteria one by one below.</span></div>` : "";
  const sel = cur ? cur.u.c.filter(c => F.codes.includes(c[0])) : [];
  return `<div class="cover teal"><div class="pgicon" style="background:#2FA39A">${icon("lessons", 28, "#fff")}</div></div>
  <div class="ph"><div><h1>${F.extra ? "Build an extra resource" : "Build a lesson"}</h1><div class="props">${F.g ? `<span class="prop"><i style="background:#2FA39A"></i>${esc(F.g)}${F.d ? " · " + esc(nice(F.d)) : ""}</span>` : ""}${F.seq ? `<span class="prop">Lesson ${F.seq.n} of ${F.seq.total} in the unit plan</span>` : ""}${F.extra ? `<span class="prop"><i style="background:#7E3FBF"></i>${esc(F.extra)}, beside the unit's lessons</span>` : ""}<span class="prop">Learners' names are never sent</span></div></div><a class="btn" href="#library">Saved lessons</a></div>
  <div class="grid2" style="grid-template-columns:minmax(0,420px) minmax(0,1fr)"><div class="card card-b">
    ${F.seq ? "" : `<div class="seg bmode" role="group" aria-label="How to start"><button data-mode="criteria" aria-pressed="${F.mode !== "describe"}">From the criteria</button><button data-mode="describe" aria-pressed="${F.mode === "describe"}">Describe it</button></div>`}
    ${F.mode === "describe" ? `<label class="field">Describe the lesson in your own words<textarea class="in" rows="5" id="bDesc" maxlength="1200" placeholder="For example: a practical lesson where pairs shoutcast a 2 minute match clip, for a lively group of 16">${esc(F.desc)}</textarea><span class="small muted">Crafticulum AI matches it to the unit's criteria and builds the whole lesson around it.</span></label>` : ""}
    ${F.slot ? "" : `<label class="field">Group <span class="muted small">(its learner needs are built in)</span><select class="in" id="bGroup"><option value="">No particular group</option>${classes().map(c => `<option ${c.name === F.g ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select></label>`}
    <label class="field">Unit<select class="in" id="bUnit">${F.mode === "describe" && !F.extra ? `<option value="auto" ${F.auto ? "selected" : ""}>Best matching unit</option>` : ""}${subj.map(sl => `<optgroup label="${esc(sl)}">${us.filter(x => x.L.s + " · " + x.L.l === sl).map(x => `<option value="${x.id}" ${x.id === F.unit && !(F.auto && F.mode === "describe") ? "selected" : ""}>${esc(x.u.t)}</option>`).join("")}</optgroup>`).join("")}</select></label>
    ${F.mode === "describe" ? "" : `${asgHtml}<div class="field">Criteria this ${F.extra ? "resource" : "lesson"} works towards<div class="cchips">${crit || '<span class="muted small">Choose a unit first</span>'}</div></div>
    <label class="field">What do you want them to get out of it?<textarea class="in" rows="3" id="bAim" placeholder="For example: explain four tournament formats and pick the right one for an event">${esc(F.aim)}</textarea></label>`}
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><label class="field">How long<select class="in" id="bLen">${LENGTHS.map(x => `<option ${x === F.length ? "selected" : ""}>${x}</option>`).join("")}</select></label>${F.extra ? `<label class="field">Kind of resource<select class="in" id="bExtra">${EX_KINDS.map(k => `<option ${k[0] === F.extra ? "selected" : ""}>${k[0]}</option>`).join("")}</select></label>` : `<label class="field">Kind of lesson<select class="in" id="bKind">${KINDS.map(x => `<option ${x === F.kind ? "selected" : ""}>${x}</option>`).join("")}</select></label>`}</div>
    <label class="field">Anything else it should know<textarea class="in" rows="2" id="bNotes" placeholder="Optional: kit you have, what they did last time">${esc(F.notes)}</textarea></label>
    ${err ? `<p class="small" style="color:var(--red)">${esc(err)}</p>` : ""}
    <button class="btn pri big-btn" id="bGo" ${busy || (!cur && !(F.auto && F.mode === "describe")) ? "disabled" : ""}>${busy ? `<span class="spin"></span> Crafticulum AI is writing your lesson…` : "Build it with Crafticulum AI"}</button>
    <p class="small muted" style="margin:8px 0 0">${F.mode === "describe" ? "It picks the criteria that fit what you describe." : sel.length ? "It plans from the specification." : "No criteria picked, so Crafticulum AI chooses the right ones from the unit."} A group is optional. You can change anything after.</p></div>
    <div class="card card-b">${busy ? `<div class="empty"><span class="spin" style="width:28px;height:28px"></span><b style="margin-top:12px">Writing your lesson</b>A starter, objectives, timed plan, tasks, a quiz and a plenary. It usually takes under a minute.</div>`
      : `<h2 style="margin:0 0 6px;font-size:18px">What you'll get</h2><div class="getlist">${[["#FFC94D", "A 5 minute starter", "linked to today's criteria"], ["#2F6FDB", "Objectives", "all, most and some"], ["#0B8A4C", "A timed plan", "that adds up to the lesson"], ["#7E3FBF", "Tasks for learners", "with steps, checks and stretch"], ["#D4461E", "Slides and a quiz", "ready to teach from the board"], ["#0F7C86", "Independent study", "for after the lesson"]].map(([c, a, b]) => `<div><span style="background:${c}"></span><b>${a}</b> ${b}</div>`).join("")}</div>
        ${sel.length ? `<h3 style="font-size:15px;margin:16px 0 6px">Criteria</h3>${sel.map(c => `<p class="small" style="margin:0 0 6px"><b>${esc(c[0])}</b> ${esc(c[1])}</p>`).join("")}` : ""}`}</div></div>`;
}
function promptFor(cur){ const desc = F.mode === "describe" ? F.desc.trim() : "", picked = desc ? [] : cur.u.c.filter(c => F.codes.includes(c[0])), crit = picked.length ? picked : cur.u.c, s = F.seq, notes = [F.extra ? exSteer(F.extra) : "", F.notes].filter(Boolean).join(" ");
  return `You are an experienced UK further education teacher planning a lesson for a ${cur.L.l} ${cur.L.s} group (programme: ${cur.L.l}).

Unit: ${cur.u.t}${(() => { const a = assignmentsFor(cur.L, cur.u).filter(x => x.codes.some(c => F.codes.includes(c))); return a.length ? `\nAssignment this works towards: ${a.map(x => x.a + (x.t ? " (" + x.t + ")" : "")).join("; ")}. Prepare learners for it, but never write their evidence for them.` : ""; })()}
Learning aim: ${(!desc && F.aim) || "(not given)"}
${desc ? "Every criterion in the unit (use these codes and this wording exactly; do not invent other criteria):" : picked.length ? "Criteria being covered (use these codes and this wording exactly; do not invent other criteria):" : "The unit's criteria. The teacher hasn't picked any, so choose the 1 to 3 that best fit one lesson (earliest Pass criteria first unless the aim says otherwise). Use these codes and this wording exactly; do not invent other criteria:"}
${crit.map(c => c[0] + " " + c[1]).join("\n")}
Lesson length: ${F.length}
Lesson type: ${F.extra ? "Extra resource: " + F.extra.toLowerCase() : F.kind}
Extra context: ${notes || "none"}${needsBlock(F.g)}${epLine()}${desc ? `\n\nThe teacher described the lesson they want in their own words:\n"${desc.replace(/"/g, "'")}"\nBuild the lesson they describe. The criteria listed above are every criterion in the unit, so do not try to cover them all. Pick only the ones this lesson genuinely works towards (usually 1 to 4) and build around those. Put the codes you chose in "criteria".` : ""}
${s ? `\nThis is lesson ${s.n} of ${s.total} in the unit's sequence of learning.\nPlanned lesson: "${s.title}"${s.before.length ? `\nEarlier lessons in the sequence (already taught, do not repeat them): ${s.before.join("; ")}` : ""}${s.after ? `\nThe next lesson will be: ${s.after}` : ""}\nKeep to the planned focus. Use the planned title unless a clearer one fits.\n` : ""}
Write a practical, engaging lesson. Rules:
- UK spelling. Plain, student-friendly language. No em dashes.
- The starter must take exactly 5 minutes, need little or no prep, and link directly to today's criteria. Include the exact prompt to show students.
- Objectives: "all" maps to Pass, "most" to Merit, "some" to Distinction. Each one line, max 14 words, starting with a verb, ending with (P), (M) or (D).
- steps: 3 to 5 numbered task steps for the board, max 12 words each.
- doneBy: 2 to 4 short checklist items.
- plan: timed rows whose mins add up to the full lesson length, starting with the 5 minute starter and ending with a plenary. time is elapsed time like "0:05". criteria is a criteria code from the list above, or "All".
- Keep everything realistic for an FE classroom with PCs${/esports/i.test(cur.L.s) ? " and gaming kit" : ""}.

Reply with only this JSON:
{"title": string (short lesson title), "criteria": [criteria codes],
 "starter": {"title": string, "prompt": string, "instructions": [string], "answers": string},
 "objectives": {"all": string, "most": string, "some": string},
 "steps": [string], "doneBy": [string],
 "plan": [{"time": string, "mins": number, "activity": string, "criteria": string}],
 "studentPlan": [{"time": string, "what": string}],
 "howTo": [string],
 "tasks": [{"title": string, "mins": number, "criteria": string, "goal": string, "steps": [string], "check": [string], "tip": string, "stretch": string}] (2 to 4 tasks, written directly to students),
 "study": {"title": string, "mins": number, "goal": string, "steps": [string], "sources": [string], "bring": string, "stretch": string},
 "quiz": [{"q": string, "options": [string, string, string, string], "answer": number, "why": string}] (exactly 4 exit questions, never mention criteria codes),
 "stretch": string, "support": string,
 "plenary": {"title": string, "prompt": string, "instructions": [string]}}`; }

/* build one lesson of a unit's sequence without opening the form (Planning's "Build all") */
export async function buildRow(key, i, length){ const keep = F; try{ start({q: new URLSearchParams({seq: key, i: String(i)})}); if(length) F.length = length; const cur = units().find(x => x.id === F.unit); if(!cur) throw new Error("That unit isn't in your subjects."); return await make(cur); } finally { F = keep; } }
/* "Best matching unit": ask which unit the description fits. Only the unit titles and the description are sent. */
async function bestUnit(){ const us = units(); if(us.length < 2) return us[0] || null; const r = json(await ai(`A teacher described a lesson they want to teach:\n"${F.desc.trim().replace(/"/g, "'")}"\n\nWhich of these units does it fit best?\n${us.map((x, i) => `${i + 1}. ${x.L.s} ${x.L.l}: ${x.u.t}`).join("\n")}\n\nReply with only this JSON: {"unit": number}`, {tool: "lesson", mins: 5})); return us[(parseInt(r && r.unit, 10) || 1) - 1] || us[0]; }
async function draft(cur){ const r = json(await ai(promptFor(cur), {tool: "lesson", mins: 45})); if(!r || !r.starter || !r.objectives || !Array.isArray(r.plan)) throw new Error("Crafticulum AI's lesson came back incomplete. Try again.");
    if(F.mode === "describe") F.codes = [];
    if(!F.codes.length){ const valid = new Set(cur.u.c.map(c => c[0])); F.codes = (Array.isArray(r.criteria) ? r.criteria : []).map(String).filter(c => valid.has(c)); if(!F.codes.length) F.codes = [...new Set((r.plan || []).map(x => String(x.criteria || "")).filter(c => valid.has(c)))]; }
    const crit = cur.u.c.filter(c => F.codes.includes(c[0])), desc = F.mode === "describe" ? F.desc.trim() : "";
    return {
      meta: {course: cur.L.s, level: cur.L.l, unit: cur.u.t, aim: desc ? "" : F.aim, ...(desc ? {describe: desc} : {}), length: F.length, kind: F.extra ? "Extra resource: " + F.extra.toLowerCase() : F.kind, criteria: F.codes.slice(), critText: crit.map(c => c[0] + " " + c[1]).join("\n"), notes: F.notes, seq: F.seq && !F.extra ? {key: F.seq.key, i: F.seq.i, week: F.seq.week} : null, ...(F.extra && F.xkey ? {extra: {key: F.xkey, kind: F.extra}} : {}), status: "draft", author: {name: (S.me && S.me.name) || S.me.email, email: S.me.email}},
      title: r.title || (F.seq && F.seq.title) || "Lesson", starter: {instructions: [], ...r.starter}, objectives: r.objectives, steps: r.steps || [], doneBy: r.doneBy || [], plan: r.plan, studentPlan: r.studentPlan || [], howTo: r.howTo || [],
      tasks: Array.isArray(r.tasks) ? r.tasks : [], quiz: Array.isArray(r.quiz) ? r.quiz.filter(q => q && q.q && Array.isArray(q.options)) : [], study: r.study || null, stretch: r.stretch || "", support: r.support || "", plenary: {instructions: [], ...(r.plenary || {title: "Plenary", prompt: ""})}}; }
async function make(cur){ if(F.mode === "describe" && F.auto && !F.extra){ cur = await bestUnit(); if(!cur) throw new Error("Add a subject first, so there's a unit to build for."); F.unit = cur.id; }
    const L = {id: "l" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), ...(await draft(cur))};
    await saveLesson(L); if(F.extra && F.xkey){ try{ await place(F.xkey, L, F.extra); }catch{} } return L; }
/* Regenerate: the same unit, criteria and brief as a lesson already built, written fresh. Returns the new parts and saves nothing. */
export async function redraft(old, steer){ const keep = F; try{ const m = old.meta || {}, cur = units().find(x => x.L.s === m.course && x.L.l === m.level && x.u.t === m.unit); if(!cur) throw new Error("This lesson's unit isn't in your subjects any more, so it can't be regenerated.");
    const s = m.seq && seqs()[m.seq.key], si = s ? +m.seq.i : -1, row = s && s.rows[si], ex = m.extra && EX_KINDS.some(k => k[0] === m.extra.kind) ? m.extra : null;
    F = {slot: "", g: "", d: "", unit: cur.id, codes: (m.criteria || []).slice(), aim: m.aim || "", title: old.title, length: LENGTHS.includes(m.length) ? m.length : "1.5 hours", kind: KINDS.includes(m.kind) ? m.kind : KINDS[0], notes: [m.notes, steer ? "The teacher asked for this in the new version: " + steer : ""].filter(Boolean).join(" "), mode: m.describe ? "describe" : "criteria", desc: m.describe || "", auto: false, extra: ex ? ex.kind : "", xkey: ex ? ex.key : "",
      seq: row ? {key: s.key, i: si, week: si + 1, title: row.title, n: si + 1, total: s.rows.length, before: s.rows.slice(0, si).map(x => x.title), after: s.rows[si + 1] ? s.rows[si + 1].title : ""} : null};
    const keepCodes = F.codes.slice(), nw = await draft(cur); if(!m.describe && keepCodes.length){ nw.meta.criteria = keepCodes; } nw.meta.notes = m.notes || ""; return nw; } finally { F = keep; } }
async function build(){ const cur = units().find(x => x.id === F.unit), auto = F.mode === "describe" && F.auto && !F.extra; if((!cur && !auto) || busy) return; if(F.mode === "describe" && F.desc.trim().length < 12){ err = "Say a bit more about the lesson you want, then build it."; return paint(); } const xkey = F.extra && F.xkey; busy = true; err = ""; paint();
  try{ const L = await make(cur);
    if(F.slot){ const m = myBits(); m.slots[F.slot] = L.id; await saveBits(m); }
    busy = false; F = null; toast(xkey ? "Extra resource built. It's on the unit's Planning page too." : "Lesson built. Have a look and change anything you like."); try{ sessionStorage.setItem("cc_thumb_ask", L.id); }catch{} go("lesson", L.id);
  }catch(e){ busy = false; err = e.message || String(e); paint(); } }
const paint = () => { if(location.hash.startsWith("#build")){ $("#main").classList.remove("pg-in"); } if(location.hash.startsWith("#build")) $("#main").innerHTML = render({q: new URLSearchParams(location.hash.split("?")[1] || "")}); };

export function after(){ const main = $("#main");
  main.onclick = e => { const b = e.target.closest("button"); if(!b) return; if(b.dataset.asg !== undefined){ const a = (window.__ccAsg || [])[+b.dataset.asg]; if(a){ const on = a.codes.every(c => F.codes.includes(c)); F.codes = on ? F.codes.filter(c => !a.codes.includes(c)) : [...new Set([...F.codes, ...a.codes])]; } return paint(); }
    if(b.dataset.mode){ F.mode = b.dataset.mode; F.auto = F.mode === "describe" && !F.extra && !F.slot && !F.g; err = ""; paint(); const t = $(F.mode === "describe" ? "#bDesc" : "#bAim"); if(t) t.focus(); return; }
    if(b.dataset.c){ const c = b.dataset.c; F.codes = F.codes.includes(c) ? F.codes.filter(x => x !== c) : [...F.codes, c]; return paint(); } if(b.id === "bGo") build(); };
  main.onchange = e => { const x = e.target; if(x.id === "bUnit"){ if(x.value === "auto"){ F.auto = true; return paint(); } F.auto = false; F.unit = x.value; F.codes = []; return paint(); } if(x.id === "bExtra") F.extra = x.value; if(x.id === "bLen") F.length = x.value; if(x.id === "bGroup"){ F.g = x.value; const k = groupSubj(F.g), u = k && units().find(y => y.L.s + "|" + y.L.l === k); if(u && !units().find(y => y.id === F.unit && y.L.s + "|" + y.L.l === k)){ F.unit = u.id; F.codes = []; return paint(); } } if(x.id === "bKind") F.kind = x.value; };
  main.oninput = e => { const x = e.target; if(x.id === "bDesc") F.desc = x.value; if(x.id === "bAim") F.aim = x.value; if(x.id === "bNotes") F.notes = x.value; };
}
