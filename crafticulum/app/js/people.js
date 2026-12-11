/* Colleagues: everyone in the institution, how to reach them and what they know. #people/me edits your own profile. */
import {S, $, esc, icon, toast, store, ini, isLead, classes} from "./core.js?v=240";
import {go} from "./main.js?v=240";

const STATUS = {in: ["In today", "green"], class: ["Teaching right now", "orange"], wfh: ["Working from home", "blue"], away: ["Away", ""]};
const ROLE = {superadmin: "Super admin", owner: "Institution manager", hod: "Head of department", teacher: "Teacher"};
let D = null, err = "", mine = null, f = {q: "", dept: "", inNow: false};
const load = () => store("directory").then(j => { D = j; }).catch(() => { err = "Couldn't load your colleagues just now."; }).finally(() => { if(location.hash.startsWith("#people")) go("people", location.hash.slice(8).split("?")[0].replace(/^\//, "")); });
const list = v => String(v || "").split(",").map(x => x.trim()).filter(Boolean);
function meForm(){ if(!mine){ store("staff", {}).then(j => { mine = j.about || {}; mine._public = !!(j.about && j.about.public); }).catch(() => { mine = {}; }).finally(() => go("people", "me")); return `<div class="empty"><span class="spin"></span> Loading…</div>`; }
  const a = mine, t = (k, label, ph, max) => `<label class="field">${label}<input class="in" name="${k}" value="${esc(a[k] || "")}" maxlength="${max || 80}" placeholder="${esc(ph || "")}"></label>`;
  return `<div class="cover purple"><div class="pgicon" style="background:#7E3FBF">${icon("team", 28, "#fff")}</div></div><div class="ph"><div><h1>My profile</h1><div class="props"><span class="prop"><i style="background:#7E3FBF"></i>What colleagues see</span></div></div><a class="btn" href="#people">Back to colleagues</a></div>
  <form id="meForm" class="card card-b pform">
    ${t("headline", "Headline", "For example, Esports lecturer and IT lead")}${t("pronouns", "Pronouns", "Optional", 30)}
    <label class="field">Where you are<select class="in" name="status"><option value="">Don't show</option>${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${a.status === k ? "selected" : ""}>${v[0]}</option>`).join("")}</select></label>
    ${t("room", "Room or base", "For example, B12", 60)}${t("phone", "Phone or extension", "Optional", 40)}${t("hours", "When to find you", "For example, Mon to Thu, 8:30 to 4", 140)}
    <label class="field">Campuses <span class="muted small">(commas between)</span><input class="in" name="campuses" value="${esc((a.campuses || []).join(", "))}"></label>
    <label class="field">What you know about <span class="muted small">(commas between)</span><input class="in" name="skills" value="${esc((a.skills || []).join(", "))}" placeholder="For example, networking, shoutcasting"></label>
    <label class="field">Qualifications you hold <span class="muted small">(commas between)</span><input class="in" name="held" value="${esc((a.held || []).join(", "))}" placeholder="For example, Assessor award, IQA"></label>
    ${t("link", "A link", "https://…", 200)}
    <label class="field" style="grid-column:1/-1">About you<textarea class="in" name="bio" rows="4" maxlength="800">${esc(a.bio || "")}</textarea></label>
    <label class="switch" style="grid-column:1/-1"><span><b>Anyone with the link can see my profile</b><small>Off means only signed-in colleagues see it</small></span><input type="checkbox" id="mePublic" ${a._public ? "checked" : ""}><i></i></label>
    <div style="grid-column:1/-1"><button class="btn pri">Save my profile</button></div></form>`; }
export function render(r){ if(r.id === "me") return meForm(); if(!D && !err){ load(); return `<div class="empty"><span class="spin"></span> Loading…</div>`; } if(err) return `<div class="empty"><b>${esc(err)}</b></div>`;
  const P = D.people || [], q = f.q.toLowerCase(), rows = P.filter(p => (!f.dept || p.dept === f.dept) && (!f.inNow || p.status === "in" || p.status === "class") && (!q || [p.name, p.email, p.headline, p.deptName, p.room, ...(p.skills || []), ...(p.held || [])].join(" ").toLowerCase().includes(q)));
  const inNow = P.filter(p => p.status === "in" || p.status === "class").length;
  return `<div class="cover purple"><div class="pgicon" style="background:#7E3FBF">${icon("team", 28, "#fff")}</div></div><div class="ph"><div><h1>Colleagues</h1><div class="props"><span class="prop"><i style="background:#7E3FBF"></i>${P.length} ${P.length === 1 ? "person" : "people"}</span>${(D.depts || []).length > 1 ? `<span class="prop">${D.depts.length} departments</span>` : ""}${inNow ? `<span class="prop">${inNow} in today</span>` : ""}</div></div><span style="display:flex;gap:8px"><a class="btn pri" href="#people/me">My profile</a>${isLead() ? `<a class="btn" href="#team">Manage the team</a>` : ""}</span></div>
  <div class="filters"><label class="vh" for="pQ">Search colleagues</label><input class="in" id="pQ" value="${esc(f.q)}" placeholder="Search names, subjects, rooms" style="flex:1 1 240px">${(D.depts || []).length > 1 ? `<select class="in" id="pDept" aria-label="Department" style="flex:0 1 220px"><option value="">All departments</option>${D.depts.map(d => `<option value="${esc(d.id)}" ${d.id === f.dept ? "selected" : ""}>${esc(d.name)}</option>`).join("")}</select>` : ""}<label class="chk"><input type="checkbox" id="pIn" ${f.inNow ? "checked" : ""}><span>In today</span></label></div>
  ${rows.length ? `<div class="pgrid">${rows.map(p => { const st = STATUS[p.status]; return `<article class="pcard"><div class="grp"><span class="av" style="width:48px;height:48px;font-size:17px;background:#EEE3FA">${p.picture ? `<img src="${esc(p.picture)}" alt="">` : esc(ini(p.name || p.email))}</span><span style="min-width:0"><b>${esc(p.name)}</b><small>${esc(p.headline || ROLE[p.role] || "Teacher")}</small><small class="muted">${esc(p.deptName)}${(p.campuses || []).length ? " · " + esc(p.campuses.join(", ")) : ""}</small></span></div>
    ${st ? `<span class="pill ${st[1]}">${st[0]}</span>` : ""}${(p.skills || []).length || (p.held || []).length ? `<div class="ptags">${[...(p.skills || []).slice(0, 4), ...(p.held || []).slice(0, 2)].map(s => `<span>${esc(s)}</span>`).join("")}</div>` : ""}
    <div class="pfoot">${p.room ? `<span>${esc(p.room)}</span>` : ""}${p.hours ? `<span>${esc(p.hours)}</span>` : ""}<a href="mailto:${esc(p.email)}">Email</a>${p.phone ? `<a href="tel:${esc(p.phone.replace(/\s/g, ""))}">${esc(p.phone)}</a>` : ""}${p.cpdHours !== undefined ? `<span class="muted">${p.cpdHours} CPD ${p.cpdHours === 1 ? "hour" : "hours"}</span>` : ""}</div></article>`; }).join("")}</div>` : `<div class="card"><div class="empty"><b>Nobody matches that</b></div></div>`}`; }
export function after(r){ const main = $("#main");
  main.oninput = e => { if(e.target.id === "pQ"){ f.q = e.target.value; const pos = e.target.selectionStart; go("people"); const i = $("#pQ"); if(i){ i.focus(); i.setSelectionRange(pos, pos); } } };
  main.onchange = async e => { if(e.target.id === "pDept"){ f.dept = e.target.value; go("people"); } if(e.target.id === "pIn"){ f.inNow = e.target.checked; go("people"); }
    if(e.target.id === "mePublic"){ try{ const j = await store("staffpublic", {public: e.target.checked}); mine._public = !!j.public; toast(j.public ? "Your profile can be opened with its link" : "Only colleagues can see your profile now"); }catch{ e.target.checked = !e.target.checked; toast("Couldn't change that.", true); } } };
  main.onsubmit = async e => { if(e.target.id !== "meForm") return; e.preventDefault(); const v = Object.fromEntries(new FormData(e.target));
    const body = {...v, campuses: list(v.campuses), skills: list(v.skills), held: list(v.held), cpd: mine.cpd || []};
    try{ const j = await store("staffme", body); mine = {...j.about, _public: mine._public}; D = null; toast("Saved. Colleagues see it straight away."); }catch(x){ toast(x.code === "link" ? "The link has to start with https://" : "Couldn't save it. Try again.", true); } };
}
export function leave(){ mine = null; }
