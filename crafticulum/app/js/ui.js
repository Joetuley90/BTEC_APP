/* Small shared pieces for the pages added from 2.46: a sheet (a panel on a computer, a bottom sheet on a phone), QR codes, copying and downloads. */
import {$, esc, toast} from "./core.js?v=247";

export function qrInto(box, text, size = 168){ if(!box || !text) return; const draw = () => { box.innerHTML = ""; try{ new window.QRCode(box, {text, width: size, height: size}); }catch{ box.textContent = ""; } };
  if(window.QRCode) return draw(); const sc = document.createElement("script"); sc.src = "https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js"; sc.onload = draw; document.head.appendChild(sc); }

let openSheet = null;
export function closeSheet(){ if(!openSheet) return; const s = openSheet; openSheet = null; s.el.remove(); document.removeEventListener("keydown", s.key, true); try{ s.from && s.from.isConnected && s.from.focus(); }catch{} if(s.onClose) s.onClose(); }
/* sheet({title, sub, body, wide, onClose}) → the element. Paint again with el.set(html). Clicks and changes are yours: listen on the element. */
export function sheet({title, sub, body, wide, onClose}){ closeSheet(); const el = document.createElement("div"); el.className = "tsheet bs"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", title);
  el.innerHTML = `<div class="smodal${wide ? " wide" : ""}"><div class="tsheet-h"><div style="flex:1;min-width:0"><b>${esc(title)}</b>${sub ? `<div class="small muted">${esc(sub)}</div>` : ""}</div><button class="btn sm" data-sheet-x>Close</button></div><div class="smodal-b"></div></div>`;
  const b = el.querySelector(".smodal-b"); el.set = html => { b.innerHTML = html; }; el.set(body || ""); el.body = b;
  el.addEventListener("click", e => { if(e.target === el || e.target.closest("[data-sheet-x]")) closeSheet(); });
  const key = e => { if(e.key === "Escape"){ e.stopPropagation(); closeSheet(); } };
  document.addEventListener("keydown", key, true); openSheet = {el, key, onClose, from: document.activeElement}; document.body.appendChild(el); el.querySelector("[data-sheet-x]").focus(); return el; }
export const sheetOpen = () => !!openSheet;
window.addEventListener("hashchange", closeSheet);

export async function copy(text, ok){ try{ await navigator.clipboard.writeText(text); toast(ok || "Copied"); return true; }
  catch{ try{ const t = document.createElement("textarea"); t.value = text; t.style.cssText = "position:fixed;left:-9999px"; document.body.appendChild(t); t.select(); const done = document.execCommand("copy"); t.remove(); if(done){ toast(ok || "Copied"); return true; } }catch{} toast("Couldn't copy. Your browser blocked it.", true); return false; } }
export function download(name, text, type = "text/plain"){ const a = document.createElement("a"); a.href = URL.createObjectURL(text instanceof Blob ? text : new Blob([text], {type})); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
export const csv = rows => rows.map(r => r.map(c => { const v = String(c ?? ""); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(",")).join("\r\n");
