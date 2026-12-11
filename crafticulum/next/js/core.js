/* Crafticulum, the new app: talking to the server, and the shared pieces every screen uses.
   It reads and writes the same records as the classic app (store.php, auth.php, drive.php), so both stay in step. */
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
export const $ = (q, el = document) => el.querySelector(q);
export const $$ = (q, el = document) => [...el.querySelectorAll(q)];
const ME = "teacher";   // the server maps this to the signed-in person's own space

/* ---------- the server ---------- */
async function post(url, body){ const r = await fetch(url, {method: "POST", headers: {"Content-Type": "application/json"}, credentials: "same-origin", body: JSON.stringify(body || {})});
  let j = {}; try{ j = await r.json(); }catch{} if(!r.ok){ const e = new Error(j.detail || j.error || "server"); e.code = j.error || "server"; e.status = r.status; throw e; } return j; }
export const auth = (a, body) => post("../auth.php?a=" + a, body);
export const store = (a, body) => post("../store.php?a=" + a, body);
export const drive = (a, body) => post("../drive.php?a=" + a, body);

/* ---------- what's loaded ---------- */
export const S = {me: null, docs: {}, dept: [], tt: null, sets: {}, books: {}, shared: [], regstatus: [], loaded: false, conf: {}};
const parse = d => { try{ return JSON.parse((d && d.json) || "null"); }catch{ return null; } };
export async function loadMe(){ const j = await auth("me"); S.me = j.me || null; try{ S.conf = await auth("config"); }catch{ S.conf = {}; } return S.me; }
export const canMark = () => !!(S.conf && S.conf.marker && S.conf.marker.can);
export async function loadAll(){
  const [all, tt, dept] = await Promise.all([store("all").catch(() => ({docs: {}})), store("ttget").catch(() => ({})), store("deptget").catch(() => ({docs: []}))]);
  S.docs = (all && all.docs) || {}; S.dept = (dept && dept.docs) || [];
  S.tt = parse(tt && tt.data) || null;
  S.sets = {}; S.books = {};
  Object.keys(S.docs).forEach(p => { let m = /^data\/users\/[^/]+\/learners\/([^/]+)$/.exec(p); if(m){ const x = parse(S.docs[p]); if(x && x.id) S.sets[x.id] = x; return; }
    m = /^data\/users\/[^/]+\/registers\/([^/]+)$/.exec(p); if(m){ const x = parse(S.docs[p]); if(x && x.id) S.books[x.id] = x; } });
  S.shared = []; S.regstatus = [];
  S.dept.forEach(d => { const m = /\/(sharedgroups|regstatus)\/([^/]+)$/.exec(d.path || ""); if(!m) return; const x = parse(d.data); if(!x) return; x.owner = (d.data && d.data.owner) || x.owner || ""; x.ownerName = (d.data && d.data.ownerName) || x.ownerName || ""; (m[1] === "sharedgroups" ? S.shared : S.regstatus).push(x); });
  S.loaded = true; }
export const meEmail = () => String((S.me && S.me.email) || "").toLowerCase();
export const isLead = () => !!(S.me && (S.me.isLead || ["hod", "owner", "superadmin"].includes(S.me.role)));
export const isSuper = () => !!(S.me && S.me.role === "superadmin");

/* ---------- dates and times ---------- */
export const iso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
export const today = () => iso(new Date());
export const addDays = (s, n) => { const d = new Date(s + "T12:00:00"); d.setDate(d.getDate() + n); return iso(d); };
export const dow = s => (new Date(s + "T12:00:00").getDay() + 6) % 7;
export const mins = t => { const [h, m] = String(t || "0:0").split(":").map(Number); return h * 60 + (m || 0); };
export const nowMins = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
export const nice = (s, o) => new Date(s + "T12:00:00").toLocaleDateString("en-GB", o || {weekday: "short", day: "numeric", month: "short"});
export const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export const monday = s => addDays(s, -dow(s));

