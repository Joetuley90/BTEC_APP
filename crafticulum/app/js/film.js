/* Voice the film: the super admin gives the front page's "how to use it" film a Crafticulum AI voice (speak.php?a=film).
   Each caption is spoken and laid on a timeline where it appears. Needs the voice key under Site keys, Read aloud. */
import {$, esc, isSuper, toast} from "./core.js?v=248";

let I = null, busy = false, msg = "";
const call = async (a, opt) => { const r = await fetch("../speak.php?a=" + a, {credentials: "same-origin", ...(opt || {})}), j = await r.json().catch(() => ({})); if(!r.ok) throw Object.assign(new Error(j.error || "failed"), {code: j.error, why: j.why, status: r.status}); return j; };
async function load(){ try{ const [info, film] = await Promise.all([call("info").catch(() => ({on: false})), call("filminfo").catch(() => ({on: false}))]); I = {info, film}; }catch{ I = {info: {on: false}, film: {on: false}}; } paint(); }
const paint = () => { const c = $("#filmCard"); if(c) c.outerHTML = card(); };
export function card(){ if(!isSuper()) return ""; if(!I){ load(); return `<div class="card card-b" id="filmCard"><span class="spin"></span> Loading…</div>`; }
  const {info, film} = I, cat = info.cat || [], cur = film.voice || info.voice || "";
  return `<div class="card card-b" id="filmCard"><div class="sec" style="margin:0 0 10px"><span style="background:#7E3FBF"></span><h2>Voice the film</h2><p>The "how to use it" film on the front page, read by a Crafticulum AI voice</p></div>
  ${!info.on ? `<p class="small muted" style="margin:0">Add a voice key under Site keys, Read aloud, first. Until then the film plays with the visitor's own device voice.</p>`
  : `<p class="small" style="margin:0 0 10px">${film.on ? `<span class="pill green">Voiced</span> ${esc((cat.find(v => v.id === film.voice) || {}).name || film.voice || "")}${film.at ? ", " + esc(new Date(film.at * 1000).toLocaleDateString("en-GB", {day: "numeric", month: "short", year: "numeric"})) : ""}` : `<span class="pill orange">Not voiced yet</span> The film uses the visitor's own device voice.`}</p>
    <div class="retro-f"><label class="field">Voice<select class="in" id="filmVoice" ${busy ? "disabled" : ""}>${cat.map(v => `<option value="${esc(v.id)}" ${v.id === cur ? "selected" : ""}>${esc(v.name)}${v.accent ? " · " + esc(v.accent) : ""}</option>`).join("")}</select></label>
    <button class="btn pri" data-film="go" ${busy ? "disabled" : ""}>${busy ? '<span class="spin"></span> Voicing the film…' : film.on ? "Voice it again" : "Voice the film"}</button></div>
    ${film.on ? `<audio controls preload="none" src="../speak.php?a=filmwav&v=${esc(film.v || "")}" style="width:100%;margin-top:12px"></audio><p style="margin:8px 0 0"><a class="btn sm" href="../speak.php?a=filmwav&dl=1">Download the voice track</a></p>` : ""}
    ${msg ? `<p class="small" style="margin:10px 0 0">${esc(msg)}</p>` : ""}<p class="small muted" style="margin:10px 0 0">It takes a minute or two and counts towards the monthly voice cap${info.used != null && info.cap ? ` (${Number(info.used).toLocaleString("en-GB")} of ${Number(info.cap).toLocaleString("en-GB")} characters used this month)` : ""}. Change the film's captions and it needs voicing again.</p>`}</div>`; }
export function wire(main){ main.addEventListener("click", async e => { const b = e.target.closest("button[data-film]"); if(!b || busy || !b.closest("#filmCard")) return; const voice = ($("#filmVoice") || {}).value || ""; busy = true; msg = ""; paint();
    try{ const j = await call("film", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({voice})}); msg = `Done: ${Math.round(j.secs || 0)} seconds of voice${j.late ? `, with ${j.late} caption${j.late === 1 ? "" : "s"} running a little long` : ""}.`; toast("The film is voiced."); I = null; busy = false; return load(); }
    catch(x){ msg = ({off: "Add a voice key under Site keys first.", cap: "This month's voice cap has been reached. Raise it under Site keys, or wait for next month.", nofilm: "The film's captions aren't on the server, so there's nothing to voice.", noperm: "Only a super admin can voice the film.", voice: "The voice service refused that" + (x.why ? ": " + x.why : "."), write: "The server couldn't save the voice track. Check the data folder can be written to."})[x.code] || "Couldn't voice the film. Try again."; toast(msg, true); }
    busy = false; paint(); }); }
export function reset(){ I = null; msg = ""; }
