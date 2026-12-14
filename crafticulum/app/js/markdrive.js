/* Second Marker: find one assignment's work in every learner's Drive folder (3.01).
   The Student work folder holds a folder for each learner, and inside each a folder for each assignment
   ("U1 A1 - Games & Genres", "Unit 1 Assignment 2 - Teams and Tournaments"). This looks through them, matches the
   folders to the unit and assignment being marked, and hands the files to Second Marker as a class set.
   It only reads: nothing in Drive is changed. Names stay on this device and are hidden before anything goes to Crafticulum AI. */
import {esc, icon, toast, drive} from "./core.js?v=302";
import {sheet, closeSheet} from "./ui.js?v=302";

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
    if(b.dataset.mdadd != null){ const items = rows.filter(r => r.file && r.on).map(r => ({id: r.file.id, name: r.file.name, type: r.file.type || "", learner: r.learner, sid: r.sid, parent: r.folder, at: r.file.at || ""})); stop = true; closeSheet(); o.add(items); } });
  (async () => { try{ const root = (await listAll("")).filter(f => f.folder && !/^crafticulum marked work$/i.test(f.name)); total = root.length;
      if(!total){ fail = "The Student work folder has no learners' folders in it. Choose the folder that holds a folder for each learner, in Connections."; return paint(); } paint();
      rows = root.map(f => ({learner: learnerOf(f.name) || f.name, sid: idOf(f.name), id: f.id, folder: "", file: null, on: false, why: "", note: ""}));
      await pool(rows, 4, async r => { if(stop) return; try{ const subs = (await listAll(r.id)).filter(f => f.folder), c = subs.map(f => ({f, s: score(f.name, want)})).filter(x => x.s >= 0).sort((a, b) => b.s - a.s);
          if(!c.length){ r.why = subs.length ? "No folder for this assignment" : "No folders yet"; }
          else { const best = c[0], files = (await listAll(best.f.id)).filter(workFile).sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));
            r.folder = best.f.name; if(!files.length) r.why = "Nothing in " + best.f.name; else { r.file = files[0]; const odd = isResub(best.f.name) !== want.resub; r.on = !odd;
              r.note = [odd ? (want.resub ? "Not a resubmission folder" : "Only a resubmission folder was found") : "", files.length > 1 ? `Newest of ${files.length} files` : "", c.length > 1 && c[1].s === best.s ? `${c.filter(x => x.s === best.s).length} folders fit, this is the first` : ""].filter(Boolean).join(". "); } } }
        catch(e){ r.why = "Drive didn't answer for this folder"; } done++; paint(); });
      rows.sort((a, b) => a.learner.localeCompare(b.learner)); done = total; paint(); }
    catch(e){ fail = e.message || "Drive didn't answer. Try again."; paint(); } })(); }
