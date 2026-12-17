/* Second Marker: find one assignment's work in every learner's Drive folder (3.01).
   The Student work folder holds a folder for each learner, and inside each a folder for each assignment
   ("U1 A1 - Games & Genres", "Unit 1 Assignment 2 - Teams and Tournaments"). This looks through them, matches the
   folders to the unit and assignment being marked, and hands the files to Second Marker as a class set.
   It only reads: nothing in Drive is changed. Names stay on this device and are hidden before anything goes to Crafticulum AI. */
import {esc, icon, toast, drive} from "./core.js?v=321";
import {sheet, closeSheet} from "./ui.js?v=321";

const num = (s, rx) => { const m = String(s || "").replace(/_/g, " ").match(rx); return m ? String(+m[1]) : ""; };
export const unitNo = s => num(s, /\b(?:unit|u)[\s._-]*0*(\d{1,3})\b/i);
export const asgNo = s => num(s, /\b(?:assignment|assign|asg|as|a)[\s._-]*0*(\d{1,2})\b/i);
const STOP = new Set(["unit", "assignment", "assign", "the", "and", "for", "with", "resub", "resubmission", "resit", "retake", "final", "draft", "copy"]);
const words = s => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").split(" ").filter(w => w.length > 2 && !STOP.has(w) && !/^\d+$/.test(w));
export const isResub = s => /re[\s-]?sub|resit|re[\s-]?take/i.test(String(s || ""));
/* "stu.Alex Example2" is Alex Example */
export const learnerOf = s => String(s || "").replace(/^stu(?:dent)?[\s._-]+/i, "").replace(/[_]+/g, " ").replace(/\s*\d+\s*$/, "").replace(/\s+/g, " ").trim().replace(/(^|[\s'-])([a-z])/g, (m, a, b) => a + b.toUpperCase());
const idOf = s => (String(s || "").match(/\b\d{6,10}\b/) || [""])[0];

/* how well a folder's name fits what is being marked: below zero is a different unit or assignment */
export function score(name, want){ const fu = unitNo(name), fa = asgNo(name);
  if(want.u && fu && fu !== want.u) return -1; if(want.a && fa && fa !== want.a) return -1;
  const mine = new Set(words(name)), hit = [...new Set(words(want.title))].filter(w => mine.has(w)).length;
  let sc = Math.min(hit, 3); if(want.u && fu === want.u) sc += 4; if(want.a && fa === want.a) sc += 4;
  if(want.u && !fu && hit < 2) return -1; if(want.a && !fa && !hit) return -1; if(!want.u && !want.a && hit < 2) return -1;
  if(isResub(name) !== !!want.resub) sc -= 3; return Math.max(0, sc); }
const workFile = f => !f.folder && (/\.(docx|pdf)$/i.test(f.name) || /wordprocessingml|pdf|google-apps\.document/.test(f.type || "")) && !/\bmarked\b|assessment record|feedback/i.test(f.name);

/* 3.09: the marked copy or assessment record from first time. Looked for in the assignment's folders, the record first, then the newest. */
const origFile = f => !f.folder && (/\.(docx|pdf)$/i.test(f.name) || /wordprocessingml|pdf|google-apps\.document/.test(f.type || "")) && /\bmarked\b|assessment record|feedback/i.test(f.name);
const origRank = f => /assessment record/i.test(f.name) ? 0 : /\bmarked\b/i.test(f.name) ? 1 : 2;
async function listAll(id){ let out = [], page = "", n = 0; do{ const j = await drive("list", {...(id ? {id} : {}), ...(page ? {page} : {})}); out = out.concat(j.files || []); page = j.next || ""; }while(page && ++n < 10); return out; }
async function pool(items, size, fn){ let i = 0; await Promise.all(Array.from({length: Math.min(size, items.length)}, async () => { while(i < items.length){ const k = i++; await fn(items[k], k); } })); }

/* open the finder. o: {unitTitle, asg: {a, t} or null, resub, add(items)} */
export function open(o){ const want = {u: unitNo(o.unitTitle), a: o.asg ? asgNo(o.asg.a) : "", title: o.asg ? o.asg.t + " " + o.asg.a : o.unitTitle, resub: !!o.resub};
  const what = [o.unitTitle, o.asg ? o.asg.a + ": " + o.asg.t : "every assignment in the unit", o.resub ? "resubmissions" : ""].filter(Boolean).join(" · ");
  let rows = [], done = 0, total = 0, stop = false, fail = "";
  const sh = sheet({title: "Find this work in Drive", sub: what, wide: true, body: `<p class="small muted"><span class="spin"></span> Opening the Student work folder…</p>`, onClose: () => { stop = true; }});
  const paint = () => { if(stop) return; if(fail) return sh.set(`<p style="color:var(--red)">${esc(fail)}</p><div class="si-acts"><button class="btn" data-sheet-x>Close</button></div>`);
    if(done < total) return sh.set(`<p class="small muted"><span class="spin"></span> Looking in ${done} of ${total} learners' folders…</p><div class="md-bar"><i style="width:${total ? Math.round(done / total * 100) : 0}%"></i></div>`);
    const got = rows.filter(r => r.file), none = rows.filter(r => !r.file), on = got.filter(r => r.on).length;
    sh.set(`${got.length ? `<p class="small muted" style="margin:0 0 8px">Found work for ${got.length} of ${rows.length} learners. Untick any you don't want, then add them. Nothing in Drive is changed.</p>
      <div class="md-list">${got.map(r => `<label class="md-row"><input type="checkbox" data-md="${rows.indexOf(r)}" ${r.on ? "checked" : ""}><span><b>${esc(r.learner)}</b><small>${esc(r.folder)} · ${esc(r.file.name)}</small>${r.note ? `<small class="md-note">${esc(r.note)}</small>` : ""}</span></label>`).join("")}</div>`
      : `<div class="empty"><b>No matching work found</b>No learner's folder has a folder for ${esc(what)}. Folder names need the unit and assignment number, like "U${esc(want.u || "1")} A${esc(want.a || "1")}" or "Unit ${esc(want.u || "1")} Assignment ${esc(want.a || "1")}".</div>`}
      ${none.length ? `<details class="md-none"><summary>${none.length} learner${none.length === 1 ? "" : "s"} with nothing to mark</summary><ul>${none.map(r => `<li><b>${esc(r.learner)}</b> <span class="muted">${esc(r.why)}</span></li>`).join("")}</ul></details>` : ""}
      <div class="si-acts" style="margin-top:14px">${got.length ? `<button class="btn pri" data-mdadd ${on ? "" : "disabled"}>${icon("plus", 15)} Add ${on} to the class set</button><button class="btn sm ghost" data-mdall>${on === got.length ? "Untick all" : "Tick all"}</button>` : ""}<button class="btn" data-sheet-x>${got.length ? "Cancel" : "Close"}</button></div>`); };
  sh.addEventListener("change", e => { const i = e.target.dataset.md; if(i == null) return; rows[+i].on = e.target.checked; paint(); });
  sh.addEventListener("click", e => { const b = e.target.closest("button"); if(!b) return;
    if(b.dataset.mdall != null){ const got = rows.filter(r => r.file), all = got.every(r => r.on); got.forEach(r => { r.on = !all; }); return paint(); }
    if(b.dataset.mdadd != null){ const items = rows.filter(r => r.file && r.on).map(r => ({id: r.file.id, name: r.file.name, type: r.file.type || "", learner: r.learner, sid: r.sid, parent: r.folder, up: r.id, at: r.file.at || "", orig: r.orig || []})); stop = true; closeSheet(); o.add(items); } });
  (async () => { try{ const root = (await listAll("")).filter(f => f.folder && !/^crafticulum marked work$/i.test(f.name)); total = root.length;
      if(!total){ fail = "The Student work folder has no learners' folders in it. Choose the folder that holds a folder for each learner, in Connections."; return paint(); } paint();
      rows = root.map(f => ({learner: learnerOf(f.name) || f.name, sid: idOf(f.name), id: f.id, folder: "", file: null, on: false, why: "", note: "", orig: []}));
      await pool(rows, 4, async r => { if(stop) return; try{ const subs = (await listAll(r.id)).filter(f => f.folder), c = subs.map(f => ({f, s: score(f.name, want)})).filter(x => x.s >= 0).sort((a, b) => b.s - a.s);
          if(!c.length){ r.why = subs.length ? "No folder for this assignment" : "No folders yet"; }
          else { const best = c[0], files = (await listAll(best.f.id)).filter(workFile).sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));
            const all = await listAll(best.f.id).catch(() => []); r.folder = best.f.name; if(!files.length) r.why = "Nothing in " + best.f.name; else { r.file = files[0];
              if(want.resub){ let og = all.filter(origFile); for(const x of c.filter(z => z.f.id !== best.f.id && !isResub(z.f.name)).slice(0, 2)) og = og.concat((await listAll(x.f.id).catch(() => [])).filter(origFile));
                r.orig = og.sort((a, b) => origRank(a) - origRank(b) || String(b.at || "").localeCompare(String(a.at || ""))).slice(0, 2).map(f => ({id: f.id, name: f.name, type: f.type || ""})); } const odd = isResub(best.f.name) !== want.resub; r.on = !odd;
              r.note = [odd ? (want.resub ? "Not a resubmission folder" : "Only a resubmission folder was found") : "", files.length > 1 ? `Newest of ${files.length} files` : "", want.resub ? (r.orig && r.orig.length ? "Original marked work found: " + r.orig.map(f => f.name).join(", ") : "No original marked work found") : "", c.length > 1 && c[1].s === best.s ? `${c.filter(x => x.s === best.s).length} folders fit, this is the first` : ""].filter(Boolean).join(". "); } } }
        catch(e){ r.why = "Drive didn't answer for this folder"; } done++; paint(); });
      rows.sort((a, b) => a.learner.localeCompare(b.learner)); done = total; paint(); }
    catch(e){ fail = e.message || "Drive didn't answer. Try again."; paint(); } })(); }

/* 3.06: pick one file from Drive, kept simple. If the learner's folder is known it first offers the files that look like what is wanted
   (for the original: the marked copy and the assessment record), then a plain folder list with a search box.
   o: {title, sub, hint, start (folder id to open), learner (the learner's folder id), want ({u, a, title} to rank by), likely (RegExp), onPick(file)} */
const docFile = f => !f.folder && (/\.(docx|pdf)$/i.test(f.name) || /wordprocessingml|pdf|google-apps\.document/.test(f.type || ""));
const when = at => { const t = Date.parse(at || ""); return t ? new Date(t).toLocaleDateString("en-GB", {day: "numeric", month: "short", year: "numeric"}) : ""; };
export function pick(o){ let cur = o.start || o.learner || "", dir = null, home = null, q = "", sug = null, busy = false, stop = false, timer = 0, seq = 0;
  const sh = sheet({title: o.title, sub: o.sub || "", wide: true, body: "", onClose: () => { stop = true; clearTimeout(timer); }});
  const fileRow = (f, where) => `<button class="file md-file" data-pk="${esc(f.id)}"><span class="fi" style="background:${/pdf/i.test(f.type || "") || /\.pdf$/i.test(f.name) ? "#C8102E" : "#2F6FDB"}">${/pdf/i.test(f.type || "") || /\.pdf$/i.test(f.name) ? "PDF" : "W"}</span><span>${esc(f.name)}<small>${esc([where, when(f.at)].filter(Boolean).join(" · "))}</small></span></button>`;
  const listHtml = () => !dir ? `<p class="small muted"><span class="spin"></span> Opening…</p>` : dir.failed ? `<p class="small" style="color:var(--red)">Drive didn't answer. <button class="btn sm" data-pkretry>Try again</button></p>`
    : (dir.files.filter(f => f.folder || docFile(f)).map(f => f.folder ? `<button class="file" data-pkdir="${esc(f.id)}"><span class="fi" style="background:#2F6FDB">${icon("folder", 13, "#fff")}</span><span>${esc(f.name)}</span></button>` : fileRow(f, f.where || "")).join("") || `<p class="small muted">${q ? "Nothing with that in its name, here or in any folder inside." : "No Word or PDF files in this folder."}</p>`);
  const paint = () => { if(stop) return; const keep = document.activeElement && document.activeElement.id === "pkQ";
    sh.set(`${busy ? `<p class="small muted"><span class="spin"></span> Fetching the file…</p>` : ""}
      ${sug && sug.length ? `<div class="md-h">Likely the one you want</div><div class="files md-pick">${sug.map(s => fileRow(s.f, s.where)).join("")}</div>` : sug === null && o.learner ? `<p class="small muted"><span class="spin"></span> Looking in the learner's folder…</p>` : ""}
      <div class="md-h">${sug && sug.length ? "Or find another" : esc(o.hint || "Choose a file")}</div>
      <div class="md-find"><input class="in" id="pkQ" type="search" placeholder="Search here and in every folder inside" value="${esc(q)}" autocomplete="off" aria-label="Search this folder and every folder inside it">${dir && !dir.root ? `<button class="btn sm" data-pkdir="${esc(dir.up || "")}">Up</button>` : ""}</div>
      <div class="crumbs" style="margin:8px 2px 6px">${esc(dir ? dir.name || "Student work" : "")}</div><div class="files md-pick" id="pkList">${listHtml()}</div>
      <div class="si-acts" style="margin-top:14px"><button class="btn" data-sheet-x>Cancel</button></div>`);
    if(keep){ const i = sh.querySelector("#pkQ"); if(i){ i.focus(); i.setSelectionRange(q.length, q.length); } } };
  const load = async () => { const n = ++seq; dir = null; paint(); try{ let j; if(q.length > 1){ const f = await drive("search", {...(cur ? {id: cur} : {}), q}); j = {...(home || {id: cur, name: "", root: !cur, up: ""}), files: f.files || [], found: true}; } else { j = await drive("list", cur ? {id: cur} : {}); home = j; } if(n !== seq) return; dir = j; }catch{ if(n !== seq) return; dir = {failed: true, files: [], name: ""}; } const l = sh.querySelector("#pkList"); if(l && document.activeElement && document.activeElement.id === "pkQ"){ l.innerHTML = listHtml(); const c = sh.querySelector(".crumbs"); if(c) c.textContent = dir.name || "Student work"; } else paint(); };
  const all = () => [...(sug || []).map(s => s.f), ...((dir && dir.files) || [])];
  sh.addEventListener("input", e => { if(e.target.id !== "pkQ") return; q = e.target.value.trim(); clearTimeout(timer); timer = setTimeout(load, 300); });
  sh.addEventListener("click", async e => { const b = e.target.closest("button"); if(!b || busy) return;
    if(b.dataset.pkretry != null) return load(); if(b.dataset.pkdir != null){ cur = b.dataset.pkdir; q = ""; return load(); }
    if(b.dataset.pk){ const f = all().find(x => x.id === b.dataset.pk); if(!f) return; busy = true; paint(); try{ const gdoc = /google-apps\.document/.test(f.type || ""), r = await fetch("../drive.php?a=file&id=" + encodeURIComponent(f.id) + (gdoc ? "&as=docx" : ""), {credentials: "same-origin"}); if(!r.ok) throw new Error((await r.text()) || "Google couldn't send that file.");
        const buf = await r.arrayBuffer(); stop = true; closeSheet(); o.onPick({name: gdoc && !/\.docx$/i.test(f.name) ? f.name + ".docx" : f.name, buf, type: f.type || ""}); }
      catch(er){ busy = false; toast(er.message || "That file didn't open.", true); paint(); } } });
  load();
  if(o.learner) (async () => { try{ const top = await listAll(o.learner), found = top.filter(docFile).map(f => ({f, where: "", s: 0}));
      await pool(top.filter(f => f.folder).slice(0, 15), 4, async sub => { if(stop) return; const sc = o.want ? score(sub.name, {...o.want, resub: isResub(sub.name)}) : 0; (await listAll(sub.id).catch(() => [])).filter(docFile).forEach(f => found.push({f, where: sub.name, s: sc})); });
      sug = found.filter(x => !o.likely || o.likely.test(x.f.name)).filter(x => x.s >= 0).sort((a, b) => b.s - a.s || String(b.f.at || "").localeCompare(String(a.f.at || ""))).slice(0, 6); }catch{ sug = []; } paint(); })();
  else sug = []; }
