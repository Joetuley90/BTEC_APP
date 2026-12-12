/* More for a lesson's page: pictures and diagrams on the teaching content, Check the facts, and Regenerate (keeping the parts you choose).
   Pictures come from Wikimedia Commons, straight from the browser. Only the search words are sent, never anything about learners. */
import {$, $$, esc, icon, ai, json, saveLesson, toast, S} from "./core.js?v=250";
import {sheet, closeSheet} from "./ui.js?v=250";
import * as imp from "./improve.js?v=250";

/* the parts of a lesson, as Edit and Regenerate see them */
export const PARTS = [["head", "Title and objectives", ["title", "objectives"]], ["starter", "Starter", ["starter"]], ["plan", "Plan and steps", ["plan", "steps", "doneBy", "studentPlan", "howTo"]], ["tasks", "Tasks", ["tasks"]], ["quiz", "Exit quiz", ["quiz"]], ["end", "Plenary, stretch and support", ["plenary", "stretch", "support"]], ["study", "Independent study", ["study"]]];
const sig = (L, keys) => JSON.stringify(keys.map(k => L[k] ?? null));
/* called when the editor saves: remember which parts the teacher changed by hand, so Regenerate offers to keep them */
export function markEdited(before, after){ const e = {...(after.edited || {})}; PARTS.forEach(([k, , keys]) => { if(sig(before, keys) !== sig(after, keys)) e[k] = Date.now(); }); if(Object.keys(e).length) after.edited = e; return after; }

/* ---------- pictures and diagrams ---------- */
let visReady = null;
const loadVis = () => visReady || (visReady = new Promise(res => { if(window.ccVisualHtml) return res(true); const s = document.createElement("script"); s.src = "../visuals.js?v=2"; s.onload = () => res(true); s.onerror = () => { visReady = null; res(false); }; document.head.appendChild(s); }));
const PIC_SKIP = /nude|naked|nsfw|erotic|sex|porn|genital|breast|penis|vulva|corpse|gore|wound|swastika|\blogo\b|\bicon\b|screenshot|\bflag of\b|\bmap of\b|diagram|cover art|poster/i;
const picText = h => { try{ return (new DOMParser().parseFromString(String(h || ""), "text/html").body.textContent || "").replace(/\s+/g, " ").trim(); }catch{ return ""; } };
export async function picFind(search, skip){ const u = "https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrlimit=14&gsrsearch=" + encodeURIComponent(search + " filetype:bitmap") + "&prop=imageinfo&iiprop=url%7Cextmetadata%7Csize%7Cmime&iiurlwidth=960&iiextmetadatafilter=Artist%7CLicenseShortName&format=json&origin=*";
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 7000);
  try{ const r = await fetch(u, {signal: ctl.signal, credentials: "omit", referrerPolicy: "no-referrer"}); if(!r.ok) return null; const j = await r.json(), pages = Object.values((j.query || {}).pages || {}).sort((a, b) => (a.index || 0) - (b.index || 0));
    const ok = pages.map(p => { const i = (p.imageinfo || [])[0]; if(!i || !i.thumburl || !/^image\/(jpeg|png)$/.test(i.mime || "")) return null; if((i.width || 0) < 500 || (i.height || 0) < 300) return null; const ratio = i.width / i.height; if(ratio < 0.6 || ratio > 2.6) return null;
      const m = i.extmetadata || {}, lic = picText(m.LicenseShortName && m.LicenseShortName.value); if(!lic || PIC_SKIP.test(p.title || "")) return null;
      return window.ccCleanImage({search, url: i.thumburl, page: i.descriptionurl, by: picText(m.Artist && m.Artist.value).slice(0, 80), lic, w: i.thumbwidth, h: i.thumbheight}); }).filter(x => x && x.url);
    return ok.length ? ok[(skip || 0) % ok.length] : null; }
  catch{ return null; } finally { clearTimeout(timer); } }
