/* Reports, Notion style: pick one, and it's a page ready to print or download as Word. The department overview is numbers only. */
import {S, $, esc, icon, classes, stats, isLead, store, live, groupOf, gradeFrom, GRADE_COL, toast, nice, today} from "./core.js?v=329";
import * as GR from "./grading.js?v=329";
import {unitOf} from "./subjects.js?v=329";
import {unitsOf} from "./markbook.js?v=329";
import {flags} from "./flags.js?v=329";
import {recordDocx} from "./docx.js?v=329";

const TYPES = [["attendance", "Attendance", "For one group, everyone's attendance", "#0B8A4C"], ["progress", "Progress", "Criteria and grades for one group and unit", "#7E3FBF"], ["dept", "Department overview", "For managers. Numbers only, nobody named", "#0F7C86"], ["learner", "Report for home", "Comments from marks and attendance, written by Crafticulum AI", "#D4461E"]];
let dept = null, deptBusy = false, deptErr = "", lastDoc = null;
export function render(r){ const t = r.q.get("t") || "attendance", cs = classes(), c = cs.find(x => x.id === r.q.get("g")) || cs[0];
  if(t === "learner"){ location.hash = "#tools?tool=report"; return ""; }
  const pick = `<div class="rtypes">${TYPES.filter(x => x[0] !== "dept" || isLead()).map(([k, n, d, col]) => `<a class="rtype ${k === t ? "on" : ""}" href="#reports?t=${k}${c && k !== "dept" ? "&g=" + encodeURIComponent(c.id) : ""}"><span style="background:${col}"></span><div><b>${n}</b><small>${d}</small></div></a>`).join("")}</div>`;
  let body = "", title = "", sub = "", note = "", table = null, blocks = [];
  if(t === "dept"){ title = "Department overview"; sub = ((S.me && S.me.deptName) || "Your department") + " · made " + nice(today(), {day: "numeric", month: "long", year: "numeric"});
    if(!dept && !deptBusy && !deptErr){ deptBusy = true; store("deptlearners").then(j => { dept = j.sets || []; classes().filter(c => c.mine && !dept.some(d => d.mine && d.set.name === c.name)).forEach(c => { const x = S.sets[c.id] || {}; dept.push({by: (S.me && S.me.name) || "You", mine: true, set: {id: c.id, name: c.name, learners: c.learners, marks: x.marks || {}}}); }); }).catch(e => { deptErr = e.status === 403 ? "Only heads of department and subject leaders can see this." : "Couldn't load the department."; }).finally(() => { deptBusy = false; if(location.hash.includes("t=dept")) $("#main").innerHTML = render(r); }); }
    if(!dept) body = deptErr ? `<p style="color:var(--red)">${esc(deptErr)}</p>` : `<p class="muted"><span class="spin"></span> Gathering the department's numbers…</p>`;
    else { const T = live(), rs = (S.regstatus || []); const rows = dept.map(d => { const s = d.set, nL = (s.learners || []).length; let a = 0, all = 0; Object.entries(s.marks || {}).forEach(([k, u]) => { const U = unitOf(k); if(!U) return; all += U.u.c.length * nL; Object.values(u).forEach(row => Object.values(row || {}).forEach(v => { if(v === "a") a++; })); });
        let p = 0, n = 0; if(T) rs.forEach(x => Object.entries(x.taken || {}).forEach(([key, v]) => { const ses = T.sessions.find(z => z.id === key.split("|")[0]); if(ses && groupOf(T, ses).toLowerCase() === String(s.name).toLowerCase()){ p += (v.p || 0) + (v.l || 0); n += v.d || 0; } }));
        return {g: s.name, by: d.by, n: nL, att: n ? Math.round(p / n * 100) : null, crit: all ? Math.round(a / all * 100) : null}; });
      const allN = rows.reduce((x, y) => x + y.n, 0), attRows = rows.filter(x => x.att != null), avgAtt = attRows.length ? Math.round(attRows.reduce((x, y) => x + y.att * y.n, 0) / Math.max(1, attRows.reduce((x, y) => x + y.n, 0))) : null, low = rows.filter(x => x.crit != null).sort((x, y) => x.crit - y.crit)[0];
      note = `${rows.length} groups and ${allN} learners.${avgAtt != null ? ` Attendance across them is ${avgAtt}%.` : ""}${low ? ` ${low.g} has the most criteria still to cover (${low.crit}% achieved).` : ""}`;
      table = {head: ["Group", "Teacher", "Learners", "Attendance", "Criteria achieved"], rows: rows.map(x => [x.g, x.by, String(x.n), x.att == null ? "–" : x.att + "%", x.crit == null ? "–" : x.crit + "%"]), bars: [3, 4]};
      body = "<p class='small muted'>Managers see numbers only. No learner is named in this report.</p>"; } }
  else if(!c){ body = `<div class="empty"><b>No groups yet</b>Add a group in Learners first.</div>`; }
  else if(t === "attendance"){ const st = stats(c), fl = flags().filter(f => f.c.id === c.id); title = "Attendance: " + c.name; sub = "So far this year · made " + nice(today(), {day: "numeric", month: "long", year: "numeric"});
    const att = st.filter(x => x.att != null), avg = att.length ? Math.round(att.reduce((a, x) => a + x.att, 0) / att.length) : null;
    note = avg == null ? "No registers taken for this group yet." : `Attendance for ${c.name} is ${avg}%. ${st.filter(x => x.att != null && x.att < 90).length} learner(s) are below 90%${fl.length ? `, and ${fl.length} are flagged` : ""}.`;
    table = {head: ["Learner", "Attendance", "Present", "Late", "Absent", "Authorised", "Flag"], rows: st.map(x => [x.l.name, x.att == null ? "–" : x.att + "%", String(x.p), String(x.lt), String(x.a), String(x.x), x.flag || ""]), bars: [1]}; }
  else if(t === "progress"){ const keys = unitsOf(c), uk = r.q.get("u") || keys[0], U = uk && unitOf(uk), s = S.sets[c.id] || {}, rows = (U && s.marks[uk]) || {};
    title = "Progress: " + c.name; sub = (U ? U.u.t : "No unit marked yet") + " · made " + nice(today(), {day: "numeric", month: "long", year: "numeric"});
    if(U){ const crit = U.u.c, g = {}, sc = GR.schemeOf(U.L); c.learners.forEach(l => { const x = GR.sofar(U, rows[l.id]).g; if(x) g[x] = (g[x] || 0) + 1; });
      note = `${sc.grades.filter(k => g[k]).map(k => sc.kind === "pick" ? g[k] + " working at " + k : g[k] + " " + k.toLowerCase()).join(", ") || "Nothing marked yet"}${sc.kind === "pick" ? "" : " so far"}. Graded: ${sc.name}.`;
      table = {head: ["Learner", "Achieved", "Not yet", sc.head], rows: c.learners.map(l => { const row = rows[l.id] || {}; return [l.name, crit.filter(x => row[x[0]] === "a").length + " of " + crit.length, crit.filter(x => row[x[0]] === "n").map(x => x[0]).join(", ") || "None", GR.sofar(U, row).g || (sc.kind === "pick" ? "Not picked" : "Not marked")]; })}; }
    else note = "Mark criteria in the markbook first."; }
  const groupSel = t !== "dept" && cs.length ? `<select class="in" id="rpG" aria-label="Group">${cs.map(x => `<option value="${esc(x.id)}" ${c && x.id === c.id ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select>` : "";
  lastDoc = title ? {title, sub, note, table} : null;
  const tbl = table ? `<div class="tblwrap"><table class="tbl"><thead><tr>${table.head.map(h => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${table.rows.map(row => `<tr>${row.map((v, i) => `<td>${(table.bars || []).includes(i) && /%$/.test(v) ? `<div class="mini-bar"><i style="width:${parseInt(v)}%;background:${parseInt(v) >= 90 ? "var(--green)" : parseInt(v) >= 80 ? "var(--orange)" : "var(--red)"}"></i></div>` : ""}${GRADE_COL[v] && v ? `<span class="gpill" style="background:${GRADE_COL[v]}">${esc(v)}</span>` : esc(v)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` : "";
  return `<div class="ph" style="margin-top:6px"><div><h1>Reports</h1><p>Pick one, and it's ready to print or download</p></div><div style="display:flex;gap:8px;flex-wrap:wrap">${groupSel}<button class="btn" id="rpWord" ${lastDoc ? "" : "disabled"}>Word file</button><button class="btn dark" id="rpPrint" ${lastDoc ? "" : "disabled"}>Print or PDF</button></div></div>
  <div class="grid2" style="grid-template-columns:290px minmax(0,1fr)">${pick}<article class="doc"><div class="doc-cover" style="height:90px;background:linear-gradient(120deg,#DDF1EF,#E3ECFB 60%,#FFF3C8)"></div><div class="doc-in" style="max-width:none">
    <div class="doc-icon" style="background:#0F7C86;width:60px;height:60px;margin-top:-30px">${icon("report", 30, "#fff")}</div><div class="doc-top"><h1 style="font-size:32px">${esc(title || "Report")}</h1></div><p class="muted" style="margin-top:-4px">${esc(sub)}</p>
    ${note ? `<div class="callout"><span>💡</span><div>${esc(note)}</div></div>` : ""}${tbl}${body}</div></article></div>`; }
export function after(r){ const main = $("#main");
  main.onchange = e => { if(e.target.id === "rpG") location.hash = "#reports?t=" + (r.q.get("t") || "attendance") + "&g=" + encodeURIComponent(e.target.value); };
  main.onclick = e => { const b = e.target.closest("button"); if(!b || !lastDoc) return; if(b.id === "rpPrint") return window.print();
    if(b.id === "rpWord"){ const d = lastDoc, w = d.table ? d.table.head.map(() => Math.floor(9000 / d.table.head.length)) : [], blob = recordDocx([{h: d.title, big: true}, {p: d.sub}, ...(d.note ? [{p: d.note}] : []), ...(d.table ? [{table: {head: d.table.head, rows: d.table.rows, w}}] : [])]);
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = d.title.replace(/[\\/:*?"<>|]+/g, "") + ".docx"; document.body.appendChild(a); a.click(); a.remove(); } };
}
export function leave(){ dept = null; deptErr = ""; }
