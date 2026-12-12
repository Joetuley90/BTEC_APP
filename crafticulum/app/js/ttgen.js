/* Generating the timetable: every course gets its hours with someone who can teach it, in a room that fits, avoiding clashes and the rules.
   The same worker as before, brought into the new app. It runs here in the browser; nothing about learners leaves it. */
import {DAYS, mins as rgMin, newId, classes} from "./core.js?v=247";
const RG_DAYS = DAYS.concat(["Saturday", "Sunday"]).slice(0, 7);
const ttId = p => newId(p);
const ttCourse = (T, id) => T.courses.find(c => c.id === id) || null;
const ttGroup = (T, s) => { const c = ttCourse(T, s.course); return c ? (c.group || c.name) : ""; };
const ttName = (T, id) => ((T.staff || []).find(s => s.id === id) || {}).name || id || "Nobody yet";
const rgClasses = () => classes();
const courseCfg = {list: []}, courseOk = () => true;
/* staff days are kept two ways: a list of day numbers (Build) or a row per day with times (before) */
function tgWorks(T, p, day){ const D = tgDay(T), ds = (p && p.days) || [];
  if(ds.length && typeof ds[0] === "number") return ds.includes(day) ? [rgMin(D.start), rgMin(D.end)] : null;
  const h = ds[day] || {}; if(h.on === false || (day > 4 && h.on !== true)) return null; return [rgMin(h.from || D.start), rgMin(h.to || D.end)]; }
export const TG_TYPES = ["General classroom", "PC room", "Studio", "Workshop", "Lab", "Sports hall", "Esports arena", "Other"];
const tgDay = T => { const d = (T && T.day) || {}, n = (v, f) => (v === undefined || v === null || v === "") ? f : v; return {start: d.start || "09:00", end: d.end || "17:00", lunchFrom: n(d.lunchFrom, "12:30"), lunchTo: n(d.lunchTo, "13:15"), step: +d.step || 30, travel: +n(d.travel, 30), days: +d.days || 5}; };
const tgHm = m => String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
const tgL = s => String(s || "").trim().toLowerCase();
const tgRI = (T, name) => ((T && T.roomInfo) || {})[tgL(name)] || {};
const tgRooms = T => { const seen = new Map(); (T.rooms || []).concat(Object.values(T.roomInfo || {}).map(r => r.name), T.sessions.map(s => s.room)).forEach(r => { if(r && !seen.has(tgL(r))) seen.set(tgL(r), r); }); return [...seen.values()].sort((a, b) => a.localeCompare(b, undefined, {numeric: true})); };
const tgSites = T => (T && T.sites) || [];
const tgSiteName = (T, id) => (tgSites(T).find(x => x.id === id) || {}).name || "";
const tgSiteOf = (T, room) => tgRI(T, room).site || "";
const tgGroupLs = g => { try{ const c = rgClasses().find(x => tgL(x.name) === tgL(g)); return c ? c.learners.length : 0; }catch{ return 0; } };
const tgSize = c => +c.size || tgGroupLs(c.group || c.name);
const tgMins = s => rgMin(s.end) - rgMin(s.start);
const tgHrs = m => Math.round(m / 6) / 10;
const tgSubjects = () => { try{ return [...new Set((courseCfg.list || []).filter(courseOk).map(x => x.s))].filter(Boolean); }catch{ return []; } };
/* ---- rules: written by people, read by Crafticulum AI, kept as plain parts ---- */
function tgMatch(T, r, s){ const ref = tgL(r.ref); if(r.who === "staff" && tgL(s.staff) !== ref) return false; if(r.who === "course" && s.course !== r.ref) return false; if(r.who === "group" && tgL(ttGroup(T, s)) !== ref) return false; if(r.who === "room" && tgL(s.room) !== ref) return false; if(r.who === "site" && tgSiteOf(T, s.room) !== r.ref) return false;
  if(+r.day >= 0 && s.day !== +r.day) return false; if(r.from && rgMin(s.end) <= rgMin(r.from)) return false; if(r.to && rgMin(s.start) >= rgMin(r.to)) return false; return true; }
