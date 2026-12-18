/* 3.22 Finding your way around a lesson: a bar of how its time is spent, a rail of its sections that stays with you as you scroll,
   Open all and Close all, a count on the jobs to do before the lesson, and on a phone a Teach button that's always in reach. */
import {$, esc, icon} from "./core.js?v=328";
import {party} from "./flow.js?v=328";

const COL = ["#FFC94D", "#2F6FDB", "#0B8A4C", "#7E3FBF", "#0F7C86", "#D4461E", "#C25E00"];
const minsOf = p => { if(+p.mins > 0) return +p.mins; const m = /(\d+)\s*(?:-|–|to)\s*(\d+)/.exec(String(p.time || "")); return m && +m[2] > +m[1] ? +m[2] - +m[1] : 0; };
function bar(L){ const plan = (L.plan || []).filter(p => p && p.activity); if(plan.length < 2) return ""; const ms = plan.map(minsOf), total = ms.reduce((a, b) => a + b, 0), known = ms.every(Boolean);
  return `<div class="ltime" data-raw><div class="ltime-h"><b>How the time is spent</b><span>${known ? total + " minutes" : esc((L.meta || {}).length || "")}</span></div>
    <div class="ltime-b">${plan.map((p, i) => `<button type="button" data-plan="${i}" style="flex:${known ? ms[i] : 1};--c:${COL[i % COL.length]}" title="${esc(String(p.activity).split(/[.:]/)[0].slice(0, 80))}${known ? " · " + ms[i] + " min" : ""}" aria-label="Part ${i + 1} of the plan${known ? ", " + ms[i] + " minutes" : ""}"><i>${known && ms[i] / total > .07 ? ms[i] : ""}</i></button>`).join("")}</div></div>`; }
/* give each section heading an id, and build the rail from them */
export function wrap(html, L, prep){ const secs = []; html = html.replace(/<h2>([^<]{2,40})<\/h2>/g, (all, t) => { const id = "ls-" + secs.length; secs.push([id, t]);
    return `<h2 id="${id}" class="lsec">${t}${t === "Before the lesson" ? ` <span class="lprep" id="lPrep">${prepText(prep)}</span>` : ""}</h2>`; });
  const short = {"The plan": "Plan", "Exit quiz": "Quiz", "Stretch and support": "Stretch", "Independent study": "Study", "Before the lesson": "To do", "Make something for it": "Make"};
  const rail = secs.length > 2 ? `<nav class="lrail" id="lRail" aria-label="Parts of this lesson" data-raw><div class="lrail-s">${secs.map(([id, t], i) => `<button type="button" class="lr${i ? "" : " on"}" data-jump="${id}">${esc(short[t] || t)}</button>`).join("")}</div><button type="button" class="lr-all" data-lall>Open all</button></nav>` : "";
  html = html.replace('<div class="props-tbl">', bar(L) + rail + '<div class="props-tbl">');
  return html.replace(/<\/div><\/article>\s*$/, `</div></article><div class="lgo"><a class="btn pri" href="#board/${encodeURIComponent(L.id)}">${icon("play", 16)} Teach this</a><a class="btn" href="#lesson/${encodeURIComponent(L.id)}?edit=1" aria-label="Edit">${icon("edit", 16)}</a></div>`); }
const prepText = prep => { const n = (prep || []).length, d = (prep || []).filter(p => p.done).length; return n ? `${d} of ${n} done` : ""; };

export function wire(main, opt){ const rail = $("#lRail"), heads = [...main.querySelectorAll("h2.lsec")];
  /* the rail follows where you are: the last heading you've scrolled past */
  if(rail){ let raf = 0; const mark = () => { raf = 0; const line = matchMedia("(max-width:991px)").matches ? 240 : 160, atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 4 && !main._ljump;
      const cur = main._ljump ? document.getElementById(main._ljump) : atEnd ? heads[heads.length - 1] : heads.filter(h => h.getBoundingClientRect().top < line).pop() || heads[0]; if(!cur) return;
      rail.querySelectorAll(".lr").forEach(b => { const on = b.dataset.jump === cur.id; if(on && !b.classList.contains("on")){ const s = b.parentElement; s.scrollLeft = b.offsetLeft - s.offsetLeft - (s.clientWidth - b.offsetWidth) / 2; } b.classList.toggle("on", on); }); };
    window.addEventListener("scroll", () => { if(!raf) raf = requestAnimationFrame(mark); }, {passive: true, signal: opt && opt.signal}); main._lmark = mark; }
  if(main._lr) return; main._lr = true;
  main.addEventListener("click", e => { if(!$(".lsec")) return; const j = e.target.closest("[data-jump]"), a = e.target.closest("[data-lall]"), p = e.target.closest("[data-plan]");
    if(j){ const h = document.getElementById(j.dataset.jump); if(h){ main._ljump = h.id; clearTimeout(main._ljt); main._ljt = setTimeout(() => { main._ljump = ""; }, 900); h.scrollIntoView({behavior: "smooth", block: "start"}); if(main._lmark) main._lmark(); } return; }
    if(a){ const all = [...main.querySelectorAll("details.tog")], open = all.some(d => !d.open); all.forEach(d => { d.open = open; }); a.textContent = open ? "Close all" : "Open all"; return; }
    if(p){ const h = [...main.querySelectorAll("h2.lsec")].find(x => x.textContent.trim() === "The plan"); let el = h && h.nextElementSibling, i = +p.dataset.plan; while(el && i > 0 && el.matches("details")){ el = el.nextElementSibling; i--; }
      if(el && el.matches("details")){ el.open = true; el.scrollIntoView({behavior: "smooth", block: "center"}); el.classList.remove("lflash"); void el.offsetWidth; el.classList.add("lflash"); } } });
  main.addEventListener("change", e => { if(e.target.dataset.prep == null) return; const boxes = [...main.querySelectorAll("[data-prep]")], d = boxes.filter(b => b.checked).length, o = $("#lPrep"); if(o) o.textContent = boxes.length ? `${d} of ${boxes.length} done` : "";
    if(boxes.length && d === boxes.length && e.target.checked) party(); }); }
