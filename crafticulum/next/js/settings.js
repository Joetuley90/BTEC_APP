/* Settings, just for you: your details, how the app looks on this device, teaching defaults, notifications, and signing in. */
import {S, $, esc, icon, ini, auth, toast, myBits, saveBits} from "./core.js?v=212";
import {go} from "./main.js?v=212";

const TABS = [["you", "You"], ["look", "How it looks"], ["teaching", "Teaching"], ["tell", "Notifications"], ["security", "Signing in"]];
const PUSH = [["builds", "A lesson or resource has finished being made"], ["review", "Lessons waiting for you to approve"], ["people", "Someone asks to join your department"], ["dates", "Hand-in dates coming up"], ["plan", "Planning reminders"]];
let push = null, pushErr = "";
const look = () => { try{ return JSON.parse(localStorage.getItem("cc_next_look") || "{}") || {}; }catch{ return {}; } };
export function applyLook(){ const l = look(), r = document.documentElement; r.style.fontSize = ({large: "18px", larger: "20px"})[l.size] || ""; r.classList.toggle("easy-font", !!l.easy); r.classList.toggle("calm", !!l.calm); }
const seg = (id, opts, cur) => `<span class="seg" role="group">${opts.map(([v, t]) => `<button data-set="${id}" data-v="${v}" aria-pressed="${v === cur}">${t}</button>`).join("")}</span>`;
const sw = (id, on, label) => `<label class="switch"><span class="vh">${esc(label)}</span><input type="checkbox" data-sw="${id}" ${on ? "checked" : ""}><i></i></label>`;
const row = (t, d, right) => `<div class="srow"><div><b>${t}</b>${d ? `<small>${d}</small>` : ""}</div><div>${right}</div></div>`;