export const visSlot = i => `<div class="vis-slot" data-vis-i="${i}"></div>`;
const visBusy = {};
function slotHtml(t, i){ const has = t.diagram || (t.image && t.image.url);
  return `${has && window.ccVisualHtml ? window.ccVisualHtml(t) : ""}<div class="vis-btns">${t.image && t.image.url ? `<button class="btn sm" data-vis="next" data-i="${i}" ${visBusy[i] ? "disabled" : ""}>${visBusy[i] ? '<span class="spin"></span> Looking…' : "Different picture"}</button><button class="btn sm ghost" data-vis="rmpic" data-i="${i}">Remove picture</button>` : `<button class="btn sm" data-vis="add" data-i="${i}" ${visBusy[i] ? "disabled" : ""}>${visBusy[i] ? '<span class="spin"></span> Looking…' : icon("plus", 13) + " Add a picture"}</button>`}${t.diagram ? `<button class="btn sm ghost" data-vis="rmdg" data-i="${i}">Remove diagram</button>` : ""}</div>`; }
export async function paintVis(L){ const slots = $$("#main .vis-slot"); if(!slots.length) return; await loadVis(); slots.forEach(el => { const i = +el.dataset.visI, t = (L.teach || [])[i]; if(t) el.innerHTML = slotHtml(t, i); }); }
async function visAct(L, act, i, redraw){ const t = (L.teach || [])[i]; if(!t) return; const save = async msg => { try{ await saveLesson(L); toast(msg); }catch(e){ toast(e.status === 403 ? "Only the person who made it, or someone who can edit lessons, can change it." : "Couldn't save that.", true); } redraw(); };
  if(act === "rmpic"){ delete t.image; return save("Picture removed."); }
  if(act === "rmdg"){ delete t.diagram; return save("Diagram removed."); }
  const find = async (search, n, caption) => { visBusy[i] = true; redraw(); await loadVis(); const got = await picFind(search, n); visBusy[i] = false; if(!got){ toast("No picture found for that. Try other words.", true); return redraw(); } t.image = {...got, caption: caption || search, n}; return save("Picture changed. It goes into the PowerPoint and the student page too."); };
  if(act === "next") return find(t.image.search || t.title, (t.image.n || 0) + 1, t.image.caption);
  if(act === "add"){ const el = sheet({title: "Add a picture", sub: "From Wikimedia Commons, with the credit shown under it.", body: `<form id="picForm"><label class="field">What should it show?<input class="in" id="picQ" maxlength="80" value="${esc(String(t.title || "").slice(0, 60))}" autocomplete="off"></label><label class="field">Caption <span class="muted">(optional)</span><input class="in" id="picC" maxlength="120" autocomplete="off"></label><p class="small muted">Only these search words are sent. Nothing about your learners.</p><div style="display:flex;justify-content:flex-end"><button class="btn pri">Find a picture</button></div></form>`});
    el.querySelector("#picQ").select(); el.addEventListener("submit", e => { e.preventDefault(); const q = el.querySelector("#picQ").value.trim(), c = el.querySelector("#picC").value.trim(); if(!q) return; closeSheet(); find(q, 0, c); }); } }

/* ---------- check the facts ---------- */
let factBusy = false;
function factParts(d){ const teach = (d.teach || []).filter(t => t && (t.title || t.explain)); if(teach.length) return teach.map((t, i) => ({part: i + 1, title: t.title, explain: t.explain, points: t.points, terms: t.terms, example: t.example, ask: t.ask, answer: t.answer}));
  const out = []; if(d.starter) out.push({title: "Starter: " + (d.starter.title || ""), text: d.starter.prompt, answers: d.starter.answers}); (d.tasks || []).forEach((t, i) => out.push({title: `Task ${i + 1}: ${t.title}`, goal: t.goal, steps: t.steps, tip: t.tip})); if((d.quiz || []).length) out.push({title: "Exit quiz", questions: d.quiz.map(q => ({q: q.q, options: q.options, rightAnswer: (q.options || [])[q.answer], why: q.why}))}); return out.map((x, i) => ({part: i + 1, ...x})); }
