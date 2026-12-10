/* Admin guide page: shown only to signed-in admins (Role "admin").
   A convenience, not security: the repository is public, so the guide holds no private data
   (see tools/admin_guide.py). Links to the club's Google files are filled in by admin.js from config.js. */
(function () {
  "use strict";
  var C = window.BSAS_CONFIG || {}, M = window.BSAS_MEMBERS,
      gate = document.getElementById("guide-gate"), body = document.getElementById("guide-body");
  if (!gate || !body) return;
  function block(text) {
    body.hidden = true;
    gate.innerHTML = '<div class="stub" style="margin-bottom:22px">' + text + ' <a class="btn btn-gold" href="members.html" style="margin-left:8px">Go to members sign-in</a></div>';
  }
  function jumpToHash() { if (location.hash) { var el = document.getElementById(location.hash.slice(1)); if (el) el.scrollIntoView(); } }
  if (!M || !(C.members || {}).scriptUrl) { body.hidden = false; return; }   // sign-in not set up yet: show as is
  var pass = M.getPass();
  if (!pass) return block("<b>Admin guide.</b> Sign in with your club email to see this page.");
  gate.innerHTML = '<p class="loading">Checking your sign-in…</p>';
  M.call({ action: "content", token: pass.token }).then(function (r) {
    var jobs = (r.ok && r.jobs) || [], admin = r.ok && (r.role === "admin" || jobs.indexOf("admin") >= 0);
    if (admin) { gate.innerHTML = ""; body.hidden = false; setTimeout(jumpToHash, 50); return; }
    if (!r.ok) M.signOut();
    block(r.ok ? "<b>The admin guide is for admins.</b> Other officers: the cards on <a href=\"admin.html\">Site Admin</a> explain your job." : "<b>Admin guide.</b> Please sign in again.");
  }).catch(function () { block("Couldn't check your sign-in just now. Please try again in a minute."); });
})();
