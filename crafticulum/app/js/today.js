/* Today: what's on, which registers need taking, and anything that needs you. */
import {S, esc, icon, live, on, today, addDays, nice, groupOf, staffName, mine, stateOf, STATE, classFor, classes, stats, colourOf, isLead, meEmail, mins, nowMins, dow, DAYS, craftiSvg} from "./core.js?v=235";
export const autoRefresh = true;

const hello = () => { const h = new Date().getHours(); return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"; };

export function needs(){ const T = live(), out = []; if(!T) return out; const t = today();
  for(let i = 7; i >= 0; i--){ const d = addDays(t, -i); if(dow(d) > 4) continue; on(T, d).filter(mine).forEach(s => { if(stateOf(T, s, d) === "miss") out.push({kind: "miss", s, d, text: `Register missed: ${groupOf(T, s)}`, sub: `${nice(d)}, ${s.start}`}); }); }
  if(isLead()) for(let i = 0; i < 7; i++){ const d = addDays(t, i); if(dow(d) > 4) continue; on(T, d).filter(s => s.away && !s.cov).forEach(s => out.push({kind: "cover", s, d, text: `Needs cover: ${groupOf(T, s)}`, sub: `${nice(d)}, ${s.start}, ${staffName(T, s.staff)} is away`})); }
  if(isLead()) Object.keys(S.docs).filter(p => /^lessons\/[^/]+$/.test(p) && S.docs[p].pending).forEach(p => out.push({kind: "sign", id: p.slice(8), text: `Waiting for sign-off: ${S.docs[p].title || "a lesson"}`, sub: "A teacher changed a department lesson"}));
  classes().forEach(c => stats(c).filter(x => x.run >= 3).forEach(x => out.push({kind: "flag", c, l: x.l, text: `${x.l.name} absent ${x.run} in a row`, sub: c.name})));
  return out; }

const QUOTES = [
  ["Education is not the filling of a pail, but the lighting of a fire.", "After Plutarch"],
  ["It always seems impossible until it's done.", "Nelson Mandela"],
  ["The expert in anything was once a beginner.", "Helen Hayes"],
  ["What we learn with pleasure we never forget.", "Alfred Mercier"],
  ["Tell me and I forget, teach me and I may remember, involve me and I learn.", "After Xunzi"],
  ["The beautiful thing about learning is that nobody can take it away from you.", "B.B. King"],
  ["Well done is better than well said.", "Benjamin Franklin"],
  ["We are what we repeatedly do.", "After Aristotle"],
  ["Start where you are. Use what you have. Do what you can.", "Arthur Ashe"],
  ["Education is the most powerful weapon which you can use to change the world.", "Nelson Mandela"],
  ["The best way to predict the future is to create it.", "Peter Drucker"],
  ["A journey of a thousand miles begins with a single step.", "Lao Tzu"],
  ["Live as if you were to die tomorrow. Learn as if you were to live forever.", "Attributed to Gandhi"],
  ["Every expert was a learner who didn't quit.", "Crafti"],
  ["One good lesson can change somebody's whole year.", "Crafti"],
  ["Progress beats perfect. Ship the lesson, then polish it.", "Crafti"],
  ["The learner who's quietest today might need you the most.", "Crafti"],
  ["Small wins stack up. Count them.", "Crafti"],
  ["You don't have to be brilliant every lesson. Just be there, and be kind.", "Crafti"],
  ["Feedback is a gift. Wrap it nicely.", "Crafti"],
  ["Plan the lesson, then leave room for the magic.", "Crafti"],
  ["Mistakes are proof someone's trying.", "Crafti"],
  ["Curiosity is the best behaviour policy.", "Crafti"],
  ["Take the register, then take a breath.", "Crafti"],
  ["Make it clear, make it fun, make it stick.", "Crafti"],
  ["Every learner is one great teacher away from flying.", "Crafti"],
  ["Rest is part of the plan too.", "Crafti"],
  ["Ask one more question than you think you need to.", "Crafti"],
  ["Celebrate effort as loudly as you celebrate results.", "Crafti"],
  ["Today's distinction starts with today's pass.", "Crafti"],
  ["Done is a great feeling. Go and get some.", "Crafti"]
];
const quoteFor = (n) => { const d = new Date(), y = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5); return QUOTES[(y + n) % QUOTES.length]; };
const VIBE = ["Sunday reset", "Fresh week, fresh start", "Tuesday, let's go", "Halfway there", "Nearly Friday", "Friday feeling", "Weekend mode"];
let qShift = 0;
export function render(){ const T = live(), t = today(), m = S.me || {}, first = String(m.name || "").split(" ")[0];
  const list = T ? on(T, t).filter(s => mine(s) || (isLead() && s.away && !s.cov)) : [], need = needs(); S.need = need.length;
  const done = list.filter(s => stateOf(T, s, t) === "done").length, flagged = classes().reduce((n, c) => n + stats(c).filter(x => x.flag).length, 0);
  const [q, who] = quoteFor(qShift), wd = new Date().getDay();
  const head = `<section class="thero">
    <span class="hb h1"></span><span class="hb h2"></span><span class="hb h3"></span><span class="hs s1">✦</span><span class="hs s2">✦</span><span class="hs s3">●</span>
    <svg class="hsq" viewBox="0 0 120 30" aria-hidden="true"><path d="M2 20 Q17 2 32 16 T62 16 T92 16 T118 10" fill="none" stroke="#FFC94D" stroke-width="5" stroke-linecap="round"/></svg>
    <div class="thero-l"><span class="hvibe">${VIBE[wd]}</span><h1>${hello()}${first ? ", " + esc(first) : ""}!</h1>
      <div class="hprops"><span>${esc(nice(t, {weekday: "long", day: "numeric", month: "long"}))}</span>${m.deptName ? `<span>${esc(m.deptName)}</span>` : ""}<span>${list.length} lesson${list.length === 1 ? "" : "s"} today</span></div>
      <div class="hbtns"><a class="btn hbtn" href="#registers">${icon("register", 15)} Take a register</a><a class="btn hbtn2" href="#build">${icon("lessons", 15)} Build a lesson</a></div></div>
    <div class="thero-r"><figure class="hquote"><blockquote>${esc(q)}</blockquote><figcaption>${esc(who)}<button class="hnext" data-qnext title="Another one">↻</button></figcaption></figure><a class="hcr" href="#crafti" title="Chat with Crafti" aria-label="Chat with Crafti">${craftiSvg(104, true)}</a></div>
  </section>`;
  const kpis = `<div class="kpis fun"><div class="kpi"><b>${list.length}</b><span>Lessons today</span></div><div class="kpi"><b>${done}/${list.length}</b><span>Registers taken</span></div>
    <div class="kpi"><b style="color:${need.filter(x => x.kind === "miss").length ? "var(--red)" : "inherit"}">${need.filter(x => x.kind === "miss").length}</b><span>Missed this week</span></div><div class="kpi"><b>${flagged}</b><span>Learners flagged</span></div></div>`;
  let table;
  if(!T) table = `<div class="empty"><b>No timetable yet</b>Once your department's timetable is published, your day shows here. You can still take a register for any group.<p><a class="btn" href="#registers">Open registers</a></p></div>`;
  else if(!list.length) table = `<div class="empty"><b>Nothing on today</b>${dow(t) > 4 ? "Enjoy the weekend." : "You've no lessons on the timetable today."}</div>`;
  else table = `<div class="tblwrap"><table class="tbl"><thead><tr><th>Time</th><th>Group</th><th class="hide-sm">Room</th><th class="hide-sm">Teacher</th><th style="width:180px">Register</th></tr></thead><tbody>${list.map(s => {
    const g = groupOf(T, s), st = s.away && !s.cov ? "cover" : stateOf(T, s, t), c = classFor(T, s), live = mins(s.start) <= nowMins() && nowMins() < mins(s.end);
    const href = st === "cover" ? "#timetable" : `#registers/${encodeURIComponent(c ? c.id : "")}?d=${t}&t=${s.start}&g=${encodeURIComponent(g)}`;
    return `<tr><td><b>${esc(s.start)}</b><div class="small muted">${esc(s.end)}</div></td><td><div class="grp"><span class="strip" style="background:${colourOf(g)}"></span><span>${esc(g)}${live ? ' <span class="pill red">Now</span>' : ""}<small>${esc(c ? c.learners.length + " learners" : "No class list yet")}</small></span></div></td>
      <td class="hide-sm">${esc(s.room || "")}</td><td class="hide-sm">${esc(s.cov ? staffName(T, s.cov) + " (cover)" : staffName(T, s.staff))}</td><td><a class="st ${STATE[st][1]}" href="${href}">${STATE[st][0]}</a></td></tr>`; }).join("")}</tbody></table></div>`;
  const dot = {miss: "var(--red)", cover: "var(--purple)", flag: "var(--orange)", sign: "var(--green)"};
  const needHtml = need.length ? need.slice(0, 12).map(x => { const href = x.kind === "miss" ? `#registers/${encodeURIComponent((classFor(T, x.s) || {}).id || "")}?d=${x.d}&t=${x.s.start}&g=${encodeURIComponent(groupOf(T, x.s))}` : x.kind === "cover" ? `#timetable?w=${x.d}` : x.kind === "sign" ? `#approve/${encodeURIComponent(x.id)}` : `#learners/${encodeURIComponent(x.c.id)}?l=${encodeURIComponent(x.l.id)}`;
    return `<a class="need" href="${href}" style="text-decoration:none;color:inherit"><span class="dot" style="background:${dot[x.kind]}"></span><div><b>${esc(x.text)}</b><span>${esc(x.sub)}</span></div>${icon("next", 16)}</a>`; }).join("") : `<div class="empty"><b>All clear</b>Nothing needs you right now.</div>`;
  const week = T ? [0, 1, 2, 3, 4].map(i => { const d = addDays(t, i); return d; }).filter(d => dow(d) <= 4).slice(0, 4).map(d => { const n = on(T, d).filter(mine).length; return `<div class="need"><span class="dot" style="background:${d === t ? "var(--coral)" : "var(--chip)"}"></span><div><b>${esc(d === t ? "Today" : DAYS[dow(d)])}</b><span>${n} lesson${n === 1 ? "" : "s"}</span></div></div>`; }).join("") : "";
  return head + kpis + `<div class="grid2"><div class="card"><div class="card-h"><h2>Your day</h2><a class="btn sm" href="#timetable">Whole week</a></div>${table}</div>
    <div class="stack"><div class="card"><div class="card-h"><h2>Needs you</h2>${need.length ? `<span class="pill red">${need.length}</span>` : ""}</div>${needHtml}</div>${week ? `<div class="card"><div class="card-h"><h2>Coming up</h2></div>${week}</div>` : ""}</div></div>`;
}
export function after(){ const b = document.querySelector("[data-qnext]"); if(!b) return;
  b.addEventListener("click", () => { qShift++; const [q, who] = quoteFor(qShift), f = b.closest(".hquote"); f.classList.remove("pop"); void f.offsetWidth; f.classList.add("pop");
    f.querySelector("blockquote").textContent = q; f.querySelector("figcaption").firstChild.textContent = who; }); }
