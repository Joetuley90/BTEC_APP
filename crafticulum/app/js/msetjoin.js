/* Settings, natively: the institution's own documents (its lesson plan form and PowerPoint template), which institution in the directory this one is
   and who has asked to join, anonymous learners, house rules for Crafticulum AI, assignment dates, the institution's data, and give a month, get a month.
   Each talks to the same server actions the classic settings did (store.php, auth.php, register.php, money.php). */
import {S, $, esc, auth, store, reg, toast, isLead} from "./core.js?v=317";
import {download} from "./ui.js?v=317";
import {subjects, assignmentsFor, asgOv, saveAsgOv} from "./subjects.js?v=317";

const TPL_FIELDS = [["TITLE", "Lesson title"], ["DATE", "Today's date"], ["TEACHER", "Your name"], ["GROUP", "The group you're using"], ["COURSE", "Subject"], ["LEVEL", "Level"], ["UNIT", "Unit"], ["AIM", "Learning aim"], ["CRITERIA", "Criteria codes"], ["LENGTH", "Lesson length"],
  ["OBJ_ALL", "Objective for all"], ["OBJ_MOST", "Objective for most"], ["OBJ_SOME", "Objective for some"], ["OBJECTIVES", "All three objectives"], ["STARTER", "Starter and its instructions"], ["STARTER_NOTES", "Starter teacher notes"],
  ["TEACHING", "Teaching content"], ["TASKS", "Tasks and what students produce"], ["PLAN", "The timed plan"], ["QUIZ", "Exit quiz questions"], ["PLENARY", "Plenary"], ["STRETCH", "Stretch"], ["SUPPORT", "Support"], ["STUDY", "Independent study"], ["DONE_BY", "Done by the end"]];
let tpl = null, tplBusy = false, tplMsg = "", tplBad = false,
  J = null, jBusy = false, jHits = null, jT = 0, jMsg = "", jBad = false,
  H = null, hBusy = false, hMsg = "", aMsg = "", hT = 0, aT = 0,
  aL = 0, aU = 0,
  idBusy = "", idOpen = false, idErr = "",
  R = null, rBusy = false, repaint = () => {};
const call = async (url, body) => { const r = await fetch("../" + url, {method: "POST", headers: {"Content-Type": "application/json"}, credentials: "same-origin", body: JSON.stringify(body || {})}); let j = {}; try{ j = await r.json(); }catch{} if(!r.ok){ const e = new Error(j.error || "x"); e.code = j.error || "x"; e.j = j; throw e; } return j; };
const sec = (col, h, p) => `<div class="sec"><span style="background:${col}"></span><h2>${h}</h2>${p ? `<p>${p}</p>` : ""}</div>`;
const wait = `<div class="card card-b"><span class="spin"></span> Loading…</div>`;
const say = (m, bad) => m ? `<p class="small${bad ? "" : " muted"}" role="status" style="margin:10px 0 0${bad ? ";color:var(--red)" : ""}">${esc(m)}</p>` : `<p class="small" role="status" style="margin:0"></p>`;
const day = (t, long) => new Date(t * 1000).toLocaleDateString("en-GB", long ? {day: "numeric", month: "long", year: "numeric"} : {day: "numeric", month: "short"});
const ago = t => { const d = Math.floor((Date.now() / 1000 - t) / 86400); return d < 1 ? "today" : d === 1 ? "yesterday" : d < 30 ? d + " days ago" : "on " + day(t, true); };
const me = () => S.me || {};
const outside = () => me().role === "superadmin" && me().inside === false;   // a super admin who isn't working inside an institution
const manager = () => !!S.me && !me().demo && (me().role === "owner" || me().role === "superadmin") && !outside();
const instName = () => me().collegeName || (S.conf && S.conf.site && S.conf.site.name) || "";
/* who sees what: the same conditions the classic settings used */
const CAN = {stTpl: () => !!S.me && isLead(), stInstLink: manager, stAnon: manager, stHouse: manager, stAsg: () => !!S.me,
  stInstData: () => !!S.me && (me().role === "owner" || (me().role === "superadmin" && me().inside !== false && !!me().college)),
  stRefer: () => !!S.me && !!(S.conf && S.conf.billing) && !me().demo && me().role === "owner"};
/* only the section that changed is drawn again, so something half typed in another section stays where it is */
const redraw = id => { const el = $(`[data-mj="${id}"]`); if(el) el.innerHTML = PARTS[id](); else if($("[data-mj]")) repaint(); };

