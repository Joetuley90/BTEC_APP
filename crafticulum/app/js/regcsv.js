/* The register as a CSV for a records system: one row for each learner, one column for each register in the dates you pick.
   Made on this device and downloaded; it is never sent anywhere. */
import {book, BASE, toast, today, esc} from "./core.js?v=249";
import {sheet, closeSheet, download} from "./ui.js?v=249";

const SYM = {p: "/", l: "L", a: "O", x: "A", s: "S", r: "R", q: "Q", v: "V", e: "E"};
const cell = v => '"' + String(v ?? "").replace(/"/g, '""') + '"';
export function build(c, from, to){ const b = book(c.id), keys = Object.keys(b.sessions || {}).filter(k => Object.keys((b.sessions[k] || {}).marks || {}).length && k.slice(0, 10) >= from && k.slice(0, 10) <= to).sort();
  const rows = [["Learner", "Reference", "Attendance %", "Punctuality %", "Present", "Late", "Absent", "Authorised absence", ...keys.map(k => k.replace("|", " "))]];
  c.learners.forEach(l => { let p = 0, lt = 0, a = 0, x = 0; const cells = keys.map(k => { const s = b.sessions[k], m = (s.marks || {})[l.id]; if(!m) return ""; const base = BASE[m]; if(base === "p") p++; else if(base === "l") lt++; else if(base === "a") a++; else if(base === "x") x++; const why = (s.why || {})[l.id]; return (SYM[m] || m) + (why ? " (" + why + ")" : ""); });
    const n = p + lt + a + x; rows.push([l.name, l.ref || "", n ? Math.round((p + lt) / n * 100) : "", p + lt ? Math.round(p / (p + lt) * 100) : "", p, lt, a, x, ...cells]); });
  return {n: keys.length, text: "﻿" + rows.map(r => r.map(cell).join(",")).join("\r\n") + "\r\n"}; }
export function open(c){ const b = book(c.id), keys = Object.keys(b.sessions || {}).filter(k => Object.keys((b.sessions[k] || {}).marks || {}).length).sort(); if(!keys.length) return toast("There are no registers to download yet.", true);
  const sh = sheet({title: "Download for your records system", sub: c.name, body: `<form id="rcForm"><div class="pform"><label class="field">From<input class="in" type="date" name="from" value="${esc(keys[0].slice(0, 10))}"></label><label class="field">To<input class="in" type="date" name="to" value="${esc(today() > keys[keys.length - 1].slice(0, 10) ? today() : keys[keys.length - 1].slice(0, 10))}"></label></div>
    <p class="small muted">A CSV file with a row for each learner and a column for each register: / present, L late, O absent, A authorised, with the reason where you gave one, plus attendance and punctuality. It opens in Excel, and most records systems can import it.</p>
    <p class="small muted">It has learners' names in it, so keep it somewhere safe.</p><button class="btn pri">Download the CSV</button></form>`});
  sh.body.onsubmit = e => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); if(!f.from || !f.to || f.from > f.to) return toast("Pick a From date that's before the To date.", true); const r = build(c, f.from, f.to); if(!r.n) return toast("No registers between those dates.", true);
    download("register-" + c.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + today() + ".csv", r.text, "text/csv;charset=utf-8"); toast(`Downloaded ${r.n} register${r.n === 1 ? "" : "s"}.`); closeSheet(); }; }
