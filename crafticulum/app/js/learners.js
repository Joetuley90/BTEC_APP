/* Learners: every group as a table (attendance, progress, flags) and a profile panel for each learner. */
import {S, $, esc, icon, ini, AV, classes, stats, book, BASE, MARK, colourOf, saveSet, newId, toast, nice, keyOf} from "./core.js?v=250";
import {unitOf, LN} from "./subjects.js?v=250";
import {go} from "./main.js?v=250";
import * as LT from "./lntools.js?v=250";

const setOf = id => S.sets[id] || null;
function progress(c){ const s = setOf(c.id), out = {}; if(!s || !s.marks) return out;
  Object.keys(s.marks).forEach(k => { const u = unitOf(k); if(!u) return; const crit = u.u.c.map(x => x[0]); Object.entries(s.marks[k] || {}).forEach(([lid, row]) => { const o = out[lid] = out[lid] || {a: 0, n: 0}; crit.forEach(code => { o.n++; if((row || {})[code] === "a") o.a++; }); }); });
  return out; }
const attCol = a => a == null ? "var(--chip)" : a >= 90 ? "var(--green)" : a >= 80 ? "var(--orange)" : "var(--red)";

export function render(r){ const cs = classes(), q = (r.q.get("q") || "").toLowerCase(), adding = r.q.has("new");
  const head = `<div class="cover purple"><div class="pgicon" style="background:#7E3FBF">${icon("learners", 28, "#fff")}</div></div>`;
  if(adding) return head + `<div class="ph"><div><h1>Add a group</h1><div class="props"><span class="prop">Learners' names stay on this server. They're never sent to Crafticulum AI.</span></div></div></div>
    <div class="card" style="max-width:640px"><div class="card-b"><label class="field">Group name<input class="in" id="ngName" value="${esc(r.q.get("new") || "")}" placeholder="For example, Year 12 Esports"></label>
    <label class="field">Learners, one on each line. Add an ID after a comma if you like.<textarea class="in" id="ngList" rows="10" placeholder="Amira Khan, 23001234&#10;Ben Taylor"></textarea></label>
    <div style="display:flex;gap:8px"><button class="btn pri" id="ngSave">Save the group</button><a class="btn" href="#learners">Cancel</a></div></div></div>`;
  if(!cs.length) return head + `<div class="ph"><div><h1>Learners</h1></div></div><div class="card"><div class="empty"><b>No groups yet</b>Add a group and its learners, and registers, attendance and progress all work from it.<p><a class="btn pri" href="#learners?new=">${icon("plus", 15)} Add a group</a></p></div></div>`;
  if(q){ const hits = []; cs.forEach(c => { if(c.name.toLowerCase().includes(q)) hits.push({c}); c.learners.forEach(l => { if(l.name.toLowerCase().includes(q) || String(l.ref || "").toLowerCase().includes(q)) hits.push({c, l}); }); });
    return head + `<div class="ph"><div><h1>Results for “${esc(r.q.get("q"))}”</h1></div><a class="btn" href="#learners">Clear</a></div><div class="card">${hits.length ? hits.slice(0, 60).map(h => `<a class="need" style="text-decoration:none;color:inherit" href="#learners/${encodeURIComponent(h.c.id)}${h.l ? "?l=" + encodeURIComponent(h.l.id) : ""}"><span class="dot" style="background:${colourOf(h.c.name)}"></span><div><b>${esc(h.l ? h.l.name : h.c.name)}</b><span>${esc(h.l ? h.c.name : h.c.learners.length + " learners")}</span></div>${icon("next", 16)}</a>`).join("") : `<div class="empty"><b>Nothing found</b>Try part of a name.</div>`}</div>`; }
  const c = cs.find(x => x.id === r.id) || cs[0], st = stats(c), pr = progress(c), flagged = st.filter(x => x.flag).length, all = st.filter(x => x.att != null), avg = all.length ? Math.round(all.reduce((a, x) => a + x.att, 0) / all.length) : null;
  const tabs = `<div class="sessions" role="group" aria-label="Groups">${cs.map(x => `<a class="sess" style="text-decoration:none;color:inherit" aria-pressed="${x.id === c.id}" href="#learners/${encodeURIComponent(x.id)}"><b>${esc(x.name)}</b><span>${x.learners.length} learners${x.mine ? "" : " · shared"}</span></a>`).join("")}<a class="sess" style="text-decoration:none;color:var(--coral);display:grid;place-items:center" href="#learners?new=">${icon("plus", 16)} New group</a></div>`;
  const rows = st.map((x, i) => { const p = pr[x.l.id], pc = p && p.n ? Math.round(p.a / p.n * 100) : null;
    return `<tr><td><button class="lname" data-l="${esc(x.l.id)}"><span class="av" style="background:${AV[i % AV.length]}">${esc(ini(x.l.name))}</span>${esc(x.l.name)}</button></td><td class="hide-sm">${esc(x.l.ref || "")}</td>
      <td><div style="display:flex;align-items:center;gap:8px"><span class="bar" style="width:90px"><i style="width:${x.att || 0}%;background:${attCol(x.att)}"></i></span><b>${x.att == null ? "–" : x.att + "%"}</b></div></td>
      <td class="hide-sm"><span class="trail">${x.last.map(m => `<i style="background:${(MARK[BASE[m]] || [])[1]}"></i>`).join("")}</span></td>
      <td class="hide-sm">${pc == null ? '<span class="muted small">Not marked</span>' : `<div style="display:flex;align-items:center;gap:8px"><span class="bar" style="width:70px"><i style="width:${pc}%;background:var(--purple)"></i></span>${p.a}/${p.n}</div>`}</td>
      <td>${x.flag ? `<span class="pill ${x.run >= 3 || x.att < 80 ? "red" : "orange"}">${esc(x.flag)}</span>` : (x.att == null ? '<span class="pill">No registers yet</span>' : '<span class="pill green">On track</span>')}</td></tr>`; }).join("");
  return head + `<div class="ph"><div><h1>${esc(c.name)}</h1><div class="props"><span class="prop"><i style="background:${colourOf(c.name)}"></i>${c.learners.length} learners</span><span class="prop">Attendance ${avg == null ? "not taken yet" : avg + "%"}</span><span class="prop">${flagged} flagged</span>${c.mine ? "" : `<span class="prop">Shared by ${esc(c.owner || "a colleague")}</span>`}</div></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn" href="#registers/${encodeURIComponent(c.id)}">${icon("register", 15)} Register</a><a class="btn" href="#seating/${encodeURIComponent(c.id)}">${icon("seat", 15)} Seating plan</a>${c.mine ? `<button class="btn" id="addL">${icon("plus", 15)} Get the class list</button>` : ""}<button class="btn" id="mkBook">${icon("markbook", 15)} Make the markbook</button><button class="btn" id="addTT">${icon("plus", 15)} Add to timetable</button></div></div>
    ${tabs}${c.learners.length ? LT.bar(c) : ""}<div class="card tblwrap" style="margin-top:12px">${c.learners.length ? `<table class="tbl"><thead><tr><th>Learner</th><th class="hide-sm">ID</th><th>Attendance</th><th class="hide-sm">Last 5</th><th class="hide-sm">Criteria achieved</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table>` : `<div class="empty"><b>No learners in this group</b>Press Get the class list to paste them in or choose a CSV file.</div>`}</div>
    <div class="scrim" id="scrim"></div><aside class="panel" id="panel" aria-label="Learner" aria-hidden="true"></aside>`;
}

