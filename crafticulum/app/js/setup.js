/* 3.20 Set up your institution: what kind of place it is, the stages of life it teaches, its frameworks and how they're graded,
   its subjects, and the words it uses. Six short steps, by tap, swipe or keyboard. Saved on the institution, so every teacher in it
   starts from the same place and Crafticulum AI knows who it's writing for. Its manager changes it; everyone else can read it. */
import {S, $, esc, icon, auth, toast} from "./core.js?v=330";
import {EDU} from "./edu.js?v=330";
import {KINDS, LIFE, LIFE_FIRST, PHASE_AGE, PHASE_COL, FW_FIRST, gradeLine, SUBJECTS, DEPTS, WORDS} from "./setupdata.js?v=330";
import {go} from "./main.js?v=330";
import {party} from "./flow.js?v=330";
import {applyWords, plural} from "./words.js?v=330";

const STEPS = ["Your institution", "Who you teach", "Frameworks", "Subjects", "Your words", "Check and finish"];
const blank = () => ({kind: "", kindName: "", country: "", phases: [], stages: [], frameworks: [], subjects: [], words: {learner: "", learners: "", group: "", lesson: "", teacher: ""}, done: 0});
let D = null, st = null, step = 0, dir = 1, busy = false, finished = null, depts = null, mk = new Set(), err = "", loading = false, seen = 0;

/* ---------- what the lists say for this country ---------- */
const C = () => st.country || "eng";
const stagesOf = p => (EDU.stages[C()] || {})[p] || EDU.stages.eng[p] || EDU.stages.any[p] || [];
const typesAll = () => EDU.types[C()] || EDU.types.eng;
const typesFor = () => typesAll().filter(t => t[1].split(" ").some(p => st.phases.includes(p)));
const pname = p => (EDU.settings.find(x => x[0] === p) || [, p])[1];
const uniq = a => [...new Set(a)];
const has = (list, v) => list.includes(v);
const flip = (list, v) => has(list, v) ? list.filter(x => x !== v) : [...list, v];

function seed(p){ if(has(st.phases, p)) return; st.phases = EDU.settings.map(x => x[0]).filter(x => x === p || has(st.phases, x));
  let ss = stagesOf(p); if(p === "early" && ["primary", "allthrough"].includes(st.kind)) ss = ss.filter(s => !/nursery/i.test(s));
  st.stages = uniq([...st.stages, ...ss]);
  st.frameworks = uniq([...st.frameworks, ...typesAll().filter(t => t[1].split(" ").includes(p) && (FW_FIRST[p] || []).some(f => t[0].startsWith(f))).map(t => t[0])]);
  st.subjects = uniq([...st.subjects, ...(SUBJECTS[p] || {on: []}).on]); }
function drop(p){ st.phases = st.phases.filter(x => x !== p); const keep = new Set(st.phases.flatMap(stagesOf)); st.stages = st.stages.filter(s => keep.has(s));
  const known = new Set(typesAll().map(t => t[0])), ok = new Set(typesFor().map(t => t[0])); st.frameworks = st.frameworks.filter(f => !known.has(f) || ok.has(f));
  const mine = new Set([...(SUBJECTS[p] || {on: []}).on, ...(SUBJECTS[p] || {more: []}).more]), others = new Set(st.phases.flatMap(q => [...SUBJECTS[q].on, ...SUBJECTS[q].more])); st.subjects = st.subjects.filter(s => !mine.has(s) || others.has(s)); }
function pickKind(id){ const k = KINDS.find(x => x[0] === id); if(!k) return; st.kind = k[0]; st.kindName = k[2]; st.phases = []; st.stages = []; st.frameworks = []; st.subjects = []; k[4].forEach(seed);
  const w = k[5]; st.words = {learner: w[0], learners: w[1], group: w[2], lesson: w[3], teacher: w[4]}; }
function pickCountry(c){ if(c === st.country) return; st.country = c; const ph = st.phases; st.phases = []; st.stages = []; st.frameworks = []; ph.forEach(seed); }
/* the life line: a stage of life is lit when anything in it is taught. Further education covers two of them */
const fe = i => stagesOf("fe")[i];
function lifeOn(i){ const P = p => has(st.phases, p); if(i < 3) return P(LIFE[i][2][0]);
  if(i === 3) return P("sixth") || P("appr") || (P("fe") && has(st.stages, fe(0))); return P("adult") || P("he") || P("prof") || (P("fe") && has(st.stages, fe(1))); }
