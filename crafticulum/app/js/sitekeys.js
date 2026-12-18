/* 3.25 Site keys, made plain. Each service says what it's for, whether it's working, and the few steps to set it up, with the address
   to paste into the other end. A service counts as working when the boxes it actually needs are filled: boxes with a built-in default
   (a tenant, a voice, a monthly cap) no longer make a service look half done. The form and its box names are the same as before,
   so saving works exactly as it did. */
import {esc, icon} from "./core.js?v=327";

const here = p => { try{ return new URL("../" + p, location.href).href; }catch{ return p; } };
const SECRET = ["ANTHROPIC_API_KEY", "GOOGLE_CLIENT_SECRET", "MS_CLIENT_SECRET", "OIDC_CLIENT_SECRET", "SMTP_PASS", "BACKUP_PASS", "STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET", "TTS_KEY", "BACKUP_TOKEN"];
/* name, what it's for, must it be set, boxes [key, label, needed, the default when left empty], steps, addresses to copy [label, address] */
const GROUPS = [
  {n: "Crafticulum AI", f: "Everything Crafticulum AI writes and checks", must: true,
    k: [["ANTHROPIC_API_KEY", "API key", 1], ["CLAUDE_MODEL", "Model", 0, "claude-sonnet-5-5"], ["MAX_REQUESTS_PER_HOUR", "Requests an hour for each person", 0, "60"]],
    s: ["Sign in at console.anthropic.com and open API keys.", "Create a key, copy it, and paste it into API key.", "Leave Model and the hourly limit empty to use the defaults."]},
  {n: "The site", f: "The address people use, and how long they stay signed in", must: true,
    k: [["SITE_URL", "Main address", 1], ["SITE_URL_TEMP", "Temporary address", 0, "Only while moving the site"], ["SESSION_DAYS", "Days before signing in again", 0, "Built-in default"]],
    s: ["Put the full address people type, starting https://.", "Use the temporary address only while you're moving to a new one."]},
  {n: "Email", f: "Emails the site sends, such as invitations and the weekly summary", any: [["SMTP_HOST"], ["MAIL_FROM"]],
    k: [["MAIL_FROM", "From address", 1], ["SMTP_HOST", "SMTP server", 0, "Uses the server's own mail"], ["SMTP_PORT", "Port", 0, "587"], ["SMTP_USER", "User", 0], ["SMTP_PASS", "Password", 0], ["SMTP_SECURE", "Security (tls or ssl)", 0, "tls"]],
    s: ["Quickest: fill in the From address only. Your server's own mail sends it.", "For better delivery, add your email provider's SMTP server, user and password.", "Port 587 goes with tls. Port 465 goes with ssl."]},
  {n: "Google", f: "Sign in with Google, and Google Drive for Second Marker",
    k: [["GOOGLE_CLIENT_ID", "Client ID", 1], ["GOOGLE_CLIENT_SECRET", "Client secret", 1]],
    s: ["In Google Cloud console, open APIs and services, then Credentials.", "Create credentials, OAuth client ID, type Web application.", "Add both addresses below as authorised redirect URIs.", "Copy the client ID and client secret into the boxes."],
    u: [["Sign-in address", "auth.php?a=g_cb"], ["Drive address", "drive.php?a=cb"]]},
  {n: "Microsoft", f: "Sign in with a Microsoft or school account",
    k: [["MS_CLIENT_ID", "Client ID", 1], ["MS_CLIENT_SECRET", "Client secret", 1], ["MS_TENANT", "Tenant", 0, "common (any Microsoft account)"]],
    s: ["In the Microsoft Entra admin centre, open App registrations and choose New registration.", "Add a Web platform with the redirect address below.", "Under Certificates and secrets, make a new client secret and copy its value straight away.", "Paste the Application (client) ID and the secret here. Leave Tenant empty, or put your tenant ID to keep it to your organisation."],
    u: [["Redirect address", "auth.php?a=ms_cb"]]},
  {n: "Other single sign-on", f: "Any sign-in that speaks OpenID Connect, such as your institution's own",
    k: [["OIDC_ISSUER", "Issuer", 1], ["OIDC_CLIENT_ID", "Client ID", 1], ["OIDC_CLIENT_SECRET", "Client secret", 1], ["OIDC_NAME", "Button name", 0, "What people see on the sign-in page"]],
    s: ["In your sign-in provider, add an OpenID Connect web application.", "Give it the redirect address below.", "Paste its issuer address (it starts https://), client ID and client secret.", "Button name is the wording on the sign-in page."],
    u: [["Redirect address", "auth.php?a=oidc_cb"]]},
  {n: "Payments", f: "Paid plans through Stripe", pay: true,
    k: [["BILLING", "Billing (on or off)", 1], ["STRIPE_PUBLISHABLE_KEY", "Stripe publishable key", 1], ["STRIPE_SECRET_KEY", "Stripe secret key", 1], ["STRIPE_WEBHOOK_SECRET", "Stripe webhook secret", 1]],
    s: ["In the Stripe dashboard, open Developers, then API keys, and copy the publishable and secret keys.", "Under Webhooks, add an endpoint with the address below and copy its signing secret.", "Set Billing to on when you're ready to charge. Leave it off and nobody is asked to pay."],
    u: [["Webhook address", "billing.php?a=hook"]]},
  {n: "Backups", f: "A copy of each day's backup sent somewhere off this server",
    k: [["BACKUP_URL", "Backup address", 1], ["BACKUP_USER", "User", 0, "If the folder needs one"], ["BACKUP_PASS", "Password", 0, "If the folder needs one"], ["BACKUP_TOKEN", "Token", 0, "Made for you in Institution settings, Data"]],
    s: ["Find the WebDAV address of a folder you own (Nextcloud, a NAS, most cloud storage). It must start https://.", "Paste it as the Backup address, with the user and password if the folder needs them.", "Save. Each day's backup is copied there by itself. Leave Token alone."]},
  {n: "Read aloud", f: "A natural voice for read aloud and the film",
    k: [["TTS_KEY", "Voice key", 1], ["TTS_VOICE", "Voice", 0, "en-GB-Chirp3-HD-Charon"], ["TTS_CAP", "Monthly cap (characters)", 0, "900,000"]],
    s: ["In Google Cloud console, enable the Cloud Text-to-Speech API for your project. It may ask for a billing account.", "Under Credentials, create an API key and restrict it to Text-to-Speech.", "Paste it as the Voice key. Voice and the monthly cap can stay empty."]}];

