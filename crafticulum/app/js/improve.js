/* Improve a lesson with Crafticulum AI, as the classic lesson page did: a new starter, a wildcard or recap starter, new teaching
   content, a new plan and tasks, a new exit quiz, a new study task, and support versions of every task. The prompts are the
   classic ones. Every change keeps the version before it, so Undo and Earlier versions can bring it back. */
import {S, esc, icon, ai, json, saveLesson, lessons, toast, epLine} from "./core.js?v=247";
import {subjects} from "./subjects.js?v=247";

const KIND = {
  starter: ["New starter", "A different 5 minute activity", ["starter"]],
  wildcard: ["Wildcard starter", "A new starter with a random creative twist", ["starter"]],
  recap: ["Recap last lesson", "Retrieval practice from your last lesson on this unit", ["starter"]],
  teach: ["New teaching content", "Rewrite the content for the same objectives", ["teach"]],
  plan: ["New plan and tasks", "Fresh activities for the same objectives", ["steps", "doneBy", "plan", "studentPlan", "howTo", "tasks", "stretch", "support", "plenary"]],
  quiz: ["New exit quiz", "Four different questions", ["quiz"]],
  study: ["New study task", "A different task for after the lesson", ["study"]],
  sup: ["Support versions", "Simpler steps, sentence starters and a word bank for every task", ["tasks"]]};
const TWISTS = ["run it like a game show with points", "frame it as patch notes for a game", "make it a boss battle the class beats together", "use a draft pick format like a pro tournament", "set it as a speedrun against the clock", "frame it as a Twitch chat poll", "make it a would you rather showdown", "present it as a detective case to crack", "turn it into a tier list", "write it as a pro team scouting report", "use a hot take debate format", "frame it as a breaking news report", "make it an escape room style puzzle", "run it as a quick-fire buzzer round", "use two truths and a lie", "frame it as a caster's play-by-play"];
const str = x => String(x ?? "").trim();
const arr = a => Array.isArray(a) ? a.map(str).filter(Boolean) : [];
const noCodes = s => str(s).replace(/[(\[]\s*(?:(?:criteri(?:on|a)\s*)?\d?[A-E]{1,2}\.(?:[PMD]\d{1,2}|\d{1,2})[\s,/&]*(?:and\s*)?)+[)\]]/gi, "").replace(/\b(?:criteri(?:on|a)\s*)?\d?[A-E]{1,2}\.(?:[PMD]\d{1,2}|\d{1,2})\b\s*[:\-–]?\s*/gi, "").replace(/\s{2,}/g, " ").replace(/\s+([?.,!])/g, "$1").trim();
const tasksOf = d => Array.isArray(d.tasks) ? d.tasks.filter(t => t && t.title) : [];
const teachOf = d => Array.isArray(d.teach) ? d.teach.filter(t => t && (t.title || t.explain)) : [];