function factPrompt(d, parts){ return `${imp.context(d)}

Below is the content of this lesson, written by an AI model. Check it as a careful subject expert would before it is taught.
Look for: facts that are wrong or out of date, figures, dates or names that look invented or that you cannot be confident are right, definitions that would lose marks, examples that do not show what they claim, quiz answers that are wrong or arguable, and anything that contradicts the unit's criteria.
Only flag real problems. If a part is sound, do not flag it. Never invent a problem to have something to say.

LESSON CONTENT (JSON, parts numbered from 1):
${JSON.stringify(parts)}

Reply with only this JSON:
{"flags": [{"part": number, "quote": string (the exact words in question, max 20 words), "problem": string (what is wrong or unsure, one sentence), "fix": string (what to say instead, or how to check it, one sentence), "level": "wrong" or "check"}]}
Use "wrong" when you are confident it is incorrect, and "check" when it may be right but the teacher should confirm it. Give an empty list if nothing needs flagging.`; }
async function factRun(L, redraw){ if(factBusy) return; const parts = factParts(L); if(!parts.length) return toast("There's nothing to check in this lesson yet.", true); factBusy = true; redraw();
  try{ const r = json(await ai(factPrompt(L, parts), {tool: "lesson", mins: 10})), s = v => String(v ?? "").trim();
    const flags = (Array.isArray(r && r.flags) ? r.flags : []).filter(f => f && s(f.problem)).slice(0, 12).map(f => ({part: Math.max(1, Math.min(parts.length, parseInt(f.part, 10) || 1)), title: s(parts[Math.max(1, Math.min(parts.length, parseInt(f.part, 10) || 1)) - 1].title).slice(0, 80), quote: s(f.quote).slice(0, 200), problem: s(f.problem).slice(0, 300), fix: s(f.fix).slice(0, 300), level: f.level === "wrong" ? "wrong" : "check"}));
    L.teachCheck = {at: Date.now(), flags}; await saveLesson(L); toast(flags.length ? `${flags.length} thing${flags.length === 1 ? "" : "s"} to look at.` : "Nothing flagged."); }
  catch(e){ toast(e.message || "Couldn't check the facts. Try again.", true); }
  factBusy = false; redraw(); }
