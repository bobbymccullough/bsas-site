/* For officers page.
   1. Shows the page to officers signed in through the Members area (role "admin" in the Members Sheet).
      This is a convenience: the Google files themselves stay locked by Google sharing.
   2. Fills in the links to the club's Google files from config.js (admin: {...}).
      A link that isn't set up yet is greyed out and says so. */
(function () {
  "use strict";
  var C = window.BSAS_CONFIG || {}, a = C.admin || {};
  document.querySelectorAll("[data-admin]").forEach(function (el) {
    var url = a[el.getAttribute("data-admin")];
    if (url) { el.href = url; el.target = "_blank"; el.rel = "noopener"; }
    else {
      el.removeAttribute("href"); el.setAttribute("aria-disabled", "true");
      el.style.opacity = ".55"; el.title = "Not set up yet";
      el.textContent += " (not set up yet)";
    }
  });

  var M = window.BSAS_MEMBERS, gate = document.getElementById("admin-gate"), body = document.getElementById("admin-body");
  if (!M || !gate || !body || !(C.members || {}).scriptUrl) return;   // sign-in not set up yet: page shows as before
  function block(text) {
    body.hidden = true;
    gate.innerHTML = '<div class="stub" style="margin-bottom:22px">' + text + ' <a class="btn btn-gold" href="members.html" style="margin-left:8px">Go to members sign-in</a></div>';
  }
  var pass = M.getPass();
  if (!pass) return block("<b>Officers only.</b> Sign in with your club email to see this page.");
  body.hidden = true;
  gate.innerHTML = '<p class="loading">Checking your sign-in…</p>';
  M.call({ action: "content", token: pass.token }).then(function (r) {
    if (r.ok && r.role === "admin") { gate.innerHTML = ""; body.hidden = false; return; }
    if (!r.ok) M.signOut();
    block(r.ok ? "<b>Officers only.</b> You're signed in as a member. If you're an officer, ask to have your role set to admin."
               : "<b>Officers only.</b> Please sign in again.");
  }).catch(function () { block("Couldn't check your sign-in just now. Please try again in a minute."); });
})();
