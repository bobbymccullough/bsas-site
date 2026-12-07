/* Members area: email-code sign-in and members-only content.
   The checking is done by the club's Google script (config.js members.scriptUrl), which reads
   the Members Sheet. This page only keeps the 30-day sign-in pass in the browser.
   Nothing members-only is in the website's files: it comes from the script after sign-in. */
(function () {
  "use strict";
  var KEY = "bsas.memberPass";
  var cfg = (window.BSAS_CONFIG || {}).members || {};

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  // Talks to the Google script. Plain-text POST so the browser sends it without a pre-check.
  function call(body) {
    if (!cfg.scriptUrl) return Promise.reject(new Error("not-set-up"));
    return fetch(cfg.scriptUrl, { method: "POST", body: JSON.stringify(body), redirect: "follow" })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); });
  }

  function getPass() {
    try {
      var p = JSON.parse(localStorage.getItem(KEY) || "null");
      if (p && p.token && p.expires > Date.now()) return p;
    } catch (e) {}
    localStorage.removeItem(KEY);
    return null;
  }
  function savePass(p) { localStorage.setItem(KEY, JSON.stringify(p)); }
  function signOut() { localStorage.removeItem(KEY); }

  // Shared with other pages (the Site Admin page checks the role).
  window.BSAS_MEMBERS = { call: call, getPass: getPass, savePass: savePass, signOut: signOut, esc: esc };

  var root = document.getElementById("members-app");
  if (!root) return;

  function show(html) { root.innerHTML = html; }
  function msg(text, kind) {
    var el = document.getElementById("m-msg");
    if (el) { el.className = "m-msg " + (kind || ""); el.textContent = text || ""; }
  }
  function busy(form, on) {
    var b = form.querySelector("button[type=submit]");
    if (b) { b.disabled = on; b.dataset.label = b.dataset.label || b.textContent; b.textContent = on ? "One moment…" : b.dataset.label; }
  }

  /* ---------- Step 1: email ---------- */
  function emailStep(prefill) {
    show('<form class="offer-form m-form" id="m-email" novalidate>' +
      '<h2 style="margin:0">Members sign-in</h2>' +
      '<p class="muted" style="margin:0">Type the email address the club has for you. We\'ll email you a 6-digit code. No password needed.</p>' +
      '<label>Email<input name="email" type="email" autocomplete="email" inputmode="email" required value="' + esc(prefill || "") + '"></label>' +
      '<button class="btn btn-gold" type="submit">Email me a code</button>' +
      '<p class="m-msg" id="m-msg" role="status" aria-live="polite"></p>' +
      '</form>' +
      '<p class="small muted">Not a member yet? <a href="join.html">Join BSAS</a>. Using a different email than the one on file? Ask <a href="mailto:membership@bsasnashville.com">membership@bsasnashville.com</a> to update it.</p>');
    var f = document.getElementById("m-email");
    f.email.focus();
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var email = f.email.value.trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { msg("Please type a full email address.", "bad"); return; }
      busy(f, true); msg("");
      call({ action: "requestCode", email: email }).then(function (r) {
        busy(f, false);
        if (r.ok || r.error === "wait") codeStep(email, r.message);
        else msg(r.message || "That didn't work. Please try again.", "bad");
      }).catch(function () { busy(f, false); msg("Couldn't reach the sign-in service. Please try again in a minute.", "bad"); });
    });
  }

  /* ---------- Step 2: code ---------- */
  function codeStep(email, note) {
    show('<form class="offer-form m-form" id="m-code" novalidate>' +
      '<h2 style="margin:0">Check your email</h2>' +
      '<p class="muted" style="margin:0">' + esc(note || "") + '</p>' +
      '<label>6-digit code<input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="7" pattern="[0-9 ]*" required class="m-code"></label>' +
      '<button class="btn btn-gold" type="submit">Sign in</button>' +
      '<p class="m-msg" id="m-msg" role="status" aria-live="polite"></p>' +
      '<p class="small muted" style="margin:0">Sent to <b>' + esc(email) + '</b>. <a href="#" id="m-back">Use a different email or send a new code</a></p>' +
      '</form>');
    var f = document.getElementById("m-code");
    f.code.focus();
    document.getElementById("m-back").addEventListener("click", function (e) { e.preventDefault(); emailStep(email); });
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var code = f.code.value.replace(/\D/g, "");
      if (code.length !== 6) { msg("The code is 6 numbers.", "bad"); return; }
      busy(f, true); msg("");
      call({ action: "verifyCode", email: email, code: code }).then(function (r) {
        busy(f, false);
        if (!r.ok) { msg(r.message || "That code didn't work.", "bad"); return; }
        savePass({ token: r.token, expires: r.expires, name: r.name, role: r.role, jobs: r.jobs || [], email: email.toLowerCase() });
        // Came here from another members page (e.g. Share a photo)? Go back there.
        var next = new URLSearchParams(location.search).get("next");
        if (next && /^[\w-]+\.html(#[\w=-]*)?$/.test(next)) { location.href = next; return; }
        loadHub();
      }).catch(function () { busy(f, false); msg("Couldn't reach the sign-in service. Please try again in a minute.", "bad"); });
    });
  }

  /* ---------- Signed in ---------- */
  function loadHub() {
    var pass = getPass();
    if (!pass) return emailStep();
    show('<p class="loading">Loading the members area…</p>');
    call({ action: "content", token: pass.token }).then(function (r) {
      if (!r.ok) { signOut(); emailStep(pass.email); msg(r.message || "Please sign in again.", "bad"); return; }
      pass.role = r.role; pass.name = r.name; pass.jobs = r.jobs || []; savePass(pass);
      hub(r, pass);
    }).catch(function () {
      show('<p class="stub">Couldn\'t reach the members area just now. Please try again in a minute.</p>');
    });
  }

  function hub(r, pass) {
    var admin = (r.jobs && r.jobs.length > 0) || r.role === "admin";
    var html = '<div class="m-who"><span>Signed in as <b>' + esc(r.name || r.email) + '</b>' + (admin ? ' <span class="status go">Site Admin</span>' : "") + '</span>' +
      '<button class="btn btn-ghost" id="m-out" type="button">Sign out</button></div>' +
      '<div class="cards">' +
      ' <a class="card m-card" href="#loaners"><span class="k">Borrow</span><h3>Loaner equipment</h3><p class="muted">Telescopes, binoculars and more you can borrow from the club.</p></a>' +
      ' <a class="card m-card" href="#permit"><span class="k">Observe</span><h3>Natchez Trace permit</h3><p class="muted">The club permit for darker spots along the Trace after hours.</p></a>' +
      ' <a class="card m-card" href="share-photo.html"><span class="k">Share</span><h3>Share a photo</h3><p class="muted">Add an astrophoto or a club event photo to the members\' gallery. It could be the next Photo of the month.</p></a>' +
      ' <a class="card m-card" href="directory.html"><span class="k">Meet</span><h3>Member directory</h3><p class="muted">Find fellow members: what they observe or photograph, and how to reach them if they\'ve chosen to share.</p></a>' +
      ' <a class="card m-card" href="profile.html"><span class="k">You</span><h3>My profile</h3><p class="muted">Add a photo, a short bio and links, and choose what other members can see. Or keep it private.</p></a>' +
      (admin ? ' <a class="card m-card" href="admin.html"><span class="k">Manage</span><h3>Site Admin</h3><p class="muted">Manage the website pages you look after: calendar, members, loaners, permit, leadership, links, FAQ and photos.</p></a>' : "") +
      '</div>' + loanersHtml(r.loaners) + permitHtml(r.permit);
    show(html);
    document.getElementById("m-out").addEventListener("click", function () { signOut(); emailStep(); });
    var pb = document.getElementById("m-permit-btn");
    if (pb) pb.addEventListener("click", function () { getPermit(pb, pass); });
    if (location.hash) { var t = document.getElementById(location.hash.slice(1)); if (t) t.scrollIntoView(); }
  }

  function loanersHtml(L) {
    L = L || {};
    var cols = L.columns || [], rows = L.rows || [];
    var si = cols.map(function (c) { return c.toLowerCase(); }).indexOf("status");
    var items = rows.map(function (row) {
      var status = si >= 0 ? row[si] : "";
      var cls = /avail|in\b|ready|yes/i.test(status) ? "go" : /loan|out|repair|no\b|away/i.test(status) ? "watch" : "pending";
      var rest = cols.map(function (c, i) {
        if (i === 0 || i === si || !String(row[i] || "").trim()) return "";
        return '<li><span class="muted">' + esc(c) + ':</span> ' + esc(row[i]) + "</li>";
      }).join("");
      return '<div class="card"><h3>' + esc(row[0]) + "</h3>" + (status ? '<p style="margin:0 0 8px"><span class="status ' + cls + '">' + esc(status) + "</span></p>" : "") +
        (rest ? '<ul class="plain small">' + rest + "</ul>" : "") + "</div>";
    }).join("");
    var how = L.contact
      ? '<p>To borrow something, email <a href="mailto:' + esc(L.contact) + '?subject=' + encodeURIComponent("Loaner request") + '">' + esc(L.contact) + "</a> with the item and when you can pick it up.</p>"
      : "";
    return '<section class="m-sec" id="loaners"><h2>Loaner equipment</h2>' + (L.note ? "<p>" + esc(L.note) + "</p>" : "") + how +
      (items ? '<div class="cards">' + items + "</div>" : '<p class="muted">The equipment list hasn\'t been filled in yet.</p>') + "</section>";
  }

  function permitHtml(P) {
    P = P || {};
    return '<section class="m-sec" id="permit"><h2>Natchez Trace permit</h2>' +
      (P.note ? "<p>" + esc(P.note) + "</p>" : "<p>Carry a copy of the club permit when you observe from the Trace's pull-offs after hours.</p>") +
      (P.available ? '<p><button class="btn btn-gold" id="m-permit-btn" type="button">Download the permit</button></p><p class="m-msg" id="m-permit-msg" role="status" aria-live="polite"></p>'
                   : '<p class="muted">The permit hasn\'t been added yet. Ask an officer.</p>') + "</section>";
  }

  function getPermit(btn, pass) {
    var out = document.getElementById("m-permit-msg");
    btn.disabled = true; out.textContent = "Getting the permit…";
    call({ action: "permit", token: pass.token }).then(function (r) {
      btn.disabled = false;
      if (!r.ok) { out.textContent = r.message || "Couldn't get the permit."; return; }
      var bin = atob(r.data), bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      var url = URL.createObjectURL(new Blob([bytes], { type: r.mimeType }));
      var a = document.createElement("a"); a.href = url; a.download = r.name; document.body.appendChild(a); a.click(); a.remove();
      out.innerHTML = 'Downloaded <b>' + esc(r.name) + '</b>. <a href="' + url + '" target="_blank" rel="noopener">Open it</a>';
    }).catch(function () { btn.disabled = false; out.textContent = "Couldn't reach the members area. Please try again."; });
  }

  if (!cfg.scriptUrl) {
    show('<div class="stub"><b>Coming soon:</b> members sign-in is being set up.</div>');
    return;
  }
  if (getPass()) loadHub(); else emailStep();
})();
