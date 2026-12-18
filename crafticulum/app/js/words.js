/* 3.20 The institution's own words. Once it's set up, the app says "pupils" or "students" where it would say "learners", and "lecturer" or
   "tutor" where it would say "teacher". From 3.29 its words for a lesson and a class are used across the app too (wordswap.js).
   It only touches Crafticulum's own wording: never what someone typed, a learner's work, a lesson's content or what Crafti wrote. */
import {S, $, esc, icon} from "./core.js?v=330";
export const plural = w => { w = String(w || ""); if(!w) return ""; if(w === "child") return "children"; if(/(s|x|ch|sh)$/.test(w)) return w + "es"; if(/[^aeiou]y$/.test(w)) return w.slice(0, -1) + "ies"; return w + "s"; };

export const words = () => { const s = S.me && S.me.setup; return s && s.done && s.words ? s.words : {}; };
/* the word to use in code: W("learners"), W("Learner") */
export function W(k){ const w = words(), low = k.toLowerCase(), base = {learner: w.learner, learners: w.learners || plural(w.learner), group: w.group, groups: plural(w.group), lesson: w.lesson, lessons: plural(w.lesson), teacher: w.teacher, teachers: plural(w.teacher)}[low] || low;
  return k[0] === k[0].toUpperCase() ? base[0].toUpperCase() + base.slice(1) : base; }

/* the page is changed by wordswap.js, fetched only when the institution has words of its own */
let eng = null, asked = null;
const has = () => { const w = words(); return ["learner", "teacher", "lesson", "group"].some(k => w[k]); };
/* call once the account is loaded, and again when the set-up changes */
export function applyWords(){ if(eng) return eng.apply(); if(!has()) return; asked = asked || import("./wordswap.js?v=330").then(m => { eng = m; m.apply(); }).catch(() => { asked = null; }); return asked; }
/* a line of the app's own wording in the institution's words, for places that aren't on the page (the tab's title) */
export const say = t => eng ? eng.say(t) : String(t);

/* ---------- the set-up, offered on other pages ---------- */
/* Today offers the set-up to a manager whose institution hasn't done it */
export function nudge(){ const m = S.me || {}; if(m.demo || !m.college || !["owner", "superadmin"].includes(m.role) || (m.role === "superadmin" && m.inside === false) || (m.setup && m.setup.done)) return ""; try{ if(+localStorage.getItem("cc_setup_later") > Date.now() - 6048e5) return ""; }catch{}
  return `<section class="su-nudge" id="suNudge"><div><b>Set up ${esc(m.collegeName || "your institution")}</b><p>Tell Crafticulum who you teach, what you teach to and the words you use. It takes about three minutes and every teacher starts from it.</p></div>
    <div class="su-nudge-a"><a class="btn pri" href="#setup">Start the set-up</a><button type="button" class="btn ghost" data-sulater>Later</button></div></section>`; }
export function nudgeWire(main){ if(main._sun) return; main._sun = true; main.addEventListener("click", e => { if(!e.target.closest("[data-sulater]")) return; try{ localStorage.setItem("cc_setup_later", String(Date.now())); }catch{} const n = $("#suNudge"); if(n) n.remove(); }); }
/* a line for Institution settings */
const n = (c, w) => c + " " + w + (c === 1 ? "" : "s");
export function strip(){ const s = (S.me && S.me.setup) || {}, k = String(s.kindName || "").replace(/^an? /, ""), cap = k ? k[0].toUpperCase() + k.slice(1) : "";
  return `<a class="su-strip${s.done ? " ok" : ""}" href="#setup"><span class="su-strip-i">${icon(s.done ? "check" : "subjects", 18, "#fff")}</span><span><b>${s.done ? "Your institution's set-up" : "Set up your institution"}</b><small>${s.done ? esc([cap, n((s.stages || []).length, "stage"), n((s.subjects || []).length, "subject")].filter(Boolean).join(" · ")) : "Who you teach, what you teach to, your subjects and your words. About three minutes."}</small></span><span class="su-strip-g">${s.done ? "Change" : "Start"} ›</span></a>`; }
