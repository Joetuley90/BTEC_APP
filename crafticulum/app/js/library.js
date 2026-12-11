/* The library, Twinkl style: a big search, a tile for each kind of resource, and cards with a preview of each one. */
import {S, $, esc, icon, lessons, resources, nice, isLead, store, toast, loadAll} from "./core.js?v=229";
import {TK_TOOLS} from "./tools-data.js?v=229";
import {go} from "./main.js?v=229";

const TYPES = [["lesson", "Lessons", "#DCF2EF", "#2FA39A"], ["worksheet", "Worksheets", "#DCE7FB", "#2F6FDB"], ["quiz", "Quizzes", "#EEE3FA", "#7E3FBF"], ["flash", "Flashcards", "#FCE6DC", "#D4461E"], ["revision", "Revision", "#FBE9D6", "#C25E00"], ["other", "Everything else", "#FFF3C8", "#B8860B"]];
const typeOf = x => x.kind === "lesson" ? "lesson" : ["worksheet", "quiz", "flash", "revision"].includes(x.tool) ? x.tool : "other";
function items(){ const toolName = id => (TK_TOOLS.find(t => t.id === id) || {}).name || "Resource";
  return [...lessons().map(l => ({kind: "lesson", id: l.id, title: l.title, sub: [l.level, l.unit.replace(/^Unit (\d+):.*/, "Unit $1")].filter(Boolean).join(" · "), who: l.author || "", at: l.at, status: l.status, href: "#lesson/" + encodeURIComponent(l.id), label: "Lesson"})),
    ...resources().map(r => ({kind: "res", tool: r.tool, id: r.id, title: r.title, sub: toolName(r.tool), who: r.shared ? "The department" : "Just me", at: r.updatedAt, href: "#tools/" + encodeURIComponent(r.id), label: toolName(r.tool)}))].map(x => ({...x, type: typeOf(x)})); }
function thumb(c, kind){ return `<div class="thumb" style="background:${c}"><div class="sheet"><i style="background:${kind === "lesson" ? "#2FA39A" : "#1F2330"}"></i>${[90, 75, 85, 60].map(w => `<em style="width:${w}%"></em>`).join("")}<span></span><span></span></div></div>`; }

let bin = null;
function binView(r){ if(!bin){ store("bin").then(j => { bin = j.bin || []; }).catch(() => { bin = []; }).finally(() => { if(location.hash.includes("t=bin")) go("library", "", {t: "bin"}); }); return `<div class="empty"><span class="spin"></span> Loading…</div>`; }
  const left = at => Math.max(0, 30 - Math.floor((Date.now() / 1000 - at) / 86400));
  return `<div class="ph" style="margin-top:6px"><div><h1>Bin</h1><div class="props"><span class="prop"><i style="background:#C8102E"></i>${bin.length} deleted lesson${bin.length === 1 ? "" : "s"}</span><span class="prop">Kept for 30 days</span></div></div><a class="btn" href="#library">Back to the library</a></div>
  ${bin.length ? `<div class="card">${bin.map(x => `<div class="kvrow" style="padding:12px 16px"><span><b>${esc(x.title)}</b><br><span class="small muted">${esc(x.unit)}${x.by ? " · deleted by " + esc(x.by) : ""} · ${left(x.at)} day${left(x.at) === 1 ? "" : "s"} left</span></span><button class="btn sm" data-restore="${esc(x.id)}">Restore</button></div>`).join("")}</div>` : `<div class="card"><div class="empty"><b>Nothing in the bin</b>Deleted department lessons wait here for 30 days.</div></div>`}`; }
export function render(r){ if(r.q.get("t") === "bin" && isLead()) return binView(r); const all = items(), q = (r.q.get("q") || "").toLowerCase(), t = r.q.get("t") || "", count = k => all.filter(x => x.type === k).length;
  const list = all.filter(x => (!t || x.type === t) && (!q || (x.title + " " + x.sub).toLowerCase().includes(q)));
  const hero = `<div class="hero"><span class="b1"></span><span class="b2"></span><div class="hero-in"><h1>Find it, use it, teach it</h1><p>${all.length} lesson${all.length === 1 ? "" : "s"} and resources from you and your department</p>
    <form class="hsearch" id="libFind"><label class="vh" for="libQ">Search the library</label><input id="libQ" value="${esc(r.q.get("q") || "")}" placeholder="Search, for example brackets or networks" autocomplete="off"><button class="btn pri">Search</button></form>
    <div class="hchips">${TYPES.filter(x => count(x[0])).map(x => `<a href="#library?t=${x[0]}" class="hchip">${x[1]}</a>`).join("")}<a href="#build" class="hchip">+ Build a lesson</a>${isLead() ? `<a href="#library?t=bin" class="hchip">Bin</a>` : ""}</div></div></div>`;
  const tiles = `<div class="tiles">${TYPES.map(([k, n, bg, dot]) => `<a class="tile ${t === k ? "on" : ""}" href="#library${t === k ? "" : "?t=" + k}" style="background:${bg}"><b>${n}</b><small>${count(k)}</small><span style="background:${dot}"></span></a>`).join("")}</div>`;
  const cards = list.length ? `<div class="rgrid">${list.slice(0, 120).map(x => { const ty = TYPES.find(y => y[0] === x.type);
    return `<article class="rcard">${thumb(ty[2], x.kind)}<div class="rc-b"><div class="rc-tags"><span>${esc(x.label)}</span>${x.status === "draft" ? '<span class="orange">Draft</span>' : '<span class="green">Editable</span>'}</div><b>${esc(x.title)}</b><small>${esc(x.sub)}</small><small class="muted">${esc(x.who)}${x.at ? " · " + esc(nice(new Date(x.at).toISOString().slice(0, 10), {day: "numeric", month: "short"})) : ""}</small>
      <div class="rc-go"><a class="btn pri sm" href="${x.href}">Use it</a>${x.kind === "lesson" ? `<a class="btn sm" href="#board/${encodeURIComponent(x.id)}" aria-label="Teach ${esc(x.title)}">${icon("play", 14)}</a>` : ""}</div></div></article>`; }).join("")}</div>`
    : `<div class="card"><div class="empty"><b>${all.length ? "Nothing matches" : "Your library is empty"}</b>${all.length ? "Try another word, or clear the filter." : "Lessons you build and resources you make show here."}<p><a class="btn pri" href="#build">Build a lesson</a> <a class="btn" href="#tools">Make a resource</a></p></div></div>`;
  return hero + tiles + `<div class="sec"><span style="background:#D4461E"></span><h2>${t ? esc(TYPES.find(x => x[0] === t)[1]) : q ? "Results" : "Newest first"}</h2><p>${list.length} item${list.length === 1 ? "" : "s"}</p>${t || q ? `<a class="btn sm" href="#library" style="margin-left:auto">Clear</a>` : ""}</div>` + cards;
}
export function after(r){ $("#main").onclick = async e => { const b = e.target.closest("[data-restore]"); if(!b) return; b.disabled = true; try{ await store("restore", {id: b.dataset.restore}); toast("Restored. It's back in the library."); bin = null; await loadAll().catch(() => {}); }catch(x){ toast(x.code === "exists" ? "A lesson with that ID already exists, so it can't come back." : "Couldn't restore it.", true); b.disabled = false; return; } go("library", "", {t: "bin"}); };
  $("#main").onsubmit = e => { if(e.target.id !== "libFind") return; e.preventDefault(); const q = $("#libQ").value.trim(); go("library", "", {...(r.q.get("t") ? {t: r.q.get("t")} : {}), ...(q ? {q} : {})}); }; }

export function leave(){ bin = null; }