export function context(d){ const m = d.meta || {}, o = d.objectives || {}; let crit = m.critText || "";
  if(!crit) for(const L of subjects()) for(const u of (L.u || [])) if(u.t === m.unit){ const rows = u.c.filter(([c]) => (m.criteria || []).includes(c)); if(rows.length) crit = rows.map(([c, x]) => c + " " + x).join("\n"); }
  const ep = epLine();
  return `You are an experienced UK further education teacher${ep ? " (" + ep + ")" : ""}. Lesson for a ${m.level || ""} ${m.course || ""} group.
Unit: ${m.unit || ""}
Learning aim: ${m.aim || "(not given)"}
Criteria (use these codes exactly):
${crit || (m.criteria || []).join(", ")}
Lesson length: ${m.length || ""}
Lesson type: ${m.kind || "Teaching new content"}
Extra context: ${m.notes || "none"}
Lesson title: ${d.title}
Objectives: All: ${o.all || ""} | Most: ${o.most || ""} | Some: ${o.some || ""}

Rules: UK spelling. Plain, student-friendly language. No em dashes. Realistic for an FE classroom with PCs${m.course === "Esports" ? " and gaming kit" : ""}. Learners' names are never used.`; }
const STARTER_JSON = `Reply with only this JSON:
{"title": string, "prompt": string (the exact prompt to show students), "instructions": [string] (2 to 4 short instructions), "answers": string (teacher notes / expected answers)}`;
function prevLesson(d){ const m = d.meta || {}; for(const it of lessons()){ if(it.id === d.id || it.unit !== m.unit || it.level !== m.level) continue; const L = it.get(); if(L && L.title) return L; } return null; }
function prompt(kind, d, steer){ const c = context(d), sv = steer ? "Teacher's steer: " + steer : "";
  if(kind === "starter" || kind === "wildcard") return `${c}

The current starter is "${(d.starter || {}).title || ""}": ${(d.starter || {}).prompt || ""}
Write ONE different 5 minute starter. Use a different activity type (for example quiz, odd one out, image or clip prompt, quick debate, ranking, true or false, would you rather, spot the mistake), linked directly to today's criteria, needing little or no prep.
${sv}

${STARTER_JSON}`;
  if(kind === "recap"){ const p = prevLesson(d); if(!p) throw new Error("There's no earlier lesson on this unit and level to recap yet."); const po = p.objectives || {};
    return `${c}

LAST LESSON with this group on this unit: "${p.title}"
Its objectives: All: ${po.all || ""} | Most: ${po.most || ""} | Some: ${po.some || ""}
Its tasks: ${tasksOf(p).map(t => t.title + (t.goal ? " (" + t.goal + ")" : "")).join("; ") || "none listed"}
${(p.quiz || []).length ? "Its exit quiz:\n" + p.quiz.map(q => `- ${q.q} (answer: ${q.options[q.answer]})`).join("\n") : ""}

Write ONE 5 minute recap starter: retrieval practice where students recall last lesson's key learning from memory (no notes), then bridging to today's objectives. Little or no prep. Quick to mark verbally.
${sv}

${STARTER_JSON}`; }
  if(kind === "quiz"){ const old = (d.quiz || []).map(q => q.q).join(" | ");
    return `${c}

Write a 4 question multiple choice exit quiz that checks today's objectives.${old ? " Use different questions from these: " + old : ""}
${sv}
Each question has exactly 4 options, one clearly correct, options max 8 words, written for students. Never mention criteria codes (like A.P1 or B.D2) or grades anywhere in the quiz.

Reply with only this JSON:
{"quiz": [{"q": string, "options": [string, string, string, string], "answer": number (index 0 to 3), "why": string (one short line)}]}`; }
  if(kind === "study") return `${c}

Today's tasks: ${tasksOf(d).map(t => t.title).join("; ") || "not listed"}

Write ONE independent study task for students to do after this lesson and before the next one, taking about 30 to 45 minutes. It should consolidate today's work or prepare for the next part of the brief, be doable at home or in the library with a phone or PC, and produce something specific they bring to the next lesson. Do not invent website links; describe the kind of source to use instead.
${sv}

Reply with only this JSON:
{"study": {"title": string, "mins": number, "goal": string (what they will produce), "steps": [string] (4 to 6 steps starting with a verb, max 20 words), "sources": [string] (2 to 4 kinds of source), "bring": string (what to bring or submit next lesson), "stretch": string}}`;
  if(kind === "teach"){ const old = teachOf(d).map(t => t.title).join(" | ");
    return `${c}

Today's plan: ${(d.plan || []).map(r => `${r.mins} min ${r.activity}`).join("; ")}
The tasks students then do: ${tasksOf(d).map(t => t.title + (t.goal ? " (" + t.goal + ")" : "")).join("; ") || "not listed"}

Write the teaching content for this lesson: the actual subject content the teacher teaches before students start the tasks.${old ? " The current parts are: " + old + ". Take a fresh angle with different examples." : ""}
${sv}
- teach: 2 to 3 parts, in teaching order, that between them cover everything students need to know to meet today's objectives and complete the tasks. Write the real content, not a description of it: accurate facts, definitions, how and why things work, and named real examples. Never invent statistics, dates, prices, quotes or people. Pitch it at ${(d.meta || {}).level || "this level"}.

Reply with only this JSON:
{"teach": [{"title": string, "mins": number, "criteria": string, "explain": string, "points": [string], "terms": [{"term": string, "meaning": string}], "example": string, "ask": string, "answer": string}]}
(explain = 60 to 110 words of the actual content in plain sentences. points = 3 to 5 key facts for the board, max 18 words each. terms = 2 to 4 key words with a one line meaning. example = one real, named example, 1 to 3 sentences. ask = one question to check understanding. answer = the answer you are looking for.)`; }
  if(kind === "plan"){ const t = teachOf(d);
    return `${c}

Today's starter (keep it, do not change it): "${(d.starter || {}).title || ""}": ${(d.starter || {}).prompt || ""}
The current main activities are: ${(d.plan || []).map(r => r.activity).join("; ")}
Write a DIFFERENT plan for the rest of the lesson that hits the same objectives with fresh activities and tasks. Do not just reword the current ones.
${t.length ? `The lesson already has this teaching content. Keep a timed plan row for each part, before the task that needs it, and make the tasks use it: ${t.map(x => `${x.title}${x.mins ? " (" + x.mins + " min)" : ""}`).join("; ")}\n` : ""}${sv}

Rules:
- plan: timed rows whose mins add up to the full lesson length, starting with the 5 minute starter (use its title) and ending with a plenary. time is elapsed time like "0:05". criteria is a code from the list above, or "All".
- steps: 3 to 5 board task steps, max 12 words each. doneBy: 2 to 4 short checklist items.

Reply with only this JSON:
{"steps": [string], "doneBy": [string],
 "plan": [{"time": string, "mins": number, "activity": string, "criteria": string}],
 "studentPlan": [{"time": string, "what": string}] (one row per plan row, max 8 words each, written for students),
 "howTo": [string] (3 to 5 short student instructions for how to work today; max 10 words each),
 "tasks": [{"title": string, "mins": number, "criteria": string, "goal": string, "steps": [string], "check": [string], "tip": string, "stretch": string}]
   (2 to 4 tasks students do in the main part of the lesson, in order, written directly to students. goal = the specific thing they will produce. steps = 4 to 6 actionable steps starting with a verb, max 20 words each. check = 2 to 3 tick-off items. tip = sentence starter or hint. stretch = how to push to Merit or Distinction.),
 "stretch": string, "support": string,
 "plenary": {"title": string, "prompt": string, "instructions": [string]}}`; }
  if(kind === "sup") return `${c}

Today's student tasks (JSON): ${JSON.stringify(tasksOf(d).map(t => ({title: t.title, goal: t.goal, steps: t.steps})))}

Write a SUPPORT version of each task for learners who need more scaffolding (lower confidence, SEND or EAL). Keep the same end product so the work still meets the criteria. For each task, in the same order:
- steps: the same task broken into 5 to 8 short, simple steps, one action each, starting with a verb, max 14 words.
- starters: 3 sentence starters they can use in their write-up.
- words: 4 to 6 key terms from the task with a plain-English meaning, max 12 words each.
UK spelling. No em dashes. No criteria codes.

Reply with only this JSON:
{"support": [{"steps": [string], "starters": [string], "words": [{"term": string, "meaning": string}]}]}`;
  throw new Error("Unknown change"); }

