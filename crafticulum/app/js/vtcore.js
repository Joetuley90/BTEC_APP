/* V Levels, T Levels and certificates: the classic markbook's own rules (scales, components, grades so far, placement hours),
   copied from app.js so both apps work out grades the same way. The adapters at the top stand in for the classic app's helpers. */
import {S, classes, today, isLead, store, meEmail} from "./core.js?v=249";
const G = {markbooks: {}, secondmarks: {}};
export function syncG(){ G.markbooks = {}; G.secondmarks = {}; (S.dept || []).forEach(d => { const m = /\/(markbooks|secondmarks)\/([^/]+)$/.exec(d.path || ""); if(!m) return; try{ const x = JSON.parse((d.data && d.data.json) || "null"); if(x && x.id){ x.owner = x.owner || (d.data && d.data.owner) || ""; x.ownerName = x.ownerName || (d.data && d.data.ownerName) || ""; G[m[1]][x.id] = x; } }catch{} }); }
const glDocs = G;
const glMe = () => meEmail();
const glHash = s => { let h = 5381; for(const c of String(s)) h = ((h << 5) + h + c.charCodeAt(0)) >>> 0; return h.toString(36); };
const glMine = d => !d || !d.owner || String(d.owner).toLowerCase() === glMe();
const glMyName = () => (S.me && S.me.name) || glMe();
const rgClasses = () => classes(), rgToday = () => today(), ttLead = () => isLead();
const lnSets = new Proxy({}, {get: (_, k) => S.sets[k]});
let saveErr = null; export const onSaveError = f => { saveErr = f; };
/* keep the loaded copy up to date straight away, so redrawing never loses a change that hasn't been sent yet */
export function putLocal(col, x){ x.updatedAt = Date.now(); if(!x.owner){ x.owner = glMe(); x.ownerName = glMyName(); } G[col][x.id] = x;
  const data = {json: JSON.stringify(x), title: x.name || col, updatedAt: x.updatedAt, owner: x.owner, ownerName: x.ownerName, editors: x.editors || []};
  const i = (S.dept || []).findIndex(d => (d.path || "").endsWith("/" + col + "/" + x.id)); if(i >= 0) S.dept[i].data = data; else (S.dept = S.dept || []).push({path: "data/users/x/" + col + "/" + x.id, data}); return data; }
function glSet(col, x){ const data = putLocal(col, x), path = "data/users/teacher/" + col + "/" + x.id;
  const m = document.getElementById("mkSaved"); return store("set", {path, data}).then(() => { if(m) m.textContent = "Saved"; return true; }, () => { if(saveErr) saveErr(); return false; }); }
const MK_SCALES = {v: [["A*", 90], ["A", 80], ["B", 70], ["C", 60], ["D", 50], ["E", 40], ["P", 30]], core: [["A*", 90], ["A", 80], ["B", 70], ["C", 60], ["D", 50], ["E", 40]], pmd: [["Distinction", 70], ["Merit", 55], ["Pass", 40]]};
const MK_TYPES = {
  v: {n: "V Level", scale: "v", about: "40% timetabled assessment at the end of the course and 60% tasks, all marked in numbers. Graded A* to E, then P, then U.", comps: [["tt", "Timetabled assessment", 80, 40], ["nea", "Task 1", 60, 30], ["nea", "Task 2", 60, 30]]},
  t: {n: "T Level", scale: "core", about: "Core papers and the employer set project give a core grade from A* to E. The occupational specialism gives Pass, Merit or Distinction. Placement is at least 315 hours.", place: 315, comps: [["core", "Core paper 1", 100, 35], ["core", "Core paper 2", 100, 35], ["esp", "Employer set project", 100, 30], ["os", "Occupational specialism", 100, 100]]},
  fc: {n: "Foundation Certificate", scale: "pmd", about: "A one year Level 2 course leading on to Level 3. Graded Pass, Merit or Distinction.", comps: [["nea", "Task 1", 60, 50], ["nea", "Task 2", 60, 50]]},
  oc: {n: "Occupational Certificate", scale: "pmd", about: "A two year Level 2 course leading to work. Set the components and grades to match your specification.", comps: [["nea", "Practical task 1", 60, 50], ["nea", "Practical task 2", 60, 50]]},
  other: {n: "Another qualification", scale: "pmd", about: "Anything else marked in numbers. Set the components and grades yourself.", comps: [["nea", "Task 1", 60, 100]]}};
