/* Marking: Second Marker in three panes. Work on the left, the learner's work in the middle with comments in the margin,
   the criteria and decisions on the right. The checking engine (reading Word and PDF files, the marking rules, the marked PDF)
   is the same one the classic Second Marker uses, loaded from marker/sm.js. Learners' names are hidden before anything goes to Crafticulum AI. */
import {S, $, $$, esc, icon, toast, drive, canMark, isSuper, isLead, today} from "./core.js?v=301";
import {subjects, assignmentsFor} from "./subjects.js?v=301";
import {recordDocx} from "./docx.js?v=301";
import * as track from "./track.js?v=301";
import * as H from "./help.js?v=301";
import {classes} from "./core.js?v=301";

const M = {file: null, blocks: [], unit: null, extra: [], group: "", asg: "", brief: null, resub: false, prev: {}, iv: null, batch: [], bi: -1, bRun: false, on: new Set(), res: {}, final: {}, notes: {}, anns: [], overall: "", staff: "", staffOn: false, next: "", learner: "", sid: "", busy: "", sel: -1, dr: null, dir: null, saved: null, err: ""};
let E = null, eLoad = null;
function engine(){ if(E) return Promise.resolve(E); if(eLoad) return eLoad;
  window.ccMarkerCtx = () => ({...((S.conf && S.conf.marker) || {}), name: (S.me && S.me.name) || "", dept: (S.me && S.me.deptName) || "", group: "", theme: "light"});
  window.ccMarkerData = () => ({units: subjects(), briefs: [], sel: null, groups: [], group: ""});
  window.ccMarkerSub = () => {}; window.ccMarkerLogged = () => {}; window.ccMarkerActive = () => false;
  const load = src => new Promise((ok, bad) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => bad(new Error("The marking engine didn't load. Check your connection.")); document.head.appendChild(s); });
  eLoad = (window.JSZip ? Promise.resolve() : load("https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js")).then(() => window.SMinit ? null : load("../marker/sm.js?v=209"))
    .then(() => { const w = document.createElement("div"); w.id = "smEngine"; w.setAttribute("aria-hidden", "true"); w.style.cssText = "display:none!important"; const h = document.createElement("div"); w.appendChild(h); document.body.appendChild(w); E = window.SMinit(h); return E; });
  eLoad.catch(() => { eLoad = null; }); return eLoad; }
const fn = name => E.run(name);

/* ---------- units ---------- */
function unitList(){ const out = []; subjects().forEach((L, li) => (L.u || []).forEach((u, ui) => out.push({id: li + ":" + ui, L, u}))); return out; }
const curUnit = () => unitList().find(x => x.id === M.unit) || null;
/* combined units: one piece of work assessed against more than one unit. Codes get the unit's number in front (U4 A.P1) so they don't clash. */
const unitsOn = () => { const all = unitList(), u = curUnit(); return u ? [u, ...M.extra.map(id => all.find(x => x.id === id)).filter(Boolean)] : []; };
const utag = u => { const m = String(u.u.t).match(/unit\s*([a-z0-9]+)/i); return "U" + (m ? m[1].toUpperCase() : (u.id.split(":")[1] * 1 + 1)); };
const critList = () => { const us = unitsOn(), multi = us.length > 1; return us.flatMap(u => u.u.c.map(c => ({key: multi ? utag(u) + " " + c[0] : c[0], code: c[0], desc: c[1], u}))); };
const unitTitle = () => unitsOn().map(u => u.u.t).join(" and ");

/* ---------- render ---------- */
export function render(r){
  const tab = r && r.q.get("tab"); if(canMark() && (tab === "tracker" || tab === "iv")) return head() + track.tabs(tab) + track.render(tab);
  if(!canMark()) return head() + `<div class="card"><div class="empty"><b>Marking isn't switched on for you</b>Your head of department switches Second Marker on for the department in Settings.</div></div>`;
  return head() + track.tabs("mark") + `<div class="mark3"><section class="pane files-pane" aria-label="Work to mark">${left()}</section><section class="pane" aria-label="The learner's work">${middle()}</section><section class="pane crits" aria-label="Criteria and decisions">${right()}</section></div>`;
}
function head(){ const u = curUnit(); return `<div class="cover orange"><div class="pgicon" style="background:#C25E00">${icon("marking", 28, "#fff")}</div></div>
  <div class="ph"><div><h1>Marking</h1><div class="props"><span class="prop"><i style="background:#C25E00"></i>Second Marker</span>${u ? `<span class="prop">${esc(u.L.s + " " + u.L.l)}</span><span class="prop">${esc(unitTitle())}</span>` : ""}<span class="prop">Names are hidden from Crafticulum AI</span></div></div></div>`; }
function setList(){ if(!M.batch.length) return ""; const st = {waiting: ["Waiting", "#9AA0AE"], checking: ["Checking", "#2F6FDB"], needs: ["Needs you", "#C25E00"], ready: ["Decided", "#0B8A4C"], error: ["Didn't check", "#C8102E"]};
  const done = M.batch.filter(b => b.state === "ready").length;
  return `<div class="pane-h"><h2>Class set</h2><span class="small muted" style="margin-left:auto">${done} of ${M.batch.length} decided</span></div><div class="pane-b" style="padding:8px"><div class="files">${M.batch.map((b, i) => `<button class="file cset" data-bi="${i}" aria-current="${i === M.bi}"><span class="fi" style="background:${st[b.state][1]}">${i + 1}</span><span>${esc(b.snap && b.snap.learner || b.name)}<small style="display:block;color:${st[b.state][1]};font-weight:700">${st[b.state][0]}</small></span></button>`).join("")}</div>
    <div style="display:flex;flex-direction:column;gap:6px;margin-top:8px">${M.bRun ? `<button class="btn sm" data-bstop>Stop after this one</button>` : M.batch.some(b => b.state === "waiting" || b.state === "error") ? `<button class="btn sm pri" data-brun ${curUnit() && M.on.size ? "" : "disabled"}>Check ${M.batch.filter(b => b.state === "waiting" || b.state === "error").length} with Crafticulum AI</button>` : ""}
      ${done ? `<button class="btn sm" data-bzip>Download all records</button><button class="btn sm" data-bcsv>Download grades (CSV)</button>` : ""}<button class="btn sm ghost" data-bclear>Clear the class set</button></div>
    ${!curUnit() ? `<p class="small muted" style="margin:6px 4px 0">Choose the unit first.</p>` : ""}</div>`; }
function left(){ let drv = setList();
  if(M.dr && M.dr.connected && M.dr.folder){ const d = M.dir;
    drv = setList() + `<div class="pane-h"${M.batch.length ? ` style="border-top:1px solid var(--line)"` : ""}><h2>${icon("folder", 15)} Student work</h2><span style="display:flex;gap:6px;margin-left:auto">${d && !d.root ? `<button class="btn sm" data-up="${esc(d.up || "")}">Up</button>` : ""}<button class="btn sm" data-dirrefresh title="Look for new work in this folder" aria-label="Refresh the folder">${icon("refresh", 14)} Refresh</button></span></div><div class="pane-b" style="padding:8px">
      <div class="crumbs" style="margin:0 4px 6px">${esc(cap(d ? d.name : M.dr.folder.name))}</div><button class="btn sm" data-drfind style="width:100%;margin:0 0 8px" title="Looks in every learner's folder for the unit and assignment you're marking">${icon("search", 14)} Find a unit's work in every folder</button><div class="files">${!d ? `<p class="small muted"><span class="spin"></span> Opening the folder…</p>` : d.files.length ? d.files.map(f => { const k = f.folder ? ["#2F6FDB", ""] : /pdf/.test(f.type) || /\.pdf$/i.test(f.name) ? ["#C8102E", "PDF"] : /word|document/.test(f.type) || /\.docx$/i.test(f.name) ? ["#2F6FDB", "W"] : ["#9AA0AE", "?"];
        return `<button class="file" ${f.folder ? `data-dir="${esc(f.id)}"` : `data-file="${esc(f.id)}"`} aria-current="${!!(M.file && M.file.driveId === f.id)}"><span class="fi" style="background:${k[0]}">${f.folder ? icon("folder", 13, "#fff") : k[1]}</span><span>${esc(f.folder ? cap(f.name) : f.name)}</span></button>`; }).join("") : `<p class="small muted">This folder is empty.</p>`}</div></div>`; }
  else if(M.dr && M.dr.ready !== false && isSuper()) drv = `<div class="pane-h"><h2>Student work</h2></div><div class="pane-b small muted">${M.dr.connected ? "Google Drive is connected. Choose the Student work folder in" : "Connect Google Drive in"} <a href="#connections">Connections</a> and it shows here.</div>`;
  return drv + `<div class="pane-b" style="border-top:${drv ? "1px solid var(--line)" : "0"}"><label class="drop">${icon("plus", 16)}<br><b>Upload work</b><br>A Word or PDF file, or a whole class set<input type="file" id="upFile" multiple accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" class="vh"></label></div>`; }
