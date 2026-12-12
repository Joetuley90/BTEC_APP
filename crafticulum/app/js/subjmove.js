/* Subjects, the two big moves. Move or rename: a subject and level goes under another subject (or gets a new name) everywhere it's used:
   lessons, plans, class marks, quiz results (store.php subjectrename). Split by subject: a super admin gives some subjects a department
   of their own (auth.php deptsplit). Both show what will happen first, keep a copy of everything they touch, and can be undone. */
import {S, $, esc, store, auth, toast, isLead, isSuper, loadAll} from "./core.js?v=249";
import {subjects} from "./subjects.js?v=249";
import {UNITS as BUILTIN} from "./units.js?v=249";
import {sheet, closeSheet} from "./ui.js?v=249";
import {go} from "./main.js?v=249";

const ERR = {exists: "There's already a subject with that name and level. Change one of them.", same: "That's the name it has now.", name: "Give it a subject and a level.", noperm: "Only the department's leaders can do this.", not_found: "That subject has changed. Reload the page and try again.", subjects: "Tick at least one subject to move.", all: "Leave at least one subject behind.", units: "There are no subjects to split.", none: "There's nothing to undo."};
const say = e => ERR[e && e.code] || "Couldn't do that just now. Nothing was changed. Try again.";
const n = (k, one, many) => `${k} ${k === 1 ? one : many || one + "s"}`;
let renames = null;

export function card(){ const names = [...new Set(subjects().map(x => x.s))], undo = isSuper() && S.conf && S.conf.splitUndo;
  return `<div id="sjUndo"></div>${isSuper() && (names.length > 1 || undo) ? `<div class="card card-b" style="margin-top:14px"><div class="srow" style="border:0;padding:0"><div><b>Split ${esc((S.me && S.me.deptName) || "this department")} by subject</b><small>${names.length > 1 ? `It teaches ${names.length} subjects. A new department can take some of them, with their lessons, plans and classes. Everyone stays in both.` : "It teaches one subject now."}</small></div><span style="display:flex;gap:6px;flex-wrap:wrap">${names.length > 1 ? `<button class="btn sm" data-sm="split">Split by subject</button>` : ""}${undo ? `<button class="btn sm ghost" data-sm="splitundo">Undo the last split</button>` : ""}</span></div></div>` : ""}`; }
export async function after(){ if(!isLead()) return; try{ if(!renames) renames = (await store("deptsubjects")).renames || []; }catch{ renames = []; } const box = $("#sjUndo"), last = renames[renames.length - 1]; if(box && last) box.innerHTML = `<p class="small muted" style="margin:12px 2px 0">Last move: ${esc(last.from.join(" "))} became ${esc(last.to.join(" "))}. <button class="btn sm ghost" data-sm="undo">Undo it</button></p>`; }

