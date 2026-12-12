/* The department's subjects: the built-in ones plus any added from a specification, the same list the classic app uses. */
import {S} from "./core.js?v=248";
import {UNITS as BUILTIN} from "./units.js?v=248";
import {BRIEFS} from "./briefs.js?v=248";
const ok = x => x && typeof x.s === "string" && x.s && typeof x.l === "string" && Array.isArray(x.u) && x.u.length && x.u.every(u => u && typeof u.t === "string" && Array.isArray(u.c));
export function subjects(){ let cfg = null; const p = Object.keys(S.docs).find(k => /\/settings\/courses$/.test(k)); try{ cfg = p ? JSON.parse(S.docs[p].json) : null; }catch{}
  const list = ((cfg && cfg.list) || []).filter(ok); let plain = !!(S.conf && S.conf.site && S.conf.site.plain); try{ if(localStorage.getItem("cc_plain") === "1") plain = true; }catch{}
  const out = [...(!plain && (!cfg || cfg.builtin !== false || !list.length) ? BUILTIN : []), ...list]; return out; }
export const unitKey = (L, u) => (L.s + "|" + L.l + "|" + u.t).slice(0, 160);
export function unitOf(k){ for(const L of subjects()) for(const u of (L.u || [])) if(unitKey(L, u) === k) return {L, u}; return null; }
export const LN = {a: ["Achieved", "#0B8A4C"], w: ["Working towards", "#C25E00"], n: ["Not yet", "#C8102E"], r: ["Resubmission", "#7E3FBF"]};
/* the assignments for a unit: built-in ones (unless the site is plain) plus the department's own, each with the criteria it assesses */
export function assignmentsFor(L, u){ let cfg = null; const p = Object.keys(S.docs).find(k => /\/settings\/courses$/.test(k)); try{ cfg = p ? JSON.parse(S.docs[p].json) : null; }catch{}
  let plain = !!(S.conf && S.conf.site && S.conf.site.plain); try{ if(localStorage.getItem("cc_plain") === "1") plain = true; }catch{}
  const k = (String(u.t).match(/^Unit (\d+)/) ? "U" + String(u.t).match(/^Unit (\d+)/)[1] : (String(u.t).match(/^(CSDF\d)/) || [, ""])[1]); if(!k) return [];
  const own = ((cfg && cfg.briefs) || []).filter(b => b && Array.isArray(b.u) && Array.isArray(b.c));
  return [...(plain ? [] : BRIEFS), ...own].filter(b => b.s === L.s && b.l === L.l && b.u.includes(k)).map(b => { const tasks = {}; b.c.filter(c => c[0] === k).forEach(c => { const t = c[2] || "Task"; (tasks[t] = tasks[t] || []).push(c[1]); });
      const d = re => { const m = String(b.x || "").match(re); return m ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) + "-" + String(+m[2]).padStart(2, "0") + "-" + String(+m[1]).padStart(2, "0") : ""; };
      const out0 = b.out || d(/Hand\s*-?\s*Out\s+Date:\s*(\d{1,2})[\/.](\d{1,2})[\/.](\d{2,4})/i), due0 = b.due || d(/Hand\s*-?\s*In\s+Deadline:\s*(\d{1,2})[\/.](\d{1,2})[\/.](\d{2,4})/i), ov = asgOv()[b.id] || {};
      return {id: b.id || "", x: b.x || "", a: b.a, t: b.t || "", codes: b.c.filter(c => c[0] === k).map(c => c[1]), multi: b.u.length > 1, tasks, out: ov.out || out0, due: ov.due || due0, resub: ov.resub || "", out0, due0, moved: !!(ov.out || ov.due)}; })
    .filter(b => b.codes.length).sort((x, y) => String(x.a).localeCompare(String(y.a), undefined, {numeric: true})); }

/* 2.43: your own hand-out, hand-in and resubmission dates for each assignment (the same record as before: settings/assignments) */
export function asgOv(){ const p = Object.keys(S.docs).find(k => /\/settings\/assignments$/.test(k)); try{ return (p && JSON.parse(S.docs[p].json)) || {}; }catch{ return {}; } }
export async function saveAsgOv(ov){ const {saveRaw} = await import("./core.js?v=248"); await saveRaw("assignments", {json: JSON.stringify(ov)}); }