function lifeFlip(i){ const on = lifeOn(i); if(i < 3){ const p = LIFE[i][2][0]; return on ? drop(p) : seed(p); }
  const mine = i === 3 ? ["sixth", "appr"] : ["adult", "he", "prof"], f = fe(i - 3);
  if(on){ mine.forEach(p => has(st.phases, p) && drop(p)); if(has(st.phases, "fe")){ st.stages = st.stages.filter(s => s !== f); if(!stagesOf("fe").some(s => has(st.stages, s))) drop("fe"); } return; }
  const first = LIFE_FIRST[i][st.kind] || LIFE_FIRST[i][""]; if(first === "fe" && has(st.phases, "fe")){ st.stages = uniq([...st.stages, f]); return; }
  if(first === "fe"){ seed("fe"); st.stages = st.stages.filter(s => s === f || !stagesOf("fe").includes(s)); return; } seed(first); }

/* ---------- loading and saving ---------- */
function load(){ if(loading) return; loading = true;
  auth("setupget").then(j => { D = j; st = {...blank(), ...(j.setup || {})}; st.words = {...blank().words, ...(st.words || {})}; if(!st.country) st.country = (S.ep && S.ep.country) || "eng"; step = 0; seen = st.done ? 5 : 0; finished = null; })
    .catch(() => { D = {failed: true}; }).finally(() => { loading = false; if(location.hash.startsWith("#setup")) go("setup"); });
  auth("team").then(j => { depts = (j.depts || []).filter(d => !S.me.college || !d.college || d.college === S.me.college).map(d => d.name); }).catch(() => { depts = null; }).finally(() => { if(D && st && step === 3) paint(); }); }
const draft = () => { if(D && D.canEdit && !st.done) auth("setupset", {setup: st}).catch(() => {}); };
async function finish(){ if(busy) return; busy = true; err = ""; paint();
  try{ const j = await auth("setupset", {setup: st, finish: true}); st = {...blank(), ...j.setup}; if(S.me) S.me.setup = j.setup; let made = 0, full = false;
    for(const n of mk){ try{ await auth("deptadd", {name: n}); made++; }catch(e){ if(e.code === "plan_depts"){ full = true; break; } } }
    finished = {made, full}; mk = new Set(); applyWords(); party();
  }catch{ err = "Couldn't save that. Check your connection and try again."; }
  busy = false; paint(); if(finished) window.scrollTo({top: 0}); }

/* ---------- the steps ---------- */
const chip = (on, attr, label, col) => `<button type="button" class="su-chip${on ? " on" : ""}" aria-pressed="${!!on}" ${attr}${col && on ? ` style="--c:${col}"` : ""}>${on ? icon("check", 13) : ""}<span>${esc(label)}</span></button>`;
const head = (h, p) => `<div class="su-h"><h2>${h}</h2>${p ? `<p>${p}</p>` : ""}</div>`;
const instName = () => (D && D.collegeName) || (S.me && S.me.collegeName) || "your institution";

function stepKind(){ return `${head("What kind of place is " + esc(instName()) + "?", "Pick the closest. Everything after this starts from your answer, and you can change any of it.")}
  <div class="su-row"><b>Where is it?</b><div class="su-chips">${EDU.countries.map(c => chip(st.country === c[0], `data-country="${c[0]}"`, c[1])).join("")}</div></div>
  <div class="su-tiles">${KINDS.map(k => `<button type="button" class="su-tile${st.kind === k[0] ? " on" : ""}" aria-pressed="${st.kind === k[0]}" data-kind="${k[0]}" style="--c:${k[6]}"><i></i><b>${esc(k[1])}</b><small>${esc(k[3])}</small></button>`).join("")}</div>
  ${st.kind === "other" ? `<label class="field" style="max-width:420px;margin-top:14px">What is it? Finish the sentence: we are…<input class="in" id="suKindName" maxlength="60" placeholder="a music service" value="${esc(st.kindName)}"></label>` : ""}
  ${st.done && st.kind ? `<p class="small muted" style="margin:12px 0 0">Picking a different kind of place starts the next steps again from that kind.</p>` : ""}`; }

