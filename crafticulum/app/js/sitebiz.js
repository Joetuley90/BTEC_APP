/* Admin, Institutions and site, Business: the numbers for the super admin (3.02).
   Monthly recurring revenue, what moved it, who pays what, sign-ups, who is active, what Crafticulum AI cost and what is coming up.
   All of it is worked out on the server (money.php?a=overview). It counts institutions and staff accounts only: no learner is named or counted here. */
import {esc, icon} from "./core.js?v=321";
import {csv, download} from "./ui.js?v=321";

let B = null, loading = false, failed = false, repaint = () => {}, sort = "mrr", show = "all";
const PLAN = {free: "Free", pro: "Teacher", dept: "Department", inst: "Institution"};
const STATUS = {active: ["Paying", "green"], past_due: ["Payment failed", "red"], cancelling: ["Cancelling", "orange"], renewal_due: ["Renewal due", "orange"], trial: ["On trial", "blue"], free: ["Free", ""], arranged: ["Arranged by you", ""]};
const MOVE = {new: "New", back: "Came back", up: "Moved up", down: "Moved down", lost: "Left"};
const gbp = p => { const neg = p < 0; p = Math.abs(Math.round(p || 0)); return (neg ? "-" : "") + "£" + (p % 100 ? (p / 100).toLocaleString("en-GB", {minimumFractionDigits: 2, maximumFractionDigits: 2}) : (p / 100).toLocaleString("en-GB")); };
const num = x => (+x || 0).toLocaleString("en-GB"), day = t => t ? new Date(t * 1000).toLocaleDateString("en-GB", {day: "numeric", month: "short", year: "numeric"}) : "";
const ago = t => { if(!t) return "Never"; const d = Math.floor((Date.now() / 1000 - t) / 86400); return d < 1 ? "Today" : d === 1 ? "Yesterday" : d < 30 ? d + " days ago" : day(t); };
const sec = (col, h, p) => `<div class="sec"><span style="background:${col}"></span><h2>${h}</h2>${p ? `<p>${p}</p>` : ""}</div>`;
const kpi = (v, l, sub) => `<div class="kpi"><b>${v}</b><span>${l}</span>${sub ? `<small>${sub}</small>` : ""}</div>`;

async function load(){ if(loading) return; loading = true; failed = false; try{ const r = await fetch("../money.php?a=overview", {method: "POST", credentials: "same-origin", headers: {"Content-Type": "application/json"}, body: "{}"}); if(!r.ok) throw new Error("x"); B = await r.json(); }catch{ failed = true; } loading = false; repaint(); }

