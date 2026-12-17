/* Crafticulum, the new app: talking to the server, and the shared pieces every screen uses.
   It reads and writes the same records as the classic app (store.php, auth.php, drive.php), so both stay in step. */
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
export const $ = (q, el = document) => el.querySelector(q);
export const $$ = (q, el = document) => [...el.querySelectorAll(q)];
const ME = "teacher";   // the server maps this to the signed-in person's own space

/* ---------- the server ---------- */
/* 2.42 offline: with no signal, changes (registers, notes, lessons, markbooks) wait on this device and go up by themselves when you're back online */
const QK = "cc_queue_v1", WRITES = /store\.php\?a=(set|del|note|notedel)$/;
// Separate pending work by signed-in teacher and department on shared devices.
const scope = me => me?.email ? JSON.stringify([me.email.toLowerCase(), me.college || "", me.dept || ""]) : "";
const queueKey = () => scope(S.me) && "cc_queue_v2:" + scope(S.me);
function readQueue(key){
  if(!key) return [];
  const items = JSON.parse(localStorage.getItem(key) || "[]");
  if(!Array.isArray(items)) throw new Error("Cannot read pending changes");
  return items;
}
export function queued(){ try{ return readQueue(queueKey()).length; }catch{ return 0; } }
const target = body => body?.path ? "path:" + body.path : "lesson:" + body?.lesson;
function queue(url, body, key){
  if(!key) throw new Error("Sign in before saving offline");
  const items = readQueue(key);
  const entry = {id:newId("q"), url, body};
  // Only replace the last write for this path. Never move a set ahead of a deletion.
  let i = items.length - 1;
  while(i >= 0 && target(items[i].body) !== target(body)) i--;
  if(body?.path && url.endsWith("=set") && items[i]?.url === url) items[i] = entry;
  else items.push(entry);
  // Let callers report quota or storage errors instead of confirming a lost edit.
  localStorage.setItem(key, JSON.stringify(items));
  offlineMark();
  return {ok:true, queued:true};
}

const confirmed = (url, result) => /a=note(del)?$/.test(url) ? Array.isArray(result?.notes) : result?.ok === true;
let flushing = false;
export async function flush(){
  const key = queueKey();
  if(!key || flushing || !navigator.onLine || !queued()) return 0;
  flushing = true;
  let n = 0;
  try{
    // A different tab may have changed the server session since this page loaded.
    const session = await fetch("../auth.php?a=me", {method:"POST", credentials:"same-origin", cache:"no-store"});
    if(!session.ok || session.headers.get("X-CC-Offline") || "cc_queue_v2:" + scope((await session.json()).me) !== key) return 0;
    const blocked = new Set();
    for(const item of readQueue(key)){
      if(!navigator.onLine || key !== queueKey()) break;
      const path = target(item.body);
      if(blocked.has(path) || !readQueue(key).some(x => x.id === item.id)) continue;
      const r = await fetch(item.url, {method:"POST", headers:{"Content-Type":"application/json"},
        credentials:"same-origin", body:JSON.stringify(item.body || {})});
      if(r.status === 401 || r.status === 429 || r.status >= 500) break;
      const result = r.ok ? await r.json() : null;
      const ok = confirmed(item.url, result);
      if(!ok){ blocked.add(path); continue; }
      // A newer edit may have replaced this entry while the request was in flight.
      const current = readQueue(key);
      localStorage.setItem(key, JSON.stringify(current.filter(x => x.id !== item.id)));
      n++; edits++;
    }
  }catch{ /* Unconfirmed changes stay on this device for the next retry. */ }
  finally{ flushing = false; offlineMark(); }
  if(n) toast(`${n} ${n === 1 ? "change" : "changes"} saved.`);
  return n;
}
function offlineMark(){
  try{
    const off = !navigator.onLine, n = queued();
    // Old entries have no owner information. Preserve them without guessing who owns them.
    const legacy = readQueue(QK).length;
    document.body.classList.toggle("is-offline", off);
    let b = document.getElementById("offBar");
    if(!off && !n && !legacy){ b?.remove(); return; }
    if(!b){ b = document.createElement("div"); b.id = "offBar"; b.setAttribute("role","status"); document.body.appendChild(b); }
    const status = n ? `${n} ${n === 1 ? "change is" : "changes are"} on this device, waiting to sync. ` +
      (off ? "Will retry when online." : "Check your sign-in and connection. Will retry automatically.") :
      off ? "No signal. You can still take registers and teach from your lessons." : "";
    b.textContent = [status, legacy ? "Older unsent changes need an administrator to check the account before recovery. Keep this device's site data." : ""].filter(Boolean).join(" ");
  }catch{}
}
if(typeof window !== "undefined"){ addEventListener("online", () => { offlineMark(); flush(); }); addEventListener("offline", offlineMark); setTimeout(() => { offlineMark(); flush(); }, 2500); setInterval(flush, 60000); }
async function post(url, body){
  const write = WRITES.test(url), key = write && queueKey();
  if(write) edits++;
  if(write && !navigator.onLine) return queue(url, body, key);
  if(write && queued() && readQueue(key).some(x => target(x.body) === target(body))){
    const pending = queue(url, body, key);
    await flush();
    return queued() ? pending : {ok:true};
  }
  let r; try{ r = await fetch(url, {method: "POST", headers: {"Content-Type": "application/json"}, credentials: "same-origin", body: JSON.stringify(body || {})}); }
  catch(err){ if(write) return queue(url, body, key); throw err; }
  let j = {}; try{ j = await r.json(); }catch{} if(!r.ok){ const e = new Error(j.detail || j.error || "server"); e.code = j.error || "server"; e.status = r.status; throw e; }
  if(write && !confirmed(url, j)) throw new Error("Save was not confirmed. Check your sign-in.");
  return j; }