function stepWho(){ const order = EDU.settings.map(x => x[0]), on = order.filter(p => has(st.phases, p)), off = order.filter(p => !has(st.phases, p));
  return `${head("Who do you teach?", "Tap the stages of life your " + esc(st.words.learners || "learners") + " are at. Then tick the year groups you have.")}
  <div class="su-life" role="group" aria-label="Stages of life">${LIFE.map((l, i) => `<button type="button" class="su-seg${lifeOn(i) ? " on" : ""}" aria-pressed="${lifeOn(i)}" data-life="${i}" style="--c:${l[3]}"><b>${esc(l[0])}</b><small>${esc(l[1])}</small></button>`).join("")}</div>
  <div class="su-cards">${on.map(p => `<div class="su-card" style="--c:${PHASE_COL[p]}"><div class="su-card-h"><div><b>${esc(pname(p))}</b><small>${esc(PHASE_AGE[p])}</small></div><button type="button" class="btn sm ghost" data-drop="${p}" aria-label="Remove ${esc(pname(p))}">Remove</button></div>
    <div class="su-chips">${stagesOf(p).map((s, i) => chip(has(st.stages, s), `data-stage="${p}:${i}"`, s, PHASE_COL[p])).join("")}</div></div>`).join("")}
    ${on.length ? "" : `<div class="su-none">Nothing ticked yet. Tap a stage of life above, or add one below.</div>`}</div>
  ${off.length ? `<div class="su-row"><b>Add something else you offer</b><div class="su-chips">${off.map(p => `<button type="button" class="su-chip add" data-seed="${p}">${icon("plus", 13)}<span>${esc(pname(p))}</span></button>`).join("")}</div></div>` : ""}`; }

function stepFw(){ const ts = typesFor(), known = new Set(typesAll().map(t => t[0])), own = st.frameworks.filter(f => !known.has(f));
  return `${head("What do you teach to?", "The curriculum and qualifications you use. How each one is graded is shown underneath it, so marking and reports speak the right language.")}
  <div class="su-fws">${ts.map((t, i) => { const on = has(st.frameworks, t[0]), g = gradeLine(t[0], C()); return `<button type="button" class="su-fw${on ? " on" : ""}" aria-pressed="${on}" data-fw="${i}"><span class="su-tick">${on ? icon("check", 15, "#fff") : ""}</span><span><b>${esc(t[0].replace(" (no qualification)", ""))}</b>${g ? `<small>${esc(g)}</small>` : ""}</span></button>`; }).join("")}
    ${own.map(f => `<button type="button" class="su-fw on" aria-pressed="true" data-fwown="${esc(f)}"><span class="su-tick">${icon("check", 15, "#fff")}</span><span><b>${esc(f)}</b><small>Added by you</small></span></button>`).join("")}</div>
  ${ts.length ? "" : `<div class="su-none">Go back a step and pick who you teach first.</div>`}
  <form class="su-add" data-add="fw"><input class="in" name="v" maxlength="60" placeholder="Something else, for example Cambridge Nationals" aria-label="Add another framework or qualification"><button class="btn">Add</button></form>`; }

function stepSubjects(){ const groups = st.phases.map(p => [p, uniq([...SUBJECTS[p].on, ...SUBJECTS[p].more])]).filter(g => g[1].length), sug = new Set(groups.flatMap(g => g[1])), own = st.subjects.filter(s => !sug.has(s));
  const dsug = uniq(st.phases.flatMap(p => DEPTS[p] || [])).filter(n => !(depts || []).some(d => d.toLowerCase() === n.toLowerCase()));
  return `${head("What subjects do you offer?", "Tick what you teach. Each department then adds what its subjects cover, by topic or from a specification.")}
  <div class="su-count" role="status"><b>${st.subjects.length}</b> subject${st.subjects.length === 1 ? "" : "s"} ticked</div>
  ${groups.map(([p, list]) => `<div class="su-card" style="--c:${PHASE_COL[p]}"><div class="su-card-h"><div><b>${esc(pname(p))}</b><small>${list.filter(s => has(st.subjects, s)).length} of ${list.length}</small></div>
    <button type="button" class="btn sm ghost" data-suball="${p}">${list.every(s => has(st.subjects, s)) ? "Untick all" : "Tick all"}</button></div><div class="su-chips">${list.map(s => chip(has(st.subjects, s), `data-sub="${esc(s)}"`, s, PHASE_COL[p])).join("")}</div></div>`).join("")}
  ${own.length ? `<div class="su-card" style="--c:#1F2330"><div class="su-card-h"><div><b>Added by you</b></div></div><div class="su-chips">${own.map(s => chip(true, `data-sub="${esc(s)}"`, s, "#1F2330")).join("")}</div></div>` : ""}
  <form class="su-add" data-add="sub"><input class="in" name="v" maxlength="60" placeholder="Add a subject of your own" aria-label="Add a subject of your own"><button class="btn">Add</button></form>
  ${D.canEdit && depts ? `<div class="su-row" style="margin-top:22px"><b>Departments or phases</b><p class="small muted" style="margin:2px 0 8px">Each one has its own staff, subjects and planning. ${depts.length ? "You have: " + esc(depts.join(", ")) + "." : ""} Tick any you'd like made when you finish. You can add, rename or remove them later in Institution settings.</p>
    <div class="su-chips">${dsug.map(n => chip(mk.has(n), `data-dept="${esc(n)}"`, n)).join("")}</div></div>` : ""}`; }