function profile(c, lid){ const x = stats(c).find(s => s.l.id === lid); if(!x) return; const s = setOf(c.id), b = book(c.id);
  const keys = Object.keys(b.sessions || {}).sort().reverse().filter(k => ((b.sessions[k] || {}).marks || {})[lid]).slice(0, 12);
  const units = s && s.marks ? Object.keys(s.marks).map(k => ({k, u: unitOf(k), row: (s.marks[k] || {})[lid] || {}})).filter(z => z.u) : [];
  const p = $("#panel"); p.innerHTML = `<div class="panel-h"><span class="av" style="background:${AV[0]};width:38px;height:38px">${esc(ini(x.l.name))}</span><h2>${esc(x.l.name)}<div class="small muted" style="font-weight:500">${esc(c.name)}${x.l.ref ? " · " + esc(x.l.ref) : ""}</div></h2><button class="btn sm ghost" data-close aria-label="Close">${icon("x", 16)}</button></div>
  <div class="panel-b"><div class="kpis" style="grid-template-columns:repeat(3,1fr)"><div class="kpi"><b style="color:${attCol(x.att)}">${x.att == null ? "–" : x.att + "%"}</b><span>Attendance</span></div><div class="kpi"><b>${x.lt}</b><span>Lates</span></div><div class="kpi"><b>${x.a}</b><span>Absences</span></div></div>
  ${x.flag ? `<p><span class="pill red">${esc(x.flag)}</span></p>` : ""}
  <h3 style="font-size:15px;margin:16px 0 8px">Recent registers</h3>${keys.length ? `<div class="card">${keys.map(k => { const m = b.sessions[k].marks[lid], base = BASE[m]; return `<div class="need" style="padding:8px 12px"><span class="dot" style="background:${(MARK[base] || [])[1]}"></span><div><b>${esc((MARK[base] || ["Marked"])[0])}</b><span>${esc(nice(k.slice(0, 10)))}, ${esc(k.slice(11))}</span></div></div>`; }).join("")}</div>` : `<p class="small muted">No registers yet.</p>`}
  <h3 style="font-size:15px;margin:18px 0 8px">Criteria</h3>${units.length ? units.map(z => `<div class="crit"><b class="small">${esc(z.u.u.t)}</b><div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:6px">${z.u.u.c.map(cr => { const v = z.row[cr[0]]; return `<span class="pill" title="${esc(cr[1])}: ${v ? LN[v][0] : "Not marked"}" style="${v ? `background:${LN[v][1]};color:#fff` : ""}">${esc(cr[0])}</span>`; }).join("")}</div></div>`).join("") : `<p class="small muted">No criteria marked yet. Mark them in the classic app's Learners screen for now.</p>`}</div>`;
  const pb = p.querySelector(".panel-b"); if(pb){ pb.insertAdjacentHTML("beforeend", LT.followHtml(c, lid)); pb.onclick = e => LT.followClick(e, c, lid, () => profile(c, lid)); pb.onchange = e => LT.followChange(e, c, lid); }
  p.classList.add("on"); p.setAttribute("aria-hidden", "false"); $("#scrim").classList.add("on"); if(!p.dataset.open) p.querySelector("[data-close]").focus(); p.dataset.open = "1"; }