export const auth = (a, body) => post("../auth.php?a=" + a, body);
export const store = (a, body) => post("../store.php?a=" + a, body);
export const drive = (a, body) => post("../drive.php?a=" + a, body);

/* ---------- what's loaded ---------- */
export const S = {me: null, docs: {}, dept: [], tt: null, sets: {}, books: {}, shared: [], regstatus: [], loaded: false, conf: {}};
const parse = d => { try{ return JSON.parse((d && d.json) || "null"); }catch{ return null; } };
export async function loadMe(){ const j = await auth("me"); S.me = j.me || null; let c = {}; try{ c = await auth("config"); }catch{}
  S.conf = {...c, ...j}; return S.me; }   /* 2.31: what "me" says about you (Second Marker, department prefs, sign-in methods) goes in with the site's config, so nothing is missing at the start */
export const canMark = () => !!(S.conf && S.conf.marker && S.conf.marker.can);
// Keep the last usable snapshot on partial failures and ignore out-of-order loads.
let loading = 0, edits = 0;
export async function loadAll(){
  const ticket = ++loading, started = edits, key = queueKey();
  const [all, tt, dept] = await Promise.all(["all","ttget","deptget"].map(a => store(a).catch(() => null)));
  if(ticket !== loading || key !== queueKey() || started !== edits) return false;
  const hasDocs = all?.docs && typeof all.docs === "object" && !Array.isArray(all.docs);
  const hasTT = tt && Object.hasOwn(tt, "data") && (tt.data === null || parse(tt.data));
  const hasDept = Array.isArray(dept?.docs);
  if(hasTT) S.tt = parse(tt.data);
  if(hasDept) S.dept = dept.docs;
  if(hasDocs){
    const docs = {...all.docs};
    // Cached server data can be older than an offline register or class edit.
    for(const {url,body} of queued() ? readQueue(key) : []){
      if(!body?.path) continue;
      if(url.endsWith("=set")) docs[body.path] = body.data;
      else if(url.endsWith("=del")) delete docs[body.path];
    }
    const sets = {}, books = {};
    for(const [path,doc] of Object.entries(docs)){
      const match = /^data\/users\/[^/]+\/(learners|registers)\/[^/]+$/.exec(path);
      if(!match) continue;
      const record = parse(doc);
      if(record?.id) (match[1] === "learners" ? sets : books)[record.id] = record;
    }
    for(const [id, entry] of pendingBooks) books[id] = entry.book;
    S.docs = docs; S.sets = sets; S.books = books;
  }
  S.shared = []; S.regstatus = [];
  S.dept.forEach(d => { const m = /\/(sharedgroups|regstatus)\/([^/]+)$/.exec(d.path || ""); if(!m) return; const x = parse(d.data); if(!x) return; x.owner = (d.data && d.data.owner) || x.owner || ""; x.ownerName = (d.data && d.data.ownerName) || x.ownerName || ""; (m[1] === "sharedgroups" ? S.shared : S.regstatus).push(x); });
  S.loaded = S.loaded || !!hasDocs;
  S.partial = !(hasDocs && hasTT && hasDept);
  return !S.partial;
}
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
let ownC = null; /* 2.49: lessons a teacher added to their own timetable ride along with the published one */
export const live = () => { const L = (S.tt && S.tt.live && Array.isArray(S.tt.live.sessions)) ? S.tt.live : null; let own = []; try{ own = (myBits().own || []).filter(o => o && o.id && o.cls); }catch{} if(!own.length) return L; const k = JSON.stringify(own) + "|" + ((S.tt && S.tt.at) || 0) + "|" + (L ? L.sessions.length : -1); if(ownC && ownC.k === k && ownC.L === L) return ownC.T; const B = L || {staff: [], courses: [], rooms: [], sessions: []}, me = meEmail(); const T = {...B, courses: [...(B.courses || []), ...own.map(o => ({id: "own-" + o.id, name: o.cls, group: o.cls}))], sessions: [...B.sessions, ...own.map(o => ({id: o.id, course: "own-" + o.id, day: +o.day, start: o.start, end: o.end, staff: me, room: o.room || "", own: true}))]}; ownC = {k, L, T}; return T; };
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
export const classFor = (T, s) => { const g = groupOf(T, s), k = keyOf(g), ln = ((myBits() || {}).links || {})[k]; const linked = ln && classes().find(c => c.id === ln); if(linked) return linked; return classes().find(c => c.id === k) || classes().find(c => c.name.toLowerCase() === g.toLowerCase()) || null; };
export const book = id => S.books[id] || (S.books[id] = {id, sessions: {}, updatedAt: 0});
export const BASE = {p: "p", l: "l", a: "a", x: "x", s: "x", q: "a", v: "p", e: "p", r: "p"};
export const MARK = {p: ["Present", "#0B8A4C"], l: ["Late", "#C25E00"], a: ["Absent", "#C8102E"], x: ["Authorised", "#2F6FDB"]};
export const MORE = [["x", "Authorised absence"], ["s", "Sick"], ["r", "Remote learning"], ["q", "Online, not seen on camera"], ["v", "Visit or placement"], ["e", "Left early"]];
// Coalesce quick taps and resolve every caller. Serialise writes to the same register.
const pendingBooks = new Map();
/* a small "Saved" tick in the corner that fades, so marking a register doesn't stack up messages */
export function saveTick(){ try{ let el = document.getElementById("saveTick"); if(!el){ el = document.createElement("div"); el.id = "saveTick"; el.setAttribute("role", "status"); document.body.appendChild(el); } el.textContent = "✓ Saved"; el.classList.remove("on"); void el.offsetWidth; el.classList.add("on"); }catch{} }
export function saveBook(b){
  edits++;
  b.updatedAt = Date.now();
  const entry = pendingBooks.get(b.id) || {waiting:[], running:false, key:queueKey()};
  entry.book = b;
  pendingBooks.set(b.id, entry);
  clearTimeout(entry.timer);
  const result = new Promise(resolve => entry.waiting.push(resolve));
  entry.timer = setTimeout(() => commitBook(entry), 500);
  return result;
}
async function commitBook(entry){
  if(entry.running || !entry.waiting.length) return;
  entry.running = true;
  const b = entry.book, batch = entry.waiting.splice(0);
  let saved = false;
  try{
    if(entry.key !== queueKey()) throw new Error("Account changed");
    const j = await store("set", {path:"data/users/" + ME + "/registers/" + b.id,
      data:{json:JSON.stringify(b), title:"register", updatedAt:b.updatedAt}});
    saved = true;
    if(!entry.waiting.length){
      if(j?.queued) toast("Saved on this device. Waiting to sync."); else saveTick();   /* 3.18: a quiet tick, not a toast for every tap */
      pushStatus().catch(() => {});
    }
  }catch{ toast("Couldn't save the register. Check your connection and device storage.", true); }
  finally{
    edits++;
    entry.running = false;
    batch.forEach(resolve => resolve(saved));
    if(entry.waiting.length) commitBook(entry);
    else if(saved) pendingBooks.delete(b.id);
  }
}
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
  lessons: "M4 6c3-1.5 5-1.5 8 0v13c-3-1.5-5-1.5-8 0zM12 6c3-1.5 5-1.5 8 0v13c-3-1.5-5-1.5-8 0", planning: "M4 5h16M4 12h16M4 19h10", classic: "M4 12h16M10 6l-6 6 6 6", week: "M4 5h16v15H4zM4 10h16M8 14h3M13 14h3", library: "M5 4h4v16H5zM11 4h4v16h-4zM17 5l3 .8-3.6 14.4-3-.8z", tools: "M14 7l3-3 3 3-3 3M4 20l9-9M7 4v6M4 7h6", play: "M7 5l12 7-12 7z", expand: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5", seat: "M6 10V5h12v5M4 10h16v4H4zM6 14v6M18 14v6", markbook: "M4 4h16v16H4zM4 9h16M9 4v16", results: "M5 20V10M12 20V4M19 20v-7", flag: "M5 21V4h11l-1 4h4l-2 6H5", report: "M6 3h9l4 4v14H6zM9 12h6M9 16h6", settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1", team: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20c0-3 3-5 6-5s6 2 6 5M17 11a2.5 2.5 0 1 0 0-5M17 14c2.5 0 4 1.7 4 4", admin: "M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z", billing: "M3 6h18v12H3zM3 10h18M7 15h4", plug: "M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4", edit: "M4 20h4L19 9l-4-4L4 16zM13 7l4 4", refresh: "M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7", download: "M12 4v11M7 10l5 5 5-5M5 20h14", share: "M16 6l-4-3-4 3M12 3v12M6 11H5v9h14v-9h-1", chat: "M4 5h16v11H9l-5 4z", inbox: "M4 13l3-8h10l3 8v6H4zM4 13h5l1 2h4l1-2h5", check: "M5 12l5 5L20 7", subjects: "M4 4h7v16H4zM13 4h7v7h-7zM13 13h7v7h-7z", road: "M4 6h10l2 3-2 3H4zM4 12h13l2 3-2 3H4zM4 3v18",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4", folder: "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z", menu: "M4 6h16M4 12h16M4 18h16", x: "M6 6l12 12M18 6L6 18", plus: "M12 5v14M5 12h14", back: "M15 6l-6 6 6 6", next: "M9 6l6 6-6 6"};