/* ---------- your institution's documents ---------- */
function tplLoad(){ if(tplBusy) return; tplBusy = true; store("tplinfo").then(r => { tpl = r.tpl || {}; }).catch(() => { tpl = {}; }).finally(() => { tplBusy = false; redraw("stTpl"); }); }
function tplHtml(){ const head = sec("#7E3FBF", "Your institution's documents", "Use your institution's own lesson plan form and PowerPoint template. Type the words in double curly brackets where each part of the lesson should go, then upload the file.");
  if(!tpl){ tplLoad(); return head + wait; }
  const row = (k, name, ext, how) => { const t = tpl[k]; return `<div class="si-row"><div class="si-main"><b>${name}</b><small>${t ? `Using your file: <b>${esc(t.name)}</b>, uploaded ${esc(ago(t.at))} by ${esc(t.by || "someone")}.` : `Using the built-in one. ${how}`}</small></div>
    <div class="si-acts"><label class="btn sm" for="mjUp_${k}">${t ? "Replace" : "Upload yours"}</label><input class="vh" type="file" id="mjUp_${k}" data-tplup="${k}" accept="${ext}">${t ? `<button class="btn sm ghost" data-mjx="tpldel" data-k="${k}" style="color:var(--red)">Go back to the built-in one</button>` : ""}</div></div>`; };
  return `${head}<div class="card">${row("docx", "Lesson plan form (Word)", ".docx", "Upload your own .docx to use that.")}${row("pptx", "PowerPoint template", ".pptx", "Upload your own .pptx. It needs one slide with {{HEADING}} and {{CONTENT}}, which is repeated for the plan, teaching content, tasks, quiz and plenary.")}
      <div class="si-row"><button class="btn sm" data-mjx="tplstarter">Download a starter lesson plan form to edit</button><span class="small${tplBad ? "" : " muted"}" role="status"${tplBad ? ' style="color:var(--red)"' : ""}>${tplMsg === "Uploading..." ? `<span class="spin"></span> ` : ""}${esc(tplMsg)}</span></div></div>
    <details class="card si-fold"><summary>The words you can use</summary><ul class="si-log">${TPL_FIELDS.map(([k, l]) => `<li><code>{{${k}}}</code> ${l}</li>`).join("")}<li><code>{{HEADING}}</code> PowerPoint only: the slide's title</li><li><code>{{CONTENT}}</code> PowerPoint only: the slide's bullet points</li></ul></details>`; }