function tgWho(T, r){ if(r.who === "all") return "Everything"; if(r.who === "staff") return ttName(T, r.ref); if(r.who === "course") return (ttCourse(T, r.ref) || {}).name || "a course"; if(r.who === "site") return tgSiteName(T, r.ref) || "a site"; return r.ref || "?"; }
function tgRuleText(T, r){ const who = tgWho(T, r), day = +r.day >= 0 ? RG_DAYS[+r.day] + "s" : "", when = [day, r.from && r.to ? `${r.from} to ${r.to}` : r.from ? `after ${r.from}` : r.to ? `before ${r.to}` : ""].filter(Boolean).join(", ") || "any time";
  if(r.kind === "maxday") return `${who}: no more than ${r.hours} hours a day`; if(r.kind === "prefer") return `${who}: best ${when}`; return `${who}: nothing ${when}`; }
/* ---- the extra checks: sites, travel, room sizes and kinds, hours, rules ---- */
function tgStaffFor(T, c){ if((c.teach || []).length) return T.staff.filter(p => c.teach.includes(p.id)); const sub = tgL(c.subject); if(sub){ const m = T.staff.filter(p => (p.subjects || []).some(x => tgL(x) === sub)); if(m.length) return m; } return T.staff.slice(); }
function tgRoomsFor(T, c){ const all = tgRooms(T); if(!all.length) return [""]; const n = tgSize(c); return all.filter(r => { const i = tgRI(T, r); return (!c.type || !i.type || i.type === c.type) && (!n || !i.cap || +i.cap >= n) && (!c.site || !i.site || i.site === c.site); }); }
function tgDemands(T, keep){ const kept = keep ? T.sessions.slice() : T.sessions.filter(s => s.lock), out = [];
  T.courses.forEach(c => { const hrs = +c.hours || 0; if(!hrs) return; const len = Math.max(30, Math.min(360, +c.len || 90)); let left = hrs * 60 - kept.filter(s => s.course === c.id).reduce((a, s) => a + tgMins(s), 0); while(left >= 25){ const l = left >= len ? len : Math.max(30, Math.round(left / 15) * 15); out.push({c, len: l}); left -= l; } });
  return {kept, out}; }