const MK_KIND = {tt: "Timetabled assessment", nea: "Task", core: "Core paper", esp: "Employer set project", os: "Occupational specialism"};
const MK_TL = {"A*": {Distinction: "Distinction*", Merit: "Distinction", Pass: "Merit"}, A: {Distinction: "Distinction", Merit: "Distinction", Pass: "Merit"}, B: {Distinction: "Distinction", Merit: "Merit", Pass: "Merit"}, C: {Distinction: "Distinction", Merit: "Merit", Pass: "Pass"}, D: {Distinction: "Merit", Merit: "Merit", Pass: "Pass"}, E: {Distinction: "Merit", Merit: "Pass", Pass: "Pass"}};
const MK_AO = ["AO1", "AO2", "AO3"], MK_AOT = [[25, 30], [40, 45], [25, 30]];
const MK_PT = [["site", "On site"], ["remote", "Remote"], ["group", "Group project"], ["other", "Other"]];
const MK_DK = [["exam", "Assessment series"], ["window", "Marks window"], ["task", "Task deadline"], ["other", "Other"]];
let mk = {book: "", tab: "marks", comp: "", msg: "", arm: "", add: null, open: "", ai: null, aiBusy: false, aiErr: "", saveT: 0};
const mkId = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const mkBooks = () => Object.values(glDocs.markbooks).filter(b => b && Array.isArray(b.comps)).sort((a, b) => (glMine(b) ? 0 : 1) - (glMine(a) ? 0 : 1) || String(a.name).localeCompare(String(b.name)));
const mkCur = () => { const bs = mkBooks(); let b = glDocs.markbooks[mk.book]; if(!b || !Array.isArray(b.comps)) b = bs[0] || null; mk.book = b ? b.id : ""; return b; };
const mkLead = () => typeof ttLead === "function" && ttLead();
const mkEd = b => !!(b && !glMine(b) && (b.editors || []).map(e => String(e).toLowerCase()).includes(glMe()));   // teaches the course, so can mark it
const mkCan = b => glMine(b) || mkLead() || mkEd(b);
const mkAoSplit = max => { const a = Math.round(max * .275), c = Math.round(max * .275); return [a, max - a - c, c]; };
const mkNum = v => (v === "" || v == null || isNaN(+v)) ? null : +v;
function mkNew(type, name, cls){ const T = MK_TYPES[type] || MK_TYPES.other; const b = {id: mkId("mb"), type, name, cls, comps: T.comps.map(c => ({id: mkId("c"), kind: c[0], name: c[1], max: c[2], weight: c[3], ao: type === "v" ? mkAoSplit(c[2]) : null, by: (c[0] === "tt" || c[0] === "core") ? "ao" : "centre", sup: "", net: "", cond: "", due: "", who: "", ses: []})), marks: {}, bounds: MK_SCALES[T.scale].map(x => x.slice()), osBounds: type === "t" ? MK_SCALES.pmd.map(x => x.slice()) : null, tol: 3, place: T.place || 0, pl: {}, dates: [], targets: {}, sample: {}, lessons: {}}; glSet("markbooks", b); return b; }
function mkSave(b){ if(!mkCan(b)) return; b.updatedAt = Date.now(); const m = document.getElementById("mkSaved"); if(m) m.textContent = "Saving..."; clearTimeout(mk.saveT); mk.saveT = setTimeout(() => glSet("markbooks", b), 400); }
addEventListener("pagehide", () => { try{ if(mk.saveT){ clearTimeout(mk.saveT); const b = glDocs.markbooks[mk.book]; if(b && mkCan(b)) glSet("markbooks", b); } }catch{} });
const mkCls = b => (typeof rgClasses === "function" ? rgClasses() : []).find(c => String(c.name).trim().toLowerCase() === String(b.cls || "").trim().toLowerCase()) || null;
const mkLs = b => { const c = mkCls(b); return c ? c.learners : []; };
const mkCell = (b, lid, cid, make) => { const r = b.marks[lid] || (make ? (b.marks[lid] = {}) : null); return r ? (r[cid] || (make ? (r[cid] = {}) : null)) : null; };
function mkRaw(c, cell){ if(!cell) return null; if(c.ao && Array.isArray(cell.ao) && cell.ao.some(v => mkNum(v) != null)) return cell.ao.reduce((s, v) => s + (mkNum(v) || 0), 0); return mkNum(cell.m); }
const mkVal = (c, cell) => { if(!cell) return null; if(c && c.mode === "grade" && cell.agg) return mkRaw(c, {g: cell.agg}); const a = mkNum(cell.agreed); return a != null ? a : mkRaw(c, cell); };
function mkPct(b, lid, kinds){ let got = 0, w = 0, W = 0; b.comps.filter(c => !kinds || kinds.includes(c.kind)).forEach(c => { const wt = +c.weight || 0, max = +c.max || 0; W += wt; const v = mkVal(c, mkCell(b, lid, c.id)); if(v != null && max > 0){ got += Math.min(v, max) / max * wt; w += wt; } }); return {pct: w ? got / w * 100 : null, done: W ? w / W : 0}; }
const mkGrade = (bounds, pct, below) => { if(pct == null) return ""; for(const [g, p] of bounds || []) if(pct >= +p) return g; return below || "U"; };
function mkWork(b, lid){ if(b.type === "t"){ const core = mkPct(b, lid, ["core", "esp"]), os = mkPct(b, lid, ["os"]), cg = mkGrade(b.bounds, core.pct), og = mkGrade(b.osBounds || MK_SCALES.pmd, os.pct), all = mkPct(b, lid); return {pct: all.pct, done: all.done, grade: (cg === "U" || og === "U") ? "U" : ((MK_TL[cg] || {})[og] || ""), parts: `Core ${cg || "not marked"}, specialism ${og || "not marked"}`}; }
  const p = mkPct(b, lid); return {pct: p.pct, done: p.done, grade: mkGrade(b.bounds, p.pct, b.below), parts: ""}; }
