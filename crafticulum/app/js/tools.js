/* Tools: every Crafticulum AI tool from the classic app (same prompts), the free tools, and seating plans.
   What a tool makes is saved as a resource, the same as the classic app, so it shows in both libraries. */
import {S, $, $$, esc, icon, ai, json, resources, saveRes, toast, classes, isLead, myBits, saveBits} from "./core.js?v=328";
import {TK_TOOLS} from "./tools-data.js?v=328";
import {subjects} from "./subjects.js?v=328";
import {recordDocx} from "./docx.js?v=328";
import {go} from "./main.js?v=328";
import {loadRm, toolLive} from "./roadmap.js?v=328";

const CATS = [["plan", "Planning", "#DCF2EF", "#2FA39A"], ["res", "Resources", "#DCE7FB", "#2F6FDB"], ["comms", "Reports and emails", "#FCE6DC", "#D4461E"], ["send", "Support and SEND", "#EEE3FA", "#7E3FBF"], ["lead", "Leading a department", "#FBE9D6", "#C25E00"]];
const FREE = [["Classroom screen", "../classroom-screen.html", "📺", "#FFF3C8"], ["Seating plan", "#seating", "🪑", "#DCE7FB"], ["Exam countdown", "../exam-countdown.html", "📅", "#FBE9D6"], ["Quiz maker", "../quiz-maker.html", "✅", "#DDF1E6"], ["Plain board", "#board/plain", "⏱️", "#FCE6DC"], ["All free tools", "../free-tools.html", "🧰", "#EEE3FA"]];
const RULES = `Rules:
- British English, the way UK teachers write. Plain words. No filler, no praise for the request, no closing remarks.
- Do not use em dashes.
- Never invent facts about a person, an institution, results, dates, policies or what an awarding body requires. If something needed is missing, write a short placeholder in square brackets for the teacher to fill.
- If a learner is involved they are called [Name]. Keep that placeholder exactly. Never guess a name, and never add personal details that were not given.
- This is a draft for a teacher to check and change. Do not say it has been checked or approved.`;
/* anything that could identify someone is taken out before it is sent */
const scrub = (s, name) => { let t = String(s || ""); if(name && name.trim().length > 1) t = t.replace(new RegExp("\\b" + name.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?:'s|’s)?\\b", "gi"), "[Name]");
  return t.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]").replace(/(?:\+44\s?7\d{3}|\b07\d{3})\s?\d{3}\s?\d{3}\b/g, "[phone]").replace(/\b[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}\b/g, "[postcode]"); };
const inl = s => esc(s).replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>").replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,;:!?]|$)/g, "$1<em>$2</em>");
export function md(src){ const L = String(src || "").replace(/\r/g, "").split("\n"); let out = "", i = 0; const cells = l => l.trim().replace(/^\||\|$/g, "").split("|").map(c => c.trim());
  while(i < L.length){ const l = L[i]; if(!l.trim()){ i++; continue; }
    if(/^\s*\|.*\|\s*$/.test(l)){ const rows = []; while(i < L.length && /^\s*\|.*\|\s*$/.test(L[i])) rows.push(L[i++]); const sep = rows.length > 1 && /^\s*\|[\s:|-]+\|\s*$/.test(rows[1]), head = sep ? cells(rows[0]) : null, body = rows.slice(sep ? 2 : 0).map(cells);
      out += `<table>${head ? `<thead><tr>${head.map(c => `<th>${inl(c)}</th>`).join("")}</tr></thead>` : ""}<tbody>${body.map(r => `<tr>${r.map(c => `<td>${inl(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`; continue; }
    if(/^#{1,6}\s+/.test(l)){ out += `<h4>${inl(l.replace(/^#{1,6}\s+/, ""))}</h4>`; i++; continue; }
    if(/^\s*[-*•]\s+/.test(l)){ out += "<ul>"; while(i < L.length && /^\s*[-*•]\s+/.test(L[i])) out += `<li>${inl(L[i++].replace(/^\s*[-*•]\s+/, ""))}</li>`; out += "</ul>"; continue; }
    if(/^\s*\d+[.)]\s+/.test(l)){ out += "<ol>"; while(i < L.length && /^\s*\d+[.)]\s+/.test(L[i])) out += `<li>${inl(L[i++].replace(/^\s*\d+[.)]\s+/, ""))}</li>`; out += "</ol>"; continue; }
    const p = []; while(i < L.length && L[i].trim() && !/^\s*(\||#|[-*•]\s|\d+[.)]\s)/.test(L[i])) p.push(inl(L[i++].trim())); out += `<p>${p.join("<br>")}</p>`; }
  return out; }
const TAGS = {P: 1, H3: 1, H4: 1, UL: 1, OL: 1, LI: 1, STRONG: 1, B: 1, EM: 1, I: 1, TABLE: 1, THEAD: 1, TBODY: 1, TR: 1, TH: 1, TD: 1, BR: 1};
export function clean(html){ const d = new DOMParser().parseFromString("<div>" + String(html || "") + "</div>", "text/html"), root = d.body.firstChild;
  const walk = n => [...n.childNodes].forEach(c => { if(c.nodeType === 3) return; if(c.nodeType !== 1){ c.remove(); return; } if(/^(SCRIPT|STYLE|IFRAME|OBJECT|EMBED|LINK|META|SVG|MATH|FORM|INPUT|BUTTON|TEXTAREA|SELECT)$/i.test(c.nodeName)){ c.remove(); return; } walk(c);
    if(!TAGS[c.nodeName]){ while(c.firstChild) c.parentNode.insertBefore(c.firstChild, c); c.remove(); return; } [...c.attributes].forEach(a => c.removeAttribute(a.name)); }); walk(root); return root.innerHTML; }

let V = {}, doc = null, busy = false, err = "";
const tool = id => TK_TOOLS.find(t => t.id === id);
const units = () => { const out = []; subjects().forEach((L, li) => L.u.forEach((u, ui) => out.push({id: li + ":" + ui, L, u}))); return out; };
function promptOf(t, v){ const safe = {}; Object.keys(v).forEach(k => { if(k[0] !== "_" && k !== "name") safe[k] = typeof v[k] === "string" ? scrub(v[k], v.name) : v[k]; });
  let ctx = ""; const u = units().find(x => x.id === v._unit); if(t.ctx && u){ ctx += `\nSubject and level: ${u.L.s}, ${u.L.l}.\nUnit: ${u.u.t}.`; const aims = Object.entries(u.u.a || {}).map(([k, x]) => `${k}: ${x}`).join("; "); if(aims) ctx += `\nLearning aims: ${aims}.`; const crit = u.u.c.slice(0, 40).map(c => c[0] + " " + c[1]).join("\n"); if(crit) ctx += `\nThe unit's criteria, for context only (do not say any are met):\n${crit}`; }
  return `You are helping a teacher in a UK school or college. Tool: ${t.name}.\n${t.ask(safe)}${t.personal ? `\nThe learner is called [Name].${safe.pron ? " Pronouns: " + safe.pron + "." : ""}` : ""}${safe.notes ? `\nThe teacher adds: ${safe.notes}` : ""}${ctx}\n${RULES}\nLayout wanted: ${t.shape}
Reply with JSON only, no code fence, in this shape:
{"title": "a short, specific title", "sections": [{"h": "section heading", "body": "the content as simple Markdown"}]}
In "body" use only: paragraphs, "- " bullets, "1. " numbered lists, **bold**, and tables written as | a | b | rows with a |---|---| line under the header. No headings inside a body and no HTML.`; }

export function render(r){ if(r.id){ const x = resources().find(z => z.id === r.id); if(x && (!doc || doc.id !== x.id)) doc = {...x, saved: true}; else if(!x && doc && doc.id !== r.id) doc = null; return docView(); }
  if(r.q.get("seat")){ location.replace("#seating"); return ""; }
  if(!S.rm){ loadRm().then(() => { if(location.hash.startsWith("#tools")) go("tools", r.id || "", Object.fromEntries(r.q)); }); }
  const open = r.q.get("tool"); if(open && tool(open) && tool(open).ask){ if(!toolLive(open)) return `<div class="empty"><b>${esc(tool(open).name)} isn't out yet</b>It's on the roadmap. Vote for it to bring it sooner.<p><a class="btn" href="#roadmap">See the roadmap</a></p></div>`; used(open); return form(tool(open), r); }
  return `<div class="cover grey"><div class="pgicon" style="background:#676E7E">${icon("tools", 28, "#fff")}</div></div><div class="ph"><div><h1>Tools</h1><div class="props"><span class="prop"><i style="background:#D4461E"></i>Crafticulum AI</span><span class="prop">Free tools</span><span class="prop">Seating plans</span></div></div><a class="btn" href="#library">Your library</a></div>
  <div class="tkbar"><div class="tkfind"><span aria-hidden="true">${icon("search", 18)}</span><input id="tkQ" type="search" value="${esc(TQ)}" placeholder="Find a tool, for example quiz or report" aria-label="Find a tool" autocomplete="off"></div>
    <div class="tkcats" role="group" aria-label="Kinds of tool"><button type="button" class="tkcat${TC === "" ? " on" : ""}" data-tkcat="" aria-pressed="${TC === ""}">All</button>${CATS.filter(c => c[0] !== "lead" || isLead()).map(c => `<button type="button" class="tkcat${TC === c[0] ? " on" : ""}" data-tkcat="${c[0]}" aria-pressed="${TC === c[0]}" style="--c:${c[3]}">${c[1]}</button>`).join("")}</div></div>
  <div id="tkList">${landing()}</div>
  <p class="small muted" style="margin:14px 0 0">More tools are on the way. <a href="#roadmap">See what's coming and vote</a>.</p><div class="sec"><span style="background:#0F7C86"></span><h2>Free tools</h2><p>Free for anyone on the website too</p></div><div class="fgrid">${FREE.map(([n, h, e, bg]) => `<a class="ftile" href="${h}" style="background:${bg}"${h.startsWith("../") ? ' target="_blank" rel="noopener"' : ""}><span aria-hidden="true">${e}</span>${n}</a>`).join("")}</div>`;
}
/* 3.25: find a tool as you type, pick a kind, star the ones you use, and the last few you opened are kept at the top */
let TQ = "", TC = "";
const favs = () => { const f = (myBits() || {}).toolFav; return Array.isArray(f) ? f : []; };
const recent = () => { try{ const r = JSON.parse(localStorage.getItem("cc_tools_recent") || "[]"); return Array.isArray(r) ? r : []; }catch{ return []; } };
const used = id => { try{ localStorage.setItem("cc_tools_recent", JSON.stringify([id, ...recent().filter(x => x !== id)].slice(0, 6))); }catch{} };
function tile(t){ const c = CATS.find(x => x[0] === t.cat), fav = favs().includes(t.id);
  return `<div class="atile-w"><a class="atile" href="${t.go ? (t.go === "seq" ? "#week" : "#build") : "#tools?tool=" + t.id}" style="background:${c[2]}"><span style="background:${c[3]}"></span><b>${esc(t.name)}</b><small>${esc(t.desc || "")}</small><em style="color:${c[3]}">${t.go ? (t.go === "seq" ? "Plan a unit" : "Build a lesson") : "Make one"} →</em></a><button type="button" class="tkfav${fav ? " on" : ""}" data-tkfav="${t.id}" aria-pressed="${fav}" aria-label="${fav ? "Unstar" : "Star"} ${esc(t.name)}" title="${fav ? "Starred. Tap to unstar" : "Star it to keep it at the top"}">${fav ? "★" : "☆"}</button></div>`; }
function landing(){ const ok = t => (t.cat !== "lead" || isLead()) && toolLive(t.id), q = TQ.trim().toLowerCase().split(/\s+/).filter(Boolean), all = TK_TOOLS.filter(ok), hit = t => q.every(w => (t.name + " " + (t.desc || "") + " " + (CATS.find(c => c[0] === t.cat) || [, ""])[1]).toLowerCase().includes(w)) && (!TC || t.cat === TC);
  const sec = (col, h, sub, ts) => ts.length ? `<div class="sec"><span style="background:${col}"></span><h2>${h}</h2>${sub ? `<p>${sub}</p>` : ""}</div><div class="agrid">${ts.map(tile).join("")}</div>` : "";
  if(q.length || TC){ const ts = all.filter(hit); return ts.length ? sec("#D4461E", q.length ? "Tools that match" : esc((CATS.find(c => c[0] === TC) || [, ""])[1]), `${ts.length} tool${ts.length === 1 ? "" : "s"}`, ts) : `<div class="card"><div class="empty"><b>No tool matches</b>Try another word, or ask Crafti for it in your own words.<p><a class="btn" href="#crafti">Ask Crafti</a></p></div></div>`; }
  const fv = favs().map(id => all.find(t => t.id === id)).filter(Boolean), rc = recent().map(id => all.find(t => t.id === id)).filter(t => t && !fv.includes(t)).slice(0, 4);
  return sec("#FFC94D", "Your tools", "The ones you've starred", fv) + sec("#676E7E", "Used lately", "", rc) + CATS.map(([k, n, , c]) => sec(c, n, "", all.filter(t => t.cat === k))).join(""); }
function field(f, v){ const val = v[f.k] ?? f.def ?? "", id = "tf_" + f.k;
  if(f.type === "select") return `<label class="field">${esc(f.label)}<select class="in" id="${id}" data-f="${f.k}">${f.opts.map(o => `<option ${o === val ? "selected" : ""}>${esc(o)}</option>`).join("")}</select></label>`;
  if(f.type === "area") return `<label class="field">${esc(f.label)}<textarea class="in" id="${id}" data-f="${f.k}" rows="${f.rows || 3}" placeholder="${esc(f.ph || "")}">${esc(val)}</textarea></label>`;
  if(f.type === "num") return `<label class="field">${esc(f.label)}<input class="in" type="number" id="${id}" data-f="${f.k}" min="${f.min || 1}" max="${f.max || 99}" value="${esc(val)}"></label>`;
  if(f.type === "check") return `<label class="chk"><input type="checkbox" data-f="${f.k}" ${val ? "checked" : ""}><span>${esc(f.label)}</span></label>`;
  return `<label class="field">${esc(f.label)}${f.type === "name" ? ' <span class="muted small">(stays on this device, never sent)</span>' : ""}<input class="in" id="${id}" data-f="${f.k}" value="${esc(val)}" placeholder="${esc(f.ph || "")}" autocomplete="off"></label>`; }
function form(t, r){ const v = V[t.id] = V[t.id] || {}; if(r.q.get("topic") && v.topic == null) v.topic = r.q.get("topic"); const us = units(), c = CATS.find(x => x[0] === t.cat);
  return `<div class="cover" style="background:${c[2]}"><div class="pgicon" style="background:${c[3]}">${icon("tools", 28, "#fff")}</div></div><div class="ph"><div><h1>${esc(t.name)}</h1><p>${esc(t.desc || "")}</p></div><a class="btn" href="#tools">All tools</a></div>
  <div class="grid2" style="grid-template-columns:minmax(0,440px) minmax(0,1fr)"><div class="card card-b" id="tkForm">${t.ctx ? `<label class="field">Unit ${t.ctx === 2 ? "" : '<span class="muted small">(optional)</span>'}<select class="in" data-f="_unit"><option value="">No particular unit</option>${us.map(x => `<option value="${x.id}" ${x.id === v._unit ? "selected" : ""}>${esc(x.L.s + " " + x.L.l + " · " + x.u.t)}</option>`).join("")}</select></label>` : ""}
    ${(t.fields || []).map(f => field(f, v)).join("")}${err ? `<p class="small" style="color:var(--red)">${esc(err)}</p>` : ""}
    <button class="btn pri big-btn" id="tkGo" ${busy ? "disabled" : ""}>${busy ? '<span class="spin"></span> Crafticulum AI is making it…' : "Make it with Crafticulum AI"}</button>${t.personal ? '<p class="small muted">The learner\'s name never leaves this device. It\'s put back in once the draft comes back.</p>' : ""}</div>
    <div class="card card-b">${busy ? `<div class="empty"><span class="spin" style="width:28px;height:28px"></span><b style="margin-top:12px">Making your ${esc(t.name.toLowerCase())}</b>It usually takes under a minute.</div>` : `<div class="empty"><b>Your ${esc(t.name.toLowerCase())} shows here</b>Fill in the boxes and press Make. You can change every part after, then save it to your library or the department's.</div>`}</div></div>`; }
function docView(){ if(!doc) return `<div class="empty"><b>That resource isn't here</b><p><a class="btn" href="#library">Go to the library</a></p></div>`; const t = tool(doc.tool) || {name: "Resource"};
  return `<article class="doc"><div class="doc-cover" style="background:linear-gradient(120deg,#DCE7FB,#EEE3FA 60%,#FFF3C8)"></div><div class="doc-in"><div class="doc-icon" style="background:#2F6FDB">${icon("tools", 34, "#fff")}</div>
  <div class="doc-top"><h1 contenteditable="true" id="rTitle" spellcheck="true">${esc(doc.title)}</h1><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="rWord">Word file</button><button class="btn" id="rPrint">Print</button>${doc.personal ? "" : `<button class="btn" id="rShare">${doc.shared ? "Saved for the department" : "Save for the department"}</button>`}<button class="btn pri" id="rSave">${doc.saved ? "Saved" : "Save to my library"}</button></div></div>
  <div class="props"><span class="prop"><i style="background:#2F6FDB"></i>${esc(t.name)}</span><span class="prop">Click any text to change it</span>${doc.personal ? '<span class="prop">About one learner, so it stays yours</span>' : ""}</div>
  ${doc.sections.map((s, i) => `<section class="rsec" data-i="${i}"><h2 contenteditable="true">${esc(s.h)}</h2><div class="rbody" contenteditable="true">${clean(s.html)}</div></section>`).join("")}</div></article>`; }
function sync(){ if(!doc) return; const tt = $("#rTitle"); if(tt) doc.title = tt.textContent.trim().slice(0, 140) || doc.title; $$(".rsec").forEach(el => { const s = doc.sections[+el.dataset.i]; if(!s) return; s.h = el.querySelector("h2").textContent.trim().slice(0, 120); s.html = clean(el.querySelector(".rbody").innerHTML); }); }
function blocksOf(){ const out = [{h: doc.title, big: true}]; doc.sections.forEach(s => { out.push({h: s.h}); const d = document.createElement("div"); d.innerHTML = clean(s.html);
  [...d.children].forEach(el => { if(el.nodeName === "TABLE"){ const rows = [...el.querySelectorAll("tr")].map(r => [...r.children].map(c => c.textContent.trim())); if(rows.length){ const w = Math.floor(9000 / rows[0].length); out.push({table: {head: rows[0], rows: rows.slice(1), w: rows[0].map(() => w)}}); } }
    else if(el.nodeName === "UL" || el.nodeName === "OL") [...el.children].forEach((li, i) => out.push({p: (el.nodeName === "OL" ? (i + 1) + ". " : "• ") + li.textContent.trim()})); else out.push({p: el.textContent.trim()}); }); }); return out; }



export function after(r){ const main = $("#main");
  main.oninput = e => { if(e.target.id !== "tkQ") return; TQ = e.target.value; const l = $("#tkList"); if(l) l.innerHTML = landing(); };
  main.onclick = async e => { const b = e.target.closest("button"); if(!b) return;
    if(b.dataset.tkcat != null){ TC = b.dataset.tkcat; main.querySelectorAll("[data-tkcat]").forEach(x => { const on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-pressed", String(on)); }); const l = $("#tkList"); if(l) l.innerHTML = landing(); return; }
    if(b.dataset.tkfav){ const m = myBits(), id = b.dataset.tkfav, set = new Set(Array.isArray(m.toolFav) ? m.toolFav : []); set.has(id) ? set.delete(id) : set.add(id); m.toolFav = [...set].slice(0, 20); const saving = saveBits(m), l = $("#tkList"); if(l) l.innerHTML = landing(); $(`[data-tkfav="${id}"]`)?.focus(); saving.catch(() => toast("Couldn't save that star.", true)); return; }
    if(b.id === "tkGo"){ const t = tool(new URLSearchParams(location.hash.split("?")[1] || "").get("tool")), v = V[t.id] || {}; $$("#tkForm [data-f]").forEach(el => { v[el.dataset.f] = el.type === "checkbox" ? el.checked : el.value; }); V[t.id] = v;
      const miss = (t.fields || []).filter(f => f.req && !String(v[f.k] || "").trim()); if(miss.length){ err = "Fill in: " + miss.map(f => f.label).join(", ") + "."; return go("tools", "", {tool: t.id}); }
      busy = true; err = ""; main.innerHTML = render(r);
      try{ const out = json(await ai(promptOf(t, v), {tool: t.id, mins: t.mins || 15})); if(!out || !Array.isArray(out.sections) || !out.sections.length) throw new Error("That didn't come back in a form that could be used. Try again.");
        const put = h => v.name && v.name.trim() ? h.replace(/\[Name\]/g, esc(v.name.trim())) : h;
        doc = {id: "r" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), tool: t.id, cat: t.cat, title: String(out.title || t.name).slice(0, 140), vals: Object.fromEntries(Object.entries(v).filter(([k]) => k !== "name")), personal: !!t.personal,
          sections: out.sections.filter(s => s && (s.h || s.body)).slice(0, 14).map(s => ({h: String(s.h || "").slice(0, 120), html: put(clean(md(s.body)))})), by: {name: (S.me && S.me.name) || S.me.email, email: S.me.email}, createdAt: Date.now(), updatedAt: Date.now(), saved: false, _name: v.name || ""};
        busy = false; location.hash = "#tools/" + doc.id; }
      catch(x){ busy = false; err = x.message || String(x); go("tools", "", {tool: t.id}); } return; }
    if(b.id === "rSave" || b.id === "rShare"){ sync(); const shared = b.id === "rShare"; const take = s => doc._name && doc._name.trim().length > 1 ? String(s).replace(new RegExp("\\b" + doc._name.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b", "g"), "[Name]") : s;
      const rec = {id: doc.id, tool: doc.tool, cat: doc.cat || "", title: take(doc.title), sections: doc.sections.map(s => ({h: s.h, html: take(s.html)})), vals: doc.vals || {}, personal: !!doc.personal, shared, vers: doc.vers || [], by: doc.by || null, createdAt: doc.createdAt || Date.now()};
      try{ await saveRes(rec, shared); doc.saved = true; doc.shared = shared; toast(shared ? "Saved for the department" : "Saved to your library"); main.innerHTML = docView(); }catch(x){ toast(x.status === 403 ? "You need permission to edit lessons before you can share with the department." : "Couldn't save it.", true); } return; }
    if(b.id === "rWord"){ sync(); const a = document.createElement("a"); a.href = URL.createObjectURL(recordDocx(blocksOf())); a.download = doc.title.replace(/[\\/:*?"<>|]+/g, "").slice(0, 80) + ".docx"; document.body.appendChild(a); a.click(); a.remove(); return; }
    if(b.id === "rPrint") return window.print();
  };
}