/* ---------- the timetable ---------- */
export const live = () => (S.tt && S.tt.live && Array.isArray(S.tt.live.sessions)) ? S.tt.live : null;
export const course = (T, id) => (T.courses || []).find(c => c.id === id) || null;
export const groupOf = (T, s) => { const c = course(T, s.course); return c ? (c.group || c.name) : ""; };
export const staffName = (T, e) => { const x = (T.staff || []).find(p => p.id === e); return x ? x.name : (e || "Nobody"); };
export const roomName = (T, id) => { const r = ((S.me && S.me.rooms) || []); const x = (T.rooms || []).find(r => r.id === id); return (x && x.name) || id || ""; };
const runs = (T, s, d) => { const c = course(T, s.course); return !c || ((!c.from || d >= c.from) && (!c.to || d <= c.to)); };
export const away = (e, d) => ((S.tt && S.tt.away) || []).find(a => a.staff === e && d >= a.from && d <= (a.to || a.from)) || null;
export const coverOf = (sid, d) => ((S.tt && S.tt.cover) || []).find(c => c.ses === sid && c.date === d) || null;
export function on(T, d){ const w = dow(d); return T.sessions.filter(s => s.day === w && runs(T, s, d)).map(s => { const a = s.staff ? away(s.staff, d) : null, c = coverOf(s.id, d); return {...s, date: d, away: !!a, cov: c ? c.by : "", takes: c ? c.by : (a ? "" : s.staff)}; }).sort((a, b) => mins(a.start) - mins(b.start)); }
export const mine = (s) => (s.takes || "") === meEmail() || (!s.away && s.staff === meEmail());
export const colourOf = name => { const C = ["#2F6FDB", "#7E3FBF", "#0F7C86", "#D4461E", "#0B8A4C", "#C25E00"]; let h = 0; String(name || "").split("").forEach(c => { h = (h * 31 + c.charCodeAt(0)) >>> 0; }); return C[h % C.length]; };
export async function saveTT(){ if(!S.tt) return; S.tt.at = Date.now(); await store("set", {path: "data/users/" + ME + "/settings/depttimetable", data: {json: JSON.stringify(S.tt), updatedAt: S.tt.at}}); }
export const newId = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

/* ---------- groups and registers ---------- */
export const keyOf = g => "g" + (String(g || "my class").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "class");
export function classes(){ const out = Object.values(S.sets).filter(x => x && Array.isArray(x.learners)).map(x => ({id: x.id, name: x.name, learners: x.learners, mine: true}));
  S.shared.filter(g => String(g.owner || "").toLowerCase() !== meEmail() && Array.isArray(g.learners) && !out.some(o => o.name.toLowerCase() === String(g.name).toLowerCase())).forEach(g => out.push({id: g.gid ? keyOf(g.name) : g.id, name: g.name, learners: g.learners, mine: false, owner: g.ownerName || g.owner}));
  return out.sort((a, b) => a.name.localeCompare(b.name)); }
export const classFor = (T, s) => { const g = groupOf(T, s), k = keyOf(g); return classes().find(c => c.id === k) || classes().find(c => c.name.toLowerCase() === g.toLowerCase()) || null; };
export const book = id => S.books[id] || (S.books[id] = {id, sessions: {}, updatedAt: 0});
export const BASE = {p: "p", l: "l", a: "a", x: "x", s: "x", q: "a", v: "p", e: "p", r: "p"};
export const MARK = {p: ["Present", "#0B8A4C"], l: ["Late", "#C25E00"], a: ["Absent", "#C8102E"], x: ["Authorised", "#2F6FDB"]};
export const MORE = [["x", "Authorised absence"], ["s", "Sick"], ["r", "Remote learning"], ["q", "Online, not seen on camera"], ["v", "Visit or placement"], ["e", "Left early"]];
const saveT = {};
export function saveBook(b){ b.updatedAt = Date.now(); clearTimeout(saveT[b.id]); return new Promise(ok => { saveT[b.id] = setTimeout(async () => {
  try{ await store("set", {path: "data/users/" + ME + "/registers/" + b.id, data: {json: JSON.stringify(b), title: "register", updatedAt: b.updatedAt}}); toast("Saved"); pushStatus().catch(() => {}); }catch(e){ toast("Couldn't save the register. Check your connection.", true); } ok(); }, 500); }); }
const hash = s => { let h = 5381; for(const c of String(s)) h = ((h << 5) + h + c.charCodeAt(0)) >>> 0; return h.toString(36); };
/* tell the department which registers you've taken, the same way the classic app does, so managers and cover see it */
export async function pushStatus(){ const T = live(); if(!T) return; const cut = addDays(today(), -45), taken = {}, cs = classes();
  Object.values(S.books).forEach(b => { Object.keys(b.sessions || {}).forEach(k => { const d = k.slice(0, 10), tm = k.slice(11); if(d < cut) return; const s = b.sessions[k], m = Object.values((s && s.marks) || {}); if(!m.length) return;
    const c = cs.find(x => x.id === b.id); const ses = on(T, d).find(x => x.start === tm && (keyOf(groupOf(T, x)) === b.id || (c && groupOf(T, x).toLowerCase() === c.name.toLowerCase()))); if(!ses) return;
    const n = k2 => m.filter(v => BASE[v] === k2).length; taken[ses.id + "|" + d] = {at: s.at || 0, n: c ? c.learners.length : m.length, d: m.length, p: n("p"), l: n("l"), a: n("a"), x: n("x")}; }); });
  const id = hash(meEmail()), x = {id, name: "Registers taken", taken, owner: meEmail(), ownerName: (S.me && S.me.name) || meEmail(), updatedAt: Date.now()};
  await store("set", {path: "data/users/" + ME + "/regstatus/" + id, data: {json: JSON.stringify(x), title: "Registers taken", updatedAt: x.updatedAt, owner: x.owner, ownerName: x.ownerName, editors: []}}); }
