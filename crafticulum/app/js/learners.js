/* Learners: every group as a table (attendance, progress, flags) and a profile panel for each learner. */
import {S, $, esc, icon, ini, AV, classes, stats, book, BASE, MARK, colourOf, saveSet, newId, toast, nice, keyOf} from "./core.js?v=329";
import * as GR from "./grading.js?v=329";
import {unitOf, LN} from "./subjects.js?v=329";
import {go} from "./main.js?v=329";
import * as LT from "./lntools.js?v=329";

const setOf = id => S.sets[id] || null;
function progress(c){ const s = setOf(c.id), out = {}; if(!s || !s.marks) return out;
  Object.keys(s.marks).forEach(k => { const u = unitOf(k); if(!u) return; const crit = u.u.c.map(x => x[0]); Object.entries(s.marks[k] || {}).forEach(([lid, row]) => { const o = out[lid] = out[lid] || {a: 0, n: 0}; crit.forEach(code => { o.n++; if((row || {})[code] === "a") o.a++; }); }); });
  return out; }
/* 3.19: find, filter, a slider for attendance, sort, and cards or a table */
let lq = "", lf = "all", below = 100, sort = "name", order = [];
const lview = () => { try{ return localStorage.getItem("cc_ln_view") || "cards"; }catch{ return "cards"; } };
const ringS = (a, sz = 44) => { const c = 2 * Math.PI * 16, p = (a || 0) / 100; return `<svg class="lring" viewBox="0 0 40 40" width="${sz}" height="${sz}" aria-hidden="true"><circle cx="20" cy="20" r="16" fill="none" stroke="#ECEEF3" stroke-width="5"/><circle cx="20" cy="20" r="16" fill="none" stroke="${attCol(a)}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${(c * p).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 20 20)"/><text x="20" y="24" text-anchor="middle" font-family="Lexend,sans-serif" font-weight="700" font-size="11" fill="#1F2330">${a == null ? "–" : a}</text></svg>`; };
function listHtml(c){ const st = stats(c), pr = progress(c), q = lq.trim().toLowerCase(); let L = st.map((x, i) => ({x, i}));
  L = L.filter(({x}) => (!q || x.l.name.toLowerCase().includes(q) || String(x.l.ref || "").toLowerCase().includes(q)) && (lf === "all" || (lf === "flag" ? !!x.flag : !x.flag && x.att != null)) && (below >= 100 || (x.att != null && x.att < below)));
  if(sort === "att") L.sort((a, b) => (a.x.att ?? 101) - (b.x.att ?? 101)); else if(sort === "abs") L.sort((a, b) => b.x.a - a.x.a); else L.sort((a, b) => a.x.l.name.localeCompare(b.x.l.name));
  order = L.map(z => z.x.l.id);
  const status = x => x.flag ? `<span class="pill ${x.run >= 3 || x.att < 80 ? "red" : "orange"}">${esc(x.flag)}</span>` : (x.att == null ? '<span class="pill">No registers yet</span>' : '<span class="pill green">On track</span>');
  const trail = x => `<span class="trail">${x.last.map(m => `<i style="background:${(MARK[BASE[m]] || [])[1]}"></i>`).join("")}</span>`;
  if(!L.length) return `<div class="card"><div class="empty"><b>No one matches</b>Change the search, the filter or the slider.<p><button class="btn" data-lnreset>Show everyone</button></p></div></div>`;
  if(lview() === "cards") return `<div class="lgrid">${L.map(({x, i}) => { const p = pr[x.l.id], pc = p && p.n ? Math.round(p.a / p.n * 100) : null;
    return `<button class="lcard ${x.flag ? "flag" : ""}" data-l="${esc(x.l.id)}">${ringS(x.att)}<span class="lc-b"><b>${esc(x.l.name)}</b><small>${x.l.ref ? esc(x.l.ref) + " · " : ""}${x.lt} late · ${x.a} absent</small>${trail(x)}${pc == null ? "" : `<span class="lc-p" title="Criteria achieved"><span class="bar"><i style="width:${pc}%;background:var(--purple)"></i></span>${p.a}/${p.n}</span>`}</span>${status(x)}</button>`; }).join("")}</div>`;
  return `<div class="card tblwrap"><table class="tbl"><thead><tr><th>Learner</th><th class="hide-sm">ID</th><th>Attendance</th><th class="hide-sm">Last 5</th><th class="hide-sm">Criteria achieved</th><th>Status</th></tr></thead><tbody>${L.map(({x, i}) => { const p = pr[x.l.id], pc = p && p.n ? Math.round(p.a / p.n * 100) : null;
    return `<tr><td><button class="lname" data-l="${esc(x.l.id)}"><span class="av" style="background:${AV[i % AV.length]}">${esc(ini(x.l.name))}</span>${esc(x.l.name)}</button></td><td class="hide-sm">${esc(x.l.ref || "")}</td>
      <td><div style="display:flex;align-items:center;gap:8px"><span class="bar" style="width:90px"><i style="width:${x.att || 0}%;background:${attCol(x.att)}"></i></span><b>${x.att == null ? "–" : x.att + "%"}</b></div></td>
      <td class="hide-sm">${trail(x)}</td><td class="hide-sm">${pc == null ? '<span class="muted small">Not marked</span>' : `<div style="display:flex;align-items:center;gap:8px"><span class="bar" style="width:70px"><i style="width:${pc}%;background:var(--purple)"></i></span>${p.a}/${p.n}</div>`}</td><td>${status(x)}</td></tr>`; }).join("")}</tbody></table></div>`; }
