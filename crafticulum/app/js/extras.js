/* Extra resources for a unit, on its Planning page: build one with Crafticulum AI (a practical task, revision, a case study and so on)
   or upload your own file. They sit beside the unit's lessons, never in place of one, and show on the unit's student page.
   Stored on the unit's sequence as before: s.extras = [{lessonId, kind, title, at}] and, for a file, {id, file: true, name, ext, size}. */
import {$, esc, icon, saveSeq, seqs, lessons, toast} from "./core.js?v=250";
import {go} from "./main.js?v=250";

export const EX_KINDS = [["Practical task", "a hands-on task with clear steps, the kit or software needed, and a finished product the teacher can check."], ["Assessment practice", "practice in the style of the unit's assessment, with a mark guide against the criteria. It is formative practice only: never the real assignment, and never something learners could copy into their evidence."], ["Revision", "recap activities and a quiz covering the whole unit, so learners can check what they know and what to go over."], ["Homework", "work learners do on their own outside the lesson, with clear instructions and a guide to how long it takes."], ["Worksheet", "a printable worksheet with questions and tasks that build in difficulty."], ["Case study", "a realistic case study from the industry, with questions that apply the unit's content to it."], ["Stretch and challenge", "harder extension work aimed at merit and distinction criteria."], ["Catch-up", "work for learners who missed lessons or fell behind, covering the key content simply."], ["Other", "a resource that fits what the teacher asks for in the notes."]];
export const exSteer = k => `This is an extra resource for the unit, not one of the taught lessons in its sequence. Make it a ${k.toLowerCase()}: ${(EX_KINDS.find(x => x[0] === k) || EX_KINDS[EX_KINDS.length - 1])[1]} Teachers use it alongside the lessons, so it must make sense on its own.`;
const OK_EXT = ["pdf", "png", "jpg", "jpeg", "gif", "webp", "mp4", "webm", "mp3", "txt", "docx", "pptx", "xlsx"], MAX = 25 * 1024 * 1024;
const rid = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");
const size = n => n > 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB";
export const fileUrl = (s, x) => `../share.php?a=res&k=${encodeURIComponent(s.resKey)}&f=${encodeURIComponent(x.id)}&n=${encodeURIComponent(x.name || x.title)}`;
const U = {kind: "Practical task", busy: "", arm: ""};
/* add a built lesson to its unit's extras (called by Build) */
export async function place(key, L, kind){ const s = seqs()[key]; if(!s) return; s.extras = (s.extras || []).filter(x => x.lessonId !== L.id); s.extras.push({lessonId: L.id, kind, title: L.title, at: Date.now()}); await saveSeq(s); }

