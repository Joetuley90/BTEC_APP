/* Crafti: the assistant you can chat to about teaching. It knows your department's subjects, never sees learners' names,
   and keeps the conversation on this device. */
import {S, $, esc, icon, ai, classes, toast, loadEp, epLine, craftiSvg} from "./core.js?v=249";
import {subjects} from "./subjects.js?v=249";
import {md, clean} from "./tools.js?v=249";
import * as P from "./prompts.js?v=249";

const KEY = "cc_next_crafti";
let chat = (() => { try{ return JSON.parse(localStorage.getItem(KEY) || "[]") || []; }catch{ return []; } })(), busy = false;
const keep = () => { try{ localStorage.setItem(KEY, JSON.stringify(chat.slice(-40))); }catch{} };
/* learners' names, emails and phone numbers are taken out of anything typed before it's sent */
function scrub(t){ let s = String(t || ""); const names = new Set(); classes().forEach(c => c.learners.forEach(l => String(l.name || "").split(/\s+/).filter(w => w.length > 2).forEach(w => names.add(w))));
  names.forEach(n => { s = s.replace(new RegExp("\\b" + n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b", "g"), "[a learner]"); });
  return s.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]").replace(/(?:\+44\s?7\d{3}|\b07\d{3})\s?\d{3}\s?\d{3}\b/g, "[phone]"); }
const IDEAS = ["Give me three starter ideas for tournament formats", "How do I stretch a group that finishes early?", "Explain the difference between Merit and Distinction wording", "Write a short email to parents about a hand-in date"];
export function render(){ loadEp(); const subj = subjects().map(L => L.s + " " + L.l).filter((v, i, a) => a.indexOf(v) === i).slice(0, 6);
  return `<div class="chatwrap"><div class="ph cr-head" style="margin:4px 0 12px"><div style="display:flex;align-items:center;gap:14px">${craftiSvg(72, true)}<div><h1>Crafti</h1><div class="props"><span class="prop"><i style="background:#D4461E"></i>Your teaching assistant</span><span class="prop">Learners' names are never sent</span></div></div></div>${chat.length ? `<button class="btn" id="cNew">New chat</button>` : ""}</div>
  <div class="chat" id="chat">${chat.length ? chat.map(m => `${m.r === "me" ? `<div class="msg me">${esc(m.t).replace(/\n/g, "<br>")}</div>` : `<div class="crow">${craftiSvg(36)}<div class="msg ai">${clean(md(m.t))}</div></div>`}`).join("") : `<div class="hello"><b>Hello${S.me && S.me.name ? ", " + esc(S.me.name.split(" ")[0]) : ""}.</b><p>Ask me anything about planning, teaching, marking or ${esc(subj[0] || "your subjects")}. A few ideas:</p><div class="ideas">${IDEAS.map(x => `<button class="btn sm" data-idea="${esc(x)}">${esc(x)}</button>`).join("")}</div>${P.all().length ? `<p class="small muted" style="margin:16px 0 6px">Saved prompts</p><div class="ideas">${P.all().slice(0, 8).map(x => `<button class="btn sm" data-fill="${esc(x.t)}">${esc(x.t.length > 64 ? x.t.slice(0, 62) + "…" : x.t)}${x.shared ? " · shared" : ""}</button>`).join("")}</div>` : ""}</div>`}${busy ? `<div class="crow">${craftiSvg(36)}<div class="msg ai"><span class="spin"></span> Thinking…</div></div>` : ""}</div>
  <form id="cForm" class="cform"><label class="vh" for="cIn">Message Crafti</label><textarea id="cIn" class="in" rows="2" placeholder="Ask Crafti…" ${busy ? "disabled" : ""}></textarea><button class="btn pri" ${busy ? "disabled" : ""}>Send</button></form><div class="cbar"><button type="button" class="btn sm" id="cSaved">${icon("folder", 14)} Saved prompts</button><button type="button" class="btn sm ghost" id="cKeep">Save as a prompt</button></div></div>`; }
async function send(text){ text = text.trim(); if(!text || busy) return; chat.push({r: "me", t: text}); busy = true; keep(); paint();
  const subj = subjects().map(L => `${L.s} ${L.l}: ${L.u.map(u => u.t).slice(0, 12).join("; ")}`).slice(0, 8).join("\n");
  const prompt = `You are Crafti, a friendly, practical assistant for a teacher in a UK school or college${S.me && S.me.deptName ? " (" + S.me.deptName + ")" : ""}. Answer in British English, plainly and briefly, with no em dashes. Use short paragraphs, bullets or a small table where it helps. Never invent facts about a real person, an institution or what an awarding body requires; say when something should be checked against the specification. Never ask for or repeat learners' names.
${epLine()}\nThe department teaches:\n${subj || "(not set)"}\n\nThe conversation so far:\n${chat.slice(-12, -1).map(m => (m.r === "me" ? "Teacher: " : "Crafti: ") + scrub(m.t)).join("\n")}\n\nTeacher: ${scrub(text)}\nCrafti:`;
  try{ const a = (await ai(prompt, {tool: "assistant", mins: 3})).trim(); chat.push({r: "ai", t: a || "Sorry, I didn't get an answer then. Try again."}); }catch(e){ chat.push({r: "ai", t: e.message || "That didn't work. Try again."}); }
  busy = false; keep(); paint(); }
function paint(){ if(!location.hash.startsWith("#crafti")) return; $("#main").innerHTML = render(); const c = $("#chat"); if(c) c.scrollTop = c.scrollHeight; window.scrollTo(0, document.body.scrollHeight); const i = $("#cIn"); if(i && !busy) i.focus(); }
export function after(){ const main = $("#main"); setTimeout(() => { const c = $("#chat"); if(c) c.scrollTop = c.scrollHeight; }, 0);
  main.onsubmit = e => { if(e.target.id !== "cForm") return; e.preventDefault(); send($("#cIn").value); };
  main.onkeydown = e => { if(e.target.id === "cIn" && e.key === "Enter" && !e.shiftKey){ e.preventDefault(); send(e.target.value); } };
  main.onclick = e => { const b = e.target.closest("button"); if(!b) return; if(b.dataset.idea) return send(b.dataset.idea); const fill = t => { const i = $("#cIn"); if(i){ i.value = t; i.focus(); } }; if(b.dataset.fill) return fill(b.dataset.fill); if(b.id === "cSaved") return P.open({current: ($("#cIn") || {}).value || "", use: fill}); if(b.id === "cKeep"){ const t = (($("#cIn") || {}).value || "").trim() || ([...chat].reverse().find(m => m.r === "me") || {}).t || ""; P.save(t); return; } if(b.id === "cNew"){ chat = []; keep(); paint(); } };
}