const cap = s => s ? s[0].toUpperCase() + s.slice(1) : "";
const val = o => Array.isArray(o) ? o[0] : o, lab = o => Array.isArray(o) ? o[1] : o;
function stepWords(){ const w = st.words, row = (key, label, opts, cur) => `<div class="su-row"><b>${label}</b><div class="su-chips">${opts.map(o => chip(cur === val(o), `data-word="${key}:${esc(val(o))}"`, cap(lab(o)))).join("")}
    <input class="in su-own" data-wordown="${key}" maxlength="20" placeholder="Our own word" aria-label="Our own word for ${esc(label.toLowerCase())}" value="${opts.some(o => val(o) === cur) ? "" : esc(cur)}"></div></div>`;
  return `${head("What do you call things?", "Crafticulum uses your words on every page, and so does Crafticulum AI, so nothing reads like it was written for somewhere else. Names you've typed yourself are never changed.")}
  ${row("learner", "The people you teach", WORDS.learner, w.learner)}${row("group", "A group of them", WORDS.group, w.group)}${row("lesson", "A taught session", WORDS.lesson, w.lesson)}${row("teacher", "The person teaching", WORDS.teacher, w.teacher)}
  <div class="su-say" aria-live="polite"><small>How it will read</small><p>${preview()}</p></div>`; }
const preview = () => { const w = st.words, b = x => `<b>${esc(x)}</b>`; return `Good morning. You have 24 ${b(w.learners || "learners")} in your first ${b(w.group || "group")} today. After the ${b(w.lesson || "lesson")}, each ${b(w.learner || "learner")}'s work goes to their ${b(w.teacher || "teacher")}.`; };

const kindLabel = () => (KINDS.find(k => k[0] === st.kind) || [, ""])[1];
function summary(edit){ const row = (i, h, v) => `<div class="su-sum"><div><small>${h}</small><p>${v || "<span class='muted'>Nothing chosen</span>"}</p></div>${edit ? `<button type="button" class="btn sm" data-step="${i}">Change</button>` : ""}</div>`, w = st.words;
  return row(0, "Kind of place", esc([st.kind === "other" ? st.kindName : kindLabel(), (EDU.countries.find(c => c[0] === st.country) || [, ""])[1]].filter(Boolean).join(", ")))
    + row(1, "Who you teach", esc(st.stages.join(" · "))) + row(2, "Frameworks", esc(st.frameworks.map(f => f.replace(" (no qualification)", "")).join(" · ")))
    + row(3, "Subjects", st.subjects.length ? `<b>${st.subjects.length}</b>: ${esc(st.subjects.slice(0, 12).join(", "))}${st.subjects.length > 12 ? " and " + (st.subjects.length - 12) + " more" : ""}` : "")
    + (edit && mk.size ? row(3, "Departments to make", esc([...mk].join(", "))) : "")
    + row(4, "Your words", esc([w.learners, w.group, w.lesson, w.teacher].filter(Boolean).map(cap).join(" · "))); }
function stepCheck(){ return `${head("Does this look right?", "Finish, and every teacher at " + esc(instName()) + " starts from this. You can come back and change it whenever you like.")}
  <div class="su-sums">${summary(true)}</div>${err ? `<p class="small" role="alert" style="color:var(--red);margin:10px 0 0">${esc(err)}</p>` : ""}`; }