const filterBar = c => { const st = stats(c), nf = st.filter(x => x.flag).length; return `<div class="lnbar"><label class="lnfind">${icon("search", 15)}<span class="vh">Find a learner</span><input class="in" id="lnQ" placeholder="Find a learner or ID" value="${esc(lq)}" autocomplete="off"></label>
  <span class="seg" role="group" aria-label="Show">${[["all", `All ${st.length}`], ["flag", `Flagged ${nf}`], ["ok", "On track"]].map(([k, n]) => `<button data-lnf="${k}" aria-pressed="${lf === k}">${n}</button>`).join("")}</span>
  <label class="lnslide"><span>Attendance below</span><input type="range" id="lnBelow" min="50" max="100" step="5" value="${below}" aria-label="Show learners with attendance below"><output id="lnBelowO">${below >= 100 ? "Everyone" : below + "%"}</output></label>
  <label class="vh" for="lnSort">Sort</label><select class="in" id="lnSort" style="width:auto"><option value="name" ${sort === "name" ? "selected" : ""}>A to Z</option><option value="att" ${sort === "att" ? "selected" : ""}>Lowest attendance first</option><option value="abs" ${sort === "abs" ? "selected" : ""}>Most absences first</option></select>
  <span class="seg" role="group" aria-label="Layout"><button data-lnv="cards" aria-pressed="${lview() === "cards"}">Cards</button><button data-lnv="table" aria-pressed="${lview() === "table"}">Table</button></span></div>`; };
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
    <div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn pri" href="#registers/${encodeURIComponent(c.id)}">${icon("register", 15)} Take register</a><a class="btn" href="#seating/${encodeURIComponent(c.id)}">${icon("seat", 15)} Seating</a>
      <details class="ddm"><summary class="btn">More ▾</summary><div class="ddm-p lnmenu">${c.mine ? `<button class="btn ghost" id="addL">${icon("plus", 15)} Get the class list</button>` : ""}<button class="btn ghost" id="mkBook">${icon("markbook", 15)} Make the markbook</button><button class="btn ghost" id="addTT">${icon("plus", 15)} Add to timetable</button></div></details></div></div>
    ${tabs}${c.learners.length ? LT.bar(c) + filterBar(c) : ""}<div id="lnList" style="margin-top:12px">${c.learners.length ? listHtml(c) : `<div class="card"><div class="empty"><b>No learners in this group</b>Press More, then Get the class list, to paste them in or choose a CSV file.</div></div>`}</div>
    <div class="scrim" id="scrim"></div><aside class="panel" id="panel" aria-label="Learner" aria-hidden="true"></aside>`;
}

function profile(c, lid){ const x = stats(c).find(s => s.l.id === lid); if(!x) return; const s = setOf(c.id), b = book(c.id);
  const keys = Object.keys(b.sessions || {}).sort().reverse().filter(k => ((b.sessions[k] || {}).marks || {})[lid]).slice(0, 12);
  const units = s && s.marks ? Object.keys(s.marks).map(k => ({k, u: unitOf(k), row: (s.marks[k] || {})[lid] || {}})).filter(z => z.u) : [];
  const p = $("#panel"); p.innerHTML = `<div class="panel-h"><span class="av" style="background:${AV[0]};width:38px;height:38px">${esc(ini(x.l.name))}</span><h2>${esc(x.l.name)}<div class="small muted" style="font-weight:500">${esc(c.name)}${x.l.ref ? " · " + esc(x.l.ref) : ""}</div></h2><span class="pnav"><button class="btn sm ghost" data-pn="-1" aria-label="The learner before" title="Before (←)">‹</button><button class="btn sm ghost" data-pn="1" aria-label="The next learner" title="Next (→)">›</button></span><button class="btn sm ghost" data-close aria-label="Close">${icon("x", 16)}</button></div>
  <div class="panel-b"><div class="pquick"><a class="btn sm pri" href="#registers/${encodeURIComponent(c.id)}">${icon("register", 14)} Register</a><a class="btn sm" href="#flags">${icon("flag", 14)} Flags</a><a class="btn sm" href="#seating/${encodeURIComponent(c.id)}">Seating</a></div>
  ${keys.length ? `<div class="attstrip" aria-label="Last ${keys.length} registers, newest first">${keys.map(k => { const base = BASE[b.sessions[k].marks[lid]]; return `<i style="background:${(MARK[base] || [])[1]}" title="${esc((MARK[base] || ["Marked"])[0])}, ${esc(nice(k.slice(0, 10)))}"></i>`; }).join("")}</div>` : ""}
  <div class="kpis" style="grid-template-columns:repeat(3,1fr)"><div class="kpi"><b style="color:${attCol(x.att)}">${x.att == null ? "–" : x.att + "%"}</b><span>Attendance</span></div><div class="kpi"><b>${x.lt}</b><span>Lates</span></div><div class="kpi"><b>${x.a}</b><span>Absences</span></div></div>
  ${x.flag ? `<p><span class="pill red">${esc(x.flag)}</span></p>` : ""}
  <h3 style="font-size:15px;margin:16px 0 8px">Recent registers</h3>${keys.length ? `<div class="card">${keys.map(k => { const m = b.sessions[k].marks[lid], base = BASE[m]; return `<div class="need" style="padding:8px 12px"><span class="dot" style="background:${(MARK[base] || [])[1]}"></span><div><b>${esc((MARK[base] || ["Marked"])[0])}</b><span>${esc(nice(k.slice(0, 10)))}, ${esc(k.slice(11))}</span></div></div>`; }).join("")}</div>` : `<p class="small muted">No registers yet.</p>`}
  <h3 style="font-size:15px;margin:18px 0 8px">Criteria</h3>${units.length ? units.map(z => { const sf = GR.sofar(z.u, z.row); return `<div class="crit"><b class="small">${esc(z.u.u.t)}</b>${sf.label ? ` <span class="gpill" style="background:${sf.col};font-size:12px" title="${esc(sf.sc.name)}">${sf.sc.kind === "pick" ? esc(sf.sc.head) + " " : ""}${esc(sf.label)}</span>` : ""}<div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:6px">${z.u.u.c.map(cr => { const v = z.row[cr[0]]; return `<span class="pill" title="${esc(cr[1])}: ${v ? LN[v][0] : "Not marked"}" style="${v ? `background:${LN[v][1]};color:#fff` : ""}">${esc(cr[0])}</span>`; }).join("")}</div></div>`; }).join("") : `<p class="small muted">Nothing marked yet. Mark it in the <a href="#markbook/${encodeURIComponent(c.id)}">markbook</a>.</p>`}</div>`;
  const pb = p.querySelector(".panel-b"); if(pb){ pb.insertAdjacentHTML("beforeend", LT.followHtml(c, lid)); pb.onclick = e => LT.followClick(e, c, lid, () => profile(c, lid)); pb.onchange = e => LT.followChange(e, c, lid); }
  p.classList.add("on"); p.setAttribute("aria-hidden", "false"); $("#scrim").classList.add("on"); if(!p.dataset.open) p.querySelector("[data-close]").focus(); p.dataset.open = "1"; }
const shut = () => { const pp = $("#panel"); if(pp) delete pp.dataset.open; $("#panel")?.classList.remove("on"); $("#scrim")?.classList.remove("on"); $("#panel")?.setAttribute("aria-hidden", "true"); };
const parse = txt => String(txt || "").split(/\n+/).map(x => x.trim()).filter(Boolean).map(line => { const [name, ref] = line.split(/\s*[,\t]\s*/); return {id: newId("l"), name: name.slice(0, 80), ...(ref ? {ref: ref.slice(0, 30)} : {})}; }).filter(l => l.name);

export function after(r){ const main = $("#main"), cs = classes(), c = cs.find(x => x.id === r.id) || cs[0];
  if(r.q.get("l") && c) profile(c, r.q.get("l"));
  if(r.q.get("l")) cur = r.q.get("l");
  main.onchange = e => { if(!c) return; const x = e.target; if(x.id === "lnSort"){ sort = x.value; return relist(c); } if(x.id === "lnBelow") return; LT.change(e, c); };
  main.oninput = e => { const x = e.target; if(!c) return; if(x.id === "lnQ"){ lq = x.value; relist(c); } else if(x.id === "lnBelow"){ below = +x.value; const o = $("#lnBelowO"); if(o) o.textContent = below >= 100 ? "Everyone" : below + "%"; relist(c); } };
  main.onclick = async e => { if(c && e.target.closest("[data-lt]")) return LT.click(e, c); const x = e.target.closest("button, #scrim"); if(!x) return;
    if(x.id === "scrim" || x.dataset.close !== undefined) return shut();
    if(x.dataset.l){ cur = x.dataset.l; return profile(c, x.dataset.l); }
    if(x.dataset.pn){ const o = order.length ? order : c.learners.map(l => l.id), i = o.indexOf(cur), nx = o[(i + (+x.dataset.pn) + o.length) % o.length]; if(nx){ cur = nx; profile(c, nx); $("#panel")?.querySelector(`[data-pn="${x.dataset.pn}"]`)?.focus(); } return; }
    if(x.dataset.lnf){ lf = x.dataset.lnf; return relist(c, `[data-lnf="${lf}"]`, true); }
    if(x.dataset.lnv){ try{ localStorage.setItem("cc_ln_view", x.dataset.lnv); }catch{} return relist(c, `[data-lnv="${x.dataset.lnv}"]`, true); }
    if(x.dataset.lnreset !== undefined){ lq = ""; lf = "all"; below = 100; return relist(c, "#lnQ", true); }
    if(x.id === "ngSave"){ const name = $("#ngName").value.trim(), ls = parse($("#ngList").value); if(!name) return toast("Give the group a name.", true); const id = keyOf(name);
      if(S.sets[id]) return toast("You already have a group with that name.", true);
      x.disabled = true; try{ await saveSet({id, name, learners: ls, marks: {}}); toast("Group saved"); go("learners", id); }catch{ x.disabled = false; toast("Couldn't save the group. Check your connection.", true); } return; }
    if(x.id === "addL") return (await import("./classlist.js?v=329")).listOpen(c); if(x.id === "mkBook") return (await import("./classlist.js?v=329")).bookOpen(c); if(x.id === "addTT") return (await import("./ttx.js?v=329")).slotOpen(c); };
  document.onkeydown = e => { if(e.key === "Escape") return shut(); const p = $("#panel"); if(p && p.classList.contains("on") && location.hash.startsWith("#learners") && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName || "") && (e.key === "ArrowLeft" || e.key === "ArrowRight")){ e.preventDefault(); p.querySelector(`[data-pn="${e.key === "ArrowLeft" ? -1 : 1}"]`)?.click(); } };
}
let cur = "";
/* redraw just the list (and the filter bar when a button changed), so typing keeps its place */
function relist(c, focus, bar){ const l = $("#lnList"); if(l) l.innerHTML = listHtml(c); if(bar){ const b = document.querySelector(".lnbar"); if(b) b.outerHTML = filterBar(c); if(focus) document.querySelector(focus)?.focus(); } }