function moveOpen(x){ const others = [...new Set(subjects().map(z => z.s))].filter(z => z !== x.s); let plan = null, busy = false, err = "", f = {to: others[0] || "", name: x.s, l: x.l, how: others.length ? "under" : "name"};
  const sh = sheet({title: "Move or rename", sub: x.s + " · " + x.l, body: ""});
  const target = () => ({s: (f.how === "under" ? f.to : f.name).trim(), l: f.l.trim()});
  const paint = () => { const t = target(); sh.set(`<div class="seg" role="group" aria-label="What to do" style="margin-bottom:12px">${others.length ? `<button data-mvh="under" aria-pressed="${f.how === "under"}">Move under another subject</button>` : ""}<button data-mvh="name" aria-pressed="${f.how === "name"}">Rename it</button></div>
    ${f.how === "under" ? `<label class="field">Subject<select class="in" id="mvTo">${others.map(o => `<option ${o === f.to ? "selected" : ""}>${esc(o)}</option>`).join("")}</select></label>` : `<label class="field">Subject name<input class="in" id="mvName" maxlength="80" value="${esc(f.name)}"></label>`}
    <label class="field">Level or qualification name<input class="in" id="mvL" maxlength="80" value="${esc(f.l)}"></label>
    <p class="small muted">${f.how === "under" ? `${esc(x.s)} ${esc(x.l)} becomes a level of ${esc(f.to)}. Give it a level name that says what it is, such as "Level 3 Esports".` : "The new name is used everywhere straight away."}</p>
    ${err ? `<p class="small" style="color:var(--red)">${esc(err)}</p>` : ""}
    ${plan ? `<div class="callout blue"><span>↪</span><div><b>What will happen</b><ul><li>${esc(x.s)} ${esc(x.l)} becomes <b>${esc(t.s)} ${esc(t.l)}</b>.</li><li>${n(plan.lessons || 0, "lesson")}, ${n(plan.plans || 0, "plan")} and ${n(plan.classes || 0, "class' marks", "classes' marks")} move with it${plan.other ? `, plus ${n(plan.other, "other record")}` : ""}.</li><li>A copy of everything it touches is kept, and you can undo it from this page.</li></ul></div></div>` : ""}
    <button class="btn pri" data-mv="go" ${busy ? "disabled" : ""}>${busy ? '<span class="spin"></span> Working…' : plan ? (f.how === "under" ? "Move it" : "Rename it") : "See what will happen"}</button>`); };
  paint();
  sh.body.oninput = e => { const t = e.target; if(t.id === "mvName") f.name = t.value; else if(t.id === "mvL") f.l = t.value; else return; if(plan){ plan = null; paint(); const el = document.getElementById(t.id); if(el){ el.focus(); el.setSelectionRange(el.value.length, el.value.length); } } };
  sh.body.onchange = e => { if(e.target.id === "mvTo"){ f.to = e.target.value; plan = null; paint(); } };
  sh.body.onclick = async e => { const b = e.target.closest("button"); if(!b) return; if(b.dataset.mvh){ f.how = b.dataset.mvh; plan = null; err = ""; return paint(); } if(!b.dataset.mv || busy) return;
    const to = target(), from = {s: x.s, l: x.l || ""}; if(!to.s || !to.l){ err = ERR.name; return paint(); } if(subjects().some(z => z.s === to.s && z.l === to.l)){ err = to.s === x.s && to.l === x.l ? ERR.same : `${to.s} already has a level called ${to.l}. Give this one a different level name.`; return paint(); }
    busy = true; err = ""; paint(); try{ const r = await store("subjectrename", {from, to, taken: BUILTIN.map(u => [u.s, u.l || ""]), go: !!plan}); if(plan){ renames = null; await loadAll(); closeSheet(); toast(`${from.s} ${from.l} is now ${to.s} ${to.l}.`); return go("subjects"); } plan = r.plan || {}; }catch(er){ err = say(er); plan = null; } busy = false; paint(); }; }

