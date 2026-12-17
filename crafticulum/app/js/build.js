/* Build a lesson with Crafticulum AI. The lesson is the same shape the classic app makes, so it opens, teaches and downloads there too. */
import {S, $, esc, icon, ai, json, saveLesson, myBits, saveBits, seqs, toast, live, on, groupOf, nice, needsBlock, classes, groupSubj, loadEp, epLine, today, addDays, monday, mins, nowMins, dow, DAYS, colourOf} from "./core.js?v=322";
import {subjects, assignmentsFor} from "./subjects.js?v=322";
import {go} from "./main.js?v=322";
import {EX_KINDS, exSteer, place} from "./extras.js?v=322";
import {slotsOf} from "./week.js?v=322";

const LENGTHS = ["1 hour", "1.5 hours", "2 hours", "2.5 hours", "3 hours"], KINDS = ["Teaching new content", "Practical", "Assignment workshop", "Revision / catch-up"];
/* 3.21: the length is a slider, and three more sliders say how the lesson should feel. Each one that's moved off the middle adds a line to what the AI is told */
const lenLabel = m => ({60: "1 hour", 90: "1.5 hours", 120: "2 hours", 150: "2.5 hours", 180: "3 hours"})[m] || (m < 60 ? m + " minutes" : `${Math.floor(m / 60)} hour${m >= 120 ? "s" : ""} ${m % 60} minutes`);
const minsOf = t => { const h = /(\d+(?:\.\d+)?)\s*hour/.exec(String(t || "")), m = /(\d+)\s*minute/.exec(String(t || "")); return Math.max(30, Math.min(180, Math.round(((h ? +h[1] * 60 : 0) + (m ? +m[1] : 0) || 90) / 15) * 15)); };
const KIND_TIP = {"Teaching new content": "Explain, model, then practise", "Practical": "Hands-on from early in the lesson", "Assignment workshop": "Time on the assignment, with support", "Revision / catch-up": "Recap, retrieval and gaps"};
const FEEL = [["talk", "Teacher-led", "Hands-on", ["Make it mostly teacher-led: explain and model more, with short checks for understanding.", "Lean towards teacher-led explanation and modelling.", "", "Lean towards hands-on activity.", "Make it mostly hands-on: keep teacher talk short and get them doing early."]],
  ["chal", "More support", "More stretch", ["Give lots of support: small steps, scaffolds and worked examples.", "Lean towards more support and scaffolding.", "", "Lean towards more challenge.", "Stretch them: harder questions, less scaffolding and more independence."]],
  ["grp", "On their own", "In groups", ["Have them work mostly on their own.", "Lean towards individual work.", "", "Lean towards pair and group work.", "Have them work mostly in pairs or groups."]]];
