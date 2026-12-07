/* "Tell us you'd like to help" volunteer form.
   Sends the request to the club's Google script (config.js members.scriptUrl), which saves it to a Sheet and
   emails the volunteer coordinator. No email address is kept in the website. If the script isn't set up or can't be
   reached, the person is offered an email to the club's public contact address instead. */
(function () {
  "use strict";
  var C = window.BSAS_CONFIG || {}, f = document.getElementById("volunteer-form"), msg = document.getElementById("volunteer-msg");
  if (!f) return;
  var opened = Date.now(), email = C.contactEmail || "info@bsasnashville.com";

  function say(text, bad) { msg.textContent = text; msg.className = "m-msg" + (bad ? " bad" : ""); }
  function fallback(why) {
    msg.className = "m-msg bad"; msg.innerHTML = "";
    msg.appendChild(document.createTextNode(why + " Please "));
    var a = document.createElement("a"); a.href = "mailto:" + email + "?subject=" + encodeURIComponent("Volunteering");
    a.textContent = "email us at " + email; msg.appendChild(a); msg.appendChild(document.createTextNode(" instead."));
  }

  f.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!f.checkValidity()) { f.reportValidity(); return; }
    if (!(C.members || {}).scriptUrl) { fallback("The volunteer form isn't switched on yet."); return; }
    var fields = {}, d = new FormData(f);
    d.forEach(function (v, k) { if (k === "ways") (fields.ways = fields.ways || []).push(v); else fields[k] = v; });
    var btn = f.querySelector("button[type=submit]"); btn.disabled = true; say("Sending…");
    fetch(C.members.scriptUrl, { method: "POST", redirect: "follow", body: JSON.stringify({ action: "volunteer", fields: fields, opened: opened }) })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (r) {
        if (r && r.ok) {
          f.innerHTML = '<div class="stub"><b>Thank you!</b> Your message is in. A BSAS member will email you soon. ' +
            'If you don\'t hear back within a week, please <a href="mailto:' + email + '">email us</a>.</div>';
        } else if (r && (r.error === "invalid" || r.error === "busy")) { btn.disabled = false; say(r.message, true); }
        else { btn.disabled = false; fallback((r && r.message) || "Something went wrong."); }
      })
      .catch(function () { btn.disabled = false; fallback("We couldn't send that just now."); });
  });
})();
