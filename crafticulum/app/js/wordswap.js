/* 3.29: the part of the institution's own words that changes the page. It's only loaded for an institution that has
   set its words (words.js asks for it), so everyone else doesn't carry it.
   It only touches Crafticulum's own wording: never what someone typed, a learner's work, a lesson's content or what Crafti wrote. */
import {S, classes, lessons} from "./core.js?v=330";
import {subjects} from "./subjects.js?v=330";
import {words, plural} from "./words.js?v=330";

const SKIP = "textarea,input,select,option,script,style,pre,code,[contenteditable],[data-raw],.doc,.paper,.paper-wrap,.msg,.slide,.strip-slides,.callout,.lcard b,#party";
/* 3.29: "lesson" and "class" or "group" change across the app too, not only in the menus. Those words turn up in what people
   have typed far more than "learner" does (a group called Class 7A, a lesson called Lesson 3), so they only change:
     - in parts of a page that are Crafticulum's own wording (CHROME): headings, buttons, labels, tabs, hints, empty pages, messages
     - never in the parts that show someone's content (DATA): lesson and unit titles, criteria, sequences, notes
     - and never inside a name the app knows: a group, a lesson, a subject, a unit, a criterion, a department (kept()) */
const CHROME = "#side,#hubs,.tabbar,#qa,#top,#toasts,#finder,.ph,.sec,.card-h,.eh,.empty,.btn,button,label,.lf,.field,th,.kpi,.pill,.prop,.mtabs,.stabs,.seg,.srow,.small,small,.jbar,.su-nudge,.su-strip,.mbbar,.kvrow,.hello,.plh-top p,.pln small,.swk summary,.pm-list,.ddm-p,.atile,.qa-i,.cols,.panel-h,.pquick,h2,h3,.dring,.tlc-l,.bring,.wksum,.wktray-h,.wktray-tip,.wkc-t em,.hero,.tiles,.rc-tags,.snote span,.rgmore summary,.sess,.lrail,.ltime,.lgo,.dk-rail,.mf-s,.mf-next,.regbar,.callw,.su-todo,.plh-rings,.ring,.tcomp h2,.retro";
const DATA = ".mbh,.crit,.crit-list,.sqrow .sbody b,.sqrow .sbody p,.sline,.mbone-r,.lcard,.rcard b,.librow b,.utab,.tog summary,.rsbar,.hbar,.wkc b,.wkc a,.wkl,.nowc b,.need,.flagrow,.note,.chat,.grp,.mbname,.rsp,.asgc,.cr-o,.chipb";
let obs = null, map = null, chain = false, keptAt = 0, keptList = [];
/* map: the word in the app -> [one, many, everywhere?]. "class" and "group" both mean the institution's word for a group */
function build(){ const w = words(), m = {}, put = (from, one, many, wide) => { if(one && one !== from) m[from] = [one, many || plural(one), wide]; };
  put("learner", w.learner, w.learners, true); put("teacher", w.teacher, "", true); put("lesson", w.lesson, "", false); put("group", w.group, "", false); put("class", w.group, "", false); map = m; chain = Object.values(m).some(r => !!m[r[0]]); }