const feel0 = () => { let f = {}; try{ f = JSON.parse(localStorage.getItem("cc_build_feel") || "{}") || {}; }catch{} const o = {}; FEEL.forEach(([k]) => { o[k] = [1, 2, 3, 4, 5].includes(+f[k]) ? +f[k] : 3; }); return o; };
const feelSave = () => { try{ localStorage.setItem("cc_build_feel", JSON.stringify(F.feel)); }catch{} };
const feelMoved = f => FEEL.some(([k]) => (f || {})[k] && f[k] !== 3);
/* roughly how the time is split, for the picture and (when the first slider is moved) for the AI */
function split(m, talk){ const starter = 5, plen = m >= 120 ? 10 : 5, quiz = m >= 90 ? 10 : 5, rest = m - starter - plen - quiz, teach = Math.max(5, Math.round(rest * [.6, .5, .4, .32, .25][talk - 1] / 5) * 5); return [["Starter", starter, "#FFC94D"], ["Teaching", teach, "#2F6FDB"], ["Tasks", rest - teach, "#7E3FBF"], ["Quiz", quiz, "#D4461E"], ["Plenary", plen, "#0F7C86"]]; }
const feelText = () => { const f = F.feel || {}, out = FEEL.map(([k, , , t]) => t[(f[k] || 3) - 1]).filter(Boolean); if(f.talk && f.talk !== 3){ const sp = split(F.mins || minsOf(F.length), f.talk); out.push(`Aim for roughly ${sp[1][1]} minutes of teacher input and ${sp[2][1]} minutes of learner activity.`); } return out.join(" "); };
/* the lessons coming up that have nothing planned: the quickest way to say who a lesson is for */
function gaps(){ const t = today(), out = []; try{ [monday(t), addDays(monday(t), 7)].forEach(w => slotsOf(w).forEach(x => { if(!x.L && (x.d > t || (x.d === t && mins(x.s.end) > nowMins()))) out.push(x); })); }catch{} return out.sort((a, b) => a.d.localeCompare(b.d) || a.s.start.localeCompare(b.s.start)).slice(0, 6); }
const slotMins = key => { try{ const [id, d] = String(key).split("|"), T = live(), s = T && on(T, d).find(x => x.id === id); if(s) return Math.max(30, Math.min(180, Math.round((mins(s.end) - mins(s.start)) / 15) * 15)); }catch{} return 0; };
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
  F.mins = (F.slot && slotMins(F.slot)) || minsOf(F.length); F.length = lenLabel(F.mins); F.feel = feel0();
  if(F.mode === "describe") F.aim = ""; }