export function render(r){ const tab = r.id || "you", m = (S.conf && S.conf.me) || S.me || {}, p = m.profile || {}, l = look(), bits = myBits(), def = bits.defaults || {};
  let body = "";
  if(tab === "you") body = `<div class="srow" style="border:0"><div class="grp"><span class="av" style="width:58px;height:58px;font-size:20px;background:#FFC94D">${esc(ini(m.name || m.email))}</span><span><b style="font-size:19px">${esc(m.name || "")}</b><small>${esc(m.email || "")} · ${esc(({superadmin: "Super admin", owner: "Manager", hod: "Head of department"})[m.role] || "Teacher")}</small></span></div></div>
    <form id="pf" class="pform"><label class="field">Title<select class="in" name="title"><option value=""></option>${["Mr", "Mrs", "Miss", "Ms", "Mx", "Dr", "Prof"].map(t => `<option ${p.title === t ? "selected" : ""}>${t}</option>`).join("")}</select></label>
      <label class="field">First name<input class="in" name="first" value="${esc(p.first || String(m.name || "").split(" ")[0] || "")}" required></label><label class="field">Last name<input class="in" name="last" value="${esc(p.last || String(m.name || "").split(" ").slice(1).join(" "))}"></label>
      <label class="field">Pronouns<input class="in" name="pronouns" value="${esc(p.pronouns || "")}" placeholder="Optional"></label><label class="field">Job title<input class="in" name="job" value="${esc(p.job || "")}" placeholder="For example, Lecturer in Esports"></label><label class="field">Site or campus<input class="in" name="site" value="${esc(p.site || "")}"></label>
      <div style="grid-column:1/-1"><button class="btn pri">Save my details</button> <span class="small muted">Only your name is shown to other people.</span></div></form>`;
  if(tab === "look") body = row("Text size", "Bigger text everywhere in the new app, on this device", seg("size", [["", "Normal"], ["large", "Large"], ["larger", "Larger"]], l.size || "")) + row("Easier reading font", "Atkinson Hyperlegible, made for low vision and dyslexia", sw("easy", l.easy, "Easier reading font")) + row("Less movement", "Turns off sliding panels and animations", sw("calm", l.calm, "Less movement"));
  if(tab === "teaching") body = row("Lesson length", "What Build a lesson starts with", seg("len", ["1 hour", "1.5 hours", "2 hours", "3 hours"].map(x => [x, x.replace(" hours", "h").replace(" hour", "h")]), def.length || "1.5 hours")) + row("Kind of lesson", "", seg("kind", [["Teaching new content", "New content"], ["Practical", "Practical"], ["Assignment workshop", "Workshop"]], def.kind || "Teaching new content"))
    + row("Learner needs and subjects", "Your groups' needs are built into lessons without naming anyone. Set them in the classic app for now.", `<a class="btn sm" href="../settings">Open</a>`);
  if(tab === "tell"){ if(!push && !pushErr) auth("pushget").then(j => { push = j; }).catch(() => { pushErr = "Notifications aren't available on this site."; }).finally(() => { if(location.hash.startsWith("#settings/tell")) go("settings", "tell"); });
    body = pushErr ? `<p class="muted">${esc(pushErr)}</p>` : !push ? `<p class="muted"><span class="spin"></span> Loading…</p>` : PUSH.map(([k, t]) => row(t, "", sw("push_" + k, push.prefs && push.prefs[k], t))).join("") + `<p class="small muted" style="margin-top:12px">${push.devices && push.devices.length ? `On ${push.devices.length} device${push.devices.length === 1 ? "" : "s"}.` : "Not switched on for any device yet."} Turn notifications on for this device in the classic app's Settings.</p>`; }
  if(tab === "security"){ const ways = m.methods || []; body = row("How you sign in", ways.length ? esc(ways.map(w => ({google: "Google", microsoft: "Microsoft", password: "Password", magic: "Email link", oidc: "Single sign-on", passkey: "Passkey"})[w] || w).join(", ")) : "", "") + row("Two-step sign-in and passkeys", "Face ID, a fingerprint, Windows Hello or a code app", `<a class="btn sm" href="../settings">Set up</a>`) + row("Sign out everywhere", "Signs you out on every device", `<a class="btn sm" href="../auth.php?a=logout&go=1">Sign out</a>`); }
  return `<div class="cover grey"><div class="pgicon" style="background:#4A5060">${icon("settings", 28, "#fff")}</div></div><div class="ph"><div><h1>Settings</h1><div class="props"><span class="prop"><i style="background:#0B8A4C"></i>Just for you</span></div></div></div>
  <div class="grid2" style="grid-template-columns:220px minmax(0,1fr)"><nav class="card stabs" aria-label="Settings">${TABS.map(([k, t]) => `<a href="#settings/${k}" ${k === tab ? 'aria-current="page"' : ""}>${t}</a>`).join("")}</nav><div class="card card-b">${body}</div></div>`; }

export function after(r){ const main = $("#main");
  main.onsubmit = async e => { if(e.target.id !== "pf") return; e.preventDefault(); const f = Object.fromEntries(new FormData(e.target));
    try{ await auth("profile", f); S.me.name = (f.first + " " + f.last).trim(); if(S.conf.me) S.conf.me.profile = f; toast("Saved"); go("settings", "you"); }catch(x){ toast(x.code === "admin" ? "The admin password account has no details to save." : "Couldn't save your details.", true); } };
  main.onclick = async e => { const b = e.target.closest("button[data-set]"); if(!b) return; const k = b.dataset.set, v = b.dataset.v;
    if(k === "size"){ const l = look(); l.size = v; localStorage.setItem("cc_next_look", JSON.stringify(l)); applyLook(); return go("settings", "look"); }
    const m = myBits(); m.defaults = {...(m.defaults || {}), [k === "len" ? "length" : "kind"]: v}; try{ await saveBits(m); toast("Saved"); go("settings", "teaching"); }catch{ toast("Couldn't save that.", true); } };
  main.onchange = async e => { const x = e.target; if(!x.dataset.sw) return; const k = x.dataset.sw;
    if(k === "easy" || k === "calm"){ const l = look(); l[k] = x.checked; localStorage.setItem("cc_next_look", JSON.stringify(l)); return applyLook(); }
    if(k.startsWith("push_")){ try{ push = await auth("pushprefs", {prefs: {[k.slice(5)]: x.checked}}); toast("Saved"); }catch{ toast("Couldn't save that.", true); x.checked = !x.checked; } } };
}
