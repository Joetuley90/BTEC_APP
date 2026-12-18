/* 3.28: how each subject is graded.
   Until now every markbook assumed Pass, Merit and Distinction (or "secure" for topics). A GCSE is 9 to 1, an A level is
   A* to E, Functional Skills is pass or not, a key stage is working towards or at the expected standard. This is the one
   place that knows, and the markbook, results, reports and Second Marker all ask it.

   Three kinds:
     crit  the grade is worked out from the criteria ticked (Pass, Merit, Distinction)
     all   one result, worked out: everything ticked gives the top one (Pass, Competent, Secure)
     pick  a scale the teacher picks from ("working at"), because ticking topics can't tell a 6 from a 7.
           It's kept beside the learner's ticks under the key "_g".
   The scheme is guessed from the subject's qualification and the institution's country, and a head of department can
   set it for a subject on the Subjects page (kept as grades["Subject|Level"] in the same record as the subjects). */
import {S, gradeFrom, GRADE_COL} from "./core.js?v=329";

export const PICK = "_g";
export const SCHEMES = {
  pmd:    {name: "Pass, Merit, Distinction", kind: "crit", grades: ["Distinction", "Merit", "Pass", "Not yet"], good: 1, goodLabel: "On Merit or better so far", head: "Grade so far"},
  pass:   {name: "Pass or not yet", kind: "all", grades: ["Pass", "Not yet"], good: 0, goodLabel: "Have passed so far", head: "Result so far"},
  comp:   {name: "Competent or not yet competent", kind: "all", grades: ["Competent", "Not yet competent"], good: 0, goodLabel: "Competent so far", head: "Result so far"},
  secure: {name: "No grade: secure or not yet", kind: "all", grades: ["Secure", "Not yet"], good: 0, goodLabel: "Have it all secure", head: "Secure"},
  g91:    {name: "9 to 1", kind: "pick", grades: ["9", "8", "7", "6", "5", "4", "3", "2", "1", "U"], good: 5, goodLabel: "Working at grade 4 or better", head: "Working at"},
  aG:     {name: "A* to G", kind: "pick", grades: ["A*", "A", "B", "C", "D", "E", "F", "G", "U"], good: 3, goodLabel: "Working at a C or better", head: "Working at"},
  aE:     {name: "A* to E", kind: "pick", grades: ["A*", "A", "B", "C", "D", "E", "U"], good: 3, goodLabel: "Working at a C or better", head: "Working at"},
  aD:     {name: "A to D", kind: "pick", grades: ["A", "B", "C", "D", "No award"], good: 2, goodLabel: "Working at a C or better", head: "Working at"},
  deg:    {name: "Degree classes", kind: "pick", grades: ["First", "2:1", "2:2", "Third", "Fail"], good: 1, goodLabel: "Working at a 2:1 or better", head: "Working at"},
  exp:    {name: "Expected standard", kind: "pick", grades: ["Above expected", "At expected", "Working towards"], good: 1, goodLabel: "At or above the expected standard", head: "Working at"},
  eyfs:   {name: "Emerging or expected", kind: "pick", grades: ["Expected", "Emerging"], good: 0, goodLabel: "At the expected level", head: "Working at"},
  cfe:    {name: "Curriculum for Excellence levels", kind: "pick", grades: ["Fourth", "Third", "Second", "First", "Early"], good: -1, goodLabel: "Have a level set", head: "Level"},
  entry:  {name: "Entry 1 to Entry 3", kind: "pick", grades: ["Entry 3", "Entry 2", "Entry 1"], good: -1, goodLabel: "Have a level set", head: "Working at"}};
export const ORDER = ["pmd", "pass", "comp", "secure", "g91", "aG", "aE", "aD", "deg", "exp", "eyfs", "cfe", "entry"];