function middle(){ if(!M.file) return `<div class="pane-h"><h2>The work</h2></div><div class="empty"><b>Pick some work to mark</b>Choose a file on the left or upload one. It opens here, and Crafticulum AI's comments sit in the margin.</div>`;
  const p = M.blocks; return `<div class="pane-h"><h2 style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(M.file.name)}</h2><span class="small muted">${M.anns.length ? M.anns.length + " comments" : ""}</span></div>
  <div class="paper-wrap" id="paperWrap"><div class="paper" id="paper">${M.busy === "open" ? `<p class="muted"><span class="spin"></span> Opening the work…</p>` : p.length ? paint(p) : `<p class="muted">No text could be read from this file. It may be a scan or an image. Crafticulum AI needs text to check.</p>`}</div><div class="margin" id="margin"></div></div>`; }
function right(){ const us = unitList(), u = curUnit(), subj = [...new Set(us.map(x => x.L.s + " · " + x.L.l))];
  const unitSel = `<label class="field">Unit<select class="in" id="unitSel"><option value="">Choose the unit</option>${subj.map(sl => `<optgroup label="${esc(sl)}">${us.filter(x => x.L.s + " · " + x.L.l === sl).map(x => `<option value="${x.id}" ${x.id === M.unit ? "selected" : ""}>${esc(x.u.t)}</option>`).join("")}</optgroup>`).join("")}</select></label>`;
  const others = u ? us.filter(x => x.L === u.L && x.id !== u.id && !M.extra.includes(x.id)) : [];
  const cmb = u ? `<div class="cmb">${unitsOn().slice(1).map(x => `<span class="cmb-chip">${esc(x.u.t)}<button data-cmbx="${x.id}" aria-label="Stop combining ${esc(x.u.t)}">×</button></span>`).join("")}
    ${others.length ? `<select class="in sm" id="cmbSel" aria-label="Combine with another unit"><option value="">+ Combine with another unit</option>${others.map(x => `<option value="${x.id}">${esc(x.u.t)}</option>`).join("")}</select>` : ""}</div>` : "";
  const grp = `<label class="field">Group <span class="muted">(for the tracker)</span><select class="in" id="mGroup"><option value="">No group</option>${classes().map(c => `<option ${c.name === M.group ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select></label>`;
  const asgs = u ? assignmentsFor(u.L, u.u) : [];
  const asgHtml = u ? `<div class="mk-asg">${asgs.length ? `<label class="field">Assignment<select class="in" id="asgSel"><option value="">Not linked to an assignment</option>${asgs.map((a, i) => `<option value="${i}" ${String(i) === M.asg ? "selected" : ""}>${esc(a.a + ": " + a.t)}</option>`).join("")}</select></label>` : ""}
    <div class="mk-brief">${M.brief ? `<span class="chipb" style="cursor:default">📄 ${esc(M.brief.name)}</span><button class="btn sm ghost" data-briefx>Remove</button>` : `<label class="btn sm">Add the assignment brief<input type="file" id="briefFile" class="vh" accept=".pdf,.docx"></label><span class="small muted">Crafticulum AI checks against it too</span>`}</div>
    <label class="chk" style="margin:8px 0 4px"><input type="checkbox" id="resubOn" ${M.resub ? "checked" : ""}><span><b>This is a resubmission</b> <span class="small muted">Only criteria not met before are checked</span></span></label></div>` : "";
  const who = grp + asgHtml + `<div style="display:grid;grid-template-columns:1fr 110px;gap:8px"><label class="field">Learner<input class="in" id="lName" value="${esc(M.learner)}" autocomplete="off" placeholder="Name"></label><label class="field">ID<input class="in" id="lId" value="${esc(M.sid)}" autocomplete="off"></label></div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><label class="field">Deadline<input class="in" type="date" id="lDue" value="${esc(dueNow())}"></label><label class="field">Date submitted<input class="in" type="date" id="lSub" value="${esc(M.submitted || "")}"></label></div>
    <label class="field">Learner's signature <span class="muted">(their full name, for the declaration on the record)</span><input class="in" id="lSign" value="${esc(M.sign || "")}" placeholder="${esc(M.learner || "Full name")}" autocomplete="off"></label>`;
  const multi = unitsOn().length > 1; let lastU = null;
  const crits = u ? critList().map(({key: code, desc, u: cu}) => { const r = M.res[code], f = M.final[code] || ""; const uh = multi && cu !== lastU ? `<div class="cmb-h">${esc(cu.u.t)}</div>` : ""; lastU = cu;
    return `${uh}<div class="crit"><div class="crit-h"><input type="checkbox" data-on="${esc(code)}" ${M.on.has(code) ? "checked" : ""} aria-label="Check ${esc(code)}"><b>${esc(code)}</b>${r ? `<span class="ai ${r.met ? "y" : r.attempt === "partial" ? "p" : "n"}">AI: ${r.met ? "Met" : r.attempt === "partial" ? "Part" : "Not met"}</span>` : ""}
      <span class="yn" role="group" aria-label="Your decision for ${esc(code)}"><button class="y" data-yn="${esc(code)}" data-v="Y" aria-pressed="${f === "Y"}">Y</button><button class="n" data-yn="${esc(code)}" data-v="N" aria-pressed="${f === "N"}">N</button></span></div>
      <p>${esc(desc)}</p>${M.resub ? `<div class="prevd">First time: <span class="seg sm">${[["Y", "Met"], ["N", "Not met"]].map(([v, n]) => `<button data-prev="${esc(code)}" data-v="${v}" aria-pressed="${(M.prev[code] || "N") === v}">${n}</button>`).join("")}</span></div>` : ""}${r ? `<textarea class="in small" rows="3" data-note="${esc(code)}" aria-label="Comment for ${esc(code)}" style="margin-top:6px">${esc(M.notes[code] ?? (r.comment || ""))}</textarea>` : ""}</div>`; }).join("") : `<p class="small muted">Choose the unit and its criteria show here.</p>`;
  const busy = M.busy === "check", can = M.file && u && M.on.size && !M.busy;
  const grade = u && Object.keys(M.final).length ? gradeNow() : "";
  return `<div class="pane-h"><h2>Criteria</h2>${grade ? `<span class="pill ${/Not/.test(grade) ? "red" : "green"}">${esc(grade)}</span>` : ""}</div><div class="pane-b">${unitSel}${cmb}${who}${crits}
    ${M.err ? `<p class="small" style="color:var(--red)">${esc(M.err)}</p>` : ""}
    <button class="btn pri" style="width:100%;margin:6px 0 12px" id="check" ${can ? "" : "disabled"}>${busy ? `<span class="spin"></span> Crafticulum AI is checking…` : Object.keys(M.res).length ? "Check again" : "Check with Crafticulum AI"}</button>
    ${Object.keys(M.res).length || M.overall ? `<label class="field">Feedback for the learner<textarea class="in" rows="5" id="overall">${esc(M.overall)}</textarea></label>` : ""}${staffHtml()}
    ${M.file && u ? `<div style="display:flex;flex-direction:column;gap:8px">${M.file.driveId && M.dr && M.dr.connected ? `<button class="btn dark" id="saveDrive" ${M.busy ? "disabled" : ""}>${M.busy === "save" ? `<span class="spin"></span> Saving to Drive…` : `${icon("folder", 15)} Save to the learner's Drive folder`}</button>` : M.dr && M.dr.connected ? `<button class="btn dark" id="saveDrive" ${M.busy ? "disabled" : ""}>${M.busy === "save" ? `<span class="spin"></span> Saving…` : `${icon("folder", 15)} Save to Crafticulum marked work`}</button>` : ""}
      <div style="display:flex;gap:8px"><button class="btn sm" id="dlPdf" style="flex:1">Marked PDF</button><button class="btn sm" id="dlRec" style="flex:1">Assessment record</button></div>${Object.keys(M.final).some(k => M.final[k]) && !M.batch.length ? `<button class="btn" id="nextL">${icon("next", 15)} Next learner, same unit</button>` : ""}${Object.keys(M.final).some(k => M.final[k]) ? H.thumbs("marking", {id: "mk-" + ((M.file && M.file.name) || "") + "-" + Object.keys(M.res || {}).length, subject: (M.unit && ((M.unit.L && M.unit.L.s) || M.unit.s)) || "", level: (M.unit && ((M.unit.L && M.unit.L.l) || M.unit.l)) || ""}) : ""}
      ${M.saved ? `<p class="small">Saved to <a href="${esc(M.saved.folder)}" target="_blank" rel="noopener">${esc(M.saved.path.join(" / "))}</a></p>` : ""}</div>` : ""}${ivHtml()}</div>`; }
/* the note for other lecturers: staff only, never part of the learner's feedback. Written from the decisions, and yours to change */
function autoNote(){ const g = gradeNow(), on = critList().filter(c => M.on.has(c.key)), need = on.filter(c => M.final[c.key] === "N").map(c => c.key), met = on.filter(c => M.final[c.key] === "Y").length; if(!need.length && !met) return ""; return (need.length ? `Currently ${(g || "not yet achieved").toLowerCase()}. Still needs to meet ${need.join(", ")}.` : `${g || "Achieved"}. All targeted criteria achieved, no further action needed.`) + (M.resub ? " This was a resubmission." : ""); }
const staffText = () => String(M.staff || autoNote()).trim();
function staffHtml(){ if(!Object.keys(M.final).some(k => M.final[k])) return ""; return `<label class="field">Note for other lecturers <span class="muted">(staff only, never sent to the learner)</span><textarea class="in" rows="3" id="lecNote" placeholder="What a colleague picking this learner up needs to know">${esc(M.staff || autoNote())}</textarea></label><div class="snote"><button class="btn sm" data-snote="copy">Copy note</button>${M.staff ? `<button class="btn sm ghost" data-snote="auto">Write it again</button>` : ""}<label class="rgk small" style="padding:0"><input type="checkbox" id="staffOn" ${M.staffOn ? "checked" : ""}> Add it to the assessment record</label></div>`; }
function nextLearner(){ M.file = null; M.blocks = []; M.res = {}; M.final = {}; M.notes = {}; M.anns = []; M.overall = ""; M.staff = ""; M.learner = ""; M.sid = ""; M.submitted = ""; M.sign = ""; M.saved = null; M.err = ""; M.prev = {}; M.resub = false; M.iv = null; M.sel = -1; M.busy = ""; paintAll(); toast("Ready for the next learner. Same unit, assignment and brief."); const up = $("#upFile"); if(up) up.closest("label").scrollIntoView({block: "center", behavior: "smooth"}); }
function ivHtml(){ const u = curUnit(); if(!u || !M.file || !isLead() || !Object.keys(M.final).length) return "";
  if(!M.iv) return `<div class="ivbox"><b>Internal verification</b><p class="small muted">Sample this marked work: agree or disagree with each decision and the grade.</p><button class="btn sm" data-ivstart>IV sample this work</button></div>`;
  const rows = critList().filter(c => M.on.has(c.key) && M.final[c.key]), G = [["P", "Pass"], ["M", "Merit"], ["D", "Distinction"], ["U", "Not yet achieved"], ["L1", "Level 1"]];
  return `<div class="ivbox on"><b>Internal verification</b><label class="field" style="margin:8px 0">Assessor<input class="in" id="ivAsr" value="${esc(M.iv.assessor)}"></label>
    ${rows.map(c => `<div class="ivrow"><b>${esc(c.key)}</b><span>Assessor: ${M.final[c.key] === "Y" ? "Met" : "Not met"}</span><span class="seg sm"><button data-iva="${esc(c.key)}" data-v="1" aria-pressed="${M.iv.agree[c.key] !== false}">Agree</button><button data-iva="${esc(c.key)}" data-v="0" aria-pressed="${M.iv.agree[c.key] === false}">Disagree</button></span></div>`).join("")}
    <label class="field" style="margin:8px 0">IV grade<select class="in" id="ivGrade">${G.map(([k, n]) => `<option value="${k}" ${M.iv.grade === k ? "selected" : ""}>${n}</option>`).join("")}</select></label>
    <div class="ivq">${IVQ.map(([k, q]) => { const v = ivAns(k); return `<div class="ivrow"><span style="flex:1;color:var(--ink)">${q}</span><span class="seg sm"><button data-ivq="${k}" data-v="Y" aria-pressed="${v === "Y"}">Yes</button><button data-ivq="${k}" data-v="N" aria-pressed="${v === "N"}">No</button></span></div>`; }).join("")}
      <div class="ivrow"><b style="flex:1">Overall, are the assessment decisions accurate?</b><span class="pill ${ivAns("overall") === "Y" ? "green" : "orange"}">${ivAns("overall") === "Y" ? "Yes" : "No"}</span></div></div>
    <label class="field" style="margin:8px 0">Actions for the assessor <span class="muted">(one per line)</span><textarea class="in" id="ivActs" rows="3" placeholder="None needed">${esc(M.iv.acts != null ? M.iv.acts : ivActs())}</textarea></label>
    <label class="field">IV comments<textarea class="in" id="ivNote" rows="3">${esc(M.iv.note)}</textarea></label>
    <div style="display:flex;gap:8px;margin-top:8px"><button class="btn sm pri" data-ivsave ${M.busy ? "disabled" : ""}>Save the sample and download the IV record</button><button class="btn sm ghost" data-ivcancel>Cancel</button></div></div>`; }

/* the work, with the quoted passages highlighted */
const norm = s => String(s || "").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ").toLowerCase();
function findIn(text, quote){ const t = norm(text), q = norm(quote).trim(); if(q.length < 4) return null; for(const len of [q.length, 60, 30]){ const part = q.slice(0, len); const i = t.indexOf(part); if(i >= 0) return [i, i + part.length]; } return null; }
function paint(blocks){ const used = new Set();
  return blocks.map(b => { if(b.type === "img") return `<p class="small muted">[Picture]</p>`; if(b.type === "table") return `<p>${b.rows.map(r => r.map(esc).join(" · ")).join("<br>")}</p>`;
    const text = String(b.text || "").replace(/\s+/g, " "), ranges = [];
    M.anns.forEach((a, i) => { if(used.has(i) || !a.quote) return; const r = findIn(text, a.quote); if(r && !ranges.some(x => r[0] < x[1] && x[0] < r[1])){ ranges.push([...r, i]); used.add(i); } });
    ranges.sort((x, y) => x[0] - y[0]); let out = "", pos = 0; ranges.forEach(([s, e, i]) => { out += esc(text.slice(pos, s)) + `<mark class="${M.anns[i].type} ${M.sel === i ? "on" : ""}" data-a="${i}">${esc(text.slice(s, e))}</mark>`; pos = e; }); out += esc(text.slice(pos));
    return b.type === "h" || b.type === "title" ? `<h3>${out}</h3>` : `<p>${out}</p>`; }).join(""); }
function margin(){ const m = $("#margin"), paper = $("#paper"); if(!m || !paper) return; const marks = $$("#paper mark[data-a]"); let bottom = 0, html = "";
  const placed = new Set(marks.map(x => +x.dataset.a));
  marks.forEach(el => { const i = +el.dataset.a, a = M.anns[i]; html += `<div class="mnote ${a.type} ${M.sel === i ? "on" : ""}" data-a="${i}" style="top:0"><b>${esc(a.code || "Note")}</b>${esc(a.text)}</div>`; });
  M.anns.forEach((a, i) => { if(!placed.has(i)) html += `<div class="mnote ${a.type}" data-a="${i}" data-loose="1" style="top:0"><b>${esc(a.code || "Note")}${a.page ? " · page " + a.page : ""}</b>${esc(a.text)}</div>`; });
  m.innerHTML = html; m.style.minHeight = (paper.offsetHeight + 28) + "px";
  $$(".mnote", m).forEach(n => { const mk = !n.dataset.loose && $(`#paper mark[data-a="${n.dataset.a}"]`), want = mk ? Math.round(mk.getBoundingClientRect().top - m.getBoundingClientRect().top) - 4 : bottom; const top = Math.max(want, bottom); n.style.top = top + "px"; bottom = top + n.offsetHeight + 6; }); }
const gkOf = g => /distinction/i.test(g) ? "D" : /merit/i.test(g) ? "M" : /level 1/i.test(g) ? "L1" : /pass|achieved/i.test(g) && !/not/i.test(g) ? "P" : /not|^u$|unclass/i.test(g) ? "U" : "";
function gradeNow(){ const u = curUnit(); if(!u) return ""; try{ return fn("gradeOf")(critList().filter(c => M.on.has(c.key)).map(c => ({code: c.key, achieved: M.final[c.key] || ""})), r => r.achieved === "Y").label || ""; }catch{ const ok = critList().filter(c => M.on.has(c.key)).every(c => M.final[c.key] === "Y"); return ok ? "Achieved" : "Not yet achieved"; } }

/* ---------- opening work ---------- */
const b64Of = buf => { let s = ""; const b = new Uint8Array(buf); for(let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); };
async function openFile(name, buf, extra){ const pdf = /\.pdf$/i.test(name) || (extra && /pdf/.test(extra.type || ""));
  M.file = {name, b64: b64Of(buf), kind: pdf ? "pdf" : "docx", media: pdf ? "application/pdf" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document", ...(extra || {})};
  M.res = {}; M.final = {}; M.notes = {}; M.anns = []; M.overall = ""; M.staff = ""; M.saved = null; M.err = ""; M.sel = -1; M.busy = "open"; paintAll();
  const guess = String((extra && extra.parent) || name).replace(/\.[a-z0-9]+$/i, ""), id = (guess.match(/\b\d{6,10}\b/) || name.match(/\b\d{6,10}\b/) || [""])[0]; if(id && !M.sid) M.sid = id;
  if(!M.learner && !(extra && extra.parent)){ const g = nameFrom(name); if(g.name) M.learner = g.name; }
  if(extra && extra.parent && !M.learner){ const nm = nameFrom(extra.parent).name; if(nm) M.learner = nm; }
  try{ await engine(); M.blocks = pdf ? pdfBlocks((await fn("pdfTextOf")(M.file.b64)).text) : await fn("docxBlocks")(M.file.b64).catch(async () => (await fn("docxToText")(M.file.b64)).split(/\n+/).filter(Boolean).map(text => ({type: "p", text}))); }
  catch(e){ M.blocks = []; M.err = e.message || String(e); }
  M.busy = ""; paintAll(); }
function pdfBlocks(text){ const out = []; String(text || "").split(/--- Page (\d+) ---/).forEach((part, i, all) => { if(i % 2 === 1){ out.push({type: "h", text: "Page " + part}); return; } if(!part.trim()) return;
  let cur = ""; part.split("\n").forEach(line => { const l = line.trim(); if(!l){ if(cur) out.push({type: "p", text: cur}); cur = ""; return; } cur = cur ? cur + " " + l : l; if(l.length < 55 || /[.:?!]$/.test(l)){ out.push({type: "p", text: cur}); cur = ""; } }); if(cur) out.push({type: "p", text: cur}); }); return out; }
async function openDrive(id){ const f = (M.dir && M.dir.files || []).find(x => x.id === id); if(!f) return; const gdoc = /google-apps\.document/.test(f.type);
  M.busy = "open"; M.file = {name: f.name, driveId: id}; M.blocks = []; paintAll();
  try{ const r = await fetch("../drive.php?a=file&id=" + encodeURIComponent(id) + (gdoc ? "&as=docx" : ""), {credentials: "same-origin"}); if(!r.ok) throw new Error((await r.text()) || "Google couldn't send that file.");
    await openFile(gdoc && !/\.docx$/i.test(f.name) ? f.name + ".docx" : f.name, await r.arrayBuffer(), {driveId: id, type: f.type, parent: M.dir && !M.dir.root ? M.dir.name : ""}); }
  catch(e){ M.busy = ""; M.file = null; toast(e.message || "That file didn't open.", true); paintAll(); } }
const cap = s => { s = String(s || ""); return s ? s[0].toUpperCase() + s.slice(1) : s; };
async function listDir(id){ M.dirId = id || ""; try{ M.dir = await drive("list", id ? {id} : {}); }catch(e){ M.dir = {name: "Student work", files: [], root: true}; toast(e.message || "Drive didn't answer.", true); } paintAll(); }

/* ---------- checking ---------- */
async function check(){ const u = curUnit(); if(!u || !M.file) return; M.busy = "check"; M.err = ""; paintRight();
  try{ await engine(); const crit = critList().filter(c => M.on.has(c.key) && !(M.resub && M.prev[c.key] === "Y")).map(c => ({code: c.key, desc: c.desc})); if(!crit.length) throw new Error("Every criterion was met first time, so there's nothing to check.");
    const raw = M.file.kind === "pdf" ? (await fn("pdfTextOf")(M.file.b64)).text : await fn("docxToText")(M.file.b64);
    const map = fn("buildPrivacyTerms")({name: M.learner, reg: M.sid, mode: "named"}), rep = {counts: {}, pdf: "", notes: []}, hide = t => fn("redactForAi")(t, map, rep);
    const lvl = /3/.test(u.L.l) ? "\n- This is Level 3 work. Expect named organisations, governing bodies, real examples and evidence of research throughout, including at Pass." : "";
    let sys = ""; try{ sys = fn("checkSystemPrompt")(); }catch{ sys = "You are an experienced vocational assessor carrying out a first-pass assessment for a human assessor." + lvl; }
    const a = curAsg(); const ctx = [M.resub ? "This is a RESUBMISSION. Only the criteria listed below are being checked; the others were met first time." : "", a ? `Assignment: ${a.a}: ${a.t}` : "", M.brief ? "The assignment brief is attached as a separate document. Judge the work against the brief's tasks as well as the criteria." : "", unitsOn().length > 1 ? `Units (combined, one piece of work assessed against all of them; criteria codes start with the unit number): ${unitTitle()}` : `Unit: ${u.u.t}`, `Programme: ${u.L.s} ${u.L.l}`].filter(Boolean).join("\n"), crText = crit.map(c => `- ${c.code}: ${c.desc}`).join("\n");
    let up; try{ up = fn("checkUserPrompt")(ctx, crText, 0, 0); }catch{ up = `${ctx}\n\nCriteria:\n${crText}\n\nReturn JSON: {"overall":"","next_steps":"","results":[{"code":"","met":true,"attempt":"full|partial|none","comment":"","evidence":"","improve":""}],"annotations":[{"quote":"exact words from the work","code":"","type":"met|not_met|note","comment":""}]}`; }
    const body = {max_tokens: 8000, system: sys, messages: [{role: "user", content: [...(M.brief ? [{type: "document", source: {type: "text", media_type: "text/plain", data: hide(M.brief.text)}, title: "Assignment brief"}] : []), {type: "document", source: {type: "text", media_type: "text/plain", data: hide(raw)}, title: "Learner submission"}, {type: "text", text: hide(up)}]}]};
    let parsed = null; for(let go = 0; go < 2 && !parsed; go++){ const r = await fetch("../marker/api.php?a=ask", {method: "POST", credentials: "same-origin", headers: {"Content-Type": "application/json", "X-Requested-With": "crafticulum"}, body: JSON.stringify(body)});
      const j = await r.json().catch(() => ({})); if(j.error) throw new Error(j.error.message || "Crafticulum AI didn't answer."); const txt = (j.content || []).map(b => b.text || "").join("");
      try{ parsed = fn("smParseJSON")(txt); }catch{ body.max_tokens = 16000; body.system += "\n\nReturn only valid JSON. Keep comments short so the whole answer fits."; } }
    if(!parsed) throw new Error("Crafticulum AI sent back something that couldn't be read. Try again.");
    const back = s => { let t = String(s || ""); (map || []).forEach(m => { if(m.original && m.token) t = t.split(m.token).join(m.original); }); return t; };
    const chk = fn("normaliseCheck")(parsed); M.res = {}; chk.results.forEach(r => { M.res[r.code] = {...r, comment: back(r.comment)}; if(!M.final[r.code]) M.final[r.code] = r.met ? "Y" : "N"; }); if(M.resub) critList().forEach(c => { if(M.prev[c.key] === "Y") M.final[c.key] = "Y"; });
    M.anns = chk.annotations.map(a => ({...a, text: back(a.text)})); M.overall = back(chk.overall + (chk.next ? "\n\n" + chk.next : "")); M.notes = {};
    unitsOn().forEach(x => postResult(x).catch(() => {})); toast("Checked. You make the final decision.");
  }catch(e){ M.err = e.message || String(e); }
  M.busy = ""; paintAll(); }
async function postResult(u){ const rows = critList().filter(c => c.u === u && M.final[c.key]).map(c => ({code: c.code, met: M.final[c.key]})); if(!rows.length) return;
  const id = (M.sid || M.learner || M.file.name) + "|" + u.u.t; await fetch("../marker/api.php?a=result", {method: "POST", credentials: "same-origin", headers: {"Content-Type": "application/json"}, body: JSON.stringify({id, unit: u.u.t, subject: u.L.s, level: u.L.l, rows, grade: gradeNow(), gradeKey: gkOf(gradeNow()), group: M.group || "", assignment: curAsg() ? curAsg().a + ": " + curAsg().t : "", brief: curAsg() ? curAsg().id : "", resub: !!M.resub})}); }

/* ---------- saving ---------- */
function info(){ const u = curUnit(); return {student_name: M.learner, student_reg: M.sid, assessor_name: (S.me && S.me.name) || "", unit_title: unitTitle(), programme_title: u.L.s + " " + u.L.l, assignment_title: curAsg() ? curAsg().a + ": " + curAsg().t : "", date_submitted: ukDate(M.submitted), deadline: ukDate(dueNow()), signature: signNow(),
  rows: critList().filter(c => M.on.has(c.key)).map(c => ({code: c.key, desc: c.desc, achieved: M.final[c.key] || "", comment: M.notes[c.key] ?? ((M.res[c.key] || {}).comment || "")})), gradeLabel: gradeNow(), feedback: M.overall, fileName: M.file.name}; }
const base = () => [M.sid, M.learner || M.file.name.replace(/\.[^.]+$/, "")].map(x => String(x || "").trim()).filter(Boolean).join(" - ").replace(/[\\/:*?"<>|]+/g, "").slice(0, 120) || "Assessment";
function record(){ const i = info(); return recordDocx([{h: M.resub ? "Resubmission record" : "Assessment record", big: true}, {kv: [["Learner", i.student_name || ""], ["Learner ID", i.student_reg || ""], ["Programme", i.programme_title], ["Unit", i.unit_title], ...(i.assignment_title ? [["Assignment", i.assignment_title]] : []), ["Assessor", i.assessor_name], ["Deadline", i.deadline || ""], ["Date submitted", i.date_submitted || ""], ["Date", new Date().toLocaleDateString("en-GB", {day: "numeric", month: "long", year: "numeric"})], ["Work checked", i.fileName], ["Grade", i.gradeLabel || ""]]},
  {h: "Criteria"}, M.resub ? {table: {head: ["Criterion", "First time", "Now", "Comment"], w: [1500, 1100, 1100, 5300], rows: i.rows.map(r => [r.code + "\n" + r.desc, M.prev[r.code] === "Y" ? "Met" : "Not met", r.achieved === "Y" ? "Yes" : r.achieved === "N" ? "Not yet" : "", r.comment])}} : {table: {head: ["Criterion", "Achieved", "Comment"], w: [1500, 1200, 6300], rows: i.rows.map(r => [r.code + "\n" + r.desc, r.achieved === "Y" ? "Yes" : r.achieved === "N" ? "Not yet" : "", r.comment])}},
  {h: "Feedback for the learner"}, {p: i.feedback || ""}, ...(i.signature ? [{h: "Learner declaration"}, {p: "I certify that the evidence submitted for this assignment is my own.\nLearner signature: " + i.signature + (i.date_submitted ? "\nDate: " + i.date_submitted : "")}] : []), ...(M.staffOn && staffText() ? [{h: "Note for other lecturers (staff only)"}, {p: staffText()}] : []), {p: "Checked with Crafticulum AI as a second marker. The assessor made the final decisions."}]); }
/* the official Pearson assessment record (the built-in template the Second Marker has always used); a plain record if it's missing */
async function officialRecord(){ await engine(); let tb = null; try{ tb = fn("templateBuffer"); }catch{} if(!tb || !window.JSZip) return record();
  try{ const P = fn("PARA_IDS"), RS = fn("RESUB_IDS"), fp = fn("fillParagraph"), i = info(), nd = t => String(t || "").replace(/\s*[—–]\s*/g, ", ");
    const h = {programme_title: i.programme_title, unit_title: i.unit_title, assignment_title: i.assignment_title, assessor_name: i.assessor_name, student_name: i.student_name, student_reg: i.student_reg, deadline: i.deadline, date_submitted: i.date_submitted, extension: ""}, SIG = {first: ["5BF27BEC", "1F306502"], again: ["5B15F29F", "33A44B98"]};
    const rows = i.rows.filter(r => r.achieved).map(r => ({code: r.code, achieved: r.achieved, comment: nd(r.comment)}));
    const fill = (xml, ids, rws, general, hh = h) => { ["programme_title", "assignment_title", "unit_title", "deadline", "extension"].forEach(k => { if(ids[k]) xml = fp(xml, ids[k], hh[k] || ""); }); ["student_name", "student_reg", "assessor_name", "date_submitted"].forEach(k => { if(ids[k]) xml = fp(xml, ids[k], hh[k] || "", 16); });
      for(let k = 0; k < 3; k++){ const r = rws[k]; xml = fp(xml, ids.criteria_achieved[k], r ? r.achieved : "", null, true, true); if(!r) continue; xml = fp(xml, ids.criteria_code[k], r.code); xml = fp(xml, ids.criteria_comment[k], r.comment, 24); }
      const extra = rws.slice(3).map(r => `${r.code} (${r.achieved || "-"})${r.comment ? ": " + r.comment : ""}`).join("\n"); return fp(xml, ids.general_comments, [general, extra].filter(Boolean).join("\n\n"), 24); };
    const zip = await window.JSZip.loadAsync(tb.slice(0)); let xml = await zip.file("word/document.xml").async("string");
    if(M.resub && xml.includes(RS.general_comments)){ xml = fill(xml, P, rows.map(r => ({code: r.code, achieved: M.prev[r.code] === "Y" ? "Y" : "N", comment: ""})), "", {...h, deadline: "", date_submitted: ""}); xml = fill(xml, RS, rows, nd(i.feedback)); xml = fp(xml, RS.resub_or_retake, "Resubmission"); xml = fp(xml, SIG.first[0], i.signature, 16); xml = fp(xml, SIG.again[0], i.signature, 16); xml = fp(xml, SIG.again[1], i.date_submitted, 16); }
    else { xml = fill(xml, P, rows, nd(i.feedback)); xml = fp(xml, SIG.first[0], i.signature, 16); xml = fp(xml, SIG.first[1], i.date_submitted, 16); } if(M.staffOn && staffText()){ try{ xml = fn("appendStaffBox")(xml, staffText()); }catch(er){ console.error(er); } } zip.file("word/document.xml", xml); return await zip.generateAsync({type: "blob", compression: "DEFLATE", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document"}); }
  catch(e){ console.error(e); return record(); } }
async function markedPdf(){ await engine(); return window.buildMarkedPdf({kind: M.file.kind, base64: M.file.b64, name: M.file.name}, M.anns.filter(a => a.include !== false), info()); }
const download = (blob, name) => { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
async function put(blob, name, extra){ const fd = new FormData(); fd.append("file", blob, name); fd.append("name", name); Object.entries(extra).forEach(([k, v]) => fd.append(k, v));
  const r = await fetch("../drive.php?a=save", {method: "POST", credentials: "same-origin", body: fd}); const j = await r.json().catch(() => ({})); if(!r.ok) throw new Error(j.detail || "Google Drive didn't take the file."); return j; }
async function saveDrive(){ const u = curUnit(); if(!u || !M.file) return; if(critList().some(c => M.on.has(c.key) && !M.final[c.key])) return toast("Make a Y or N decision for every criterion first.", true);
  M.busy = "save"; paintRight();
  try{ const pdf = await markedPdf(), rec = officialRecord(), b = base(); let res;
    if(M.file.driveId){ const ex = {from: M.file.driveId, sid: M.sid}; await drive("copy", {from: M.file.driveId, sid: M.sid}); await put(pdf, b + " - marked.pdf", ex); res = await put(await rec, b + " - assessment record.docx", ex); }
    else { const ex = {path: JSON.stringify([u.L.s, u.L.l, unitTitle(), [M.learner, M.sid ? "(" + M.sid + ")" : ""].join(" ").trim() || "Learner"])}; await put(pdf, b + " - marked.pdf", ex); res = await put(await rec, b + " - assessment record.docx", ex); }
    M.saved = res; toast("Saved to Drive"); }
  catch(e){ toast((e.message || "Couldn't save to Drive.") + (/full access/i.test(e.message || "") ? " Open Admin, then Connections: disconnect Google Drive, connect it again, and tick the box that lets Crafticulum edit files." : ""), true); } M.busy = ""; paintRight(); }

/* 3.01: the deadline (from the assignment's hand-in date unless typed), the date the work came in, and the learner's name as their signature on the declaration */
const dueNow = () => M.deadline || (curAsg() && curAsg().due) || "", ukDate = d => /^\d{4}-\d{2}-\d{2}$/.test(d || "") ? d.slice(8) + "/" + d.slice(5, 7) + "/" + d.slice(0, 4) : "", signNow = () => String(M.sign || "").trim() || String(M.learner || "").trim();
const curAsg = () => { const u = curUnit(); if(!u || M.asg === "") return null; return assignmentsFor(u.L, u.u)[+M.asg] || null; };
/* class sets: each learner's work and decisions are kept while you move between them */
const KEEP = ["file", "blocks", "res", "final", "notes", "anns", "overall", "learner", "sid", "saved", "err", "prev", "iv", "staff", "submitted", "sign"];
const snap = () => Object.fromEntries(KEEP.map(k => [k, M[k]]));
function restore(x){ KEEP.forEach(k => { M[k] = x && x[k] !== undefined ? x[k] : ({blocks: [], res: {}, final: {}, notes: {}, anns: [], prev: {}, overall: "", learner: "", sid: "", saved: null, err: "", iv: null, file: null, staff: "", submitted: "", sign: ""})[k]; }); M.sel = -1; }
function keepCur(){ if(M.bi >= 0 && M.batch[M.bi]){ const b = M.batch[M.bi]; b.snap = snap(); if(b.state !== "checking" && b.state !== "waiting" && b.state !== "error") b.state = critList().filter(c => M.on.has(c.key)).every(c => M.final[c.key]) && Object.keys(M.final).length ? "ready" : "needs"; } }
const NOT_NAME = /^(unit|assignment|assessment|task|brief|learning|aim|aims|la|final|draft|copy|submission|submitted|resubmission|resub|coursework|work|report|essay|evidence|version|part|doc|document|btec|level|criteria|portfolio|project|homework|answers?|esports|new|edited|marked|of|and|the|for|on|in|to|about|my|an|is|with|from|v\d*|[a-d]?\.?[pmd]\d+|[a-z]?\d+[a-z]?)$/i;
const nameFrom = n => { const base = String(n).replace(/\.[a-z0-9]+$/i, "").replace(/_+/g, " "), id = (base.match(/\b\d{6,10}\b/) || [""])[0], words = base.replace(/\b\d{6,10}\b/, "").replace(/[()\[\]_,.]+|\s-\s|-(?=\d)|(?<=\d)-/g, " ").split(/\s+/).filter(w => w.length > 1 && !NOT_NAME.test(w) && /^[\p{L}][\p{L}'’-]*$/u.test(w)); return {id, name: words.length >= 2 && words.length <= 4 ? words.join(" ") : ""}; };
async function addSet(files){ for(const f of files){ if(!/\.(pdf|docx)$/i.test(f.name)) continue; const g = nameFrom(f.name); M.batch.push({name: f.name, buf: await f.arrayBuffer(), state: "waiting", snap: {learner: g.name, sid: g.id}}); }
  if(M.bi < 0 && M.batch.length) await openSet(0); else paintAll(); }
/* 3.01: a class set found in Drive. Each file is fetched when its turn comes, not all at once, and keeps its Drive id so the marked copy can go back beside it */
async function findInDrive(){ const u = curUnit(); if(!u) return toast("Choose the unit first, so the folders can be matched to it.", true); if(M.bRun) return toast("Wait for the class set to finish checking.", true); const m = await import("./markdrive.js?v=301"); m.open({unitTitle: u.u.t, asg: curAsg(), resub: M.resub, add: addDrive}); }
async function addDrive(items){ const have = new Set(M.batch.map(b => b.driveId).filter(Boolean)); let n = 0; for(const it of items){ if(have.has(it.id)) continue; n++; M.batch.push({name: it.name, buf: null, driveId: it.id, type: it.type, parent: it.parent, state: "waiting", snap: {learner: it.learner, sid: it.sid, submitted: /^\d{4}-\d{2}-\d{2}/.test(it.at || "") ? it.at.slice(0, 10) : ""}}); }
  toast(n ? `${n} learner${n === 1 ? "" : "s"} added to the class set.` : "Those are already in the class set."); if(M.bi < 0 && M.batch.length) await openSet(0); else paintAll(); }
async function openSet(i){ keepCur(); M.bi = i; const b = M.batch[i]; restore(b.snap || {}); if(!M.file){ const g = {learner: M.learner, sid: M.sid, submitted: M.submitted};
    try{ if(!b.buf && b.driveId){ M.busy = "open"; M.file = {name: b.name, driveId: b.driveId}; M.blocks = []; paintAll(); const gdoc = /google-apps\.document/.test(b.type || ""), r = await fetch("../drive.php?a=file&id=" + encodeURIComponent(b.driveId) + (gdoc ? "&as=docx" : ""), {credentials: "same-origin"}); if(!r.ok) throw new Error((await r.text()) || "Google couldn't send that file."); b.buf = await r.arrayBuffer(); if(gdoc && !/\.docx$/i.test(b.name)) b.name += ".docx"; }
      await openFile(b.name, b.buf.slice(0), b.driveId ? {driveId: b.driveId, type: b.type, parent: b.parent} : undefined); if(b.driveId) b.buf = null; }
    catch(e){ M.busy = ""; M.file = null; M.blocks = []; M.err = e.message || "That file didn't open."; b.state = "error"; toast(M.err, true); return paintAll(); }
    if(g.learner) M.learner = g.learner; if(g.sid) M.sid = g.sid; if(g.submitted) M.submitted = g.submitted; b.snap = snap(); } paintAll(); }
async function runSet(){ if(M.bRun) return; M.bRun = true; paintAll();
  for(let i = 0; i < M.batch.length && M.bRun; i++){ const b = M.batch[i]; if(b.state !== "waiting" && b.state !== "error") continue;
    b.state = "checking"; await openSet(i); await check(); b.state = M.err ? "error" : "needs"; b.snap = snap(); paintAll(); }
  M.bRun = false; toast("Class set checked. Go through each learner and make your decisions."); paintAll(); }
async function zipAll(){ keepCur(); await engine(); const z = new window.JSZip(), cur = M.bi, rows = [["Learner", "Learner ID", "Grade", ...critList().filter(c => M.on.has(c.key)).map(c => c.key)]];
  for(let i = 0; i < M.batch.length; i++){ const b = M.batch[i]; if(b.state !== "ready" || !b.snap) continue; restore(b.snap); const nm = base(); z.file(nm + " - assessment record.docx", await officialRecord());
    try{ z.file(nm + " - marked.pdf", await markedPdf()); }catch{} rows.push([M.learner, M.sid, gradeNow(), ...critList().filter(c => M.on.has(c.key)).map(c => M.final[c.key] || "")]); }
  z.file("grades.csv", rows.map(r => r.map(v => /[",\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v)).join(",")).join("\n"));
  const blob = await z.generateAsync({type: "blob"}); restore(M.batch[cur] && M.batch[cur].snap); download(blob, "class set - " + (unitTitle() || "records").replace(/[\\/:*?"<>|]+/g, "").slice(0, 80) + ".zip"); }
function csvAll(){ keepCur(); const cur = M.bi, rows = [["Learner", "Learner ID", "Grade"]]; M.batch.forEach(b => { if(b.state !== "ready" || !b.snap) return; restore(b.snap); rows.push([M.learner, M.sid, gradeNow()]); }); restore(M.batch[cur] && M.batch[cur].snap);
  download(new Blob([rows.map(r => r.map(v => /[",\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v)).join(",")).join("\n")], {type: "text/csv"}), "grades.csv"); }
async function ivSave(){ const u = curUnit(); if(!u || !M.iv) return; const rows = critList().filter(c => M.on.has(c.key) && M.final[c.key]), agree = rows.filter(c => M.iv.agree[c.key] !== false).length;
  M.busy = "iv"; paintRight();
  try{ const r = await fetch("../marker/api.php?a=iv", {method: "POST", credentials: "same-origin", headers: {"Content-Type": "application/json", "X-Requested-With": "crafticulum"}, body: JSON.stringify({id: (M.sid || M.learner || M.file.name) + "|" + u.u.t, unit: u.u.t, subject: u.L.s, level: u.L.l, group: M.group || "", assignment: curAsg() ? curAsg().a + ": " + curAsg().t : "", brief: curAsg() ? curAsg().id : "", assessor: M.iv.assessor, asrGrade: gkOf(gradeNow()), ivGrade: M.iv.grade, agree, total: rows.length})});
    const j = await r.json().catch(() => ({})), why = r.ok ? "" : (j.error && j.error.message || j.error || "the IV plan didn't take it");
    const G = {P: "Pass", M: "Merit", D: "Distinction", U: "Not yet achieved", L1: "Level 1"}, off = await officialIv(agree, rows.length);
    if(off) download(off, "IV record - " + base() + ".docx"); else download(recordDocx([{h: "Internal verification record", big: true}, {kv: [["Learner", M.learner || ""], ["Learner ID", M.sid || ""], ["Programme", u.L.s + " " + u.L.l], ["Unit", unitTitle()], ...(curAsg() ? [["Assignment", curAsg().a + ": " + curAsg().t]] : []), ["Assessor", M.iv.assessor], ["Internal verifier", (S.me && S.me.name) || ""], ["Date", new Date().toLocaleDateString("en-GB", {day: "numeric", month: "long", year: "numeric"})], ["Assessor's grade", gradeNow()], ["IV grade", G[M.iv.grade] || M.iv.grade], ["Decisions agreed", agree + " of " + rows.length]]},
      {h: "Decisions"}, {table: {head: ["Criterion", "Assessor", "IV"], w: [3000, 3000, 3000], rows: rows.map(c => [c.key + "\n" + c.desc, M.final[c.key] === "Y" ? "Met" : "Not met", M.iv.agree[c.key] !== false ? "Agree" : "Disagree"])}}, {h: "IV comments"}, {p: M.iv.note || ""}]), base() + " - IV record.docx");
    toast(why ? "IV record downloaded, but it isn't in the IV plan: " + why : j.kept === false ? "IV record downloaded. Switch on IV sampling in Second Marker settings to count it in the IV plan." : "Sample saved and the IV record downloaded. It counts in the IV plan."); M.iv = null; }
  catch(e){ toast(e.message, true); } M.busy = ""; paintRight(); }

/* the IV checklist on the official IV form, worked out from the decisions and changeable by the IV */
const IVQ = [["match", "Do the criteria awarded match those targeted by the brief?"], ["accurate", "Has the work been assessed accurately against each criterion?"], ["grade", "Is the grade awarded supported by the evidence?"], ["constructive", "Is the feedback to the learner constructive?"], ["linked", "Is the feedback linked to the relevant criteria?"], ["improve", "Does the feedback identify opportunities to improve?"], ["authentic", "Has authenticity been considered, with any concerns followed up?"]];
const ivRows = () => critList().filter(c => M.on.has(c.key) && M.final[c.key]);
function ivAns(k){ if(!M.iv) return ""; if(k !== "overall" && M.iv.q[k]) return M.iv.q[k]; const dis = ivRows().some(c => M.iv.agree[c.key] === false), gOk = !M.iv.grade || M.iv.grade === gkOf(gradeNow());
  if(k === "accurate") return dis ? "N" : "Y"; if(k === "grade") return gOk ? "Y" : "N"; if(k === "overall") return ivAns("accurate") === "Y" && ivAns("grade") === "Y" ? "Y" : "N"; return "Y"; }
function ivActs(){ const out = ivRows().filter(c => M.iv.agree[c.key] === false).map(c => M.final[c.key] === "Y" ? `Review ${c.key}: awarded, but not met in the IV's view.` : `Review ${c.key}: not awarded, but the evidence looks enough to meet it.`);
  const G = {P: "Pass", M: "Merit", D: "Distinction", U: "Not yet achieved", L1: "Level 1"}; if(M.iv.grade && M.iv.grade !== gkOf(gradeNow())) out.push(`Agree the grade: the assessor's decisions give ${gradeNow()}, the IV's give ${G[M.iv.grade] || M.iv.grade}.`); return out.join("\n"); }
async function officialIv(agree, total){ await engine(); const u = curUnit(), rows = ivRows();
  try{ const IDS = fn("IV_DEC_IDS"), fp = fn("fillParagraph"), band = fn("bandOf"); let {zip, xml} = await fn("ivTemplate")("decisions"); const F = (id, t, sz = 18, b) => { xml = fp(xml, id, t, sz, b); };
    const bare = c => String(c).replace(/^U\w+\s+/, ""), by = b => rows.filter(c => M.final[c.key] === "Y" && band(bare(c.key)) === b).map(c => c.key), not = rows.filter(c => M.final[c.key] !== "Y").map(c => c.key);
    const awarded = [rows.some(c => band(bare(c.key)) === "L1") ? `Level 1: ${by("L1").join(", ") || "none"}` : "", `Pass: ${by("P").join(", ") || "none"}`, rows.some(c => band(bare(c.key)) === "M") ? `Merit: ${by("M").join(", ") || "none"}` : "", rows.some(c => band(bare(c.key)) === "D") ? `Distinction: ${by("D").join(", ") || "none"}` : "", not.length ? `Not awarded: ${not.join(", ")}` : "", `Grade awarded: ${gradeNow()}`].filter(Boolean).join("\n");
    const me = (S.me && S.me.name) || "", learner = [M.sid, M.learner].filter(Boolean).join(" "), a = curAsg();
    F(IDS.programme, u.L.s + " " + u.L.l); F(IDS.assessor, M.iv.assessor); F(IDS.iv, me); F(IDS.unit, unitTitle()); F(IDS.assignment, a ? a.a + ": " + a.t : ""); F(IDS.learner, learner); F(IDS.awarded, awarded);
    Object.entries(IDS.q).forEach(([k, id]) => F(id, ivAns(k), 18, true)); if(ivAns("overall") === "Y") F(IDS.overall_yes, "X", 20, true); else F(IDS.overall_no, "X", 20, true);
    const acts = String(M.iv.acts != null ? M.iv.acts : ivActs()).split("\n").map(x => x.trim()).filter(x => x && !/^n\/?a$/i.test(x)), d = new Date(Date.now() + 14 * 864e5), target = acts.length ? d.toLocaleDateString("en-GB") : "";
    xml = fn("ivFillActions")(xml, IDS.actions, acts, target);
    F(IDS.comments, M.iv.note || `${agree} of ${total} decisions agreed.`); if(ivAns("overall") === "Y" && me){ F(IDS.iv_sig, me); F(IDS.iv_sig_date, new Date().toLocaleDateString("en-GB")); }
    zip.file("word/document.xml", xml); return await zip.generateAsync({type: "blob", compression: "DEFLATE", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document"}); }
  catch(e){ console.error(e); return null; } }

/* ---------- drawing ---------- */
function paintAll(){ if(!$(".mark3")) return; $(".files-pane").innerHTML = left(); $(".mark3 > .pane:nth-child(2)").innerHTML = middle(); paintRight(); requestAnimationFrame(margin); }
function paintRight(){ const p = $(".mark3 .crits"); if(p) p.innerHTML = right(); }
function select(i){ M.sel = i; $$("#paper mark, #margin .mnote").forEach(x => x.classList.toggle("on", +x.dataset.a === i)); const mk = $(`#paper mark[data-a="${i}"]`); if(mk) mk.scrollIntoView({block: "center", behavior: "smooth"}); }

export async function after(r){ if(!canMark()) return; const main = $("#main"); const tab = r && r.q.get("tab"); if(tab === "tracker" || tab === "iv") return track.after(); track.reset();
  if(!M.dr && isSuper()) drive("status").then(s => { M.dr = s; if(s.connected && s.folder) listDir(""); else paintAll(); }).catch(() => { M.dr = {connected: false}; });
  else if(M.dr && M.dr.connected && M.dr.folder && !M.dir) listDir("");
  requestAnimationFrame(margin); engine().catch(() => {});
  main.onclick = e => { const x = e.target.closest("button, mark, .mnote"); if(!x) return;
    if(x.matches("mark, .mnote")) return select(+x.dataset.a);
    if(x.dataset.dirrefresh !== undefined){ toast("Looking for new work…"); return listDir(M.dirId || ""); }
    if(x.dataset.drfind !== undefined) return findInDrive(); if(x.dataset.dir !== undefined) return listDir(x.dataset.dir); if(x.dataset.up !== undefined) return listDir(x.dataset.up);
    if(x.dataset.file) return openDrive(x.dataset.file);
    if(x.dataset.cmbx){ M.extra = M.extra.filter(id => id !== x.dataset.cmbx); M.on = new Set(critList().map(c => c.key)); M.res = {}; M.final = {}; M.anns = []; return paintAll(); }
    if(x.dataset.bi != null && x.classList.contains("cset")) return openSet(+x.dataset.bi);
    if(x.dataset.brun != null) return runSet(); if(x.dataset.bstop != null){ M.bRun = false; return toast("Stopping after this one."); }
    if(x.dataset.bzip != null) return zipAll().catch(er => toast(er.message || "The zip couldn't be made.", true)); if(x.dataset.bcsv != null) return csvAll();
    if(x.dataset.bclear != null){ if(M.bRun) return; M.batch = []; M.bi = -1; restore({}); return paintAll(); }
    if(x.dataset.briefx != null){ M.brief = null; return paintRight(); }
    if(x.dataset.prev){ M.prev[x.dataset.prev] = x.dataset.v; if(x.dataset.v === "Y") M.final[x.dataset.prev] = "Y"; return paintRight(); }
    if(x.dataset.ivstart != null){ M.iv = {assessor: (S.me && S.me.name) || "", agree: {}, grade: gkOf(gradeNow()) || "P", note: "", q: {}, acts: null}; return paintRight(); }
    if(x.dataset.ivcancel != null){ M.iv = null; return paintRight(); }
    if(x.dataset.ivq){ M.iv.q[x.dataset.ivq] = x.dataset.v; return paintRight(); }
    if(x.dataset.iva){ M.iv.agree[x.dataset.iva] = x.dataset.v === "1"; return paintRight(); }
    if(x.dataset.ivsave != null) return ivSave();
    if(x.dataset.yn){ M.final[x.dataset.yn] = M.final[x.dataset.yn] === x.dataset.v ? "" : x.dataset.v; return paintRight(); }
    if(x.id === "nextL") return nextLearner(); if(x.dataset.snote === "copy"){ navigator.clipboard.writeText(staffText()).then(() => toast("Note copied"), () => toast("Copying is blocked here. Select the note and copy it.", true)); return; } if(x.dataset.snote === "auto"){ M.staff = ""; return paintRight(); } if(x.id === "check") return check();
    if(x.id === "saveDrive") return saveDrive();
    if(x.id === "dlPdf") return markedPdf().then(b => download(b, base() + " - marked.pdf")).catch(err => toast(err.message || "The marked PDF couldn't be made.", true));
    if(x.id === "dlRec") return officialRecord().then(b => download(b, base() + " - assessment record.docx")); };
  main.onchange = async e => { const x = e.target;
    if(x.id === "upFile" && x.files[0]){ if(x.files.length > 1 || M.batch.length) return addSet([...x.files]); const f = x.files[0]; if(!/\.(pdf|docx)$/i.test(f.name)) return toast("Upload a Word (.docx) or PDF file.", true); return openFile(f.name, await f.arrayBuffer()); }
    if(x.id === "briefFile" && x.files[0]){ const f = x.files[0]; try{ await engine(); const b64 = b64Of(await f.arrayBuffer()), text = /\.pdf$/i.test(f.name) ? (await fn("pdfTextOf")(b64)).text : await fn("docxToText")(b64); if(!String(text || "").trim()) throw new Error("No text could be read from the brief."); M.brief = {name: f.name, text: String(text).slice(0, 60000)}; toast("Brief added"); }catch(er){ toast(er.message || "The brief couldn't be read.", true); } return paintRight(); }
    if(x.id === "asgSel"){ M.asg = x.value; const a = curAsg(); if(a){ const multi = unitsOn().length > 1, u = curUnit(), tag = multi ? (String(u.u.t).match(/unit\s*([a-z0-9]+)/i) ? "U" + String(u.u.t).match(/unit\s*([a-z0-9]+)/i)[1].toUpperCase() + " " : "") : ""; M.on = new Set(a.codes.map(c => tag + c)); } return paintRight(); }
    if(x.id === "resubOn"){ M.resub = x.checked; return paintRight(); }
    if(x.id === "ivGrade" && M.iv){ M.iv.grade = x.value; return paintRight(); }
    if(x.id === "mGroup"){ M.group = x.value; return; }
    if(x.id === "cmbSel" && x.value){ M.extra.push(x.value); M.on = new Set(critList().map(c => c.key)); M.res = {}; M.final = {}; M.anns = []; return paintAll(); }
    if(x.id === "unitSel"){ M.unit = x.value; M.extra = []; M.on = new Set(critList().map(c => c.key)); M.res = {}; M.final = {}; M.anns = []; return paintAll(); }
    if(x.id === "staffOn"){ M.staffOn = x.checked; return; } if(x.dataset.on){ x.checked ? M.on.add(x.dataset.on) : M.on.delete(x.dataset.on); return paintRight(); } };
  main.oninput = e => { const x = e.target; if(x.id === "lName") M.learner = x.value; if(x.id === "lId") M.sid = x.value.replace(/[^A-Za-z0-9_-]/g, ""); if(x.id === "lDue") M.deadline = x.value; if(x.id === "lSub") M.submitted = x.value; if(x.id === "lSign") M.sign = x.value; if(x.id === "overall") M.overall = x.value; if(x.id === "lecNote") M.staff = x.value; if(M.iv && x.id === "ivNote") M.iv.note = x.value; if(M.iv && x.id === "ivActs") M.iv.acts = x.value; if(M.iv && x.id === "ivAsr") M.iv.assessor = x.value; if(x.dataset.note) M.notes[x.dataset.note] = x.value; };
  window.onresize = () => requestAnimationFrame(margin);
}
