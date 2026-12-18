/* 3.24 Second Marker as a flow. A bar of five steps sits above the three panes and always shows where you are and the one thing to
   do next: set up, open the work, check, decide, finish. On a phone the three panes become three tabs you can swipe between.
   The J and K keys (or the arrows) walk the criteria, and Y and N decide the one you're on. Nothing here changes what is checked,
   what is decided or what is saved: it presses the same buttons the panes already have. */
import {$, $$, esc, icon} from "./core.js?v=330";
import {party} from "./flow.js?v=330";

const phone = () => matchMedia("(max-width:991px)").matches;
let get = null, was = null, cur = -1, pane = "", todoOnly = false, celebrated = "", seen = new Set(), seenFor = "";
const seenBy = new Map(), finishedFiles = new Set();   // kept for each file while Second Marker is open, so moving around a class set doesn't lose your place
/* Crafticulum AI's check fills in a Y or N for every criterion as a suggestion. A criterion only counts as decided here once the marker
   has looked at it: pressed its Y or N, or said the suggestions are right. Ones the marker decided with no AI check count straight away */
const sure = (s, c) => !!c.f && (!c.ai || seen.has(c.k));
const sureN = s => (s.crit || []).filter(c => sure(s, c)).length;
const PANES = [["setup", "Set up"], ["work", "The work"], ["decide", "Decide"]];

/* which step we're on, from what Second Marker knows right now */
function plan(s){ if(seenFor !== s.fileName){ seenFor = s.fileName; if(!seenBy.has(s.fileName)) seenBy.set(s.fileName, new Set()); seen = seenBy.get(s.fileName); } if(s.finished && s.fileName) finishedFiles.add(s.fileName);
  /* in a class set, what's next is the next piece of work that hasn't been saved or downloaded yet */
  const set = s.set || [], todo = set.map((n, i) => i).filter(i => i !== s.bi && !finishedFiles.has(set[i])), nextSet = todo.find(i => i > s.bi) ?? todo[0] ?? -1; const done = sureN(s), left = s.on - done, sugg = (s.crit || []).filter(c => c.f && c.ai && !seen.has(c.k)).length, steps = [
    ["Set up", !!s.unit, s.unit ? s.unitName : "Choose the unit"],
    ["Open the work", !!s.file, s.file ? s.fileName : "Pick or upload a file"],
    ["Check", s.checked, s.busy === "check" ? "Checking…" : s.checked ? "Checked by Crafticulum AI" : "Crafticulum AI reads it against the criteria"],
    ["Decide", s.on > 0 && left === 0, !s.on ? "A Y or N for each criterion" : sugg ? `${done} of ${s.on} checked by you` : `${done} of ${s.on} decided`],
    ["Finish", !!s.finished, s.finished ? "Saved" : "Feedback, then save or download"]];
  let at = steps.findIndex(x => !x[1]); if(at < 0) at = 4; if(at === 2 && !s.file) at = 1; if(at === 2 && done > 0 && left > 0) at = 3;
  const next = !s.unit ? ["unit", "Choose the unit"] : !s.file ? ["open", "Open some work"] : s.busy === "check" ? ["", "Checking…"] : s.busy ? ["", "Working…"]
    : !s.checked && s.decided === 0 ? ["check", "Check with Crafticulum AI"] : left > 0 ? ["decide", sugg ? `Review ${left} more` : `Decide ${left} more`]
    : !s.finished ? (s.canSave ? ["save", "Save it"] : ["record", "Download the record"]) : nextSet >= 0 ? ["nextset", `Next in the class set (${todo.length} left)`] : set.length ? ["none", "Class set finished"] : ["nextl", "Next learner"];
  return {steps, at, next, left, done, sugg, nextSet}; }