function splitOpen(){ const names = [...new Set(subjects().map(x => x.s))], dn = (S.me && S.me.deptName) || "This department"; let subs = [], plan = null, busy = false, err = "", arm = false, f = {name: "", keep: dn};
  const sh = sheet({title: "Split by subject", sub: dn, body: ""});
  const paint = () => { const P = plan; sh.set(`<p class="small muted" style="margin-top:0">${esc(dn)} teaches ${esc(names.join(", "))}. A new department takes the subjects you tick, with their lessons, plans and classes. Everyone stays in both, and you can undo it.</p>
    <p class="small" style="font-weight:700;margin:0 0 6px">Subjects that move to the new department</p><div class="cl-sum">${names.map(x => `<label class="rgk" style="padding:4px 10px 4px 0"><input type="checkbox" data-sps="${esc(x)}" ${subs.includes(x) ? "checked" : ""}> ${esc(x)}</label>`).join("")}</div>
    <div class="pform"><label class="field">New department's name<input class="in" id="spName" maxlength="60" value="${esc(f.name)}"></label><label class="field">This department becomes<input class="in" id="spKeep" maxlength="60" value="${esc(f.keep)}"></label></div>
    ${err ? `<p class="small" style="color:var(--red)">${esc(err)}</p>` : ""}
    ${P ? `<div class="callout blue"><span>↪</span><div><b>What will happen</b><ul><li><b>${esc(P.newName)}</b> is created and takes ${esc((P.moving || []).join(", "))}. <b>${esc(P.keepName)}</b> keeps ${esc((P.staying || []).join(", "))}.</li><li>${n(P.lessons || 0, "shared lesson")}, ${n(P.plans || 0, "plan")} and ${n(P.classes || 0, "class", "classes")} move to ${esc(P.newName)}.${P.mixed ? ` ${n(P.mixed, "class has", "classes have")} marks in both and ${P.mixed === 1 ? "stays" : "stay"} in ${esc(P.keepName)}.` : ""}</li><li>${n(P.people || 0, "person is", "people are")} added to both departments, with the role they have now.</li><li>Term dates, rules and documents are copied, so ${esc(P.newName)} starts the same.</li><li>A copy of everything touched is kept, and Undo the last split puts it all back.</li></ul></div></div>` : ""}
    <button class="btn ${arm ? "" : "pri"}" data-sp="${P ? "go" : "preview"}" ${busy || !subs.length || subs.length === names.length ? "disabled" : ""} ${arm ? 'style="background:var(--red);color:#fff;border-color:var(--red)"' : ""}>${busy ? '<span class="spin"></span> ' + (P ? "Splitting. Keep this page open." : "Working it out…") : P ? (arm ? "Press again to split" : "Split the department") : "See what will happen"}</button>`); };
  paint();
  sh.body.oninput = e => { const t = e.target; if(t.id === "spName") f.name = t.value; else if(t.id === "spKeep") f.keep = t.value; else return; if(plan){ plan = null; arm = false; paint(); const el = document.getElementById(t.id); if(el){ el.focus(); el.setSelectionRange(el.value.length, el.value.length); } } };
  sh.body.onchange = e => { const t = e.target; if(t.dataset.sps === undefined) return; subs = t.checked ? [...subs, t.dataset.sps] : subs.filter(z => z !== t.dataset.sps); plan = null; arm = false; paint(); };
  sh.body.onclick = async e => { const b = e.target.closest("[data-sp]"); if(!b || busy) return; if(!f.name.trim()){ err = "Give the new department a name."; return paint(); }
    const body = {dept: S.me.dept, subjects: subs, name: f.name.trim(), keepName: f.keep.trim(), units: subjects().map(u => ({s: u.s, l: u.l, u: u.u}))};
    if(b.dataset.sp === "go" && !arm){ arm = true; paint(); return setTimeout(() => { if(arm){ arm = false; if(sh.isConnected) paint(); } }, 6000); }
    busy = true; err = ""; paint(); try{ if(b.dataset.sp === "preview"){ plan = (await auth("deptsplit", body)).plan; } else { const j = await auth("deptsplit", {...body, go: true}); toast(`${j.plan.newName} is now its own department.`); return setTimeout(() => location.reload(), 900); } }catch(er){ err = say(er); plan = null; arm = false; } busy = false; paint(); }; }

export async function click(b, list){ const k = b.dataset.sm;
  if(k === "move"){ const x = (list || [])[+b.dataset.i]; return x && moveOpen(x); }
  if(k === "split") return splitOpen();
  if(k === "undo" || k === "splitundo"){ if(b.dataset.arm !== "1"){ b.dataset.arm = "1"; b.textContent = "Press again to undo it"; return setTimeout(() => { if(b.isConnected){ b.dataset.arm = ""; b.textContent = k === "undo" ? "Undo it" : "Undo the last split"; } }, 5000); }
    b.disabled = true; try{ if(k === "undo"){ await store("subjectrenameundo", {}); renames = null; await loadAll(); toast("Undone. It's back as it was."); return go("subjects"); } const j = await auth("deptsplitundo"); toast(`Undone. ${j.undone || "It"} has been folded back in.`); return setTimeout(() => location.reload(), 900); }catch(er){ b.disabled = false; toast(say(er), true); } } }
