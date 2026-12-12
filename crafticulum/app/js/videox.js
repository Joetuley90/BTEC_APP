/* Video lesson: Crafti talks a class through the lesson, slide by slide. The player is the same one the student pages use (video.js).
   Crafticulum AI can write a proper narration, which is kept with the lesson so students hear it too. */
import {S, esc, ai, json, toast, lessonById, saveLesson} from "./core.js?v=250";

const LIMIT = 140; let loading = null, busy = false;
const player = () => window.ccVideo ? Promise.resolve() : (loading = loading || new Promise((ok, no) => { const s = document.createElement("script"); s.src = "../video.js?v=2"; s.onload = ok; s.onerror = () => { loading = null; no(new Error("load")); }; document.head.appendChild(s); }));

function prompt(L){ const SL = window.ccVideo.slides(L), m = L.meta || {};
  const body = SL.map(s => { const k = s.kind, bits = [];
    if(k === "intro") bits.push("Title slide: " + s.title, s.unit ? "Unit: " + s.unit : "", ...(s.obj || []).map(o => o[0] + " will: " + o[1]));
    if(k === "starter") bits.push("Starter: " + s.title, s.prompt, ...(s.list || []));
    if(k === "teach") bits.push("Teaching slide: " + s.title, s.explain, ...(s.list || []).map(x => "- " + x), ...(s.terms || []).map(t => "Term: " + t.term + (t.meaning ? " = " + t.meaning : "")));
    if(k === "task") bits.push("Task: " + s.title, s.goal ? "Goal: " + s.goal : "", ...(s.list || []).map((x, j) => (j + 1) + ". " + x), s.mins ? "Time: " + s.mins + " minutes" : "");
    if(k === "quiz") bits.push("Quiz question: " + s.q, ...(s.opts || []).map((x, j) => "ABCDEFGH"[j] + ") " + x));
    if(k === "end") bits.push("Closing slide", s.recap);
    return `[${s.id}]\n` + bits.filter(Boolean).join("\n"); }).join("\n\n");
  return `Write the narration for a video lesson. Crafti, a friendly, clear presenter, talks a class through each slide below as if teaching it live. The learners are on ${m.course || "a course"}${m.level ? " at " + m.level : ""}.

Rules:
- One short script per slide, in spoken UK English, under ${LIMIT} words each. Plain sentences only: no markdown, no lists, no emoji, no stage directions.
- Explain the ideas with an example or two, don't just read the bullet points out.
- On task slides, tell them what to do and that the video will pause while they do it.
- On quiz slides, read the question and options out but never say the answer. The answer is revealed separately.
- The intro slide starts with "Hello, I'm Crafti." The closing slide sums up and says goodbye.
- Never use anyone's name.

Slides:
${body}

Reply with JSON only, like {"script": {"intro": "...", "starter": "..."}}, with one entry for every slide id in square brackets above.`; }

export async function open(id){ const it = lessonById(id), L = it && it.get(); if(!L) return toast("That lesson isn't here any more.", true);
  try{ await player(); }catch{ return toast("The video player couldn't load. Check your connection.", true); }
  const saved = L.video && L.video.script && typeof L.video.script === "object" ? {...L.video.script} : {}, canAI = !(S.me && S.me.demo);
  const note = () => !canAI ? "Crafti reads the lesson out using your device's own voice." : Object.keys(saved).length ? `Narration written by Crafticulum AI. Students hear it on their page too. <button type="button" data-vd="write">Write it again</button>` : `Crafti is reading the slides as they are. <button type="button" data-vd="write">Write a proper script with Crafticulum AI</button>`;
  window.ccVideo.open(L, {script: {...saved}, note: note(), onAction: async (k, v) => { if(k !== "write" || busy) return; busy = true; v.note("Crafticulum AI is writing the narration. It takes about a minute…"); try{ if(v.state().playing) v.play(); }catch{}
    try{ const r = json(await ai(prompt(L), {tool: "video", mins: 4})), sc = r && (r.script || r), keep = {};
      window.ccVideo.slides(L).forEach(s => { const t = sc && typeof sc[s.id] === "string" ? sc[s.id].replace(/\s+/g, " ").trim().slice(0, 1400) : ""; if(t) keep[s.id] = t; });
      if(!Object.keys(keep).length) throw new Error("empty");
      Object.keys(saved).forEach(x => delete saved[x]); Object.assign(saved, keep); const now = lessonById(id), cur = (now && now.get()) || L; cur.id = cur.id || id; cur.video = {script: keep, at: Date.now()}; await saveLesson(cur); v.setScript(keep); v.note(note()); toast("Narration written and kept with the lesson."); }
    catch(e){ v.note(`Crafticulum AI couldn't write it just now, so Crafti is reading the slides as they are. <button type="button" data-vd="write">Try again</button>`); }
    busy = false; }}); }

document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-video]"); if(!b) return; e.preventDefault(); open(b.dataset.video); });
export const button = L => `<button class="btn" data-video="${esc(L.id)}">▶ Video lesson</button>`;