function html(s){ const p = plan(s), pc = s.on ? Math.round(p.done / s.on * 100) : 0;
  return `<ol class="mf-steps">${p.steps.map(([n, done, sub], i) => `<li><button type="button" class="mf-s${i === p.at ? " on" : ""}${done ? " done" : ""}" data-mfstep="${i}" ${i === p.at ? 'aria-current="step"' : ""} title="${esc(sub)}"><i>${done ? icon("check", 13) : i + 1}</i><span><b>${n}</b><small>${esc(sub)}</small></span></button></li>`).join("")}</ol>
    <div class="mf-r">${s.on ? `<span class="mf-ring" style="--p:${pc}" title="${p.done} of ${s.on} ${p.sugg ? "checked by you" : "decided"}"><b>${p.done}/${s.on}</b></span>` : ""}
      ${s.grade ? `<span class="pill ${/Not/.test(s.grade) ? "red" : "green"} mf-grade">${esc(s.grade)}</span>` : ""}
      ${s.on && p.left > 0 && p.done > 0 ? `<button type="button" class="btn sm mf-todo${todoOnly ? " on" : ""}" data-mftodo aria-pressed="${todoOnly}">Only what's left</button>` : ""}
      ${p.sugg && p.left > 0 ? `<button type="button" class="btn sm" data-mfallok title="Counts every suggestion as checked by you">I agree with the rest</button>` : ""}
      <button type="button" class="btn pri mf-next" data-mfnext="${p.next[0]}" ${p.next[0] && p.next[0] !== "none" ? "" : "disabled"}>${p.next[0] ? "" : '<span class="spin"></span> '}${esc(p.next[1])}${p.next[0] && p.next[0] !== "none" ? " " + icon("next", 15) : p.next[0] === "none" ? " " + icon("check", 15) : ""}</button></div>`; }
const tabsHtml = s => `<div class="mf-panes" role="tablist" aria-label="Parts of Second Marker">${PANES.map(([k, n]) => `<button type="button" role="tab" data-mfpane="${k}" aria-selected="${pane === k}" class="${pane === k ? "on" : ""}">${n}${k === "decide" && s.on ? ` <b>${sureN(s)}/${s.on}</b>` : ""}</button>`).join("")}</div>`;
export function bar(state){ get = state; const s = state(); if(!pane) pane = s.file ? (s.checked ? "decide" : "work") : "setup"; was = s; return `<div class="mf" id="mfBar">${html(s)}</div><div id="mfTabs">${tabsHtml(s)}</div>`; }

/* ---------- keeping it in step with the panes ---------- */
function setPane(k, quiet){ pane = k; const m = $(".mark3"); if(m) m.dataset.pane = k; $$("[data-mfpane]").forEach(b => { const on = b.dataset.mfpane === k; b.classList.toggle("on", on); b.setAttribute("aria-selected", on); }); if(!quiet && phone()) window.scrollTo({top: 0}); }
const crits = () => $$(".mark3 .crits .crit");
function mark(scroll){ const list = crits(); list.forEach((c, i) => c.classList.toggle("cur", i === cur)); const c = list[cur]; if(c && scroll) c.scrollIntoView({block: "nearest", behavior: "smooth"}); }
const codeOf = c => { const x = c && c.querySelector("[data-on]"); return x ? x.dataset.on : ""; };
/* the first criterion that's ticked to be checked and that the marker hasn't settled yet */
const undecided = () => { const s = get ? get() : {crit: []}, by = Object.fromEntries((s.crit || []).map(c => [c.k, c])); return crits().findIndex(c => { const o = by[codeOf(c)]; return o && !sure(s, o); }); };
function tint(s){ const by = Object.fromEntries((s.crit || []).map(c => [c.k, c])); crits().forEach(c => { const o = by[codeOf(c)], ok = !!(o && sure(s, o)); c.classList.toggle("mf-seen", ok); c.classList.toggle("mf-sugg", !!(o && o.f && !ok)); }); }
export function refresh(){ if(!get) return; const s = get(), b = $("#mfBar"); if(!b) return; b.innerHTML = html(s); const t = $("#mfTabs"); if(t) t.innerHTML = tabsHtml(s);
  const m = $(".mark3"); if(m){ m.dataset.pane = pane; const c = m.querySelector(".crits"); if(c) c.classList.toggle("mf-todoonly", todoOnly && s.on - sureN(s) > 0); } tint(s);
  /* move a phone to the part that's just become useful */
  if(was){ if(!was.file && s.file) setPane("work", true); else if(!was.checked && s.checked && s.busy !== "check") setPane("decide", true); else if(was.file && !s.file) setPane("setup", true);
    if(!was.finished && s.finished && celebrated !== s.fileName){ celebrated = s.fileName; party(); } }
  if(was && was.fileName !== s.fileName) cur = -1; was = s; if(cur >= crits().length) cur = -1; mark(false); }

function step(i){ const s = get(); if(i === 0){ setPane("setup"); const u = $("#unitSel"); if(u){ u.scrollIntoView({block: "center", behavior: "smooth"}); u.focus({preventScroll: true}); } return; }
  if(i === 1){ setPane(s.file ? "work" : "setup"); const el = s.file ? $("#paperWrap") : ($("#drFiles") || $(".drop")); if(el) el.scrollIntoView({block: "center", behavior: "smooth"}); if(!s.file) flash($(".drop")); return; }
  setPane("decide"); const el = i === 2 ? $("#check") : i === 3 ? (crits()[Math.max(0, undecided())] || $(".crits")) : ($("#saveDrive") || $("#dlRec") || $("#overall")); if(el){ el.scrollIntoView({block: "center", behavior: "smooth"}); flash(el); } }
function flash(el){ if(!el) return; el.classList.remove("mf-flash"); void el.offsetWidth; el.classList.add("mf-flash"); }
function next(k){ const s = get(), press = q => { const b = $(q); if(b && !b.disabled){ b.click(); return true; } return false; };
  if(k === "unit") return step(0); if(k === "open") return step(1);
  if(k === "check"){ setPane("decide"); if(!press("#check")) step(2); return; }
  if(k === "decide"){ setPane("decide"); const i = undecided(); if(i >= 0){ cur = i; mark(true); const y = crits()[i].querySelector(".yn .y"); if(y) y.focus({preventScroll: true}); } return; }
  if(k === "save"){ setPane("decide"); if(!press("#saveDrive")) step(4); return; }
  if(k === "record"){ setPane("decide"); if(press("#dlRec") && !$(".gapsh")) done(); return; }
  if(k === "nextset") return void press(`.cset[data-bi="${plan(s).nextSet}"]`); if(k === "nextl"){ if(!press("#nextL")) step(1); } }
/* a record or marked PDF downloaded counts as finished too */
let onDone = null; const done = () => { if(onDone) onDone(); refresh(); };

export function wire(main, finished){ onDone = finished; const m = $(".mark3"); if(m) m.dataset.pane = pane; if(main._mf) return; main._mf = true;
  main.addEventListener("click", e => { if(!$("#mfBar")) return; const b = e.target.closest("button"); if(!b) return; const d = b.dataset;
    if(d.mfstep != null) return step(+d.mfstep); if(d.mfnext) return next(d.mfnext); if(d.mfpane) return setPane(d.mfpane); if(d.mftodo != null){ todoOnly = !todoOnly; return refresh(); } if(d.mfallok != null){ (get().crit || []).forEach(c => { if(c.f) seen.add(c.k); }); return refresh(); }
    if(b.id === "dlRec" || b.id === "dlPdf") return void setTimeout(() => { if(!$(".gapsh")) done(); }, 0);   /* not if Second Marker stopped to ask about open criteria (3.30) */
    const c = b.closest(".crits .crit"); if(c){ cur = crits().indexOf(c); setTimeout(() => mark(false), 0); } });
  /* J and K (or the arrows) walk the criteria; Y and N decide the one you're on and move to the next one still to do */
  document.addEventListener("keydown", e => { if(!location.hash.startsWith("#marking") || !$("#mfBar") || e.ctrlKey || e.metaKey || e.altKey) return; const t = e.target; if(/INPUT|TEXTAREA|SELECT/.test(t.tagName || "") || t.isContentEditable || document.querySelector(".tsheet, dialog[open]")) return;
    const k = e.key.toLowerCase(), list = crits(); if(!list.length) return;
    if(k === "j" || k === "k" || ((k === "arrowdown" || k === "arrowup") && cur >= 0 && !t.closest("#paperWrap"))){ e.preventDefault(); const dn = k === "j" || k === "arrowdown"; cur = cur < 0 ? Math.max(0, undecided()) : Math.max(0, Math.min(list.length - 1, cur + (dn ? 1 : -1))); if(phone()) setPane("decide", true); return mark(true); }
    if((k === "y" || k === "n") && cur >= 0 && list[cur]){ const b = list[cur].querySelector(".yn ." + k); if(!b) return; e.preventDefault(); const code = codeOf(list[cur]);
      /* the key that matches what's already there confirms it. The other key changes it. Either way it's now the marker's decision */
      if(b.getAttribute("aria-pressed") === "true"){ seen.add(code); refresh(); } else b.click(); setTimeout(() => { const i = undecided(); if(i >= 0){ cur = i; mark(true); } else mark(false); }, 30); }
    if(k === "escape" && cur >= 0){ cur = -1; mark(false); } });
  /* swipe between the three parts on a phone. Not from inside the work, where a sideways drag selects words */
  let x0 = 0, y0 = 0, ok = false; main.addEventListener("touchstart", e => { ok = phone() && !!$("#mfBar") && !!e.target.closest(".mark3") && !e.target.closest("#paper, input, textarea, select, .yn, .files, .qm-bar, #mkQm"); if(ok){ x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; } }, {passive: true});
  main.addEventListener("touchend", e => { if(!ok) return; ok = false; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; if(Math.abs(dx) < 80 || Math.abs(dy) > Math.abs(dx) * .5) return; const i = PANES.findIndex(p => p[0] === pane) + (dx < 0 ? 1 : -1); if(PANES[i]) setPane(PANES[i][0]); }, {passive: true}); }
export function leave(){ cur = -1; was = null; todoOnly = false; }
/* a tap on the Y or N that Crafticulum AI already suggested agrees with it. Before 3.24 that tap cleared the decision */
export const touch = k => { seen.add(k); };
export function confirm(k){ const s = get ? get() : null, c = s && (s.crit || []).find(x => x.k === k); if(c && c.f && c.ai && !seen.has(k)){ seen.add(k); return true; } return false; }
/* 3.30: what hasn't been settled yet. none: no Y or N at all. sugg: Crafticulum AI's suggestion, not looked at by the marker */
export function gaps(){ const s = get ? get() : null, C = (s && s.crit) || []; return {none: C.filter(c => !c.f).map(c => c.k), sugg: C.filter(c => c.f && c.ai && !seen.has(c.k)).map(c => c.k)}; }
/* go to the first criterion that still needs the marker */
export function toFirstGap(){ const i = undecided(); if(i < 0) return; setPane("decide"); cur = i; mark(true); const c = crits()[i]; flash(c); const b = c && c.querySelector(".yn button"); if(b) b.focus({preventScroll: true}); }
/* for the panes: has the marker settled every criterion that's being checked? */
export const allSure = () => { const s = get ? get() : null; return !!s && s.on > 0 && sureN(s) === s.on; };