export function render(r){ loadEp(); const sig = location.hash; if(!F || F._sig !== sig){ start(r); F._sig = sig; err = ""; }
  const us = units(), cur = us.find(x => x.id === F.unit), subj = [...new Set(us.map(x => x.L.s + " · " + x.L.l))];
  const asg = cur ? assignmentsFor(cur.L, cur.u) : []; window.__ccAsg = asg; const asgOf = c => asg.filter(a => a.codes.includes(c)).map(a => String(a.a).replace(/^Assignment\s*/i, "A"));
  const crit = cur ? cur.u.c.map(([c, d]) => { const t = asgOf(c); return `<button class="cchip" data-c="${esc(c)}" aria-pressed="${F.codes.includes(c)}" title="${esc(d)}${t.length ? " · " + esc(t.join(", ")) : ""}">${esc(c)}${t.length ? `<small class="casg">${esc(t.join(" "))}</small>` : ""}</button>`; }).join("") : "";
  const asgHtml = asg.length ? `<div class="field">Assignments for this unit<div class="asgs">${asg.map((a, i) => { const on = a.codes.every(c => F.codes.includes(c)); return `<button class="asgb" data-asg="${i}" aria-pressed="${on}"><b>${esc(a.a)}</b>${a.t ? `<span>${esc(a.t)}</span>` : ""}<small>${esc(a.codes.join(", "))}${a.multi ? " · shared with another unit" : ""}</small></button>`; }).join("")}</div><span class="small muted">Pick an assignment to choose all of its criteria, or pick criteria one by one below.</span></div>` : "";
  const sel = cur ? cur.u.c.filter(c => F.codes.includes(c[0])) : [];
  const gp = F.slot ? [] : gaps(), step = (n, h, sub, body) => `<section class="bstep"><div class="bstep-h"><i>${n}</i><div><b>${h}</b>${sub ? `<span>${sub}</span>` : ""}</div></div>${body}</section>`;
  const who = F.slot ? `<div class="bfor"><i style="background:${colourOf(F.g)}"></i><div><b>${esc(F.g)}</b><span>${F.d ? esc(DAYS[dow(F.d)] + " " + nice(F.d, {day: "numeric", month: "long"})) + " · " : ""}it goes straight onto your week</span></div><button type="button" class="btn sm" data-bslot="">Change</button></div>`
    : `${gp.length ? `<div class="field">Coming up with nothing planned<div class="bslots">${gp.map(x => `<button type="button" class="bslot" data-bslot="${esc(x.key)}" data-g="${esc(x.g)}" data-d="${x.d}" style="--g:${colourOf(x.g)}"><b>${esc(x.g)}</b><small>${esc(x.d === today() ? "Today" : DAYS[dow(x.d)].slice(0, 3) + " " + nice(x.d, {day: "numeric", month: "short"}))} · ${esc(x.s.start)}</small></button>`).join("")}</div></div>` : ""}
      <div class="field">${gp.length ? "Or just a group" : "Group"} <span class="muted small">(its learner needs are built in)</span><div class="bchips"><button type="button" class="bchip" data-bg="" aria-pressed="${!F.g}">No particular group</button>${classes().map(c => `<button type="button" class="bchip" data-bg="${esc(c.name)}" aria-pressed="${c.name === F.g}" style="--g:${colourOf(c.name)}"><i></i>${esc(c.name)}</button>`).join("")}</div></div>`;
  const what = `${F.seq ? "" : `<div class="seg bmode" role="group" aria-label="How to start"><button data-mode="criteria" aria-pressed="${F.mode !== "describe"}">From the criteria</button><button data-mode="describe" aria-pressed="${F.mode === "describe"}">Describe it</button></div>`}
    ${F.mode === "describe" ? `<label class="field">Describe the lesson in your own words<textarea class="in" rows="5" id="bDesc" maxlength="1200" placeholder="For example: a practical lesson where pairs shoutcast a 2 minute match clip, for a lively group of 16">${esc(F.desc)}</textarea><span class="small muted">Crafticulum AI matches it to the unit's criteria and builds the whole lesson around it.</span></label>` : ""}
    <label class="field">Unit<select class="in" id="bUnit">${F.mode === "describe" && !F.extra ? `<option value="auto" ${F.auto ? "selected" : ""}>Best matching unit</option>` : ""}${subj.map(sl => `<optgroup label="${esc(sl)}">${us.filter(x => x.L.s + " · " + x.L.l === sl).map(x => `<option value="${x.id}" ${x.id === F.unit && !(F.auto && F.mode === "describe") ? "selected" : ""}>${esc(x.u.t)}</option>`).join("")}</optgroup>`).join("")}</select></label>
    ${F.mode === "describe" ? "" : `${asgHtml}<div class="field">Criteria this ${F.extra ? "resource" : "lesson"} works towards<div class="cchips">${crit || '<span class="muted small">Choose a unit first</span>'}</div></div>
    <label class="field">What do you want them to get out of it?<textarea class="in" rows="3" id="bAim" placeholder="For example: explain four tournament formats and pick the right one for an event">${esc(F.aim)}</textarea></label>`}`;
  const how = `<div class="field">How long <output id="bLenO" class="bout">${esc(F.length)}</output>
      <input type="range" class="brange" id="bMins" min="30" max="180" step="15" value="${F.mins}" aria-label="How long the lesson is" aria-valuetext="${esc(F.length)}">
      <div class="bticks">${[60, 90, 120, 180].map(m => `<button type="button" data-bm="${m}" aria-pressed="${F.mins === m}">${lenLabel(m).replace(" hours", "h").replace(" hour", "h")}</button>`).join("")}</div></div>
    ${F.extra ? `<label class="field">Kind of resource<select class="in" id="bExtra">${EX_KINDS.map(k => `<option ${k[0] === F.extra ? "selected" : ""}>${k[0]}</option>`).join("")}</select></label>`
      : `<div class="field">Kind of lesson<div class="bkinds">${KINDS.map(k => `<button type="button" class="bkind" data-bkind="${esc(k)}" aria-pressed="${k === F.kind}"><b>${esc(k)}</b><small>${KIND_TIP[k]}</small></button>`).join("")}</div></div>`}
    <div class="field">How it should feel <span class="muted small">(leave them in the middle for a balanced lesson)</span>
      ${FEEL.map(([k, a, b]) => `<div class="bfeel"><span>${a}</span><input type="range" class="brange" data-feel="${k}" min="1" max="5" step="1" value="${F.feel[k]}" aria-label="${a} to ${b.toLowerCase()}"><span>${b}</span></div>`).join("")}</div>
    <label class="field">Anything else it should know<textarea class="in" rows="2" id="bNotes" placeholder="Optional: kit you have, what they did last time">${esc(F.notes)}</textarea></label>`;
  return `<div class="cover teal"><div class="pgicon" style="background:#2FA39A">${icon("lessons", 28, "#fff")}</div></div>
  <div class="ph"><div><h1>${F.extra ? "Build an extra resource" : "Build a lesson"}</h1><div class="props">${F.seq ? `<span class="prop"><i style="background:#2FA39A"></i>Lesson ${F.seq.n} of ${F.seq.total} in the unit plan</span>` : ""}${F.extra ? `<span class="prop"><i style="background:#7E3FBF"></i>${esc(F.extra)}, beside the unit's lessons</span>` : ""}<span class="prop">Three quick steps</span><span class="prop">Learners' names are never sent</span></div></div><a class="btn" href="#library">Saved lessons</a></div>
  <div class="bgrid"><div class="bsteps">
    ${step(1, "Who's it for?", "", who)}${step(2, "What's it about?", "", what)}${step(3, "How should it run?", "", how)}
    ${err ? `<p class="small" role="alert" style="color:var(--red)">${esc(err)}</p>` : ""}
    <div class="bgo"><button class="btn pri big-btn" id="bGo" ${busy || (!cur && !(F.auto && F.mode === "describe")) ? "disabled" : ""}>${busy ? `<span class="spin"></span> Crafticulum AI is writing your lesson…` : "Build it with Crafticulum AI"}</button>
    <p class="small muted" style="margin:8px 0 0">${F.mode === "describe" ? "It picks the criteria that fit what you describe." : sel.length ? "It plans from the specification." : "No criteria picked, so Crafticulum AI chooses the right ones from the unit."} You can change anything after.</p></div></div>
    <aside class="bside"><div class="card card-b" id="bPrev">${busy ? `<div class="bwait"><span class="spin" style="width:28px;height:28px"></span><b>Writing your lesson</b><p>It usually takes under a minute.</p><ol class="bwait-l">${["A 5 minute starter", "Objectives for all, most and some", "The timed plan", "Tasks, steps and checks", "Slides and a quiz", "A plenary and independent study"].map((t, i) => `<li style="animation-delay:${i * 2.2}s">${t}</li>`).join("")}</ol></div>` : prevHtml(cur, sel)}</div></aside></div>`;
}
function prevHtml(cur, sel){ const sp = split(F.mins, F.feel.talk), feels = FEEL.map(([k, a, b]) => F.feel[k] < 3 ? a : F.feel[k] > 3 ? b : "").filter(Boolean);
  return `<h2 style="margin:0 0 2px;font-size:18px">Your lesson</h2><p class="small muted" style="margin:0 0 10px">${esc([F.g || "Any group", F.length, F.extra || F.kind].join(" · "))}</p>
    <div class="bbar" role="img" aria-label="Roughly how the time is split: ${sp.map(x => x[0] + " " + x[1] + " minutes").join(", ")}">${sp.map(([n, m, c]) => `<i style="flex:${m};background:${c}" title="${n}: ${m} min"></i>`).join("")}</div>
    <div class="bkey">${sp.map(([n, m, c]) => `<span><i style="background:${c}"></i>${n} <b>${m}</b></span>`).join("")}</div>
    <p class="small muted" style="margin:6px 0 12px">Roughly how the ${F.mins} minutes are split. Crafticulum AI sets the exact timings.</p>
    ${feels.length ? `<div class="bfeels">${feels.map(f => `<span>${f}</span>`).join("")}</div>` : ""}
    ${cur && !(F.auto && F.mode === "describe") ? `<p class="small" style="margin:0 0 8px"><b>${esc(cur.u.t)}</b><br><span class="muted">${esc(cur.L.s + " · " + cur.L.l)}</span></p>` : ""}
    ${sel.length ? sel.map(c => `<p class="small" style="margin:0 0 6px"><b>${esc(c[0])}</b> ${esc(c[1])}</p>`).join("") : ""}
    <h3 style="font-size:14px;margin:14px 0 6px">What you'll get</h3><div class="getlist" style="grid-template-columns:1fr">${[["#FFC94D", "A 5 minute starter"], ["#2F6FDB", "Objectives for all, most and some"], ["#0B8A4C", "A timed plan that adds up"], ["#7E3FBF", "Tasks with steps, checks and stretch"], ["#D4461E", "Slides and a quiz for the board"], ["#0F7C86", "Independent study"]].map(([c, a]) => `<div><span style="background:${c}"></span>${a}</div>`).join("")}</div>`; }
function promptFor(cur){ const desc = F.mode === "describe" ? F.desc.trim() : "", picked = desc ? [] : cur.u.c.filter(c => F.codes.includes(c[0])), crit = picked.length ? picked : cur.u.c, s = F.seq, notes = [F.extra ? exSteer(F.extra) : "", feelText(), F.notes].filter(Boolean).join(" ");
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
export async function buildRow(key, i, length){ const keep = F; try{ start({q: new URLSearchParams({seq: key, i: String(i)})}); if(length){ F.length = length; F.mins = minsOf(length); } F.feel = {talk: 3, chal: 3, grp: 3}; const cur = units().find(x => x.id === F.unit); if(!cur) throw new Error("That unit isn't in your subjects."); return await make(cur); } finally { F = keep; } }
/* "Best matching unit": ask which unit the description fits. Only the unit titles and the description are sent. */
async function bestUnit(){ const us = units(); if(us.length < 2) return us[0] || null; const r = json(await ai(`A teacher described a lesson they want to teach:\n"${F.desc.trim().replace(/"/g, "'")}"\n\nWhich of these units does it fit best?\n${us.map((x, i) => `${i + 1}. ${x.L.s} ${x.L.l}: ${x.u.t}`).join("\n")}\n\nReply with only this JSON: {"unit": number}`, {tool: "lesson", mins: 5})); return us[(parseInt(r && r.unit, 10) || 1) - 1] || us[0]; }
async function draft(cur){ const r = json(await ai(promptFor(cur), {tool: "lesson", mins: 45})); if(!r || !r.starter || !r.objectives || !Array.isArray(r.plan)) throw new Error("Crafticulum AI's lesson came back incomplete. Try again.");
    if(F.mode === "describe") F.codes = [];
    if(!F.codes.length){ const valid = new Set(cur.u.c.map(c => c[0])); F.codes = (Array.isArray(r.criteria) ? r.criteria : []).map(String).filter(c => valid.has(c)); if(!F.codes.length) F.codes = [...new Set((r.plan || []).map(x => String(x.criteria || "")).filter(c => valid.has(c)))]; }
    const crit = cur.u.c.filter(c => F.codes.includes(c[0])), desc = F.mode === "describe" ? F.desc.trim() : "";
    return {
      meta: {course: cur.L.s, level: cur.L.l, unit: cur.u.t, aim: desc ? "" : F.aim, ...(desc ? {describe: desc} : {}), length: F.length, kind: F.extra ? "Extra resource: " + F.extra.toLowerCase() : F.kind, criteria: F.codes.slice(), critText: crit.map(c => c[0] + " " + c[1]).join("\n"), notes: F.notes, ...(feelMoved(F.feel) ? {feel: {...F.feel}} : {}), seq: F.seq && !F.extra ? {key: F.seq.key, i: F.seq.i, week: F.seq.week} : null, ...(F.extra && F.xkey ? {extra: {key: F.xkey, kind: F.extra}} : {}), status: "draft", author: {name: (S.me && S.me.name) || S.me.email, email: S.me.email}},
      title: r.title || (F.seq && F.seq.title) || "Lesson", starter: {instructions: [], ...r.starter}, objectives: r.objectives, steps: r.steps || [], doneBy: r.doneBy || [], plan: r.plan, studentPlan: r.studentPlan || [], howTo: r.howTo || [],
      tasks: Array.isArray(r.tasks) ? r.tasks : [], quiz: Array.isArray(r.quiz) ? r.quiz.filter(q => q && q.q && Array.isArray(q.options)) : [], study: r.study || null, stretch: r.stretch || "", support: r.support || "", plenary: {instructions: [], ...(r.plenary || {title: "Plenary", prompt: ""})}}; }
async function make(cur){ if(F.mode === "describe" && F.auto && !F.extra){ cur = await bestUnit(); if(!cur) throw new Error("Add a subject first, so there's a unit to build for."); F.unit = cur.id; }
    const L = {id: "l" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), ...(await draft(cur))};
    await saveLesson(L); if(F.extra && F.xkey){ try{ await place(F.xkey, L, F.extra); }catch{} } return L; }
/* Regenerate: the same unit, criteria and brief as a lesson already built, written fresh. Returns the new parts and saves nothing. */
export async function redraft(old, steer){ const keep = F; try{ const m = old.meta || {}, cur = units().find(x => x.L.s === m.course && x.L.l === m.level && x.u.t === m.unit); if(!cur) throw new Error("This lesson's unit isn't in your subjects any more, so it can't be regenerated.");
    const s = m.seq && seqs()[m.seq.key], si = s ? +m.seq.i : -1, row = s && s.rows[si], ex = m.extra && EX_KINDS.some(k => k[0] === m.extra.kind) ? m.extra : null;
    F = {slot: "", g: "", d: "", unit: cur.id, codes: (m.criteria || []).slice(), aim: m.aim || "", title: old.title, length: m.length || "1.5 hours", mins: minsOf(m.length), feel: {talk: 3, chal: 3, grp: 3, ...(m.feel || {})}, kind: KINDS.includes(m.kind) ? m.kind : KINDS[0], notes: [m.notes, steer ? "The teacher asked for this in the new version: " + steer : ""].filter(Boolean).join(" "), mode: m.describe ? "describe" : "criteria", desc: m.describe || "", auto: false, extra: ex ? ex.kind : "", xkey: ex ? ex.key : "",
      seq: row ? {key: s.key, i: si, week: si + 1, title: row.title, n: si + 1, total: s.rows.length, before: s.rows.slice(0, si).map(x => x.title), after: s.rows[si + 1] ? s.rows[si + 1].title : ""} : null};
    const keepCodes = F.codes.slice(), nw = await draft(cur); if(!m.describe && keepCodes.length){ nw.meta.criteria = keepCodes; } nw.meta.notes = m.notes || ""; return nw; } finally { F = keep; } }
async function build(){ const cur = units().find(x => x.id === F.unit), auto = F.mode === "describe" && F.auto && !F.extra; if((!cur && !auto) || busy) return; if(F.mode === "describe" && F.desc.trim().length < 12){ err = "Say a bit more about the lesson you want, then build it."; return paint(); } const xkey = F.extra && F.xkey; busy = true; err = ""; paint();
  try{ const L = await make(cur);
    if(F.slot){ const m = myBits(); m.slots[F.slot] = L.id; await saveBits(m); }
    busy = false; F = null; toast(xkey ? "Extra resource built. It's on the unit's Planning page too." : "Lesson built. Have a look and change anything you like."); try{ sessionStorage.setItem("cc_thumb_ask", L.id); }catch{} go("lesson", L.id);
  }catch(e){ busy = false; err = e.message || String(e); paint(); } }
const groupUnit = () => { const k = groupSubj(F.g), u = k && units().find(y => y.L.s + "|" + y.L.l === k); if(u && !units().find(y => y.id === F.unit && y.L.s + "|" + y.L.l === k)){ F.unit = u.id; F.codes = []; } };
const prev = () => { const p = $("#bPrev"); if(!p || busy) return; const cur = units().find(x => x.id === F.unit); p.innerHTML = prevHtml(cur, cur ? cur.u.c.filter(c => F.codes.includes(c[0])) : []); };
const paint = () => { if(location.hash.startsWith("#build")){ $("#main").classList.remove("pg-in"); } if(location.hash.startsWith("#build")) $("#main").innerHTML = render({q: new URLSearchParams(location.hash.split("?")[1] || "")}); };

export function after(){ const main = $("#main");
  main.onclick = e => { const b = e.target.closest("button"); if(!b) return; if(b.dataset.asg !== undefined){ const a = (window.__ccAsg || [])[+b.dataset.asg]; if(a){ const on = a.codes.every(c => F.codes.includes(c)); F.codes = on ? F.codes.filter(c => !a.codes.includes(c)) : [...new Set([...F.codes, ...a.codes])]; } return paint(); }
    if(b.dataset.mode){ F.mode = b.dataset.mode; F.auto = F.mode === "describe" && !F.extra && !F.slot && !F.g; err = ""; paint(); const t = $(F.mode === "describe" ? "#bDesc" : "#bAim"); if(t) t.focus(); return; }
    if(b.dataset.bslot != null){ if(!b.dataset.bslot){ F.slot = ""; F.d = ""; return paint(); } F.slot = b.dataset.bslot; F.g = b.dataset.g || ""; F.d = b.dataset.d || ""; F.auto = false; const sm = slotMins(F.slot); if(sm){ F.mins = sm; F.length = lenLabel(sm); } groupUnit(); return paint(); }
    if(b.dataset.bg != null){ F.g = b.dataset.bg; groupUnit(); return paint(); }
    if(b.dataset.bm){ F.mins = +b.dataset.bm; F.length = lenLabel(F.mins); return paint(); }
    if(b.dataset.bkind){ F.kind = b.dataset.bkind; return paint(); }
    if(b.dataset.c){ const c = b.dataset.c; F.codes = F.codes.includes(c) ? F.codes.filter(x => x !== c) : [...F.codes, c]; return paint(); } if(b.id === "bGo") build(); };
  main.onchange = e => { const x = e.target; if(x.id === "bUnit"){ if(x.value === "auto"){ F.auto = true; return paint(); } F.auto = false; F.unit = x.value; F.codes = []; return paint(); } if(x.id === "bExtra") F.extra = x.value; if(x.id === "bLen") F.length = x.value; if(x.id === "bGroup"){ F.g = x.value; const k = groupSubj(F.g), u = k && units().find(y => y.L.s + "|" + y.L.l === k); if(u && !units().find(y => y.id === F.unit && y.L.s + "|" + y.L.l === k)){ F.unit = u.id; F.codes = []; return paint(); } } if(x.id === "bKind") F.kind = x.value; };
  main.oninput = e => { const x = e.target; if(x.id === "bMins"){ F.mins = +x.value; F.length = lenLabel(F.mins); x.setAttribute("aria-valuetext", F.length); const o = $("#bLenO"); if(o) o.textContent = F.length; main.querySelectorAll("[data-bm]").forEach(t => t.setAttribute("aria-pressed", String(+t.dataset.bm === F.mins))); return prev(); }
    if(x.dataset.feel){ F.feel[x.dataset.feel] = +x.value; feelSave(); return prev(); } if(x.id === "bDesc") F.desc = x.value; if(x.id === "bAim") F.aim = x.value; if(x.id === "bNotes") F.notes = x.value; };
}