export const icon = (n, size = 16, col = "currentColor") => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${col}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${IC[n] || ""}"/></svg>`;
export const ini = n => String(n || "?").replace(/[^\p{L}\s]/gu, " ").split(/\s+/).filter(Boolean).map(w => w[0]).slice(0, 2).join("").toUpperCase();
export const AV = ["#FFC94D", "#BFD7FF", "#E4D3FA", "#C8EBDA", "#FBD3C6"];

/* ---------- stage 2: lessons, plans, resources, seating, and my own bits ---------- */
export const lessons = () => Object.keys(S.docs).filter(p => /^lessons\/[^/]+$/.test(p)).map(p => { const d = S.docs[p] || {}; let L = null; const get = () => L || (L = (() => { try{ return JSON.parse(d.lesson); }catch{ return null; } })());
  return {id: p.slice(8), title: d.title || "Lesson", unit: d.unit || "", level: d.level || "", course: d.course || "", status: d.status || "", author: d.author || "", at: d.updatedAt || 0, pending: !!d.pendingMine, get}; }).sort((a, b) => b.at - a.at);
export const lessonById = id => lessons().find(x => x.id === id) || null;
export async function saveLesson(L){ L.meta = L.meta || {}; if(!L.meta.author) L.meta.author = {name: (S.me && S.me.name) || meEmail(), email: meEmail()};
  const doc = {title: L.title || "Lesson", unit: L.meta.unit || "", level: L.meta.level || "", course: L.meta.course || "", updatedAt: Date.now(), lesson: JSON.stringify(L), author: L.meta.author.name, by: ME};
  S.docs["lessons/" + L.id] = {...doc, status: L.meta.status || ""}; await store("set", {path: "lessons/" + L.id, data: doc}); }