/* one series of bars with a value over the tallest ones, a tooltip on each, and the same numbers as a table underneath */
function bars(items, o){ const W = 640, H = 190, top = 22, bot = 26, n = items.length, max = Math.max(1, ...items.map(i => i.v)), slot = W / n, bw = Math.max(3, Math.min(34, slot - 4)), peak = items.reduce((a, b) => b.v >= a.v ? b : a, items[0]);
  const every = n > 14 ? Math.ceil(n / 8) : 1;
  return `<figure class="bz-fig"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label)}"><line x1="0" x2="${W}" y1="${H - bot}" y2="${H - bot}" class="bz-axis"/>
    ${items.map((it, i) => { const h = Math.round((H - top - bot) * it.v / max), x = i * slot + (slot - bw) / 2, y = H - bot - h, r = Math.min(4, h);
      return `<g class="bz-bar"><title>${esc(it.tip)}</title><rect x="${(i * slot).toFixed(1)}" y="0" width="${slot.toFixed(1)}" height="${H - bot}" fill="transparent"/>${h > 0 ? `<path d="M${x.toFixed(1)} ${H - bot}V${y + r}a${r} ${r} 0 0 1 ${r}-${r}h${(bw - 2 * r).toFixed(1)}a${r} ${r} 0 0 1 ${r} ${r}V${H - bot}z"/>` : ""}${it === peak && it.v > 0 || (i === n - 1 && it.v > 0) ? `<text x="${(x + bw / 2).toFixed(1)}" y="${y - 6}" text-anchor="middle" class="bz-val">${esc(o.fmt(it.v))}</text>` : ""}${i % every === 0 || i === n - 1 ? `<text x="${(x + bw / 2).toFixed(1)}" y="${H - 8}" text-anchor="middle" class="bz-lab">${esc(it.l)}</text>` : ""}</g>`; }).join("")}</svg>
    <details class="bz-tbl"><summary>See the numbers</summary><div class="tblwrap"><table class="tbl"><thead><tr><th>${esc(o.col)}</th>${o.heads.map(h => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${items.map(it => `<tr><td>${esc(it.full || it.l)}</td>${it.cells.map(c => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div></details></figure>`; }

function rowsHtml(){ const f = show === "paying" ? r => r.mrr > 0 : show === "risk" ? r => ["past_due", "cancelling", "renewal_due"].includes(r.status) : show === "trial" ? r => r.status === "trial" : show === "quiet" ? r => r.people > 0 && r.active === 0 : () => true;
  const by = {mrr: (a, b) => b.mrr - a.mrr || b.people - a.people, people: (a, b) => b.people - a.people, ai: (a, b) => b.ai - a.ai, last: (a, b) => b.last - a.last, new: (a, b) => b.created - a.created}[sort];
  const list = B.rows.filter(f).sort(by);
  return list.length ? list.map(r => { const st = STATUS[r.status] || [r.status, ""]; return `<div class="si-row"><div class="si-main"><b>${esc(r.name || "Institution with no name yet")}</b> <span class="pill ${st[1]}">${st[0]}</span>${r.self ? ` <span class="pill blue">Signed up themselves</span>` : ""}<small>${esc(PLAN[r.plan] || r.planName)}${r.mrr > 0 ? ` · ${gbp(r.mrr)} a month by ${r.method === "invoice" ? "invoice" : "card"}${r.since ? ` since ${day(r.since)}` : ""}` : ""}${r.renews ? ` · ${r.status === "cancelling" ? "ends" : "renews"} ${day(r.renews)}` : ""}${r.status === "trial" && r.trialEnd ? ` · trial ends ${day(r.trialEnd)}` : ""}</small></div>
      <div class="si-stats"><span><b>${r.active}</b> of ${r.people} active this month</span><span><b>${r.builds}</b>${r.buildsMax ? " of " + r.buildsMax : ""} builds</span><span><b>${r.checks}</b> marking checks</span><span><b>${num(r.calls)}</b> requests${B.ai.rates ? `, ${esc(B.ai.cur)}${r.ai.toFixed(2)}` : ""}</span><span>Last signed in: ${ago(r.last).toLowerCase()}</span></div>
      <div class="si-acts"><a class="btn sm" href="#admin/site?t=inst&c=${encodeURIComponent(r.id)}">Open</a></div></div>`; }).join("") : `<div class="empty"><b>None</b>No institution fits that just now.</div>`; }

export function html(){ if(!B && !failed){ load(); return `<div class="card card-b"><span class="spin"></span> Adding it up…</div>`; }
  if(failed) return `<div class="card card-b"><p style="margin:0 0 10px">Couldn't load the numbers just now.</p><button class="btn sm" data-bz="again">Try again</button></div>`;
  const b = B, mv = b.moves, pe = b.people, iv = b.invoices, fu = b.funnel, fb = b.feedback, step = (n, of) => of > 0 ? (n > 0 && n / of < 0.01 ? "Under 1%" : Math.round(n / of * 100) + "%") : "";
  const net = mv.net, fcMax = Math.max(1, ...b.forecast.map(f => f.sure + f.risk));
  return `${!b.on ? `<p class="si-note">Card payments are switched off, so the money figures only count institutions paying by invoice.</p>` : ""}
    <div class="kpis bz-k">${kpi(gbp(b.mrr), "Monthly recurring revenue", net ? `${net > 0 ? "Up" : "Down"} ${gbp(Math.abs(net))} this month` : "No change this month")}${kpi(gbp(b.arr), "A year at this rate")}${kpi(num(b.paying), b.paying === 1 ? "Paying institution" : "Paying institutions", `${b.conversion}% of ${num(b.accounts)}`)}${kpi(gbp(b.arpa), "Average each pays a month")}
      ${kpi(b.churn == null ? "n/a" : b.churn + "%", "Left this month", b.churn == null ? "Nobody was paying at the start" : `${mv.lostN} of those paying at the start`)}${kpi(b.ltv == null ? "n/a" : gbp(b.ltv), "Lifetime value", b.ltv == null ? "Needs someone to have left" : "Average pay divided by the leaving rate")}${kpi(gbp(b.risk + b.pastDue), "At risk", `${gbp(b.pastDue)} failed payment${b.pastDueN === 1 ? "" : "s"}, ${gbp(b.risk)} cancelling or due`)}${kpi(b.margin == null ? "n/a" : b.margin + "%", "Left after Crafticulum AI", b.ai.rates ? `${esc(b.ai.cur)}${b.ai.cost.toFixed(2)} spent this month` : "Set the prices in Usage to see this")}</div>

    ${sec("#D4461E", "Monthly recurring revenue, 12 months", "What every paying institution adds up to at the end of each month.")}
    <div class="card card-b">${bars(b.series.map(s => ({l: s.label, full: s.label + " " + s.ym.slice(0, 4), v: s.mrr, tip: `${s.label} ${s.ym.slice(0, 4)}: ${gbp(s.mrr)} from ${s.paying} paying, ${s.signups} signed up`, cells: [gbp(s.mrr), String(s.paying), String(s.signups)]})), {label: "Monthly recurring revenue for the last 12 months", fmt: gbp, col: "Month", heads: ["Monthly revenue", "Paying", "Signed up"]})}</div>

    ${sec("#FFC94D", "What moved it in " + esc(b.month), `Started the month on ${gbp(b.startMrr)}.`)}
    <div class="card"><div class="bz-moves">${[["new", mv.new, 1], ["back", mv.back, 1], ["up", mv.up, 1], ["down", mv.down, -1], ["lost", mv.lost, -1]].map(([k, v, s]) => `<div><small>${MOVE[k]}</small><b class="${v ? (s > 0 ? "up" : "dn") : ""}">${v ? (s > 0 ? "+" : "-") : ""}${gbp(v)}</b></div>`).join("")}<div class="tot"><small>Net change</small><b class="${net > 0 ? "up" : net < 0 ? "dn" : ""}">${net > 0 ? "+" : ""}${gbp(net)}</b></div></div>
      ${b.events.length ? `<details class="si-fold" style="border-top:1px solid var(--line)"><summary>Latest changes</summary><ul class="si-log">${b.events.map(e => `<li><small>${day(e.t)} · ${esc(MOVE[e.k] || e.k)}${e.src ? " · " + esc(e.src) : ""}</small>${esc(e.name)} <span class="muted">${e.mrr ? "now " + gbp(e.mrr) + " a month" : "no longer paying"}</span></li>`).join("")}</ul></details>` : ""}</div>

    ${sec("#2F6FDB", "Subscriptions by plan")}
    <div class="card"><div class="tblwrap"><table class="tbl"><thead><tr><th>Plan</th><th>Institutions</th><th>Monthly revenue</th><th>Share</th></tr></thead><tbody>${b.mix.slice().sort((x, y) => y.mrr - x.mrr || y.n - x.n).map(m => `<tr><td><b>${esc(PLAN[m.id] || m.name)}</b></td><td>${m.n}</td><td>${gbp(m.mrr)}</td><td>${b.mrr > 0 ? Math.round(m.mrr / b.mrr * 100) + "%" : "0%"}</td></tr>`).join("")}</tbody></table></div></div>

    ${sec("#0B8A4C", "The next three months", "What comes in if nothing changes, and how much of it needs a renewal or a failed payment sorting.")}
    <div class="card card-b"><div class="bz-fc">${b.forecast.map(f => `<div><small>${esc(f.label)}</small><div class="bz-stack" title="${esc(f.label)}: ${gbp(f.sure)} expected, ${gbp(f.risk)} needs attention"><i style="width:${(f.sure / fcMax * 100).toFixed(1)}%"></i><u style="width:${(f.risk / fcMax * 100).toFixed(1)}%"></u></div><span><b>${gbp(f.sure)}</b> expected${f.risk ? `, <b>${gbp(f.risk)}</b> needs attention` : ""}</span></div>`).join("")}</div>
      <p class="bz-key"><i></i> Expected <u></u> Needs attention</p>
      ${b.renewals.length ? `<ul class="si-log" style="margin-top:10px">${b.renewals.map(r => `<li><small>${day(r.at)} · ${(STATUS[r.status] || [r.status])[0]}</small>${esc(r.name)} <span class="muted">${gbp(r.mrr)} a month by ${r.method === "invoice" ? "invoice" : "card"}</span></li>`).join("")}</ul>` : `<p class="small muted" style="margin:10px 0 0">Nothing needs renewing by hand in the next 90 days.</p>`}</div>

    ${sec("#7A4BD0", "Invoices and refunds")}
    <div class="kpis">${kpi(gbp(iv.owed), "Owed on invoices", `${iv.owedN} sent${iv.overdue ? `, ${iv.overdue} overdue` : ""}`)}${kpi(gbp(iv.paidMonth), "Paid by invoice this month")}${kpi(num(iv.asked), iv.asked === 1 ? "Invoice asked for" : "Invoices asked for")}${kpi(gbp(b.refunded), "Refunded this month")}</div>
    <p><a class="btn sm" href="#admin/site?t=money">Open Invoices</a></p>

    ${sec("#D4461E", "From visitor to paying, last 30 days", "Only institutions that signed up on their own.")}
    <div class="card"><div class="bz-funnel">${[["Front page visits", fu.visitors, "", ""], ["Signed up", fu.signups, step(fu.signups, fu.visitors), "of visits"], ["Built a lesson", fu.built, step(fu.built, fu.signups), "of those who signed up"], ["Paying", fu.paid, step(fu.paid, fu.signups), "of those who signed up"]].map(([l, v, p, of]) => `<div><b>${num(v)}</b><span>${l}</span>${p ? `<small>${p} ${of}</small>` : ""}</div>`).join("")}</div>
      <p class="small muted" style="margin:0;padding:0 16px 14px">${num(fu.paidOlder)} older self sign-up${fu.paidOlder === 1 ? " is" : "s are"} paying. Give a month, get a month: ${num(b.referrals.signed)} signed up from an invite, ${num(b.referrals.paying)} went on to pay.</p></div>

    ${sec("#2F6FDB", "People, last 30 days", "Staff accounts only. Learners aren't counted here.")}
    <div class="kpis">${kpi(num(pe.total), "Staff accounts")}${kpi(num(pe.active7), "Signed in this week", step(pe.active7, pe.total) + " of all")}${kpi(num(pe.active30), "Signed in this month", step(pe.active30, pe.total) + " of all")}${kpi(num(pe.builders), "Used Crafticulum AI this month")}</div>
    <div class="card card-b">${bars(b.days.map(d => ({l: d.label, v: d.people, tip: `${d.label}: ${d.people} new ${d.people === 1 ? "person" : "people"}, ${d.accounts} new ${d.accounts === 1 ? "institution" : "institutions"}`, cells: [String(d.people), String(d.accounts)]})), {label: "New staff accounts each day for the last 30 days", fmt: String, col: "Day", heads: ["New people", "New institutions"]})}<p class="small muted" style="margin:8px 0 0">${num(pe.new30)} new ${pe.new30 === 1 ? "person" : "people"} in 30 days.</p></div>

    ${sec("#FFC94D", "Crafticulum AI and voice this month")}
    <div class="kpis">${kpi(num(b.ai.calls), "Requests to Crafticulum AI")}${kpi(b.ai.rates ? esc(b.ai.cur) + b.ai.cost.toFixed(2) : "n/a", "What they cost", b.ai.rates ? "" : "Set the prices in Usage")}${kpi(b.voice.on ? Math.round(b.voice.chars / Math.max(1, b.voice.cap) * 100) + "%" : "Off", "Voice allowance used", b.voice.on ? `${num(b.voice.chars)} of ${num(b.voice.cap)} characters` : "")}${kpi(fb.pct == null ? "n/a" : fb.pct + "%", "Thumbs up", fb.n ? `${fb.good} of ${fb.n} in 30 days` : "No thumbs yet")}</div>
    ${fb.recent.length ? `<details class="card si-fold"><summary>Latest thumbs down</summary><ul class="si-log">${fb.recent.map(r => `<li><small>${day(r.t)} · ${esc(r.name || "An institution")}${r.subject ? " · " + esc(r.subject) : ""}${r.level ? " " + esc(r.level) : ""}</small>${esc(r.why)}${r.note ? ` <span class="muted">${esc(r.note)}</span>` : ""}</li>`).join("")}</ul></details>` : ""}

    ${sec("#1F2330", "Every institution", "Who pays what and how much they use it.")}
    <div class="bz-tools"><label class="field">Show<select class="in" data-bz="show">${[["all", "All"], ["paying", "Paying"], ["risk", "At risk"], ["trial", "On trial"], ["quiet", "Nobody signed in this month"]].map(([k, l]) => `<option value="${k}" ${show === k ? "selected" : ""}>${l}</option>`).join("")}</select></label><label class="field">Order by<select class="in" data-bz="sort">${[["mrr", "Monthly revenue"], ["people", "People"], ["ai", "Crafticulum AI cost"], ["last", "Last signed in"], ["new", "Newest"]].map(([k, l]) => `<option value="${k}" ${sort === k ? "selected" : ""}>${l}</option>`).join("")}</select></label><button class="btn sm" data-bz="csv">${icon("download", 14)} Download (CSV)</button></div>
    <div class="card" id="bzRows">${rowsHtml()}</div>
    <p class="small muted">Worked out ${new Date(b.at * 1000).toLocaleTimeString("en-GB", {hour: "2-digit", minute: "2-digit"})}. <button class="btn sm" data-bz="again">${icon("refresh", 14)} Refresh</button></p>`; }

export function wire(main, paint){ repaint = paint;
  main.addEventListener("change", e => { const k = e.target.dataset && e.target.dataset.bz; if(k !== "show" && k !== "sort") return; if(k === "show") show = e.target.value; else sort = e.target.value; const box = main.querySelector("#bzRows"); if(box && B) box.innerHTML = rowsHtml(); });
  main.addEventListener("click", e => { const b = e.target.closest("[data-bz]"); if(!b) return;
    if(b.dataset.bz === "again"){ B = null; failed = false; return repaint(); }
    if(b.dataset.bz === "csv" && B) download("crafticulum-business-" + new Date().toISOString().slice(0, 10) + ".csv", csv([["Institution", "Plan", "Status", "Monthly revenue (£)", "Paid by", "Paying since", "Renews or ends", "People", "Active this month", "Builds this month", "Marking checks this month", "Requests this month", "Crafticulum AI cost", "Last signed in", "Created", "Signed up themselves"],
      ...B.rows.map(r => [r.name, PLAN[r.plan] || r.planName, (STATUS[r.status] || [r.status])[0], (r.mrr / 100).toFixed(2), r.method, day(r.since), day(r.renews), r.people, r.active, r.builds, r.checks, r.calls, r.ai.toFixed(2), day(r.last), day(r.created), r.self ? "Yes" : "No"])]), "text/csv"); }); }
export function leave(){ B = null; failed = false; loading = false; }
