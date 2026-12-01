/* Crafticulum's free tools: the seating plan maker, the exam countdown and the quiz maker. Everything stays in the visitor's browser (or in the link
   itself, for a countdown or a quiz). Nothing here talks to the server. */
(function(){
  "use strict";
  var $ = function(id){ return document.getElementById(id); };
  var esc = function(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return {"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]; }); };
  var ls = { get: function(k){ try{ return JSON.parse(localStorage.getItem(k) || "null"); }catch(e){ return null; } }, set: function(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} } };
  var say = function(id, t){ var m = $(id); if(m){ m.textContent = t; clearTimeout(m._t); m._t = setTimeout(function(){ m.textContent = ""; }, 5000); } };
  var copy = function(text, msgId){ var done = function(){ say(msgId, "Link copied."); }; try{ navigator.clipboard.writeText(text).then(done, function(){ prompt("Copy this link", text); }); }catch(e){ prompt("Copy this link", text); } };
  var shuffle = function(a){ a = a.slice(); for(var i = a.length - 1; i > 0; i--){ var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
  var here = function(){ return location.href.split("#")[0]; };

  /* ---------- seating plan ---------- */
  if($("spTool")){ (function(){
    var st = ls.get("cc_tool_seats") || {names: "", cols: 6, rows: 5, seats: []}, sel = -1;
    var names = function(){ return String($("spNames").value).split(/[\n,]+/).map(function(x){ return x.trim(); }).filter(Boolean); };
    var size = function(){ st.cols = Math.max(1, Math.min(10, +$("spCols").value || 6)); st.rows = Math.max(1, Math.min(10, +$("spRows").value || 5)); return st.cols * st.rows; };
    var draw = function(){ var g = $("spGrid"); g.style.gridTemplateColumns = "repeat(" + st.cols + ", minmax(0, 1fr))";
      g.innerHTML = st.seats.map(function(n, i){ return '<button type="button" class="sp-seat' + (n ? "" : " empty") + (i === sel ? " on" : "") + '" data-i="' + i + '" aria-pressed="' + (i === sel) + '" aria-label="' + (n ? esc(n) : "Empty desk") + ", row " + (Math.floor(i / st.cols) + 1) + ", desk " + (i % st.cols + 1) + '">' + (n ? esc(n) : "") + "</button>"; }).join("");
      $("spRoom").hidden = !st.seats.length; };
    var make = function(mix){ var n = names(), total = size(); st.names = $("spNames").value;
      if(!n.length){ say("spMsg", "Type some names first."); return; }
      if(n.length > total){ st.rows = Math.min(10, Math.ceil(n.length / st.cols)); $("spRows").value = st.rows; total = st.cols * st.rows; if(n.length > total){ say("spMsg", "That's more names than desks. Add more desks across."); return; } say("spMsg", "Added rows so everyone has a desk."); }
      if(mix) n = shuffle(n); st.seats = []; for(var i = 0; i < total; i++) st.seats.push(n[i] || ""); sel = -1; ls.set("cc_tool_seats", st); draw(); };
    $("spNames").value = st.names || ""; $("spCols").value = st.cols; $("spRows").value = st.rows; draw();
    $("spGo").onclick = function(){ make(false); }; $("spShuffle").onclick = function(){ make(true); }; $("spPrint").onclick = function(){ if(!st.seats.length) return say("spMsg", "Make the plan first."); print(); };
    $("spGrid").onclick = function(e){ var b = e.target.closest(".sp-seat"); if(!b) return; var i = +b.dataset.i;
      if(sel < 0){ sel = i; draw(); } else if(sel === i){ sel = -1; draw(); } else { var t = st.seats[sel]; st.seats[sel] = st.seats[i]; st.seats[i] = t; sel = -1; ls.set("cc_tool_seats", st); draw(); say("spMsg", "Swapped."); }
      var n = $("spGrid").querySelector('[data-i="' + i + '"]'); if(n) n.focus(); };
  })(); }

  /* ---------- exam countdown ---------- */
  if($("ecTool")){ (function(){
    var q = new URLSearchParams(location.hash.slice(1)), saved = ls.get("cc_tool_exam") || {};
    var st = {n: q.get("n") || saved.n || "", d: q.get("d") || saved.d || "", t: q.get("t") || saved.t || ""};
    if(!/^\d{4}-\d\d-\d\d$/.test(st.d)) st.d = ""; if(!/^\d\d:\d\d$/.test(st.t)) st.t = "";
    $("ecName").value = st.n; $("ecDate").value = st.d; $("ecTime").value = st.t;
    var link = function(){ var p = new URLSearchParams(); if(st.n) p.set("n", st.n); if(st.d) p.set("d", st.d); if(st.t) p.set("t", st.t); return here() + (st.d ? "#" + p.toString() : ""); };
    var tick = function(){ $("ecTitle").textContent = st.d ? (st.n || "Countdown") : "Pick a date";
      if(!st.d){ ["ecD", "ecH", "ecM", "ecS"].forEach(function(k){ $(k).textContent = "0"; }); $("ecSub").textContent = ""; return; }
      var end = new Date(st.d + "T" + (st.t || "09:00") + ":00"), ms = end - new Date(), left = Math.max(0, ms), s = Math.floor(left / 1000);
      $("ecD").textContent = Math.floor(s / 86400); $("ecH").textContent = Math.floor(s % 86400 / 3600); $("ecM").textContent = Math.floor(s % 3600 / 60); $("ecS").textContent = s % 60;
      $("ecSub").textContent = ms <= 0 ? "It's today. Good luck!" : end.toLocaleDateString("en-GB", {weekday: "long", day: "numeric", month: "long", year: "numeric"}) + (st.t ? ", " + st.t : ""); $("ecShow").classList.toggle("done", ms <= 0); };
    var save = function(){ st.n = $("ecName").value.trim(); st.d = $("ecDate").value; st.t = $("ecTime").value; ls.set("cc_tool_exam", st); try{ history.replaceState(null, "", link()); }catch(e){} tick(); };
    ["ecName", "ecDate", "ecTime"].forEach(function(k){ $(k).addEventListener("input", save); });
    $("ecCopy").onclick = function(){ if(!st.d) return say("ecMsg", "Pick a date first."); copy(link(), "ecMsg"); };
    $("ecFull").onclick = function(){ var el = $("ecShow"); try{ document.fullscreenElement ? document.exitFullscreen() : el.requestFullscreen(); }catch(e){ say("ecMsg", "Full screen isn't available in this browser."); } };
    tick(); setInterval(tick, 1000);
  })(); }

  /* ---------- quiz maker ---------- */
  if($("qmTool")){ (function(){
    var enc = function(o){ return btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
    var dec = function(s){ try{ s = s.replace(/-/g, "+").replace(/_/g, "/"); while(s.length % 4) s += "="; return JSON.parse(decodeURIComponent(escape(atob(s)))); }catch(e){ return null; } };
    var hash = new URLSearchParams(location.hash.slice(1)).get("q"), quiz = hash ? dec(hash) : null;
    var okQuiz = function(z){ return z && Array.isArray(z.q) && z.q.length && z.q.length <= 12 && z.q.every(function(x){ return x && typeof x.t === "string" && Array.isArray(x.o) && x.o.length >= 2 && x.o.length <= 4 && x.o.every(function(o){ return typeof o === "string"; }) && x.a >= 0 && x.a < x.o.length; }); };
    if(hash && okQuiz(quiz)){ /* a learner answering */
      $("qmBuild").hidden = true; var ab = $("qmAbout"); if(ab) ab.hidden = true; var lead = $("qmLead"); if(lead) lead.textContent = "Answer each question, then press Check my answers.";
      var h1 = document.querySelector("main h1"); if(h1) h1.textContent = String(quiz.n || "Quiz").slice(0, 60); document.title = String(quiz.n || "Quiz").slice(0, 60) + " · Crafticulum quiz";
      var play = $("qmPlay"); play.hidden = false;
      play.innerHTML = '<form id="qmForm">' + quiz.q.map(function(x, i){ return '<fieldset class="qm-q"><legend>' + (i + 1) + ". " + esc(String(x.t).slice(0, 200)) + "</legend>" + x.o.map(function(o, k){ return '<label class="qm-o"><input type="radio" name="q' + i + '" value="' + k + '"> <span>' + esc(String(o).slice(0, 120)) + "</span></label>"; }).join("") + "</fieldset>"; }).join("")
        + '<div class="tool-row"><button type="submit" class="btn btn-p">Check my answers</button></div><p class="tool-msg" id="qmPMsg" role="status"></p></form><div class="qm-score" id="qmScore" hidden tabindex="-1"></div>';
      $("qmForm").onsubmit = function(e){ e.preventDefault(); var right = 0, missed = 0;
        quiz.q.forEach(function(x, i){ var pick = play.querySelector('input[name="q' + i + '"]:checked'); if(!pick) missed++; });
        if(missed){ $("qmPMsg").textContent = "Answer every question first. " + missed + " to go."; return; }
        quiz.q.forEach(function(x, i){ var pick = +play.querySelector('input[name="q' + i + '"]:checked').value; if(pick === x.a) right++;
          play.querySelectorAll('input[name="q' + i + '"]').forEach(function(inp){ inp.disabled = true; var lab = inp.closest(".qm-o"); if(+inp.value === x.a) lab.classList.add("right"); else if(inp.checked) lab.classList.add("wrong"); }); });
        $("qmPMsg").textContent = ""; play.querySelector('button[type="submit"]').hidden = true; var sc = $("qmScore"); sc.hidden = false;
        sc.innerHTML = "<b>" + right + " out of " + quiz.q.length + '</b><span>The right answers are marked in green.</span><a class="btn btn-g" href="' + esc(location.href) + '" id="qmAgain">Try again</a>'; $("qmAgain").onclick = function(ev){ ev.preventDefault(); location.reload(); }; sc.focus(); sc.scrollIntoView({block: "center"}); };
      return; }
    /* a teacher writing one */
    var st = ls.get("cc_tool_quiz") || {n: "", q: [{t: "", o: ["", "", "", ""], a: 0}]};
    if(hash && !okQuiz(quiz)) say("qmMsg", "That quiz link is broken or was cut short. Ask for it again, or write a new one here.");
    var draw = function(){ $("qmQs").innerHTML = st.q.map(function(x, i){ return '<fieldset class="qm-edit"><legend>Question ' + (i + 1) + '</legend><input type="text" class="qm-t" data-i="' + i + '" maxlength="200" value="' + esc(x.t) + '" placeholder="Type the question" aria-label="Question ' + (i + 1) + '">'
        + x.o.map(function(o, k){ return '<div class="qm-opt"><input type="radio" name="qa' + i + '" data-i="' + i + '" data-k="' + k + '"' + (x.a === k ? " checked" : "") + ' aria-label="Answer ' + (k + 1) + ' is the right one"><input type="text" class="qm-ot" data-i="' + i + '" data-k="' + k + '" maxlength="120" value="' + esc(o) + '" placeholder="Answer ' + (k + 1) + (k > 1 ? " (optional)" : "") + '" aria-label="Question ' + (i + 1) + ", answer " + (k + 1) + '"></div>'; }).join("")
        + '<div class="qm-hint">Pick the circle next to the right answer.' + (st.q.length > 1 ? ' <button type="button" class="qm-rm" data-rm="' + i + '">Remove this question</button>' : "") + "</div></fieldset>"; }).join(""); $("qmAdd").disabled = st.q.length >= 12; };
    var save = function(){ ls.set("cc_tool_quiz", st); $("qmOut").hidden = true; };
    $("qmTitle").value = st.n || ""; $("qmTitle").oninput = function(){ st.n = this.value; save(); }; draw();
    $("qmQs").addEventListener("input", function(e){ var t = e.target, i = +t.dataset.i; if(t.classList.contains("qm-t")) st.q[i].t = t.value; else if(t.classList.contains("qm-ot")) st.q[i].o[+t.dataset.k] = t.value; else if(t.type === "radio") st.q[i].a = +t.dataset.k; save(); });
    $("qmQs").addEventListener("click", function(e){ var b = e.target.closest("[data-rm]"); if(!b) return; st.q.splice(+b.dataset.rm, 1); save(); draw(); $("qmAdd").focus(); });
    $("qmAdd").onclick = function(){ if(st.q.length >= 12) return; st.q.push({t: "", o: ["", "", "", ""], a: 0}); save(); draw(); var all = document.querySelectorAll(".qm-t"); all[all.length - 1].focus(); };
    $("qmMake").onclick = function(){ var out = {n: (st.n || "").trim(), q: []}, bad = "";
      st.q.forEach(function(x, i){ var t = x.t.trim(); if(!t && x.o.every(function(o){ return !o.trim(); })) return; var opts = [], a = -1; x.o.forEach(function(o, k){ if(o.trim()){ if(k === x.a) a = opts.length; opts.push(o.trim()); } });
        if(!t) bad = bad || "Question " + (i + 1) + " needs its question."; else if(opts.length < 2) bad = bad || "Question " + (i + 1) + " needs at least two answers."; else if(a < 0) bad = bad || "Question " + (i + 1) + ": the answer marked as right is empty."; else out.q.push({t: t, o: opts, a: a}); });
      if(bad) return say("qmMsg", bad); if(!out.q.length) return say("qmMsg", "Write at least one question first.");
      var url = here() + "#q=" + enc(out); $("qmLink").value = url; $("qmTry").href = url; $("qmOut").hidden = false; var box = $("qmQr"); box.innerHTML = "";
      if(url.length > 2300 || typeof QRCode === "undefined") box.innerHTML = '<p class="qm-long">' + (typeof QRCode === "undefined" ? "The QR code couldn't load. The link still works." : "This quiz is too long for a QR code. The link still works: copy it, or shorten the quiz.") + "</p>";
      else { try{ new QRCode(box, {text: url, width: 240, height: 240, colorDark: "#111111", colorLight: "#ffffff", correctLevel: QRCode.CorrectLevel.L}); }catch(e){ box.innerHTML = '<p class="qm-long">This quiz is too long for a QR code. The link still works: copy it, or shorten the quiz.</p>'; } }
      say("qmMsg", "Ready. Show the QR code on the board or copy the link."); $("qmOut").scrollIntoView({block: "nearest"}); };
    $("qmCopy").onclick = function(){ copy($("qmLink").value, "qmMsg"); };
  })(); }
})();