export const seqs = () => { const out = {}; Object.keys(S.docs).filter(p => /^data\/users\/[^/]+\/seqs\/[^/]+$/.test(p)).forEach(p => { try{ const s = JSON.parse(S.docs[p].json); if(s && s.key && Array.isArray(s.rows)) out[s.key] = s; }catch{} }); return out; };
export const seqDocId = key => key.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 100);
export async function saveSeq(s){ s.rows.forEach(r => { if(!r.id) r.id = Math.random().toString(16).slice(2, 10); }); s.updatedAt = Date.now(); const p = "data/users/" + ME + "/seqs/" + seqDocId(s.key), data = {key: s.key, json: JSON.stringify(s), updatedAt: s.updatedAt}; S.docs[p] = data; await store("set", {path: p, data}); }
export const resources = () => Object.keys(S.docs).filter(p => /^(resources|data\/users\/[^/]+\/resources)\/[^/]+$/.test(p)).map(p => { try{ const x = JSON.parse(S.docs[p].json); return x && x.id && Array.isArray(x.sections) ? {...x, shared: p.startsWith("resources/")} : null; }catch{ return null; } }).filter(Boolean).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
export async function saveRes(r, shared){ r.updatedAt = Date.now(); const p = (shared ? "resources/" : "data/users/" + ME + "/resources/") + r.id, data = {json: JSON.stringify({...r, shared: !!shared}), title: r.title, updatedAt: r.updatedAt}; S.docs[p] = data; await store("set", {path: p, data}); }
const docOf = (name, def) => { const p = Object.keys(S.docs).find(k => new RegExp("^data/users/[^/]+/settings/" + name + "$").test(k)); try{ return p ? JSON.parse(S.docs[p].json) : def; }catch{ return def; } };
export const myBits = () => docOf("nextapp", {slots: {}, prep: {}}) || {slots: {}, prep: {}};
export async function saveBits(m){ const p = "data/users/" + ME + "/settings/nextapp", data = {json: JSON.stringify(m), updatedAt: Date.now()}; S.docs[p] = data; await store("set", {path: p, data}); }
export const seats = () => { const s = docOf("seats", null) || {}; return {rooms: [], plans: {}, rules: {}, classes: [], room: "", cls: "", ticked: [], at: 0, ...s}; };
export async function saveSeats(s){ s.at = Date.now(); const p = "data/users/" + ME + "/settings/seats", data = {json: JSON.stringify(s), updatedAt: s.at}; S.docs[p] = data; await store("set", {path: p, data}); }
/* Crafticulum AI through ai.php: started as a job, then checked every few seconds, the same as the classic app */
export async function ai(prompt, meta){ const post = (a, b) => fetch("../ai.php?a=" + a, {method: "POST", headers: {"Content-Type": "application/json"}, credentials: "same-origin", body: JSON.stringify(b)});
  const fail = (r, j) => { if(r.status === 429) throw new Error("You've reached this hour's limit for Crafticulum AI. Try again in a little while."); if(r.status === 403) throw new Error("Crafticulum AI isn't switched on for you."); throw new Error(j.error || "Crafticulum AI didn't answer (" + r.status + ")."); };
  const r = await post("ask", {job: 1, prompt, ...(meta && meta.tool ? {tool: meta.tool, mins: meta.mins || 0} : {})}); let j = {}; try{ j = await r.json(); }catch{}
  if(!(r.ok && j.job)){ if(!r.ok) fail(r, j); return j.text || ""; }
  const t0 = Date.now(); let wait = 600, miss = 0;
  for(;;){ await new Promise(ok => setTimeout(ok, wait)); wait = Math.min(2500, wait + 400); if(Date.now() - t0 > 7 * 60000) throw new Error("Crafticulum AI took too long. Try again.");
    let p; try{ p = await post("poll", {job: j.job}); }catch{ if(++miss > 30) throw new Error("No connection to the server."); continue; }
    let pj = {}; try{ pj = await p.json(); }catch{} if(p.ok && pj.working) continue; if(!p.ok) fail(p, pj); return pj.text || ""; } }