const zipLib = () => window.JSZip ? Promise.resolve() : new Promise((ok, bad) => { const s = document.createElement("script"); s.src = "https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js"; s.onload = ok; s.onerror = bad; document.head.appendChild(s); });
const xEsc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;"}[c]));
/* Crafticulum's own lesson plan form, as a Word file to change: the same one the classic settings made */
async function starterDocx(){
  const F = `<w:rFonts w:ascii="Plus Jakarta Sans" w:hAnsi="Plus Jakarta Sans" w:cs="Plus Jakarta Sans"/>`, Rn = (t, o = {}) => `<w:r><w:rPr>${F}${o.b ? "<w:b/>" : ""}${o.c ? `<w:color w:val="${o.c}"/>` : ""}<w:sz w:val="${(o.s || 10) * 2}"/><w:szCs w:val="${(o.s || 10) * 2}"/></w:rPr><w:t xml:space="preserve">${xEsc(t)}</w:t></w:r>`;
  const P = (t, b, o = {}) => `<w:p><w:pPr>${o.ppr || ""}<w:spacing w:before="${o.before ?? 40}" w:after="${o.after ?? 40}"/></w:pPr>${Array.isArray(t) ? t.join("") : Rn(t, {b, c: o.c || (b ? "A33414" : "334155"), s: o.s})}</w:p>`, cell = (x, w, shade) => `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${shade ? `<w:shd w:val="clear" w:color="auto" w:fill="${shade}"/>` : ""}</w:tcPr>${x}</w:tc>`;
  const head = P([Rn("craft", {b: 1, c: "0F172A", s: 12}), Rn("iculum", {b: 1, c: "D4461E", s: 12})], false, {after: 0}) + P("Lesson plan", true, {c: "0F172A", s: 24, before: 0, after: 160, ppr: `<w:pBdr><w:bottom w:val="single" w:sz="18" w:space="6" w:color="D4461E"/></w:pBdr>`});
  const rows = [["Lesson", "{{TITLE}}"], ["Teacher", "{{TEACHER}}"], ["Date", "{{DATE}}"], ["Group", "{{GROUP}}"], ["Course and level", "{{COURSE}} {{LEVEL}}"], ["Unit", "{{UNIT}}"], ["Criteria", "{{CRITERIA}}"], ["Length", "{{LENGTH}}"], ["Objectives", "{{OBJECTIVES}}"], ["Starter", "{{STARTER}}"], ["Teaching content", "{{TEACHING}}"], ["Tasks", "{{TASKS}}"], ["Timed plan", "{{PLAN}}"], ["Exit quiz", "{{QUIZ}}"], ["Plenary", "{{PLENARY}}"], ["Stretch", "{{STRETCH}}"], ["Support", "{{SUPPORT}}"], ["Independent study", "{{STUDY}}"]];
  const body = head + `<w:tbl><w:tblPr><w:tblW w:w="9600" w:type="dxa"/><w:tblBorders>${["top", "left", "bottom", "right", "insideH", "insideV"].map(x => `<w:${x} w:val="single" w:sz="4" w:space="0" w:color="FCD9CB"/>`).join("")}</w:tblBorders><w:tblCellMar><w:top w:w="70" w:type="dxa"/><w:left w:w="120" w:type="dxa"/><w:bottom w:w="70" w:type="dxa"/><w:right w:w="120" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid><w:gridCol w:w="2400"/><w:gridCol w:w="7200"/></w:tblGrid>${rows.map(([a, b]) => `<w:tr>${cell(P(a, true), 2400, "FDF1EB")}${cell(P(b), 7200)}</w:tr>`).join("")}</w:tbl>` + P("", false) + P("Change the layout, fonts and logo however you like. Keep the words in double curly brackets where you want each part to go.");
  const zip = new window.JSZip(), NOF = {createFolders: false};
  zip.file("[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`, NOF);
  zip.file("_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`, NOF);
  zip.file("word/document.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>`, NOF);
  return zip.generateAsync({type: "blob", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document"}); }

/* ---------- your institution and requests to join ---------- */
function joinLoad(){ if(jBusy) return; jBusy = true; auth("joinlist").then(j => { J = j; }).catch(() => { J = {failed: true}; }).finally(() => { jBusy = false; redraw("stInstLink"); }); }
const hitsHtml = () => jHits ? (jHits.length ? jHits.map((h, i) => `<button class="si-row" data-mjx="joinlink" data-i="${i}"><span class="si-main"><b>${esc(h.name)}</b><small>${esc([h.town, h.postcode].filter(Boolean).join(" "))}${h.ref ? " · " + esc(h.ref) : ""}</small></span></button>`).join("") : `<p class="small muted" style="margin:6px 0 0">Nothing found.</p>`) : "";
function joinHtml(){ const title = "Your institution and requests to join";
  if(!J){ joinLoad(); return sec("#2F6FDB", title) + wait; } if(J.failed) return "";
  const insts = J.insts || [], joins = J.joins || [], depts = J.depts || [], open = joins.filter(j => j.state === "open"), past = joins.filter(j => j.state !== "open");
  return `${sec("#2F6FDB", title, "Say which institution in the directory this institution is. Staff who name it in their profile can then ask to join. Nobody gets in until you approve them here, and you choose their department.")}
    <div class="card">${insts.length ? insts.map((i, n) => `<div class="si-row"><div class="si-main"><b>${esc(i.name)}</b><small>${esc([i.town, i.postcode, i.ref].filter(Boolean).join(" · "))}</small></div><div class="si-acts"><button class="btn sm ghost" data-mjx="joinunlink" data-i="${n}" style="color:var(--red)">Remove</button></div></div>`).join("") : `<div class="si-row"><span class="small muted">Not linked to the directory yet, so nobody can ask to join.</span></div>`}
      <div class="si-row" style="display:block"><label class="field" style="margin:0">Find this institution in the directory<input class="in" type="search" id="mjQ" placeholder="Name, town, postcode or reference number" autocomplete="off"></label><div id="mjHits">${hitsHtml()}</div></div></div>
    ${sec("#0B8A4C", `Asked to join${open.length ? ` <span class="pill blue">${open.length}</span>` : ""}`)}
    <div class="card">${open.length ? open.map(j => `<div class="si-row" data-id="${esc(j.id)}"><div class="si-main"><b>${esc(j.name || j.email)}</b><small>${esc(j.email)} · asked ${day(j.at)}</small></div>
        <div class="si-acts"><select class="in" style="max-width:200px" aria-label="Department for ${esc(j.name || j.email)}">${depts.map(d => `<option value="${esc(d.id)}">${esc(d.name)}</option>`).join("")}</select><label class="si-check"><input type="checkbox" data-join-lessons checked> Bring their lessons</label><button class="btn sm pri" data-mjx="joinyes">Approve</button><button class="btn sm" data-mjx="joinno">Decline</button></div></div>`).join("")
        + `<div class="si-row"><p class="small muted" style="margin:0">Approving adds them as a teacher in the department you pick. With Bring their lessons ticked, a copy of every lesson they wrote comes with them into that department as a draft, for its leaders to sign off like any other. Check you know who they are first: anyone can type an institution's name into a profile.</p></div>`
      : `<div class="si-row"><span class="small muted">Nobody is waiting.</span></div>`}</div>
    ${jMsg ? `<div class="card card-b si-note${jBad ? " bad" : ""}" role="status" style="margin-top:14px">${esc(jMsg)}</div>` : ""}
    ${past.length ? `<details class="card si-fold"><summary>Earlier requests (${past.length})</summary><ul class="si-log">${past.map(j => `<li>${esc(j.name || j.email)} · ${esc(j.email)} · ${esc(j.state)}</li>`).join("")}</ul></details>` : ""}`; }

/* ---------- anonymous learners, and house rules for Crafticulum AI (one load serves both) ---------- */
function houseLoad(){ if(hBusy) return; hBusy = true; auth("houseget").then(j => { H = j; }).catch(() => { H = H || {failed: true}; }).finally(() => { hBusy = false; redraw("stAnon"); redraw("stHouse"); }); }
function anonHtml(){ if(!H || H.failed) return "";
  return `${sec("#0F7C86", "Anonymous learners", "For institutions that don't want learner names in Crafticulum at all.")}
    <div class="card card-b"><label class="switch" style="border:0;padding:0;align-items:flex-start"><span><b>Keep every learner anonymous</b><small style="display:block;font-weight:400" class="muted">Learners become numbers everywhere: class lists, progress, resubmissions, verification and the name picker on the board. Students handing in work type their learner number, and the file is renamed after it. The server refuses to save a name, whoever types it.</small></span><input type="checkbox" id="mjAnon" ${H.anon ? "checked" : ""}><i></i></label>
      ${say(aMsg, /^Couldn't/.test(aMsg))}
      <p class="small muted" style="margin:12px 0 0">${H.anon ? "This is on. Names that were saved before it was switched on are shown as numbers, and are written over for good the next time each list is saved." : "Switching this on hides any names already saved and shows numbers instead. Each name is written over for good the next time its list is saved, so keep your own record of who is who before you switch."} The inside of a file a student hands in is not changed, so ask them to leave their name off the work too.</p></div>`; }
function houseHtml(){ const title = "House rules for Crafticulum AI";
  if(!H){ houseLoad(); return sec("#D4461E", title) + wait; }
  if(H.failed) return sec("#D4461E", title) + `<div class="card card-b"><p style="margin:0 0 10px">Couldn't load this just now.</p><button class="btn sm" data-mjx="houseretry">Try again</button></div>`;
  const h = H.house || {}, lim = H.limits || {about: 600, tone: 600, rules: 1500, sign: 300}, box = (k, label, ph, rows) => `<label class="field">${label}<textarea class="in" id="mjH-${k}" rows="${rows}" maxlength="${+lim[k] || 600}" placeholder="${esc(ph)}">${esc(h[k] || "")}</textarea></label>`;
  return `${sec("#D4461E", title, `Write these once and Crafti, every AI tool and every lesson built in ${esc(H.collegeName || "your institution")} follows them. Staff don't have to remember them and can't switch them off.`)}
    <div class="card card-b"><label class="switch" style="border:0;padding:0;margin-bottom:12px"><span><b>Use the house rules</b></span><input type="checkbox" id="mjH-on" ${h.on ? "checked" : ""}><i></i></label>
      ${box("about", "About the institution", "e.g. A general further education provider. Most learners are 16 to 19 on vocational courses. Lessons are 90 minutes.", 3)}
      ${box("tone", "Tone and wording", "e.g. Say learners, not students or pupils. Say tutor, not teacher. Warm and plain. No exclamation marks in letters home.", 3)}
      ${box("rules", "Policies and rules to follow", "e.g. Behaviour: verbal reminder, then a recorded warning, then a referral to the course leader.\nFeedback always has one thing done well and one next step.\nHomework is called independent study and is set every week.", 6)}
      ${box("sign", "Sign-off for letters and emails", "e.g. Kind regards,\n[Your name]\n[Department], Example Institution", 3)}
      <div class="si-acts"><button class="btn pri" data-mjx="housesave">Save house rules</button><span class="small${/^Couldn't/.test(hMsg) ? "" : " muted"}" role="status"${/^Couldn't/.test(hMsg) ? ' style="color:var(--red)"' : ""}>${esc(hMsg)}</span></div>
      <p class="small muted" style="margin:12px 0 0">These words are sent to Crafticulum AI with every request from your institution, so don't put anything about a named person in them. They guide the writing. They don't change Second Marker, which only ever checks work against the criteria.</p></div>`; }

/* ---------- assignment dates (the same record the planner uses: settings/assignments) ---------- */
function asgPick(){ const list = subjects(); if(aL >= list.length) aL = 0; const L = list[aL] || null, us = (L && L.u) || []; if(aU >= us.length) aU = 0; return {list, L, u: us[aU] || null}; }
function asgHtml(){ const {list, L, u} = asgPick(), head = sec("#C25E00", "Assignment dates", "Hand-out, hand-in and resubmission dates for each brief. Pick a unit to change its dates.");
  if(!L || !u) return head + `<div class="card"><div class="empty"><b>No units yet</b>Add your department's subjects under Subjects.</div></div>`;
  const bs = assignmentsFor(L, u), inp = (b, k, lab) => `<label class="field">${lab}<input class="in" type="date" data-mjasg="${k}" data-id="${esc(b.id)}" value="${esc(b[k] || "")}" aria-label="${lab}, ${esc(b.a)}"></label>`;
  return `${head}<div class="card card-b"><div class="pform"><label class="field">Subject<select class="in" id="mjAsgL">${list.map((x, i) => `<option value="${i}" ${i === aL ? "selected" : ""}>${esc(x.s + " " + x.l)}</option>`).join("")}</select></label><label class="field">Unit<select class="in" id="mjAsgU">${L.u.map((x, i) => `<option value="${i}" ${i === aU ? "selected" : ""}>${esc(x.t)}</option>`).join("")}</select></label></div>
      ${bs.length ? `<p class="small muted" style="margin:4px 0 0">Hand-out and hand-in dates come from the briefs. Change any of them here, and add a resubmission date. They show in the weeks, the year planner, the board, students' pages and the documents.</p>` : `<p class="small muted" style="margin:4px 0 0">There are no assignment briefs for this unit.</p>`}</div>
    ${bs.map(b => `<div class="card card-b" style="margin-top:10px"><div style="display:flex;justify-content:space-between;gap:8px;align-items:start;flex-wrap:wrap"><div><b>${esc(b.a)}</b>${b.t ? `<div class="small muted">${esc(b.t)}</div>` : ""}</div>${b.moved ? `<button class="btn sm ghost" data-mjx="asgreset" data-b="${esc(b.id)}">Use the brief's dates</button>` : ""}</div>
      <div class="pform" style="grid-template-columns:repeat(auto-fill,minmax(130px,1fr));margin-top:10px">${inp(b, "out", "Hand-out")}${inp(b, "due", "Hand-in")}${inp(b, "resub", "Resubmission")}</div></div>`).join("")}`; }

/* ---------- your institution's data ---------- */
function dataHtml(){ const r = S.conf && S.conf.delReq, nm = instName();
  return `${sec("#1F2330", "Your institution's data", "Everything your institution has in Crafticulum belongs to you. Download it whenever you like, or ask for all of it to be deleted.")}
    <div class="card"><div class="si-row"><div class="si-main"><b>Download everything</b><small>One zip: everyone in the institution, every department's lessons and planning, what each person keeps for themselves, and your invoices.</small></div><div class="si-acts"><a class="btn sm pri" href="../auth.php?a=instexport" data-mjx="iddl" download>Download all of our data</a></div></div>
      ${r ? `<div class="si-row"><div class="si-main"><b>You've asked for your data to be deleted</b><small>Asked on ${day(r.at, true)}${r.name ? " by " + esc(r.name) : ""}. It will be done within a month, and you'll get an email when it has. Until then everything works as normal.</small></div><div class="si-acts"><button class="btn sm" data-mjx="idcancel" ${idBusy ? "disabled" : ""}>Cancel the request</button></div></div>`
      : `<div class="si-row"><div class="si-main"><b>Delete all of our data</b><small>Everyone in ${esc(nm || "your institution")} loses their account, and every lesson, plan and student page goes. Download what you want to keep first. This is done for you within a month, and can't be undone after that.</small></div>
          ${idOpen ? `<div style="flex:1 1 100%"><label class="field">To confirm, type the institution's name: ${esc(nm)}<input class="in" id="mjIdName" autocomplete="off"></label>${idErr ? `<p class="small" role="alert" style="margin:0 0 8px;color:var(--red)">${esc(idErr)}</p>` : ""}<div class="si-acts"><button class="btn sm danger" data-mjx="idask" ${idBusy ? "disabled" : ""}>${idBusy ? "Sending…" : "Ask for it to be deleted"}</button><button class="btn sm" data-mjx="idclose">Keep our data</button></div></div>`
          : `<div class="si-acts"><button class="btn sm ghost" data-mjx="idopen" style="color:var(--red)">Ask for our data to be deleted</button></div>`}</div>`}</div>`; }

/* ---------- give a month, get a month ---------- */
function referLoad(){ if(rBusy) return; rBusy = true; call("money.php?a=refer").then(j => { R = j; }).catch(() => { R = {failed: true}; }).finally(() => { rBusy = false; redraw("stRefer"); }); }
function referHtml(){ const title = "Give a month, get a month";
  if(!R){ referLoad(); return sec("#0B8A4C", title) + wait; } if(R.failed) return "";
  const earned = (+R.waiting || 0) + (+R.used || 0), kpi = (v, l) => `<div class="kpi"><b>${v}</b><span>${l}</span></div>`;
  return `${sec("#0B8A4C", title, "Send this link to a teacher or a manager somewhere else. When they start a paid plan, you both get a month free. It comes off the next bill by itself.")}
    <div class="card card-b"><div class="si-copy"><input class="in" id="mjRfUrl" readonly value="${esc(R.url)}" aria-label="Your link"><button class="btn pri" data-mjx="rfcopy">Copy the link</button></div></div>
    <div class="kpis" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr));margin-top:12px">${kpi(+R.signed || 0, "Signed up from your link")}${kpi(+R.paying || 0, "Now on a paid plan")}${kpi(earned, `Free month${earned === 1 ? "" : "s"} earned${+R.waiting ? `, ${+R.waiting} still to come off a bill` : ""}`)}</div>`; }

const PARTS = {stTpl: tplHtml, stInstLink: joinHtml, stAnon: anonHtml, stHouse: houseHtml, stAsg: asgHtml, stInstData: dataHtml, stRefer: referHtml};
const TABS = {docs: ["stTpl"], inst: ["stInstLink", "stAnon", "stHouse", "stAsg", "stInstData", "stRefer"]};
export function html(tabId){ return (TABS[tabId] || []).filter(id => CAN[id]()).map(id => `<div data-mj="${id}" id="${id}">${PARTS[id]()}</div>`).join(""); }
export function leave(){ clearTimeout(jT); clearTimeout(hT); clearTimeout(aT); tpl = null; tplBusy = false; tplMsg = ""; tplBad = false; J = null; jHits = null; jMsg = ""; jBad = false; H = null; hMsg = ""; aMsg = ""; aL = 0; aU = 0; idBusy = ""; idOpen = false; idErr = ""; R = null; }

export function wire(main, paint){ repaint = () => { if($("[data-mj]")) paint(); };
  if(main.dataset.wiredmj) return; main.dataset.wiredmj = "1";
  /* the directory search: only the list of results is drawn again, so the box keeps what's typed */
  main.addEventListener("input", e => { const t = e.target; if(!t || t.id !== "mjQ") return; clearTimeout(jT); const q = t.value;
    jT = setTimeout(async () => { if(q.trim().length < 2) jHits = null; else { try{ jHits = (await reg("inst", {q})).results || []; }catch{ jHits = []; } } const box = $("#mjHits"); if(box) box.innerHTML = hitsHtml(); }, 220); });
  main.addEventListener("change", async e => { const t = e.target; if(!t || !t.closest("[data-mj]")) return;
    /* an institution's own form or template, sent up in pieces */
    if(t.dataset.tplup && t.files && t.files[0]){ const k = t.dataset.tplup, f = t.files[0];
      if(!new RegExp("\\." + k + "$", "i").test(f.name)) return toast(`Choose a .${k} file.`, true);
      if(f.size > 40 * 1048576) return toast("That file is over 40 MB. Remove some pictures from it and try again.", true);
      tplMsg = "Uploading..."; tplBad = false; redraw("stTpl");
      try{ const buf = new Uint8Array(await f.arrayBuffer()), size = 900000, n = Math.max(1, Math.ceil(buf.length / size)); let r = null;
        for(let i = 0; i < n; i++){ const part = buf.subarray(i * size, (i + 1) * size); let bin = ""; for(let j = 0; j < part.length; j += 8192) bin += String.fromCharCode.apply(null, part.subarray(j, j + 8192)); r = await store("tplput", {kind: k, name: f.name, i, n, data: btoa(bin)}); if(r && r.queued) throw new Error("offline"); }
        tpl = (r && r.tpl) || tpl; tplMsg = "Uploaded. It's used from now on."; }
      catch(err){ tplBad = true; tplMsg = err && err.code === "type" ? "That isn't a real Word or PowerPoint file." : "Couldn't upload it. Try again."; }
      redraw("stTpl"); setTimeout(() => { tplMsg = ""; tplBad = false; }, 100); return; }
    if(t.id === "mjAnon"){ const on = t.checked;
      try{ H = await auth("houseset", {anon: on}); if(S.me) S.me.anon = !!H.anon; aMsg = H.anon ? "Learners are now anonymous across your institution." : "Names can be used again. Lists that were saved while this was on keep their numbers."; }
      catch{ aMsg = "Couldn't save that. Try again."; }
      redraw("stAnon"); const again = $("#mjAnon"); if(again) again.focus({preventScroll: true}); clearTimeout(aT); aT = setTimeout(() => { aMsg = ""; }, 7000); return; }
    if(t.id === "mjAsgL"){ aL = +t.value || 0; aU = 0; return redraw("stAsg"); }
    if(t.id === "mjAsgU"){ aU = +t.value || 0; return redraw("stAsg"); }
    if(t.dataset.mjasg){ const k = t.dataset.mjasg, id = t.dataset.id, {L, u} = asgPick(), ov = asgOv(), b = L && u ? assignmentsFor(L, u).find(z => z.id === id) : null, r = ov[id] = ov[id] || {};
      if(t.value && !(k !== "resub" && b && t.value === b[k + "0"])) r[k] = t.value; else delete r[k]; if(!Object.keys(r).length) delete ov[id];
      if(r.due && r.out && r.out > r.due) toast("Hand-out is after hand-in. Worth a check.", true);
      try{ await saveAsgOv(ov); toast("Saved"); }catch{ toast("Couldn't save that.", true); } return redraw("stAsg"); } });
  main.addEventListener("click", async e => { const b = e.target.closest("[data-mjx]"); if(!b || !b.closest("[data-mj]")) return; const k = b.dataset.mjx;
    if(k === "iddl") return toast("Putting your data together. The download starts in a moment.");
    e.preventDefault();
    /* documents */
    if(k === "tpldel"){ if(!confirm("Go back to the built-in one? Your uploaded file is removed.")) return; try{ tpl = (await store("tpldel", {kind: b.dataset.k})).tpl || {}; }catch{ toast("Couldn't remove that.", true); } return redraw("stTpl"); }
    if(k === "tplstarter"){ try{ await zipLib(); download("Lesson plan form starter.docx", await starterDocx()); }catch{ toast("The Word tools didn't load. Reload the page.", true); } return; }
    /* which institution this is, and who has asked to join */
    if(k === "joinlink" || k === "joinunlink"){ if(!J || J.failed) return; jMsg = ""; jBad = false; const list = (J.insts || []).slice();
      if(k === "joinlink"){ const h = jHits && jHits[+b.dataset.i]; if(!h) return; if(!list.some(x => x.name === h.name && x.postcode === h.postcode)) list.push({ref: h.ref, name: h.name, town: h.town, postcode: h.postcode, source: h.source}); }
      else { if(!confirm("Remove this link to the directory?")) return; list.splice(+b.dataset.i, 1); }
      try{ const j = await auth("instlink", {insts: list}); J.insts = j.insts || []; jHits = null; jMsg = k === "joinlink" ? "Linked. Staff who name this institution in their profile can now ask to join." : "Removed."; }catch{ jMsg = "Couldn't save that."; jBad = true; }
      return redraw("stInstLink"); }
    if(k === "joinyes" || k === "joinno"){ const row = b.closest("[data-id]"); if(!row || !J) return; jMsg = ""; jBad = false; b.disabled = true;
      try{ J = await auth("joindecide", {id: row.dataset.id, ok: k === "joinyes", dept: (row.querySelector("select") || {}).value || "", lessons: !!(row.querySelector("[data-join-lessons]") || {}).checked});
        jMsg = k === "joinyes" ? "Approved. They're in as a teacher and have been emailed." + (J.carried ? ` ${J.carried} of their ${J.carried === 1 ? "lesson came" : "lessons came"} with them, as ${J.carried === 1 ? "a draft" : "drafts"}.` : "") : "Declined."; }
      catch(err){ const c = err && err.code, m = err && err.message; jBad = true; jMsg = c === "manager" ? "They manage an institution that has other staff or a paid plan, so they can't be moved out of it. They need to hand it over or close it first." : c === "gone" ? "That account is no longer active." : "Couldn't do that. " + (m && / /.test(m) ? m : "Your plan may not have a free seat."); }
      return redraw("stInstLink"); }
    /* house rules */
    if(k === "houseretry"){ H = null; redraw("stAnon"); return redraw("stHouse"); }
    if(k === "housesave"){ const v = id => ($("#mjH-" + id) || {}).value || ""; b.disabled = true;
      try{ H = await auth("houseset", {house: {about: v("about"), tone: v("tone"), rules: v("rules"), sign: v("sign"), on: !!($("#mjH-on") || {}).checked}}); if(H.me && S.me) S.me.house = H.me.house; hMsg = (H.house || {}).on ? "Saved. Everything Crafticulum AI writes for your institution follows these from now on." : "Saved, and switched off."; }
      catch{ hMsg = "Couldn't save that. Try again."; b.disabled = false; const m = b.parentNode.querySelector("[role=status]"); if(m){ m.textContent = hMsg; m.className = "small"; m.style.color = "var(--red)"; } clearTimeout(hT); hT = setTimeout(() => { hMsg = ""; }, 7000); return; }   // what was typed is left alone
      redraw("stHouse"); clearTimeout(hT); hT = setTimeout(() => { hMsg = ""; }, 7000); return; }
    /* assignment dates */
    if(k === "asgreset"){ const ov = asgOv(), o = ov[b.dataset.b]; if(o){ delete o.out; delete o.due; if(!o.resub) delete ov[b.dataset.b]; try{ await saveAsgOv(ov); toast("Back to the brief's dates"); }catch{ toast("Couldn't save that.", true); } } return redraw("stAsg"); }
    /* the institution's data */
    if(k === "idopen"){ idOpen = true; idErr = ""; redraw("stInstData"); const i = $("#mjIdName"); if(i) i.focus(); return; }
    if(k === "idclose"){ idOpen = false; idErr = ""; return redraw("stInstData"); }
    if(k === "idask"){ const typed = ($("#mjIdName") || {}).value || ""; idBusy = "ask"; idErr = ""; redraw("stInstData"); const i2 = $("#mjIdName"); if(i2) i2.value = typed;
      try{ const j = await auth("delask", {confirm: typed}); if(j.queued) throw new Error("offline"); S.conf.delReq = j.delReq; idOpen = false; toast("Your request has been sent. You'll get an email when it's done."); }
      catch(err){ idErr = err && err.code === "confirm" ? "That isn't the institution's name. Type it exactly as shown." : "Couldn't send the request. Try again."; }
      idBusy = ""; redraw("stInstData"); const i3 = $("#mjIdName"); if(i3) i3.value = typed; return; }
    if(k === "idcancel"){ idBusy = "cancel"; redraw("stInstData"); try{ await auth("delcancel", {}); S.conf.delReq = null; toast("Request cancelled. Nothing will be deleted."); }catch{ toast("Couldn't cancel it. Try again.", true); } idBusy = ""; return redraw("stInstData"); }
    /* give a month, get a month */
    if(k === "rfcopy"){ const u = $("#mjRfUrl"); if(!u) return; try{ await navigator.clipboard.writeText(u.value); toast("Link copied."); }catch{ u.select(); toast("Press Ctrl and C to copy it."); } return; } }); }
