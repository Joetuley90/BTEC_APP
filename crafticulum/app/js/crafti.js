/* Crafti: the assistant you can chat to about teaching. It knows your department's subjects, never sees learners' names,
   and keeps the conversation on this device. */
import {S, $, esc, icon, ai, classes, toast, loadEp, epLine, craftiSvg, today, monday} from "./core.js?v=330";
import {slotsOf} from "./week.js?v=330";
import {subjects} from "./subjects.js?v=330";
import {md, clean} from "./tools.js?v=330";
import * as P from "./prompts.js?v=330";

const KEY = "cc_next_crafti", ALL = "cc_next_crafti_all";
let chat = (() => { try{ return JSON.parse(localStorage.getItem(KEY) || "[]") || []; }catch{ return []; } })(), busy = false, tab = "plan";
const keep = () => { try{ localStorage.setItem(KEY, JSON.stringify(chat.slice(-40))); }catch{} };
/* 3.26: earlier chats are kept on this device too (the last 12), so New chat doesn't throw one away */
const past = () => { try{ const a = JSON.parse(localStorage.getItem(ALL) || "[]"); return Array.isArray(a) ? a : []; }catch{ return []; } };
const pastSave = a => { try{ localStorage.setItem(ALL, JSON.stringify(a.slice(0, 12))); }catch{} };
function archive(){ if(!chat.some(m => m.r === "ai")) return; const first = (chat.find(m => m.r === "me") || {}).t || "Chat"; pastSave([{id: "c" + Date.now().toString(36), t: first.replace(/\s+/g, " ").slice(0, 70), at: Date.now(), chat: chat.slice(-40)}, ...past()]); }
/* learners' names, emails and phone numbers are taken out of anything typed before it's sent */
function scrub(t){ let s = String(t || ""); const names = new Set(); classes().forEach(c => c.learners.forEach(l => String(l.name || "").split(/\s+/).filter(w => w.length > 2).forEach(w => names.add(w))));
  names.forEach(n => { s = s.replace(new RegExp("\\b" + n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b", "g"), "[a learner]"); });
  return s.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]").replace(/(?:\+44\s?7\d{3}|\b07\d{3})\s?\d{3}\s?\d{3}\b/g, "[phone]"); }
/* ideas to start from, grouped by the job, and written around what this teacher has coming up */
function ideas(){ const subs = subjects(), L = subs[0], sub = L ? L.s : "my subject", unit = L && L.u[0] ? L.u[0].t.replace(/^Unit \d+:\s*/, "") : "this unit"; let next = "";
  try{ const t = today(), x = slotsOf(monday(t)).filter(z => z.d >= t).sort((a, b) => a.d.localeCompare(b.d) || a.s.start.localeCompare(b.s.start))[0]; if(x) next = x.L ? x.L.title : ""; }catch{}
  return {plan: ["Plan", [`Give me three starter ideas for ${unit}`, `What order would you teach ${unit} in?`, next ? `How could I make "${next}" more practical?` : `Suggest a practical lesson for ${sub}`, "What should I check before moving a group on?"]],
    teach: ["Teach", ["How do I stretch a group that finishes early?", "Five quick ways to check understanding without a quiz", "How do I get a quiet group talking?", `Explain ${unit} to a 16 year old in three sentences`]],
    mark: ["Mark", ["Explain the difference between Merit and Distinction wording", "Write feedback for work that describes but doesn't analyse", "What does good evidence for an evaluation look like?", "How do I word feedback without giving the answer?"]],
    write: ["Write", ["Write a short email to parents about a hand-in date", "Write a positive note home about effort", "Draft a reminder for a group about a deadline", "Write a short brief for a cover lesson"]]}; }
const FOLLOW = [["Shorter", "Say that again, but much shorter."], ["Simpler", "Say that again in simpler words, for someone new to it."], ["More detail", "Go into more detail on that."], ["As a table", "Set that out as a small table."], ["An example", "Give me a worked example of that."]];
const lastMe = () => ([...chat].reverse().find(m => m.r === "me") || {}).t || "";
/* what the chat is about: the last thing asked that wasn't one of the follow-up chips */
const topic = () => ([...chat].reverse().find(m => m.r === "me" && !FOLLOW.some(f => f[1] === m.t)) || {}).t || lastMe();
export function render(){ loadEp(); const subj = subjects().map(L => L.s + " " + L.l).filter((v, i, a) => a.indexOf(v) === i).slice(0, 6), I = ideas(), old = past(), lastAi = chat.map(m => m.r).lastIndexOf("ai");
  const msg = (m, i) => m.r === "me" ? `<div class="msg me">${esc(m.t).replace(/\n/g, "<br>")}</div>` : `<div class="crow">${craftiSvg(36)}<div class="cr-a"><div class="msg ai">${clean(md(m.t))}</div>
      <div class="cr-acts"><button type="button" class="btn sm ghost" data-ccopy="${i}">Copy</button>${i === lastAi && !busy ? `<button type="button" class="btn sm ghost" data-cagain>Try again</button><a class="btn sm ghost" href="#build?mode=describe&aim=${encodeURIComponent(scrub(topic()).slice(0, 300))}">Build it as a lesson</a>` : ""}</div>
      ${i === lastAi && !busy ? `<div class="cr-fol" role="group" aria-label="Follow up">${FOLLOW.map(([n, t]) => `<button type="button" class="cr-f" data-idea="${esc(t)}">${n}</button>`).join("")}</div>` : ""}</div></div>`;
  return `<div class="chatwrap"><div class="ph cr-head" style="margin:4px 0 12px"><div style="display:flex;align-items:center;gap:14px">${craftiSvg(72, true)}<div><h1>Crafti</h1><div class="props"><span class="prop"><i style="background:#D4461E"></i>Your teaching assistant</span><span class="prop">Learners' names are never sent</span></div></div></div>
    <div class="cr-top">${old.length ? `<details class="ddm"><summary class="btn">Earlier chats ▾</summary><div class="ddm-p cr-old" data-raw>${old.map(c => `<div class="cr-o"><button type="button" data-copen="${esc(c.id)}"><b>${esc(c.t)}</b><small>${new Date(c.at).toLocaleDateString("en-GB", {day: "numeric", month: "short"})} · ${c.chat.length} messages</small></button><button type="button" class="btn sm ghost" data-cdel="${esc(c.id)}" aria-label="Delete this chat">${icon("x", 13)}</button></div>`).join("")}</div></details>` : ""}${chat.length ? `<button class="btn" id="cNew">${icon("plus", 14)} New chat</button>` : ""}</div></div>
  <div class="chat" id="chat">${chat.length ? chat.map(msg).join("") : `<div class="hello"><b>Hello${S.me && S.me.name ? ", " + esc(S.me.name.split(" ")[0]) : ""}.</b><p>Ask me anything about planning, teaching, marking or ${esc(subj[0] || "your subjects")}. Pick a job for some ideas:</p>
      <div class="cr-tabs" role="tablist">${Object.entries(I).map(([k, v]) => `<button type="button" role="tab" data-ctab="${k}" aria-selected="${tab === k}" class="${tab === k ? "on" : ""}">${v[0]}</button>`).join("")}</div>
      <div class="ideas" data-raw>${I[tab][1].map(x => `<button class="cr-idea" data-idea="${esc(x)}">${esc(x)}</button>`).join("")}</div>${P.all().length ? `<p class="small muted" style="margin:16px 0 6px">Saved prompts</p><div class="ideas">${P.all().slice(0, 8).map(x => `<button class="btn sm" data-fill="${esc(x.t)}">${esc(x.t.length > 64 ? x.t.slice(0, 62) + "…" : x.t)}${x.shared ? " · shared" : ""}</button>`).join("")}</div>` : ""}</div>`}${busy ? `<div class="crow">${craftiSvg(36)}<div class="msg ai cr-think" role="status" aria-label="Crafti is thinking"><i></i><i></i><i></i></div></div>` : ""}</div>
  <form id="cForm" class="cform"><label class="vh" for="cIn">Message Crafti</label><textarea id="cIn" class="in" rows="1" placeholder="Ask Crafti anything…" aria-describedby="cHint" ${busy ? "disabled" : ""}></textarea><button class="btn pri" ${busy ? "disabled" : ""}>Send</button></form><div class="cbar"><button type="button" class="btn sm" id="cSaved">${icon("folder", 14)} Saved prompts</button><button type="button" class="btn sm ghost" id="cKeep">Save as a prompt</button><span class="small muted cr-hint" id="cHint">Enter sends · Shift and Enter for a new line</span></div></div>`; }
async function ask(text){ busy = true; keep(); paint();
  const subj = subjects().map(L => `${L.s} ${L.l}: ${L.u.map(u => u.t).slice(0, 12).join("; ")}`).slice(0, 8).join("\n");
  const prompt = `You are Crafti, a friendly, practical assistant for a teacher in a UK school or college${S.me && S.me.deptName ? " (" + S.me.deptName + ")" : ""}. Answer in British English, plainly and briefly, with no em dashes. Use short paragraphs, bullets or a small table where it helps. Never invent facts about a real person, an institution or what an awarding body requires; say when something should be checked against the specification. Never ask for or repeat learners' names.
${epLine()}\nThe department teaches:\n${subj || "(not set)"}\n\nThe conversation so far:\n${chat.slice(-12, -1).map(m => (m.r === "me" ? "Teacher: " : "Crafti: ") + scrub(m.t)).join("\n")}\n\nTeacher: ${scrub(text)}\nCrafti:`;
  try{ const a = (await ai(prompt, {tool: "assistant", mins: 3})).trim(); chat.push({r: "ai", t: a || "Sorry, I didn't get an answer then. Try again."}); }catch(e){ chat.push({r: "ai", t: e.message || "That didn't work. Try again."}); }
  busy = false; keep(); paint(); }
function send(text){ text = String(text || "").trim(); if(!text || busy) return; chat.push({r: "me", t: text}); return ask(text); }
const grow = i => { if(!i) return; i.style.height = "auto"; i.style.height = Math.min(180, Math.max(44, i.scrollHeight)) + "px"; };
function paint(){ if(!location.hash.startsWith("#crafti")) return; $("#main").innerHTML = render(); const c = $("#chat"); if(c) c.scrollTop = c.scrollHeight; window.scrollTo(0, document.body.scrollHeight); const i = $("#cIn"); if(i && !busy) i.focus(); }
export function after(){ const main = $("#main"); setTimeout(() => { const c = $("#chat"); if(c) c.scrollTop = c.scrollHeight; }, 0);
  main.onsubmit = e => { if(e.target.id !== "cForm") return; e.preventDefault(); send($("#cIn").value); };
  main.oninput = e => { if(e.target.id === "cIn") grow(e.target); };
  main.onkeydown = e => { if(e.target.id === "cIn" && e.key === "Enter" && !e.shiftKey){ e.preventDefault(); send(e.target.value); } };
  main.onclick = e => { const b = e.target.closest("button"); if(!b) return; const d = b.dataset; if(d.idea) return send(d.idea); const fill = t => { const i = $("#cIn"); if(i){ i.value = t; grow(i); i.focus(); } }; if(d.fill) return fill(d.fill);
    if(d.ctab){ tab = d.ctab; return paint(); }
    if(d.ccopy != null){ const m = chat[+d.ccopy]; if(!m) return; (navigator.clipboard ? navigator.clipboard.writeText(m.t) : Promise.reject()).then(() => { b.textContent = "Copied"; setTimeout(() => { b.textContent = "Copy"; }, 1500); }, () => toast("Copying is blocked here. Select the text and copy it.", true)); return; }
    if(d.cagain != null){ if(busy) return; const i = chat.map(m => m.r).lastIndexOf("ai"); if(i < 0) return; chat.splice(i, 1); const t = lastMe(); if(!t){ keep(); return paint(); } return ask(t); }
    if(d.copen){ if(busy) return; const all = past(), c = all.find(x => x.id === d.copen); if(!c) return; archive(); pastSave(past().filter(x => x.id !== c.id)); chat = c.chat.slice(); keep(); return paint(); }
    if(d.cdel){ pastSave(past().filter(x => x.id !== d.cdel)); return paint(); }
    if(b.id === "cSaved") return P.open({current: ($("#cIn") || {}).value || "", use: fill}); if(b.id === "cKeep"){ const t = (($("#cIn") || {}).value || "").trim() || lastMe(); P.save(t); return; } if(b.id === "cNew"){ if(busy) return; archive(); chat = []; keep(); paint(); } };
}