export function card(s){ const have = new Set(lessons().map(l => l.id)), list = (s.extras || []).filter(x => x.file || have.has(x.lessonId));
  return `<div class="sec" id="extras"><span style="background:#7E3FBF"></span><h2>Extra resources</h2><p>Beside the lessons, never in place of one. They show on the unit's student page.</p></div>
  <div class="card xtras" id="exCard">${list.length ? list.map(x => { const i = (s.extras || []).indexOf(x), t = x.file ? x.title : (lessons().find(l => l.id === x.lessonId) || {}).title || x.title;
    return `<div class="need xrow"><span class="dot" style="background:${x.file ? "#2F6FDB" : "#7E3FBF"}"></span><div><b>${esc(t)}</b><span>${esc(x.kind || "Other")}${x.file ? " · " + esc((x.ext || "").toUpperCase()) + ", " + size(x.size || 0) + " · your own file" : ""}</span></div><span class="tdt-b">${x.file ? `<a class="btn sm" href="${esc(fileUrl(s, x))}" target="_blank" rel="noopener">Open</a>` : `<a class="btn sm" href="#lesson/${encodeURIComponent(x.lessonId)}">Open</a>`}<button class="btn sm ${U.arm === "x" + i ? "danger" : "ghost"}" data-ex="drop" data-i="${i}">${U.arm === "x" + i ? "Press again to remove" : "Remove"}</button></span></div>`; }).join("") : `<div class="empty" style="padding:18px"><b>No extra resources yet</b>Add a practical task, revision, a worksheet or your own file.</div>`}
  <div class="xadd"><label class="field">What kind<select class="in" id="exKind">${EX_KINDS.map(k => `<option ${k[0] === U.kind ? "selected" : ""}>${k[0]}</option>`).join("")}</select></label>
    <button class="btn pri" data-ex="build">${icon("plus", 14)} Build an extra resource</button>
    <button class="btn" data-ex="upload" ${U.busy ? "disabled" : ""}>${U.busy ? `<span class="spin"></span> ${esc(U.busy)}` : "Upload your own"}</button><input type="file" id="exFile" hidden accept="${OK_EXT.map(x => "." + x).join(",")}"></div>
  <p class="small muted" style="margin:0;padding:0 16px 14px">Your own file can be a PDF, Word, PowerPoint, Excel, picture, sound or video file, up to 25 MB. Removing a built resource from here keeps the lesson in your library.</p></div>`; }

/* wire(main, cur, ensure, redraw): cur() gives {L, u, s}; ensure(s) makes sure the sequence is saved */
export function wire(main, cur, ensure, redraw){
  main.addEventListener("change", async e => { const x = e.target; if(x.id === "exKind"){ U.kind = x.value; return; } if(x.id !== "exFile" || !x.files[0]) return; const f = x.files[0], ext = (f.name.split(".").pop() || "").toLowerCase(); x.value = "";
    if(!OK_EXT.includes(ext)) return toast("That kind of file can't be shared. Try a PDF, Word, PowerPoint, Excel, picture, sound or video file.", true); if(f.size > MAX) return toast("That file is over 25 MB. Try a smaller one, or share a link to it.", true);
    const o = cur(), s = await ensure(o.s); U.busy = "Uploading…"; redraw();
    try{ if(!s.resKey) s.resKey = rid(16); const id = rid(10), r = await fetch(`../share.php?a=upres&k=${s.resKey}&f=${id}&x=${ext}`, {method: "POST", credentials: "same-origin", body: f}), j = await r.json().catch(() => ({}));
      if(!r.ok) throw new Error(r.status === 413 ? "That file is too big for the server." : j.error || "Couldn't upload it. Try again.");
      (s.extras = s.extras || []).push({id, file: true, kind: U.kind, title: f.name.replace(/\.[^.]+$/, "").slice(0, 120), name: f.name.slice(0, 160), ext, size: f.size, at: Date.now()}); await saveSeq(s); toast("Added to the unit's extra resources."); }
    catch(err){ toast(err.message === "Failed to fetch" ? "No connection. Try again when you're back online." : err.message, true); }
    U.busy = ""; redraw(); });
  main.addEventListener("click", async e => { const b = e.target.closest("button[data-ex]"); if(!b || !b.closest("#exCard, #extras")) return; const o = cur();
    if(b.dataset.ex === "upload") return $("#exFile").click();
    if(b.dataset.ex === "build"){ const s = await ensure(o.s); return go("build", "", {u: (o.L.s + "|" + o.L.l + "|" + o.u.t).slice(0, 160), extra: $("#exKind").value, xkey: s.key}); }
    if(b.dataset.ex === "drop"){ const i = +b.dataset.i, k = "x" + i; if(U.arm !== k){ U.arm = k; redraw(); setTimeout(() => { if(U.arm === k){ U.arm = ""; redraw(); } }, 4000); return; } U.arm = "";
      const s = await ensure(o.s), x = (s.extras || [])[i]; if(!x) return redraw(); s.extras.splice(i, 1);
      try{ await saveSeq(s); if(x.file && s.resKey) fetch(`../share.php?a=delres&k=${s.resKey}&f=${x.id}`, {method: "POST", credentials: "same-origin"}).catch(() => {}); toast("Removed from the unit."); }catch{ toast("Couldn't remove it. Check your connection.", true); } redraw(); } }); }