function apply(kind, d, r){
  if(kind === "starter" || kind === "wildcard" || kind === "recap"){ if(!r || !r.prompt) throw new Error("Crafticulum AI's starter came back empty. Try again.");
    d.starter = {title: str(r.title) || (kind === "recap" ? "Recap" : "Starter"), prompt: str(r.prompt), instructions: arr(r.instructions), answers: str(r.answers), ...(kind === "recap" ? {recap: (prevLesson(d) || {}).title || "last lesson"} : {})}; }
  else if(kind === "quiz"){ const q = (Array.isArray(r) ? r : r && r.quiz || []).filter(x => x && x.q && Array.isArray(x.options) && x.options.length >= 2).slice(0, 6).map(x => ({q: noCodes(x.q), options: x.options.slice(0, 4).map(noCodes), answer: Math.max(0, Math.min(3, Number(x.answer) || 0)), why: noCodes(x.why || "")}));
    if(!q.length) throw new Error("Crafticulum AI's quiz came back empty. Try again."); d.quiz = q; delete d.quizRoom; }
  else if(kind === "study"){ const s = r && (r.study || r); if(!s || !s.title) throw new Error("Crafticulum AI's study task came back empty. Try again.");
    d.study = {title: noCodes(s.title), mins: Number(s.mins) || null, goal: str(s.goal), steps: arr(s.steps).slice(0, 8), sources: arr(s.sources).slice(0, 5), bring: str(s.bring), stretch: str(s.stretch)}; }
  else if(kind === "teach"){ const t = (Array.isArray(r) ? r : r && r.teach || []).filter(t => t && (t.title || t.explain)).slice(0, 6).map(t => ({title: str(t.title) || "Teaching input", mins: Math.max(0, Math.round(Number(t.mins) || 0)) || "", criteria: str(t.criteria), explain: str(t.explain), points: arr(t.points).slice(0, 8), terms: (Array.isArray(t.terms) ? t.terms : []).filter(k => k && str(k.term)).slice(0, 8).map(k => ({term: str(k.term), meaning: str(k.meaning)})), example: str(t.example), ask: str(t.ask), answer: str(t.answer)}));
    if(!t.length) throw new Error("Crafticulum AI's teaching content came back empty. Try again."); d.teach = t; }
  else if(kind === "plan"){ if(!r || !Array.isArray(r.plan) || !r.plan.length) throw new Error("Crafticulum AI's plan came back incomplete. Try again.");
    Object.assign(d, {steps: r.steps || d.steps, doneBy: r.doneBy || d.doneBy, plan: r.plan, studentPlan: r.studentPlan || [], howTo: r.howTo || d.howTo, tasks: Array.isArray(r.tasks) ? r.tasks : [], stretch: str(r.stretch), support: str(r.support), plenary: {instructions: [], ...(r.plenary || d.plenary || {})}}); d.mkc = null; }
  else if(kind === "sup"){ const a = Array.isArray(r) ? r : r && r.support; if(!Array.isArray(a) || !a.length) throw new Error("Crafticulum AI's support versions came back empty. Try again.");
    tasksOf(d).forEach((t, i) => { const s = a[i] || {}; t.support = {steps: arr(s.steps).slice(0, 10), starters: arr(s.starters).slice(0, 5), words: (Array.isArray(s.words) ? s.words : []).filter(w => w && w.term).map(w => ({term: str(w.term), meaning: str(w.meaning)})).slice(0, 8)}; }); }
  delete d.example; }

