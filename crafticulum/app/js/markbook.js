/* Markbook, Monday style: learners down the side, criteria across, each cell a solid colour. Same marks as the classic Learners screen. */
import {S, $, esc, icon, ini, AV, classes, saveSet, toast, gradeFrom, GRADE_COL} from "./core.js?v=250";
import {subjects, unitKey, unitOf, LN} from "./subjects.js?v=250";
import {go} from "./main.js?v=250";

const CYCLE = ["", "a", "w", "n", "r"];
export function unitsOf(c){ const s = S.sets[c.id], keys = Object.keys((s && s.marks) || {}).filter(k => unitOf(k)); return keys; }
export function render(r){ const cs = classes(); if(!cs.length) return head(null) + `<div class="card"><div class="empty"><b>No groups yet</b>Add a group in Learners and its markbook shows here.<p><a class="btn pri" href="#learners?new=">Add a group</a></p></div></div>`;
  const c = cs.find(x => x.id === r.id) || cs[0], s = S.sets[c.id] || {marks: {}}, keys = unitsOf(c), uk = r.q.get("u") || keys[0] || "", U = uk ? unitOf(uk) : null;
  const groups = `<div class="sessions" role="group" aria-label="Groups">${cs.map(x => `<a class="sess" style="text-decoration:none;color:inherit" aria-pressed="${x.id === c.id}" href="#markbook/${encodeURIComponent(x.id)}"><b>${esc(x.name)}</b><span>${x.learners.length} learners${x.mine ? "" : " · shared"}</span></a>`).join("")}</div>`;
  const all = []; subjects().forEach(L => L.u.forEach(u => all.push({k: unitKey(L, u), L, u})));
  const tabs = `<div class="utabs">${keys.map(k => { const x = unitOf(k); return `<a class="utab ${k === uk ? "on" : ""}" href="#markbook/${encodeURIComponent(c.id)}?u=${encodeURIComponent(k)}">${esc(x.u.t.replace(/^Unit (\d+):\s*/, "Unit $1 · "))}</a>`; }).join("")}
    ${c.mine ? `<select class="in" id="mbAdd" aria-label="Add a unit"><option value="">+ Add a unit</option>${all.filter(x => !keys.includes(x.k)).map(x => `<option value="${esc(x.k)}">${esc(x.L.s + " " + x.L.l + " · " + x.u.t)}</option>`).join("")}</select>` : ""}<a class="utab" href="#vt">V Levels and T Levels</a></div>`;
  if(!U) return head(c) + groups + tabs + `<div class="card"><div class="empty"><b>No unit in this markbook yet</b>${c.mine ? "Add the unit you're teaching and its criteria show across the top." : "Its owner hasn't added a unit yet."}</div></div>`;
  const crit = U.u.c, rows = (s.marks && s.marks[uk]) || {}, n = {a: 0, w: 0, n: 0, r: 0}, tot = c.learners.length * crit.length;
  c.learners.forEach(l => crit.forEach(cr => { const v = (rows[l.id] || {})[cr[0]]; if(n[v] != null) n[v]++; }));
  const gradeN = {}; c.learners.forEach(l => { const g = gradeFrom(crit, rows[l.id]); gradeN[g || "None"] = (gradeN[g || "None"] || 0) + 1; });
  const table = `<div class="card tblwrap"><table class="tbl mb"><thead><tr><th>Learner</th>${crit.map(cr => `<th title="${esc(cr[1])}" style="text-align:center">${esc(cr[0])}</th>`).join("")}<th>Grade so far</th></tr></thead><tbody>${c.learners.map((l, i) => { const row = rows[l.id] || {}, g = gradeFrom(crit, row);
    return `<tr><td><div class="grp"><span class="av" style="background:${AV[i % AV.length]}">${esc(ini(l.name))}</span>${esc(l.name)}</div></td>${crit.map(cr => { const v = row[cr[0]] || ""; return `<td class="mbc"><button class="mcell ${v}" data-l="${esc(l.id)}" data-c="${esc(cr[0])}" ${c.mine ? "" : "disabled"} aria-label="${esc(l.name)}, ${esc(cr[0])}: ${v ? LN[v][0] : "not marked"}${c.mine ? ". Click to change" : ""}">${v ? esc({a: "✓", w: "W", n: "✗", r: "R"}[v]) : ""}</button></td>`; }).join("")}
      <td>${g ? `<span class="gpill" style="background:${GRADE_COL[g]}">${esc(g)}</span>` : '<span class="muted small">Not marked</span>'}</td></tr>`; }).join("")}</tbody></table></div>`;
  const side = `<div class="card card-b"><h2 style="margin:0 0 10px;font-size:19px">At a glance</h2><div class="split">${["a", "w", "n", "r"].map(k => `<span style="flex:${n[k] || 0};background:${LN[k][1]}"></span>`).join("")}<span style="flex:${tot - n.a - n.w - n.n - n.r};background:#E3E5EC"></span></div>
    <p class="small" style="margin:8px 0 14px">${tot ? Math.round(n.a / tot * 100) : 0}% of criteria achieved across the group</p>${["Distinction", "Merit", "Pass", "Not yet"].map(g => `<div class="kvrow"><span><i style="background:${GRADE_COL[g]}"></i>${g}</span><b>${gradeN[g] || 0}</b></div>`).join("")}
    <p class="small muted" style="margin-top:14px">${c.mine ? "Click a cell to change it: achieved, working towards, not yet, resubmission, then blank." : "Shared by " + esc(c.owner || "a colleague") + ". You can look but not change it."}</p><a class="btn sm" href="#results/${encodeURIComponent(c.id)}?u=${encodeURIComponent(uk)}" style="margin-top:6px">See the results</a></div>`;
  return head(c, U) + groups + tabs + `<div class="grid2" style="grid-template-columns:minmax(0,1fr) 280px">${table}${side}</div><div class="props" style="margin-top:12px">${["a", "w", "n", "r"].map(k => `<span class="prop"><i style="background:${LN[k][1]}"></i>${LN[k][0]}</span>`).join("")}</div>`;
}
function head(c, U){ return `<div class="cover" style="background:#F8E1EE"><div class="pgicon" style="background:#B83280">${icon("markbook", 28, "#fff")}</div></div><div class="ph"><div><h1>Markbook</h1><div class="props">${c ? `<span class="prop"><i style="background:#B83280"></i>${esc(c.name)}</span><span class="prop">${c.learners.length} learners</span>` : ""}${U ? `<span class="prop">${esc(U.u.t)}</span>` : ""}<span class="prop">Saves as you go</span></div></div>${c ? `<a class="btn" href="#marking">Check work with Second Marker</a>` : ""}</div>`; }