function factHtml(d){ if(factBusy) return `<div class="fact"><span class="spin"></span> Checking the facts. This takes up to a minute.</div>`; const c = d.teachCheck; if(!c) return "";
  return `<div class="fact ${c.flags.length ? "has" : "ok"}"><div class="fact-h"><b>${c.flags.length ? `${c.flags.length} thing${c.flags.length === 1 ? "" : "s"} to look at` : "Nothing flagged"}</b><small>Checked ${esc(new Date(c.at).toLocaleString("en-GB", {day: "numeric", month: "short", hour: "2-digit", minute: "2-digit"}))}</small><button class="btn sm ghost" data-fact="clear" style="margin-left:auto">Hide</button></div>
    ${c.flags.length ? `<ul>${c.flags.map(f => `<li><span class="pill ${f.level === "wrong" ? "red" : "orange"}">${f.level === "wrong" ? "Likely wrong" : "Check this"}</span> <b>${esc(f.title || "Part " + f.part)}:</b> ${f.quote ? `<q>${esc(f.quote)}</q> ` : ""}${esc(f.problem)}${f.fix ? ` <span class="fact-fix"><b>Fix:</b> ${esc(f.fix)}</span>` : ""}</li>`).join("")}</ul><p class="small muted" style="margin:8px 0 0">Press Edit to correct it, then check again. Crafticulum AI can be wrong here too, so use your own judgement.</p>` : `<p class="small muted" style="margin:4px 0 0">Crafticulum AI found nothing to question. It's still worth a read through before you teach it.</p>`}</div>`; }

/* ---------- regenerate, keeping the parts you choose ---------- */
let regenBusy = false;
function regenOpen(L, done){ const ed = L.edited || {}, el = sheet({title: "Regenerate the lesson", sub: "The same unit, criteria and brief, written fresh.", body: ""});
  const paint = () => el.set(`<form id="rgForm"><p class="small muted" style="margin:0 0 6px">Tick what to keep as it is. The parts you've edited are ticked for you.</p>
    ${PARTS.map(([k, n]) => `<label class="rgk"><input type="checkbox" name="keep" value="${k}" ${ed[k] ? "checked" : ""} ${regenBusy ? "disabled" : ""}><span>${n}${ed[k] ? ' <span class="pill green">You edited this</span>' : ""}</span></label>`).join("")}
    <label class="field" style="margin-top:12px">Steer <span class="muted">(optional)</span><input class="in" id="rgSteer" maxlength="300" placeholder="For example: more practical, less writing" autocomplete="off" ${regenBusy ? "disabled" : ""}></label>
    <p class="small muted">The teaching content, pictures, student links and downloads stay as they are. The lesson as it is now is saved under Earlier versions, so you can bring it back.</p>
    <div style="display:flex;justify-content:flex-end"><button class="btn pri" ${regenBusy ? "disabled" : ""}>${regenBusy ? '<span class="spin"></span> Writing it again…' : "Regenerate"}</button></div></form>`);
  paint();
  el.addEventListener("submit", async e => { e.preventDefault(); if(regenBusy) return; const keepSet = new Set([...el.querySelectorAll('[name="keep"]:checked')].map(x => x.value)), steer = el.querySelector("#rgSteer").value.trim();
    if(keepSet.size === PARTS.length) return toast("Everything is ticked to keep, so there's nothing to regenerate.", true);
    regenBusy = true; paint();
    try{ const {redraft} = await import("./build.js?v=250"), nw = await redraft(L, steer), keys = PARTS.filter(([k]) => !keepSet.has(k)).flatMap(x => x[2]);
      imp.keep(L, [...keys, "edited", "teachCheck"], "Before regenerating"); keys.forEach(k => { if(nw[k] === undefined || nw[k] === null) { if(k !== "study") return; } L[k] = nw[k]; });
      const e2 = {...(L.edited || {})}; PARTS.forEach(([k]) => { if(!keepSet.has(k)) delete e2[k]; }); L.edited = e2; L.mkc = null; if(!keepSet.has("quiz")) delete L.quizRoom; delete L.teachCheck;
      await saveLesson(L); regenBusy = false; closeSheet(); toast(keepSet.size ? "Regenerated, keeping what you ticked. Undo is there if you want the old one back." : "Regenerated. Undo is there if you want the old one back."); done(); }
    catch(err){ regenBusy = false; paint(); toast(err.message || "Couldn't regenerate it. Try again.", true); } }); }

/* what sits under the Improve buttons */
export const more = d => `<div class="imp-more"><button class="btn sm" data-fact="run" ${factBusy ? "disabled" : ""}>${icon("check", 14)} Check the facts</button><button class="btn sm" data-regen>${icon("refresh", 14)} Regenerate the lesson</button></div>${factHtml(d)}`;
/* handle(e, L, redrawCard, reload): true if the click was one of ours */
export function handle(e, L, redrawCard, reload){ const v = e.target.closest("[data-vis]"); if(v){ visAct(L, v.dataset.vis, +v.dataset.i, () => paintVis(L)); return true; }
  const f = e.target.closest("[data-fact]"); if(f){ if(f.dataset.fact === "clear"){ delete L.teachCheck; saveLesson(L).catch(() => {}); redrawCard(); } else factRun(L, redrawCard); return true; }
  if(e.target.closest("[data-regen]")){ regenOpen(L, reload); return true; } return false; }
