/* "Request a star party or talk" form.
   Sends the request to the club's Google script (config.js members.scriptUrl), which saves it to a Sheet and
   emails the outreach officer. No email address is kept in the website. If the script isn't set up or can't be
   reached, the person is offered an email to the club's public contact address instead. */
(function () {
  "use strict";
  var C = window.BSAS_CONFIG || {}, f = document.getElementById("outreach-form"), msg = document.getElementById("outreach-msg");
  if (!f) return;
  var opened = Date.now(), email = C.contactEmail || "info@bsasnashville.com";
  var today = new Date(); today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
  f.elements.date.min = today.toISOString().slice(0, 10);

  function say(text, bad) { msg.textContent = text; msg.className = "m-msg" + (bad ? " bad" : ""); }
  function fallback(why) {
    msg.className = "m-msg bad"; msg.innerHTML = "";
    msg.appendChild(document.createTextNode(why + " Please "));
    var a = document.createElement("a"); a.href = "mailto:" + email + "?subject=" + encodeURIComponent("Star party or talk request");
    a.textContent = "email us at " + email; msg.appendChild(a); msg.appendChild(document.createTextNode(" instead."));
  }

  f.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!f.checkValidity()) { f.reportValidity(); return; }
    if (!(C.members || {}).scriptUrl) { fallback("The request form isn't switched on yet."); return; }
    var fields = {}, d = new FormData(f);
    d.forEach(function (v, k) { fields[k] = v; });
    var btn = f.querySelector("button[type=submit]"); btn.disabled = true; say("Sending…");
    fetch(C.members.scriptUrl, { method: "POST", redirect: "follow", body: JSON.stringify({ action: "outreach", fields: fields, opened: opened }) })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (r) {
        if (r && r.ok) {
          f.innerHTML = '<div class="stub"><b>Thank you!</b> Your request is in. A BSAS member will email you soon to talk it through. ' +
            'If you don\'t hear back within a week, please <a href="mailto:' + email + '">email us</a>.</div>';
        } else if (r && (r.error === "invalid" || r.error === "busy")) { btn.disabled = false; say(r.message, true); }
        else { btn.disabled = false; fallback((r && r.message) || "Something went wrong."); }
      })
      .catch(function () { btn.disabled = false; fallback("We couldn't send that just now."); });
  });
})();