/* versions: the parts a change touched, as they were before it */
export function keep(d, keys, label){ const data = {}; keys.forEach(k => { data[k] = d[k] === undefined ? null : JSON.parse(JSON.stringify(d[k])); });
  d.hist = [{at: Date.now(), label, by: (S.me && S.me.name) || "", data}, ...(Array.isArray(d.hist) ? d.hist : [])].slice(0, 10); }
export async function restore(d, i){ const h = (d.hist || [])[i]; if(!h) return; const keys = Object.keys(h.data || {}); const now = {}; keys.forEach(k => { now[k] = d[k] === undefined ? null : JSON.parse(JSON.stringify(d[k])); });
  keys.forEach(k => { if(h.data[k] === null) delete d[k]; else d[k] = h.data[k]; }); d.hist.splice(i, 1); d.hist.unshift({at: Date.now(), label: "Before bringing back: " + h.label, by: (S.me && S.me.name) || "", data: now}); d.hist = d.hist.slice(0, 10); await saveLesson(d); }

let busy = "";
export const isBusy = () => busy;
export function card(d, hasTasks, more){ const h = Array.isArray(d.hist) ? d.hist : [];
  return `<section class="imp" id="improve"><div class="imp-h"><span class="imp-ic">${icon("chat", 18, "#fff")}</span><div><b>Improve it with Crafticulum AI</b><small>Change one part and keep the rest. Every change can be undone.</small></div></div>
  <label class="field" style="margin:10px 0">Steer <span class="muted">(optional)</span><input class="in" id="impSteer" placeholder="For example: more practical, shorter tasks, use Rocket League examples" autocomplete="off"></label>
  <div class="imp-grid">${Object.entries(KIND).filter(([k]) => k !== "sup" || hasTasks).map(([k, [n, hint]]) => `<button class="impb" data-imp="${k}" ${busy ? "disabled" : ""}>${busy === k ? `<span class="spin"></span> Working…` : `<b>${esc(n)}</b><small>${esc(hint)}</small>`}</button>`).join("")}</div>${more || ""}
  ${h.length ? `<div class="imp-foot"><button class="btn sm" data-undo>${icon("refresh", 14)} Undo: ${esc(h[0].label)}</button><details class="vers"><summary>Earlier versions (${h.length})</summary>${h.map((x, i) => `<div class="ver"><span><b>${esc(x.label)}</b><small>${esc(new Date(x.at).toLocaleString("en-GB", {day: "numeric", month: "short", hour: "2-digit", minute: "2-digit"}))}${x.by ? " · " + esc(x.by) : ""}</small></span><button class="btn sm" data-ver="${i}">Bring this back</button></div>`).join("")}</details></div>` : ""}</section>`; }
export async function run(kind, d, steer, redraw){ if(busy || !KIND[kind]) return; busy = kind; redraw();
  try{ const twist = kind === "wildcard" ? TWISTS[Math.floor(Math.random() * TWISTS.length)] : "";
    const p = prompt(kind, d, [steer, twist ? "Creative twist: " + twist : ""].filter(Boolean).join(". "));
    const r = json(await ai(p, {tool: "lesson", mins: kind === "plan" || kind === "teach" ? 20 : 8}));
    keep(d, KIND[kind][2], "Before " + KIND[kind][0].toLowerCase()); apply(kind, d, r); await saveLesson(d);
    toast(({sup: "Support versions ready. They're under each task and in the worksheet downloads.", wildcard: "Wildcard starter ready (" + twist + ")."})[kind] || KIND[kind][0] + " ready. Undo is there if you want the old one back."); }
  catch(e){ toast(e.message || "Couldn't do that. Try again.", true); }
  busy = ""; redraw(); }