function tgAttempt(T, kept, dem, rnd){ const D = tgDay(T), occ = {staff: {}, room: {}, group: {}}, add = (k, id, x) => { if(id) (occ[k][tgL(id)] = occ[k][tgL(id)] || []).push(x); }, put = s => { const site = tgSiteOf(T, s.room), x = {d: s.day, a: rgMin(s.start), b: rgMin(s.end), site, c: s.course}; add("staff", s.staff, x); add("room", s.room, x); add("group", ttGroup(T, s), x); };
  const free = (k, id, d, a, b, site) => !(occ[k][tgL(id)] || []).some(x => x.d === d && a < x.b + ((site && x.site && site !== x.site) ? D.travel : 0) && x.a < b + ((site && x.site && site !== x.site) ? D.travel : 0));
  const dayMins = (k, id, d) => (occ[k][tgL(id)] || []).filter(x => x.d === d).reduce((m, x) => m + x.b - x.a, 0), weekMins = (k, id) => (occ[k][tgL(id)] || []).reduce((m, x) => m + x.b - x.a, 0);
  const rules = T.rules || [], avoid = rules.filter(r => r.kind === "avoid"), prefer = rules.filter(r => r.kind === "prefer"), maxd = rules.filter(r => r.kind === "maxday" && +r.hours > 0);
  kept.forEach(put); const placed = [], unplaced = []; let score = 0;
  const order = dem.map(x => ({...x, so: tgStaffFor(T, x.c), ro: tgRoomsFor(T, x.c), k: Math.random() * (rnd ? 3 : 0)})).sort((x, y) => (x.so.length + x.ro.length / 3 + x.k) - (y.so.length + y.ro.length / 3 + y.k) || y.len - x.len);
  const lf = D.lunchFrom ? rgMin(D.lunchFrom) : -1, lt = D.lunchTo ? rgMin(D.lunchTo) : -1, st = rgMin(D.start), en = rgMin(D.end);
  for(const x of order){ const c = x.c, g = c.group || c.name; if(!x.so.length){ unplaced.push({c, len: x.len, why: "Nobody is set to teach it"}); continue; } if(!x.ro.length){ unplaced.push({c, len: x.len, why: `No room fits it${c.type ? ", as a " + c.type.toLowerCase() : ""}${tgSize(c) ? ` for ${tgSize(c)} learners` : ""}${c.site ? " at " + tgSiteName(T, c.site) : ""}`}); continue; }
    let best = null; const mine = placed.filter(s => s.course === c.id);
    for(let d = 0; d < D.days; d++) for(let a = st; a + x.len <= en; a += D.step){ const b = a + x.len; if(lf >= 0 && lt > lf && a < lt && lf < b) continue; if(!free("group", g, d, a, b, "")) continue;
      const probe = {day: d, start: tgHm(a), end: tgHm(b), course: c.id, staff: "", room: ""};
      let ss = 0; if(mine.some(s => s.day === d)) ss -= 40; const gm = (occ.group[tgL(g)] || []).filter(o => o.d === d); if(gm.length){ const near = Math.min(...gm.map(o => Math.min(Math.abs(a - o.b), Math.abs(o.a - b)))); ss += near <= 15 ? 8 : -Math.min(near / 30, 6); } ss -= (a - st) / 120;
      let bad = false; for(const r of maxd) if(r.who === "group" || r.who === "course" || r.who === "all"){ if(tgMatch(T, {...r, day: -1, from: "", to: ""}, {...probe, staff: "", room: ""}) && dayMins("group", g, d) + x.len > r.hours * 60){ bad = true; break; } } if(bad) continue;
      const cand = []; for(const p of x.so){ const w = tgWorks(T, p, d); if(!w || a < w[0] || b > w[1]) continue; if(+p.max > 0 && weekMins("staff", p.id) + x.len > p.max * 60) continue; const pr = {...probe, staff: p.id}; if(avoid.some(r => (r.who === "staff" || r.who === "all") && tgMatch(T, r, pr))) continue; if(maxd.some(r => r.who === "staff" && tgL(r.ref) === tgL(p.id) && dayMins("staff", p.id, d) + x.len > r.hours * 60)) continue;
        let v = -weekMins("staff", p.id) / 60 + (mine.some(s => s.staff === p.id) ? 30 : 0) + prefer.filter(r => r.who === "staff" && tgMatch(T, r, pr)).length * 15 + Math.random() * (rnd ? 4 : 0.01); cand.push({p, v}); }
      if(!cand.length) continue; cand.sort((m, n) => n.v - m.v); let bs = null, br = null;
      for(const sc of cand){ bs = sc; br = null; for(const r of x.ro){ const site = r ? tgSiteOf(T, r) : ""; if((bs.p.sites || []).length && site && !bs.p.sites.includes(site)) continue; if(r && !free("room", r, d, a, b, "")) continue; if(!free("staff", bs.p.id, d, a, b, site) || !free("group", g, d, a, b, site)) continue; const pr = {...probe, staff: bs.p.id, room: r}; if(avoid.some(q => q.who !== "staff" && tgMatch(T, q, pr))) continue;
        const i = tgRI(T, r); let v = (mine.some(s => tgL(s.room) === tgL(r)) ? 10 : 0) - (i.cap && tgSize(c) ? (+i.cap - tgSize(c)) / 10 : 0) + (gm.length && site && gm.some(o => o.site === site) ? 10 : 0) + prefer.filter(q => q.who !== "staff" && tgMatch(T, q, pr)).length * 15 + Math.random() * (rnd ? 3 : 0.01); if(!br || v > br.v) br = {r, v}; } if(br) break; }
      if(!br) continue; const tot = ss + bs.v + br.v + (rnd ? Math.random() * 6 : 0); if(!best || tot > best.tot) best = {tot, s: {...probe, staff: bs.p.id, room: br.r}}; }
    if(!best){ unplaced.push({c, len: x.len, why: "There's no time left when the group, someone who can teach it and a room are all free"}); continue; }
    const s = {id: ttId("s"), ...best.s, gen: true}; placed.push(s); put(s); score += best.tot; }
  return {sessions: kept.concat(placed), placed, unplaced, score}; }
export {tgDay, tgHm, tgRooms, tgRI, tgDemands, tgAttempt, tgMins, tgHrs, tgRuleText, tgStaffFor, tgRoomsFor};
export async function generate(T, keep, progress){ const {kept, out} = tgDemands(T, keep); if(!out.length) return {none: true};
  let best = null; const N = 40;
  for(let i = 0; i < N; i++){ progress && progress(i + 1, N); await new Promise(r => setTimeout(r, 0)); const r = tgAttempt(T, kept, out, i > 0); if(!best || r.unplaced.length < best.unplaced.length || (r.unplaced.length === best.unplaced.length && r.score > best.score)) best = r; if(!best.unplaced.length && i >= 12) break; }
  return {sessions: best.sessions, placed: best.placed.length, total: out.length, unplaced: best.unplaced.map(u => ({name: u.c.name, group: u.c.group || "", len: u.len, why: u.why})), kept: kept.length}; }