const shut = () => { const pp = $("#panel"); if(pp) delete pp.dataset.open; $("#panel")?.classList.remove("on"); $("#scrim")?.classList.remove("on"); $("#panel")?.setAttribute("aria-hidden", "true"); };
const parse = txt => String(txt || "").split(/\n+/).map(x => x.trim()).filter(Boolean).map(line => { const [name, ref] = line.split(/\s*[,\t]\s*/); return {id: newId("l"), name: name.slice(0, 80), ...(ref ? {ref: ref.slice(0, 30)} : {})}; }).filter(l => l.name);

export function after(r){ const main = $("#main"), cs = classes(), c = cs.find(x => x.id === r.id) || cs[0];
  if(r.q.get("l") && c) profile(c, r.q.get("l"));
  main.addEventListener("change", e => { if(c) LT.change(e, c); });
  main.onclick = async e => { if(c && e.target.closest("[data-lt]")) return LT.click(e, c); const x = e.target.closest("button, #scrim"); if(!x) return;
    if(x.id === "scrim" || x.dataset.close !== undefined) return shut();
    if(x.dataset.l) return profile(c, x.dataset.l);
    if(x.id === "ngSave"){ const name = $("#ngName").value.trim(), ls = parse($("#ngList").value); if(!name) return toast("Give the group a name.", true); const id = keyOf(name);
      if(S.sets[id]) return toast("You already have a group with that name.", true);
      x.disabled = true; try{ await saveSet({id, name, learners: ls, marks: {}}); toast("Group saved"); go("learners", id); }catch{ x.disabled = false; toast("Couldn't save the group. Check your connection.", true); } return; }
    if(x.id === "addL") return (await import("./classlist.js?v=250")).listOpen(c); if(x.id === "mkBook") return (await import("./classlist.js?v=250")).bookOpen(c); if(x.id === "addTT") return (await import("./ttx.js?v=250")).slotOpen(c); };
  document.onkeydown = e => { if(e.key === "Escape") shut(); };
}
