/* Team: add a list of people in one go. Paste lines or choose a CSV: an email on each line, with a name, role and department if you have them. */
import {esc, icon, auth, toast} from "./core.js?v=249";
import {sheet, closeSheet} from "./ui.js?v=249";

const ERR = {exists: "Already has an account", email: "That email doesn't look right", is_super: "Is a super admin already", noperm: "You can't add people there", seats: "Your plan has no places left"};
const EMAIL = /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/;

export function parse(txt, depts, admin){ const seen = new Set(), rows = [];
  String(txt || "").split(/\r?\n/).forEach(line => { if(!line.trim()) return; const cells = line.split(/\t|,|;/).map(c => c.trim().replace(/^"|"$/g, "").trim()).filter(Boolean), ei = cells.findIndex(c => EMAIL.test(c));
    if(ei < 0){ if(/^(name|email|e-mail|first|surname)\b/i.test(cells[0] || "")) return; rows.push({bad: "No email on this line", raw: line.trim().slice(0, 60)}); return; }
    const email = cells[ei].toLowerCase(); if(seen.has(email)){ rows.push({bad: "Repeated", raw: email}); return; } seen.add(email);
    let role = "teacher", dept = "", name = ""; cells.forEach((c, i) => { if(i === ei) return; const lc = c.toLowerCase(), d = (depts || []).find(x => String(x.name || "").toLowerCase() === lc); if(d){ dept = d.id; return; }
      if(/^(head of department|head|hod|lead|leader|subject lead|subject leader)$/.test(lc)){ if(admin) role = "hod"; return; } if(/^(teacher|lecturer|tutor|staff)$/.test(lc)) return; name = name ? name + " " + c : c; });
    if(!name) name = email.split("@")[0].split(/[._-]+/).filter(Boolean).map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
    rows.push({email, name: name.slice(0, 80), role, dept}); });
  return rows.slice(0, 200); }

/* open({T, admin, done}): T is the team data, done(teamData) is called when anyone was added */
export function open({T, admin, done}){ const depts = T.depts || [], have = new Set([...(T.team || []), ...(T.pending || [])].map(p => String(p.email || "").toLowerCase())); let txt = "", rows = null, busy = false, res = {}, last = null;
  const sh = sheet({title: "Add a list of people", sub: "They sign in with the email you add", wide: true, body: "", onClose: () => { if(last) done(last); }});
  const dn = id => (depts.find(d => d.id === id) || {}).name || "";
  const paint = () => { const good = (rows || []).filter(r => !r.bad && !have.has(r.email)), n = good.length, left = good.filter(r => !res[r.email]).length, did = Object.values(res).filter(v => v === "ok").length;
    sh.set(`<p class="small muted" style="margin-top:0">One person on each line. Start with their email, then their name if you have it${admin ? ', then "head" for a head of department' : ""}${admin && depts.length > 1 ? ", then the department's name" : ""}. Commas or tabs between, so a column copied from a spreadsheet works.</p>
      <label class="vh" for="tlTxt">The list</label><textarea class="in" id="tlTxt" rows="6" placeholder="sam.lee@example.ac.uk, Sam Lee&#10;jo.khan@example.ac.uk, Jo Khan${admin ? ", head" : ""}" ${busy ? "disabled" : ""}>${esc(txt)}</textarea>
      <div class="cl-row"><label class="btn sm">${icon("folder", 14)} Choose a CSV<input type="file" id="tlFile" accept=".csv,.txt,text/csv,text/plain" hidden></label><button class="btn sm" data-tl="check" ${busy ? "disabled" : ""}>Check the list</button></div>
      ${rows ? `<div class="cl-sum"><span class="pill green">${n} to add</span>${rows.some(r => !r.bad && have.has(r.email)) ? `<span class="pill">${rows.filter(r => !r.bad && have.has(r.email)).length} already here</span>` : ""}${rows.some(r => r.bad) ? `<span class="pill red">${rows.filter(r => r.bad).length} can't be read</span>` : ""}${did ? `<span class="pill green">${did} added</span>` : ""}</div>
        <div class="cl-list">${rows.map(r => r.bad ? `<div class="xrow"><span><b>${esc(r.raw)}</b><small style="color:#B4410E">${esc(r.bad)}</small></span></div>` : `<div class="xrow"><span><b>${esc(r.name)}</b><small class="muted">${esc(r.email)}${r.role === "hod" ? " · Head of department" : ""}${r.dept ? " · " + esc(dn(r.dept)) : ""}</small></span><span>${have.has(r.email) ? `<span class="pill">Already here</span>` : res[r.email] === "ok" ? `<span class="pill green">Added</span>` : res[r.email] ? `<span class="pill red">${esc(res[r.email])}</span>` : res[r.email] === undefined && busy ? `<span class="spin"></span>` : ""}</span></div>`).join("")}</div>
        ${left ? `<button class="btn pri" data-tl="go" ${busy ? "disabled" : ""}>${busy ? "Adding…" : `Add ${left} ${left === 1 ? "person" : "people"}`}</button>` : n ? `<button class="btn pri" data-sheet-x>Done</button>` : ""}` : ""}`); };
  paint();
  sh.body.oninput = e => { if(e.target.id === "tlTxt") txt = e.target.value; };
  sh.body.onchange = e => { if(e.target.id !== "tlFile") return; const f = e.target.files[0]; if(!f) return; if(f.size > 300000) return toast("That file is too big. Keep it to a list of people.", true); const rd = new FileReader(); rd.onload = () => { txt = String(rd.result || ""); rows = parse(txt, depts, admin); res = {}; paint(); }; rd.readAsText(f); };
  sh.body.onclick = async e => { const b = e.target.closest("[data-tl]"); if(!b || busy) return;
    if(b.dataset.tl === "check"){ rows = parse(txt, depts, admin); res = {}; if(!rows.length) toast("Add at least one line with an email.", true); return paint(); }
    if(b.dataset.tl === "go"){ busy = true; paint(); for(const r of rows){ if(r.bad || have.has(r.email) || res[r.email]) continue;
        try{ last = await auth("useradd", {email: r.email, name: r.name, role: r.role, dept: r.dept || undefined, canEdit: false}); res[r.email] = "ok"; }catch(x){ res[r.email] = ERR[x.code] || "Couldn't add them"; if(x.code === "seats"){ rows.forEach(y => { if(!y.bad && !have.has(y.email) && !res[y.email]) res[y.email] = ERR.seats; }); break; } }
        paint(); }
      busy = false; const did = Object.values(res).filter(v => v === "ok").length; toast(did ? `${did} ${did === 1 ? "person" : "people"} added.` : "Nobody was added.", !did); paint(); } }; }