let saveT = 0;
export function after(r){ const main = $("#main"), cs = classes(), c = cs.find(x => x.id === r.id) || cs[0]; if(!c) return;
  main.onclick = e => { const b = e.target.closest("button.mcell"); if(!b || !c.mine) return; const s = S.sets[c.id], uk = new URLSearchParams(location.hash.split("?")[1] || "").get("u") || unitsOf(c)[0];
    const rows = ((s.marks = s.marks || {})[uk] = s.marks[uk] || {}), row = (rows[b.dataset.l] = rows[b.dataset.l] || {}), v = row[b.dataset.c] || "", nx = CYCLE[(CYCLE.indexOf(v) + 1) % CYCLE.length];
    if(nx) row[b.dataset.c] = nx; else delete row[b.dataset.c];
    const y = scrollY, f = `[data-l="${CSS.escape(b.dataset.l)}"][data-c="${CSS.escape(b.dataset.c)}"]`; main.innerHTML = render(r.id ? r : {...r, id: c.id}); scrollTo(0, y); main.querySelector(f)?.focus();
    clearTimeout(saveT); saveT = setTimeout(() => saveSet(s).then(() => toast("Saved")).catch(() => toast("Couldn't save the markbook. Check your connection.", true)), 600); };
  main.onchange = async e => { if(e.target.id !== "mbAdd" || !e.target.value) return; const s = S.sets[c.id], k = e.target.value; (s.marks = s.marks || {})[k] = s.marks[k] || {};
    try{ await saveSet(s); go("markbook", c.id, {u: k}); }catch{ toast("Couldn't add the unit.", true); } };
}
