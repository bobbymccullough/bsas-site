/* Site Admin page.
   1. Shows the page to people signed in through the Members area, with only the cards for their
      jobs (Role column of the Members Sheet: calendar, membership, loaners, permit, leadership,
      links, faq, photos, outreach, etiquette, or admin for all).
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
  var NAMES = { calendar: "calendar", membership: "membership", loaners: "loaner equipment", permit: "permit",
                leadership: "officers list", links: "links page", faq: "FAQ", photos: "photo of the month", outreach: "outreach requests", etiquette: "star party etiquette page" };
  // Show only the cards for this person's jobs. "admin" sees everything.
  function showJobs(jobs, name) {
    var all = jobs.indexOf("admin") >= 0;
    document.querySelectorAll("[data-job]").forEach(function (el) {
      el.hidden = !(all || jobs.indexOf(el.getAttribute("data-job")) >= 0);
    });
    var note = document.getElementById("admin-jobs");
    if (note) note.textContent = (name ? name + ", you" : "You") + (all ? " can see every job below." :
      " look after: " + jobs.map(function (j) { return NAMES[j] || j; }).join(", ") + ".");
  }
  function block(text) {
    body.hidden = true;
    gate.innerHTML = '<div class="stub" style="margin-bottom:22px">' + text + ' <a class="btn btn-gold" href="members.html" style="margin-left:8px">Go to members sign-in</a></div>';
  }
  var pass = M.getPass();
  if (!pass) return block("<b>Site Admin.</b> Sign in with your club email to see this page.");
  body.hidden = true;
  gate.innerHTML = '<p class="loading">Checking your sign-in…</p>';
  M.call({ action: "content", token: pass.token }).then(function (r) {
    var jobs = (r.ok && r.jobs) || (r.ok && r.role === "admin" ? ["admin"] : []);
    if (jobs.length) { showJobs(jobs, r.name); gate.innerHTML = ""; body.hidden = false; return; }
    if (!r.ok) M.signOut();
    block(r.ok ? "<b>Site Admin is for members with a website job.</b> You're signed in as a member. If you look after part of the site, ask the membership officer to add your job in the Role column."
               : "<b>Site Admin.</b> Please sign in again.");
  }).catch(function () { block("Couldn't check your sign-in just now. Please try again in a minute."); });
})();