const has = (conf, k) => { const c = conf[k] || {}; return !!(c.set || String(c.value || "").trim()); };
/* working, partly done, off, or not set up */
function state(g, conf){ const need = g.k.filter(x => x[2]).map(x => x[0]);
  if(g.pay){ const on = /^(1|on|yes|true)$/i.test(String((conf.BILLING || {}).value || "").trim()), keys = need.filter(k => k !== "BILLING"), got = keys.filter(k => has(conf, k)).length; if(!on && !got) return ["off", "Off", ""]; if(!on) return ["off", "Keys in, billing off", ""]; return got === keys.length ? ["ok", "Working", "green"] : ["part", `Needs ${keys.length - got} more`, "orange"]; }
  if(g.any) return g.any.some(set => set.every(k => has(conf, k))) ? ["ok", "Working", "green"] : ["none", "Not set up", g.must ? "red" : ""];
  const got = need.filter(k => has(conf, k)).length; return got === need.length ? ["ok", "Working", "green"] : got ? ["part", `Needs ${need.length - got} more`, "orange"] : ["none", g.must ? "Needs setting up" : "Not set up", g.must ? "red" : ""]; }

export function html(conf){ const st = GROUPS.map(g => state(g, conf)), n = k => st.filter(x => x[0] === k).length, part = GROUPS.filter((g, i) => st[i][0] === "part" || (st[i][0] === "none" && g.must)).map(g => g.n), opt = GROUPS.filter((g, i) => (st[i][0] === "none" && !g.must) || st[i][0] === "off").map(g => g.n);
  const sum = `<div class="ksum"><span class="ksum-n"><b>${n("ok")}</b> of ${GROUPS.length} working</span>${part.length ? `<span class="ksum-w">${icon("flag", 14)} To finish: ${esc(part.join(", "))}</span>` : `<span class="ksum-ok">${icon("check", 14)} Nothing needs fixing</span>`}${opt.length ? `<span class="ksum-o">Optional, not in use: ${esc(opt.join(", "))}</span>` : ""}</div>`;
  const box = ([k, label, need, def]) => { const c = conf[k] || {}, sec = SECRET.includes(k), ph = c.set ? (c.from === "config" ? "Set in config.php" : sec ? "Set. Type to change" : "") : def ? "Leave empty for: " + def : need ? "Needed" : "Not set";
    return `<label class="field${need && !has(conf, k) ? " kneed" : ""}">${esc(label)}${need ? "" : ` <span class="muted small">(optional)</span>`}<input class="in" name="${k}" ${sec ? 'type="password" autocomplete="new-password"' : 'autocomplete="off"'} value="${sec ? "" : esc(c.value || "")}" placeholder="${esc(ph)}"></label>`; };
  return `<div class="sec"><span style="background:#C8102E"></span><h2>Site keys</h2><p>For the whole site. Each one says what it's for and how to set it up. Keys in config.php show as set there and aren't changed here unless you type a new one.</p></div>
  <form class="card kcard" id="aKeys" data-raw>${sum}${GROUPS.map((g, i) => { const s = st[i], open = s[0] === "part" || (s[0] === "none" && g.must);
    return `<details class="kgrp k-${s[0]}" ${open ? "open" : ""}><summary><span class="kdot"></span><span class="kname"><b>${g.n}</b><small>${esc(g.f)}${g.must ? "" : " · optional"}</small></span><span class="pill ${s[2]}">${s[1]}</span><i class="chev" aria-hidden="true"></i></summary>
      <div class="kbody"><div class="khow"><b>How to set it up</b><ol>${g.s.map(x => `<li>${esc(x)}</li>`).join("")}</ol>${(g.u || []).map(([l, p]) => `<div class="kurl"><span>${esc(l)}</span><code>${esc(here(p))}</code><button type="button" class="btn sm" data-kcopy="${esc(here(p))}">Copy</button></div>`).join("")}</div>
      <div class="pform">${g.k.map(box).join("")}</div></div></details>`; }).join("")}
    <div class="ksave"><button class="btn pri">Save the keys</button> <span class="small muted">Secret boxes left empty keep what's there. Optional boxes left empty use the default shown in them.</span></div></form>`; }
/* the Copy buttons */
export function wire(main, toast){ if(main._sk) return; main._sk = true; main.addEventListener("click", e => { const b = e.target.closest("[data-kcopy]"); if(!b) return; e.preventDefault(); const t = b.dataset.kcopy;
  (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => { b.textContent = "Copied"; setTimeout(() => { b.textContent = "Copy"; }, 1500); }, () => toast("Copying is blocked here. Select the address and copy it.", true)); }); }