const RE = /\b(learner|teacher|lesson|group|class)(e?s)?\b/gi, TEST = /earner|eacher|esson|lass|roup/i;
/* phrases where the word means something else: year groups, group work, a class set (Second Marker), the whole class */
const BEFORE = /(?:^|[\s(>])(year|small|age|tutor|whole|first|working|focus|pair and|basketball)[\s-]+$/i;
const AFTER = {group: /^[\s-]+(work|task|project|of|chat|discussion|activity|size)s?\b/i, class: /^[\s-]*(set|team|channel|code|work|room|notebook)s?\b/i};
function swap(t, wide){ return t.replace(RE, (m, word, s, at, str) => { const k = word.toLowerCase(), r = map[k]; if(!r || (!wide && !r[2])) return m;
  if(k === "group" || k === "class"){ if(BEFORE.test(str.slice(Math.max(0, at - 14), at)) || AFTER[k].test(str.slice(at + m.length, at + m.length + 14))) return m; }
  const v = s ? r[1] : r[0]; return m.length > 1 && m === m.toUpperCase() ? v.toUpperCase() : m[0] === m[0].toUpperCase() ? v[0].toUpperCase() + v.slice(1) : v; }); }
/* names the app knows that happen to hold one of the words. They're left exactly as written */
function kept(){ if(Date.now() - keptAt < 4000) return keptList; keptAt = Date.now(); const out = new Set(), add = v => { v = String(v || "").trim(); if(v.length > 3 && TEST.test(v)) out.add(v); };
  try{ classes().forEach(c => { add(c.name); (c.learners || []).forEach(l => add(l.name)); }); lessons().forEach(l => add(l.title)); (S.depts || []).forEach(d => add(d.name)); add((S.me || {}).collegeName); add((S.me || {}).name); add((S.me || {}).deptName);
    Object.keys(S.docs || {}).filter(k => /\/seqs\//.test(k)).forEach(k => { try{ const q = JSON.parse(S.docs[k].json); (q.rows || []).forEach(r => { add(r.title); add(r.focus); }); }catch{} });   /* planned lessons that aren't built yet */
    subjects().forEach(L => { add(L.s); add(L.l); (L.u || []).forEach(u => { add(u.t); (u.c || []).forEach(c => add(c[1])); }); }); }catch{}
  keptList = [...out].sort((a, b) => b.length - a.length); return keptList; }
function change(t, wide){ const K = kept().filter(s => t.includes(s)); if(!K.length) return swap(t, wide);
  let parts = [t]; for(const s of K) parts = parts.flatMap(x => typeof x !== "string" ? [x] : x.split(s).flatMap((y, i, a) => i < a.length - 1 ? [y, {s}] : [y]));
  return parts.map(x => typeof x === "string" ? swap(x, wide) : x.s).join(""); }
const wideAt = p => !!p.closest(CHROME) && !p.closest(DATA);
/* a piece of text is only ever changed once. Without this, a word that is also one of the app's own (an institution that calls a lesson a "class") would be changed again on the next look */
const done = new WeakMap();
function fix(n){ const t = n.nodeValue; if(!t || t.length < 5 || !TEST.test(t) || done.get(n) === t || (chain && done.has(n))) return; const p = n.parentElement; if(!p) return;
  if(p.tagName === "OPTION" && p.value === "" && !p.closest("[data-raw]")){ const o = change(t, true); done.set(n, o); if(o !== t) n.nodeValue = o; return; }   /* "All groups", "Pick a group": the first line of a list is the app's wording, the rest are names */
  if(p.closest(SKIP)) return; const o = change(t, wideAt(p)); done.set(n, o); if(o !== t) n.nodeValue = o; }
function walk(root){ if(!root) return; if(root.nodeType === 3) return fix(root); if(root.nodeType !== 1) return; if(root.closest(SKIP)){ if(root.tagName === "SELECT" || root.tagName === "OPTION") [...(root.tagName === "OPTION" ? [root] : root.options)].forEach(o => o.value === "" && o.firstChild && o.firstChild.nodeType === 3 && fix(o.firstChild)); return; }
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), list = []; while(tw.nextNode()) list.push(tw.currentNode); list.forEach(fix);
  [root, ...root.querySelectorAll("[placeholder],[aria-label],[data-th]")].forEach(el => { if(!el.getAttribute || el.closest("[data-raw],.doc,.paper,.paper-wrap,.msg,.slide,.callout,[contenteditable]")) return;
    for(const a of ["placeholder", "aria-label", "data-th"]){ const v = el.getAttribute(a); if(v && TEST.test(v)){ const o = change(v, a !== "aria-label" && !el.closest(DATA)); if(o !== v) el.setAttribute(a, o); } } }); }
/* a line of the app's own wording in the institution's words, for places that aren't on the page (the tab's title) */
export const say = t => { if(!map) build(); return Object.keys(map).length ? change(String(t), true) : String(t); };
/* call once the account is loaded, and again when the set-up changes */
export function apply(){ build(); keptAt = 0; if(obs){ obs.disconnect(); obs = null; } if(!Object.keys(map).length || typeof MutationObserver === "undefined") return;
  walk(document.body); obs = new MutationObserver(ms => { for(const m of ms){ if(m.type === "characterData") fix(m.target); else m.addedNodes.forEach(walk); } });
  obs.observe(document.body, {childList: true, subtree: true, characterData: true}); }