const cfg = () => { const p = Object.keys(S.docs || {}).find(k => /\/settings\/courses$/.test(k)); try{ return (p && JSON.parse(S.docs[p].json)) || {}; }catch{ return {}; } };
export const keyOf = L => String(L.s) + "|" + String(L.l);
/* the best guess from what the subject is called. Foundation degree and T Level Foundation come before the plain names they start like */
export function guess(L){ const t = (String((L && L.l) || "") + " " + String((L && L.s) || "")).toLowerCase(), country = ((S.me || {}).setup || {}).country || "eng";
  if(/\bgcse\b/.test(t)) return country === "eng" ? "g91" : "aG";
  if(/\b(as and a level|a level|a-level|as level)\b/.test(t)) return "aE";
  if(/\b(advanced higher|national 5|nat 5)\b/.test(t) || (country === "sco" && /\bhigher\b/.test(t) && !/higher national|higher education/.test(t))) return "aD";
  if(/\bnational [1-4]\b/.test(t)) return "pass";
  if(/\b(svq|nvq)\b/.test(t)) return "comp";
  if(/functional skills|national certificate|essential skills/.test(t)) return "pass";
  if(/foundation degree|\bhnc\b|\bhnd\b|higher national|postgraduate|access to he|\bbtec\b|vocational|t level|apprenticeship|cambridge (national|technical)/.test(t)) return "pmd";
  if(/\bdegree\b/.test(t)) return "deg";
  if(/entry level|\bentry [1-3]\b/.test(t)) return "entry";
  if(/\beyfs\b|early years/.test(t)) return "eyfs";
  if(/curriculum for excellence|\bcfe\b/.test(t)) return "cfe";
  if(/national curriculum|key stage|\bks ?[1-3]\b|\byear ([1-9])\b/.test(t)) return "exp";
  return L && L.k === "t" ? "secure" : "pmd"; }
export const chosen = L => { const g = cfg().grades || {}; return SCHEMES[g[keyOf(L)]] ? g[keyOf(L)] : ""; };
export function schemeOf(L){ const id = (L && chosen(L)) || guess(L || {}); return {id, ...SCHEMES[id]}; }

/* a colour for each step of a scale: green at the top, through blue and purple, to orange and red at the bottom */
const RAMP = ["#0B8A4C", "#0F7C86", "#2F6FDB", "#7E3FBF", "#C25E00", "#C8102E"];
export function colOf(sc, g){ if(!g) return "#9AA0AE"; if(sc.id === "pmd") return GRADE_COL[g] || "#9AA0AE"; const i = sc.grades.indexOf(g), n = sc.grades.length; if(i < 0) return "#9AA0AE"; if(n === 2) return i ? "#C8102E" : "#0B8A4C";
  const x = i / (n - 1) * (RAMP.length - 1), lo = Math.floor(x), hi = Math.min(RAMP.length - 1, lo + 1), f = x - lo, h = c => [1, 3, 5].map(k => parseInt(c.slice(k, k + 2), 16));   /* blended, so every step of a long scale has its own colour */
  const a = h(RAMP[lo]), b = h(RAMP[hi]); return "#" + a.map((v, k) => Math.round(v + (b[k] - v) * f).toString(16).padStart(2, "0")).join(""); }
const done = (crit, row) => crit.filter(c => (row || {})[c[0]] === "a").length;
/* what a learner has so far in a unit: g is the grade (empty if nothing yet), label is what to show, col its colour */
export function sofar(U, row){ const sc = schemeOf(U.L), crit = U.u.c, any = crit.some(c => (row || {})[c[0]]), d = done(crit, row);
  if(sc.kind === "crit"){ const g = gradeFrom(crit, row); return {g, label: g, col: colOf(sc, g), sc}; }
  if(sc.kind === "all"){ const g = !any ? "" : d === crit.length ? sc.grades[0] : sc.grades[1]; return {g, label: sc.id === "secure" ? (any ? `${d} of ${crit.length}` : "") : g, col: !any ? "#9AA0AE" : d === crit.length ? "#0B8A4C" : sc.id === "secure" ? "#2F6FDB" : "#C8102E", sc}; }
  const g = sc.grades.includes((row || {})[PICK]) ? row[PICK] : ""; return {g, label: g, col: colOf(sc, g), sc}; }
export const isGood = (sc, g) => !!g && (sc.good < 0 ? true : sc.grades.indexOf(g) >= 0 && sc.grades.indexOf(g) <= sc.good);
/* the grades worth a filter button or a bar: the whole scale when it's short, or just the ones in use when it's long */
export function shownGrades(sc, used){ return sc.kind !== "pick" || sc.grades.length <= 5 ? sc.grades.slice() : sc.grades.filter(g => used.has(g)); }