export function json(text){ let t = String(text || "").trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, ""); try{ return JSON.parse(t); }catch{} const a = t.indexOf("{"), b = t.lastIndexOf("}"); if(a >= 0 && b > a){ try{ return JSON.parse(t.slice(a, b + 1)); }catch{} } throw new Error("Crafticulum AI's answer couldn't be read. Try again."); }

/* ---------- stage 3: grades from criteria ---------- */
export const bandOf = code => /D\d/.test(code) ? "D" : /M\d/.test(code) ? "M" : /P\d/.test(code) ? "P" : "P";
export function gradeFrom(crit, row){ const has = b => crit.filter(c => bandOf(c[0]) === b), ok = b => has(b).every(c => (row || {})[c[0]] === "a");
  const any = crit.some(c => (row || {})[c[0]]); if(!any) return ""; if(!ok("P")) return "Not yet"; if(has("M").length && !ok("M")) return "Pass"; if(has("D").length && !ok("D")) return "Merit"; return has("D").length ? "Distinction" : has("M").length ? "Merit" : "Pass"; }
export const GRADE_COL = {"Distinction": "#0B8A4C", "Merit": "#7E3FBF", "Pass": "#2F6FDB", "Not yet": "#C8102E", "": "#9AA0AE"};

/* ---------- 2.15: plain settings docs (fields, not json), and learner needs for each group ---------- */
export const rawDoc = name => { const p = Object.keys(S.docs).find(k => new RegExp("^data/users/[^/]+/settings/" + name + "$").test(k)); return p ? S.docs[p] : null; };
export async function saveRaw(name, data){ const p = "data/users/" + ME + "/settings/" + name; data = {...data, updatedAt: Date.now()}; S.docs[p] = data; await store("set", {path: p, data}); }
export const NEED_TAGS = [["EAL", "key words with simple definitions, sentence starters and visual prompts"], ["Dyslexia", "short sentences, chunked numbered steps, no dense blocks of text"], ["ADHD", "short timed chunks, clear checkpoints and an active or movement break"], ["Autism", "a clear predictable structure, explicit literal instructions and warning before changes"], ["Low literacy", "a reading age of about 10, a glossary and sentence starters"], ["Visual impairment", "large text, described images and nothing that relies on colour alone"], ["Hearing impairment", "everything said is also written down, and captions on any video"], ["Anxiety", "low-stakes ways to take part, think-pair-share and no cold calling"], ["High prior attainment", "extra stretch and challenge in every task"], ["Mixed ability", "a scaffold and an extension for each task"]];
export const needsAll = () => { const d = rawDoc("groupNeeds"); try{ return (d && JSON.parse(d.json || "{}")) || {}; }catch{ return {}; } };
export const saveNeedsAll = v => saveRaw("groupNeeds", {json: JSON.stringify(v)});
export function needsBlock(group){ const n = needsAll()[group || ""]; if(!n || !((n.tags || []).length || n.notes)) return "";
  return `\nThis group's learner needs. Build the support into the starter, every task and the worksheets, for the whole class, without singling anyone out:\n${(n.tags || []).map(t => { const x = NEED_TAGS.find(y => y[0] === t); return `- ${t}: ${x ? x[1] : ""}`; }).join("\n")}${n.notes ? `\n- Teacher's notes: ${n.notes}` : ""}`; }

/* ---------- 2.16: what each group studies, and your education profile ---------- */
const lc = s => String(s || "").trim().toLowerCase();
export const groupMap = () => { const d = rawDoc("groupsubjects"); return (d && d.map && typeof d.map === "object") ? d.map : {}; };
export const groupSubj = g => groupMap()[lc(g)] || "";
export async function setGroupSubj(g, key){ const m = {...groupMap()}; if(key) m[lc(g)] = key; else delete m[lc(g)]; await saveRaw("groupsubjects", {map: m}); }
export const reg = (a, body) => post("../register.php?a=" + a, body);
let epAt = 0;
export async function loadEp(force){ if(S.ep !== undefined && !force) return S.ep; if(epAt && !force) return S.ep; epAt = 1; try{ S.ep = (await reg("profileget")).profile || null; }catch{ S.ep = null; } return S.ep; }
export function epLine(){ const p = S.ep; if(!p) return ""; const bits = [p.role, (p.subjects || []).length ? "teaches " + p.subjects.slice(0, 6).join(", ") : "", (p.stages || []).length ? "at " + p.stages.slice(0, 4).join(", ") : "", (p.levels || []).length ? "levels " + p.levels.slice(0, 4).join(", ") : ""].filter(Boolean); return bits.length ? "\nAbout the teacher: " + bits.join(", ") + "." : ""; }

/* ---------- 2.33: Crafti, the assistant's character, in the app's colours ---------- */
let crN = 0;
export function craftiSvg(size, wave){ const g = "crG" + (++crN);
  return `<svg class="crafti" width="${size}" height="${size}" viewBox="0 0 120 120" role="img" aria-label="Crafti"><defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#E8663A"/><stop offset="1" stop-color="#D4461E"/></linearGradient></defs>
  <ellipse cx="60" cy="110" rx="30" ry="5" fill="#1F2330" opacity=".12"/>
  ${wave ? `<path d="M96 62 q14 -10 12 -24" fill="none" stroke="#1F2330" stroke-width="7" stroke-linecap="round"/><circle cx="108" cy="36" r="6" fill="#FFC94D"/>` : `<path d="M96 70 q10 4 12 14" fill="none" stroke="#1F2330" stroke-width="7" stroke-linecap="round"/>`}
  <path d="M24 72 q-10 4 -12 14" fill="none" stroke="#1F2330" stroke-width="7" stroke-linecap="round"/>
  <path d="M34 14 H74 L98 38 V88 Q98 104 82 104 H38 Q22 104 22 88 V26 Q22 14 34 14 Z" fill="url(#${g})"/><path d="M74 14 L98 38 H80 Q74 38 74 32 Z" fill="#FFC94D"/>
  <circle cx="45" cy="58" r="11" fill="#fff"/><circle cx="75" cy="58" r="11" fill="#fff"/><circle cx="47" cy="60" r="5" fill="#1F2330"/><circle cx="77" cy="60" r="5" fill="#1F2330"/><circle cx="49" cy="58" r="1.8" fill="#fff"/><circle cx="79" cy="58" r="1.8" fill="#fff"/>
  <path d="M46 78 Q60 92 74 78" fill="#fff" stroke="#fff" stroke-width="3" stroke-linejoin="round"/><circle cx="33" cy="74" r="5" fill="#FFC94D" opacity=".8"/><circle cx="87" cy="74" r="5" fill="#FFC94D" opacity=".8"/>
  <path d="M14 30 l2.5 6 6 2.5 -6 2.5 -2.5 6 -2.5 -6 -6 -2.5 6 -2.5z" fill="#FFC94D"/></svg>`; }
