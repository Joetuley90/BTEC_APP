/* The department's subjects: the built-in ones plus any added from a specification, the same list the classic app uses. */
import {S} from "./core.js?v=231";
import {UNITS as BUILTIN} from "./units.js?v=231";
const ok = x => x && typeof x.s === "string" && x.s && typeof x.l === "string" && Array.isArray(x.u) && x.u.length && x.u.every(u => u && typeof u.t === "string" && Array.isArray(u.c));
export function subjects(){ let cfg = null; const p = Object.keys(S.docs).find(k => /\/settings\/courses$/.test(k)); try{ cfg = p ? JSON.parse(S.docs[p].json) : null; }catch{}
  const list = ((cfg && cfg.list) || []).filter(ok); let plain = !!(S.conf && S.conf.site && S.conf.site.plain); try{ if(localStorage.getItem("cc_plain") === "1") plain = true; }catch{}
  const out = [...(!plain && (!cfg || cfg.builtin !== false || !list.length) ? BUILTIN : []), ...list]; return out; }
export const unitKey = (L, u) => (L.s + "|" + L.l + "|" + u.t).slice(0, 160);
export function unitOf(k){ for(const L of subjects()) for(const u of (L.u || [])) if(unitKey(L, u) === k) return {L, u}; return null; }
export const LN = {a: ["Achieved", "#0B8A4C"], w: ["Working towards", "#C25E00"], n: ["Not yet", "#C8102E"], r: ["Resubmission", "#7E3FBF"]};