function doneHtml(){ const f = finished || {}; return `<div class="su-done"><div class="su-big">${icon("check", 44, "#fff")}</div><h2>${esc(instName())} is set up</h2>
  <p>Crafticulum AI now writes for your ${esc(st.words.learners || "learners")}, and new staff start from your stages and subjects.${f.made ? ` ${f.made} department${f.made === 1 ? " was" : "s were"} made.` : ""}${f.full ? " Your plan's department limit was reached, so some weren't made." : ""}</p>
  <div class="su-next"><a class="su-go" href="#subjects"><b>Add what your subjects cover</b><small>Topics, or a specification for Crafticulum AI to set out</small></a>
    <a class="su-go" href="#team"><b>Bring your staff in</b><small>Invite them and they start from this set-up</small></a>
    <a class="su-go" href="#today"><b>Back to Today</b><small>You're done here</small></a></div>
  <p style="margin-top:18px"><button type="button" class="btn" data-again>Change the set-up</button></p></div>`; }

const BODY = [stepKind, stepWho, stepFw, stepSubjects, stepWords, stepCheck];
const canNext = () => step === 0 ? !!(st.kind && st.country && (st.kind !== "other" || st.kindName.trim())) : step === 1 ? st.phases.length > 0 && st.stages.length > 0 : true;
function bar(){ return `<ol class="su-steps">${STEPS.map((s, i) => `<li><button type="button" data-step="${i}" class="${i === step ? "on" : i <= seen ? "done" : ""}" ${i > seen && i !== step ? "disabled" : ""} ${i === step ? 'aria-current="step"' : ""}><i>${i < step || (i <= seen && i !== step) ? icon("check", 12) : i + 1}</i><span>${s}</span></button></li>`).join("")}</ol>
  <div class="su-prog" aria-hidden="true"><i style="width:${Math.round((step + 1) / STEPS.length * 100)}%"></i></div>`; }
function foot(){ const last = step === STEPS.length - 1; return `<button type="button" class="btn" data-su="back" ${step === 0 ? "disabled" : ""}>Back</button><span class="su-at">Step ${step + 1} of ${STEPS.length}</span>
  <button type="button" class="btn pri" data-su="next" ${canNext() && !busy ? "" : "disabled"}>${last ? (busy ? '<span class="spin"></span> Saving…' : st.done ? "Save the changes" : "Finish") : "Next: " + STEPS[step + 1]}</button>`; }
function paint(slide){ const b = $("#suBody"); if(!b) return; if(finished){ $("#suWrap").innerHTML = doneHtml(); return; }
  b.innerHTML = BODY[step](); if(slide){ b.classList.remove("in-n", "in-b"); void b.offsetWidth; b.classList.add(dir > 0 ? "in-n" : "in-b"); }
  $("#suBar").innerHTML = bar(); $("#suFoot").innerHTML = foot(); }
function move(to){ if(to < 0 || to >= STEPS.length || to === step) return; if(to > step && !canNext()) return; dir = to > step ? 1 : -1; step = to; seen = Math.max(seen, step); draft(); paint(true); const m = $("#main"); window.scrollTo({top: 0}); if(m) m.scrollTop = 0; const h = $("#suBody h2"); if(h){ h.tabIndex = -1; h.focus({preventScroll: true}); } }

/* ---------- the page ---------- */
export function render(){ if(!D){ load(); return `<div class="empty"><span class="spin"></span> Loading…</div>`; }
  if(D.failed) return `<div class="card"><div class="empty"><b>Couldn't load the set-up</b>Check your connection and try again.</div></div>`;
  const top = `<div class="cover teal"><div class="pgicon" style="background:#0F7C86">${icon("subjects", 28, "#fff")}</div></div><div class="ph"><div><h1>Set up ${esc(instName())}</h1><div class="props"><span class="prop"><i style="background:#0F7C86"></i>${st.done ? "Set up" : "About three minutes"}</span><span class="prop">Stages, frameworks, subjects and your own words</span></div></div></div>`;
  if(!D.canEdit) return top + (st.done ? `<div class="su" data-raw><div class="su-sums">${summary(false)}</div><p class="small muted" style="margin-top:12px">Your institution's manager chose these. They shape what Crafticulum AI writes for you.</p></div>` : `<div class="card"><div class="empty"><b>Not set up yet</b>Your institution's manager does this once for everyone.</div></div>`);
  return top + `<div class="su" id="suWrap" data-raw><div id="suBar">${bar()}</div><div id="suBody" class="su-body">${BODY[step]()}</div><div class="su-foot" id="suFoot">${foot()}</div></div>`; }