export function takenFor(T, s, d){ const c = classFor(T, s); if(c){ const ses = (book(c.id).sessions || {})[d + "|" + s.start]; if(ses && Object.keys(ses.marks || {}).length) return {by: "you", marks: ses.marks, n: c.learners.length}; }
  for(const r of S.regstatus){ const t = (r.taken || {})[s.id + "|" + d]; if(t) return {by: r.ownerName || r.owner, ...t}; } return null; }
export function stateOf(T, s, d){ if(takenFor(T, s, d)) return "done"; const t = today(), n = nowMins();
  if(d < t || (d === t && mins(s.end) + 15 <= n)) return "miss"; if(d === t && mins(s.start) - 10 <= n) return "now"; return "later"; }
export const STATE = {done: ["Register taken", "done"], now: ["Take register", "now"], miss: ["Register missed", "miss"], later: ["Later", "later"], cover: ["Needs cover", "cover"]};
export function saveSet(x){ x.updatedAt = Date.now(); S.sets[x.id] = x; return store("set", {path: "data/users/" + ME + "/learners/" + x.id, data: {json: JSON.stringify(x), title: x.name, updatedAt: x.updatedAt}}); }
export function stats(c){ const b = book(c.id), keys = Object.keys(b.sessions || {}).sort(); return c.learners.map(l => { let p = 0, lt = 0, a = 0, x = 0; const trail = []; keys.forEach(k => { const m = ((b.sessions[k] || {}).marks || {})[l.id]; if(!m) return; trail.push(m); const v = BASE[m]; if(v === "p") p++; else if(v === "l") lt++; else if(v === "a") a++; else x++; });
  const n = p + lt + a + x, att = n ? Math.round((p + lt) / n * 100) : null; let run = 0; for(let i = trail.length - 1; i >= 0 && BASE[trail[i]] === "a"; i--) run++;
  return {l, p, lt, a, x, n, att, last: trail.slice(-5), run, flag: att == null ? "" : run >= 3 ? `Absent ${run} in a row` : att < 80 ? "Below 80%" : att < 90 ? "Below 90%" : ""}; }); }

/* ---------- little things ---------- */
export function toast(msg, bad){ const t = $("#toasts"); if(!t) return; const d = document.createElement("div"); d.className = "toast" + (bad ? " bad" : ""); d.textContent = msg; t.appendChild(d); setTimeout(() => d.classList.add("out"), 2400); setTimeout(() => d.remove(), 2800); }
const IC = {today: "M4 5h16v15H4zM4 10h16M9 3v4M15 3v4", timetable: "M4 4h16v16H4zM4 9h16M4 14h16M10 4v16", register: "M6 4h12v16H6zM9 9l2 2 4-4M9 15h6",
  learners: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20c0-3 3-5 6-5s6 2 6 5M16 11a3 3 0 0 0 0-6M17 15c2 .5 4 2 4 5", marking: "M5 19l4-1 10-10-3-3L6 15zM14 6l3 3",
  lessons: "M4 6c3-1.5 5-1.5 8 0v13c-3-1.5-5-1.5-8 0zM12 6c3-1.5 5-1.5 8 0v13c-3-1.5-5-1.5-8 0", planning: "M4 5h16M4 12h16M4 19h10", classic: "M4 12h16M10 6l-6 6 6 6",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4", folder: "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z", menu: "M4 6h16M4 12h16M4 18h16", x: "M6 6l12 12M18 6L6 18", plus: "M12 5v14M5 12h14", back: "M15 6l-6 6 6 6", next: "M9 6l6 6-6 6"};
export const icon = (n, size = 16, col = "currentColor") => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${col}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${IC[n] || ""}"/></svg>`;
export const ini = n => String(n || "?").replace(/[^\p{L}\s]/gu, " ").split(/\s+/).filter(Boolean).map(w => w[0]).slice(0, 2).join("").toUpperCase();
export const AV = ["#FFC94D", "#BFD7FF", "#E4D3FA", "#C8EBDA", "#FBD3C6"];