const mkGrades = b => b.type === "t" ? ["Distinction*", "Distinction", "Merit", "Pass"] : (b.bounds || []).map(x => x[0]);
const mkRank = (b, g) => { const i = mkGrades(b).indexOf(g); return i < 0 ? 99 : i; };
const mkBelow = (b, lid) => { const t = (b.targets || {})[lid], w = mkWork(b, lid); return !!(t && w.grade && mkRank(b, w.grade) > mkRank(b, t)); };
const mkSeconds = b => Object.values(glDocs.secondmarks).filter(s => s && s.book === b.id);
const mkSecondId = b => b.id + "-" + glHash(glMe());
function mkSecond(b, c, lid){ for(const s of mkSeconds(b)){ const v = mkRaw(c, ((s.marks || {})[lid] || {})[c.id]); if(v != null) return {v, by: s.ownerName || s.owner || "Second marker"}; } return null; }
const mkDays = iso => Math.round((new Date(iso + "T12:00:00") - new Date(rgToday() + "T12:00:00")) / 864e5);
const mkWhen = iso => { const n = mkDays(iso); return n === 0 ? "today" : n === 1 ? "tomorrow" : n > 1 ? `in ${n} days` : n === -1 ? "yesterday" : `${-n} days ago`; };
function mkDates(b){ const r = (b.dates || []).map(d => ({...d})); b.comps.forEach(c => { if(c.due) r.push({id: "c" + c.id, name: c.name, date: c.due, kind: "task", auto: true}); }); return r.filter(d => d.date).sort((x, y) => x.date.localeCompare(y.date)); }
const mkHours = (b, lid) => ((b.pl || {})[lid] || []).reduce((s, e) => s + (+e.h || 0), 0);
const mkRef = (b, lid) => { try{ const c = mkCls(b), l = ((lnSets[c.id] || {}).learners || []).find(x => String(x.id) === String(lid)); return (l && l.ref) || ""; }catch{ return ""; } };

export {mkSecondId, mkSeconds, glDocs, MK_SCALES, MK_TYPES, MK_KIND, MK_TL, MK_AO, MK_PT, MK_DK, mk, mkId, mkBooks, mkCur, mkCan, mkEd, mkNum, mkNew, mkSave, mkCls, mkLs, mkCell, mkRaw, mkVal, mkPct, mkGrade, mkWork, mkGrades, mkBelow, mkSecond, mkDays, mkWhen, mkDates, mkHours, mkRef, glSet, glMine};