export function after(){ const main = $("#main"); if(!D || D.failed || !D.canEdit) return;
  main.onclick = e => { const b = e.target.closest("button,a"); if(!b || !b.closest(".su")) return; const d = b.dataset;
    if(d.again != null){ finished = null; step = 0; seen = 5; return go("setup"); }
    if(d.su === "back") return move(step - 1); if(d.su === "next") return step === STEPS.length - 1 ? finish() : move(step + 1);
    if(d.step != null) return move(+d.step);
    if(d.kind){ const fresh = !st.kind; pickKind(d.kind); paint(); if(fresh && d.kind !== "other") setTimeout(() => step === 0 && move(1), 320); return; }
    if(d.country){ pickCountry(d.country); return paint(); }
    if(d.life != null){ lifeFlip(+d.life); return paint(); }
    if(d.seed){ seed(d.seed); return paint(); } if(d.drop){ drop(d.drop); return paint(); }
    if(d.stage){ const [p, i] = d.stage.split(":"), s = stagesOf(p)[+i]; st.stages = flip(st.stages, s); if(!stagesOf(p).some(x => has(st.stages, x))) drop(p); return paint(); }
    if(d.fw != null){ st.frameworks = flip(st.frameworks, typesFor()[+d.fw][0]); return paint(); } if(d.fwown){ st.frameworks = st.frameworks.filter(f => f !== d.fwown); return paint(); }
    if(d.sub){ st.subjects = flip(st.subjects, d.sub); return paint(); }
    if(d.suball){ const list = uniq([...SUBJECTS[d.suball].on, ...SUBJECTS[d.suball].more]), all = list.every(s => has(st.subjects, s)); st.subjects = all ? st.subjects.filter(s => !list.includes(s)) : uniq([...st.subjects, ...list]); return paint(); }
    if(d.dept){ mk.has(d.dept) ? mk.delete(d.dept) : mk.add(d.dept); return paint(); }
    if(d.word){ const [k, v] = d.word.split(":"); st.words[k] = v; if(k === "learner") st.words.learners = (WORDS.learner.find(o => o[0] === v) || [, plural(v)])[1]; return paint(); } };
  main.oninput = e => { const t = e.target; if(t.id === "suKindName"){ st.kindName = t.value.slice(0, 60); $("#suFoot").innerHTML = foot(); }
    if(t.dataset.wordown){ const k = t.dataset.wordown, v = t.value.trim().toLowerCase().slice(0, 20); if(!v) return; st.words[k] = v; if(k === "learner") st.words.learners = plural(v);
      t.closest(".su-chips").querySelectorAll(".su-chip").forEach(c => { c.classList.remove("on"); c.setAttribute("aria-pressed", "false"); const s = c.querySelector("svg"); if(s) s.remove(); }); const p = $(".su-say p"); if(p) p.innerHTML = preview(); } };
  main.onsubmit = e => { const f = e.target.closest(".su-add"); if(!f) return; e.preventDefault(); const v = f.v.value.trim().replace(/\s+/g, " ").slice(0, 60); if(!v) return;
    if(f.dataset.add === "fw"){ const hit = typesFor().find(t => t[0].toLowerCase() === v.toLowerCase()); st.frameworks = uniq([...st.frameworks, hit ? hit[0] : v]); }
    else{ const hit = st.subjects.find(s => s.toLowerCase() === v.toLowerCase()); if(!hit) st.subjects = [...st.subjects, cap(v)]; } paint(); const i = $(`.su-add[data-add="${f.dataset.add}"] input`); if(i) i.focus(); };
  main.onkeydown = e => { if(finished || e.target.closest("input,textarea,select") || e.altKey || e.ctrlKey || e.metaKey) return;
    if(e.key === "ArrowRight" && !e.target.closest(".su-chips,.su-tiles,.su-life,.su-fws")){ e.preventDefault(); move(step + 1); } if(e.key === "ArrowLeft" && !e.target.closest(".su-chips,.su-tiles,.su-life,.su-fws")){ e.preventDefault(); move(step - 1); } };
  /* swipe between the steps on a phone */
  if(!main._su){ main._su = true; let x0 = 0, y0 = 0, ok = false;
    main.addEventListener("touchstart", e => { ok = !!e.target.closest("#suBody") && !e.target.closest("input,.su-life"); if(ok){ x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; } }, {passive: true});
    main.addEventListener("touchend", e => { if(!ok || !$("#suBody")) return; ok = false; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; if(Math.abs(dx) < 80 || Math.abs(dy) > Math.abs(dx) * .6) return; move(step + (dx < 0 ? 1 : -1)); }, {passive: true}); } }

export function leave(){ D = null; st = null; step = 0; finished = null; mk = new Set(); err = ""; busy = false; depts = null; }
