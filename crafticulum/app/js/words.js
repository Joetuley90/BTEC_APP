/* 3.20 The institution's own words. Once it's set up, the app says "pupils" or "students" where it would say "learners", and "lecturer" or
   "tutor" where it would say "teacher". The menus also use its words for a lesson and a class.
   It only touches Crafticulum's own wording: never what someone typed, a learner's work, a lesson's content or what Crafti wrote. */
import {S, $, esc, icon} from "./core.js?v=322";
export const plural = w => { w = String(w || ""); if(!w) return ""; if(w === "child") return "children"; if(/(s|x|ch|sh)$/.test(w)) return w + "es"; if(/[^aeiou]y$/.test(w)) return w.slice(0, -1) + "ies"; return w + "s"; };

const SKIP = "textarea,input,select,option,script,style,pre,code,[contenteditable],[data-raw],.doc,.paper,.paper-wrap,.msg,.slide,.strip-slides,.callout,.lcard b,#party";
const MENUS = "#side,#hubs,.tabbar,#qa";
let obs = null, all = null, menus = null;
export const words = () => { const s = S.me && S.me.setup; return s && s.done && s.words ? s.words : {}; };
/* the word to use in code: W("learners"), W("Learner") */
export function W(k){ const w = words(), low = k.toLowerCase(), base = {learner: w.learner, learners: w.learners || plural(w.learner), group: w.group, groups: plural(w.group), lesson: w.lesson, lessons: plural(w.lesson), teacher: w.teacher, teachers: plural(w.teacher)}[low] || low;
  return k[0] === k[0].toUpperCase() ? base[0].toUpperCase() + base.slice(1) : base; }

const rule = (from, one, many) => !one || one === from ? null : [new RegExp("\\b(" + from[0].toUpperCase() + "|" + from[0] + ")" + from.slice(1) + "(e?s)?\\b", "g"), one, many || plural(one)];
function build(){ const w = words(); all = [rule("learner", w.learner, w.learners), rule("teacher", w.teacher)].filter(Boolean);
  menus = [...all, rule("lesson", w.lesson), w.group && w.group !== "class" ? [/\b(C|c)lass(es)?\b/g, w.group, plural(w.group)] : null].filter(Boolean); }
const swap = (t, rules) => { let o = t; for(const [re, one, many] of rules) o = o.replace(re, (m, first, s) => { const v = s ? many : one; return first === first.toUpperCase() ? v[0].toUpperCase() + v.slice(1) : v; }); return o; };
const TEST = /earner|eacher|esson|lass/;
function fix(n){ const t = n.nodeValue; if(!t || t.length < 5 || !TEST.test(t)) return; const p = n.parentElement; if(!p || p.closest(SKIP)) return; const rules = p.closest(MENUS) ? menus : all; if(!rules.length) return; const o = swap(t, rules); if(o !== t) n.nodeValue = o; }
function walk(root){ if(!root) return; if(root.nodeType === 3) return fix(root); if(root.nodeType !== 1 || root.closest(SKIP)) return;
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), list = []; while(tw.nextNode()) list.push(tw.currentNode); list.forEach(fix);
  if(all.length) [root, ...root.querySelectorAll("[placeholder],[aria-label]")].forEach(el => { if(!el.getAttribute || el.closest("[data-raw],.doc,.paper,.paper-wrap,.msg,.slide,.callout,[contenteditable]")) return;
    for(const a of ["placeholder", "aria-label"]){ const v = el.getAttribute(a); if(v && TEST.test(v)){ const o = swap(v, all); if(o !== v) el.setAttribute(a, o); } } }); }
/* call once the account is loaded, and again when the set-up changes */
export function applyWords(){ build(); if(obs){ obs.disconnect(); obs = null; } if(!menus.length || typeof MutationObserver === "undefined") return;
  walk(document.body); obs = new MutationObserver(ms => { for(const m of ms){ if(m.type === "characterData") fix(m.target); else m.addedNodes.forEach(walk); } });
  obs.observe(document.body, {childList: true, subtree: true, characterData: true}); }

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
