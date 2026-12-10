/* "Meet us" page: next meeting and next star party from the calendar, and the feedback form.
   The form goes to the club's Google script (config.js members.scriptUrl), which saves it to a Sheet and emails the
   address chosen in the Settings tab ("Feedback email"). No email address is kept in the website. If the script
   isn't set up or can't be reached, the person is offered an email to the club's public contact address instead. */
(function () {
  "use strict";
  var B = window.BSAS, C = window.BSAS_CONFIG || {}, esc = B.esc;
  var email = C.contactEmail || "info@bsasnashville.com";

  function line(ev) {
    if (!ev) return 'Nothing on the calendar yet. <a href="events.html">See all events</a>.';
    return '<a href="' + esc(B.eventUrl(ev)) + '"><b>' + esc(ev.title) + "</b></a><br>" + esc(B.longDate(ev.start) + " · " + B.timeRange(ev)) +
      (B.placeName(ev) ? "<br>" + esc(B.placeName(ev)) : "") + (B.statusBadge(ev) ? "<br>" + B.statusBadge(ev) : "");
  }
  document.addEventListener("DOMContentLoaded", function () {
    var m = document.getElementById("next-meeting"), s = document.getElementById("next-starparty");
    if (!m || !s) return;
    B.loadEvents().then(function (res) {
      var now = B.now(), up = res.events.filter(function (e) { return e.end >= now && e.status !== "CANCELLED" && !e.membersOnly && e.source !== "MEMBER ONLY"; });
      m.className = ""; s.className = "";
      m.innerHTML = line(up.filter(function (e) { return e.kind === "meeting"; })[0]);
      // Soonest star party; if a BSAS one falls on the same day, the BSAS one wins.
      var sp = up.filter(function (e) { return B.isStarParty(e); }), pick = sp[0];
      if (pick && pick.source !== "BSAS") {
        var club = sp.filter(function (e) { return e.source === "BSAS" && B.dayKey(e.start) === B.dayKey(pick.start); })[0];
        if (club) pick = club;
      }
      s.innerHTML = line(pick);
    }, function () {
      m.className = s.className = ""; m.innerHTML = s.innerHTML = '<a href="events.html">See the events page</a>.';
    });
  });

  var f = document.getElementById("feedback-form"), msg = document.getElementById("feedback-msg");
  if (!f) return;
  var opened = Date.now();
  function say(text, bad) { msg.textContent = text; msg.className = "m-msg" + (bad ? " bad" : ""); }
  function fallback(why) {
    msg.className = "m-msg bad"; msg.innerHTML = "";
    msg.appendChild(document.createTextNode(why + " Please "));
    var a = document.createElement("a"); a.href = "mailto:" + email + "?subject=" + encodeURIComponent("Feedback");
    a.textContent = "email us at " + email; msg.appendChild(a); msg.appendChild(document.createTextNode(" instead."));
  }
  f.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!f.checkValidity()) { f.reportValidity(); return; }
    if (!(C.members || {}).scriptUrl) { fallback("The feedback form isn't switched on yet."); return; }
    var fields = {}; new FormData(f).forEach(function (v, k) { fields[k] = v; });
    var btn = f.querySelector("button[type=submit]"); btn.disabled = true; say("Sending…");
    fetch(C.members.scriptUrl, { method: "POST", redirect: "follow", body: JSON.stringify({ action: "feedback", fields: fields, opened: opened }) })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (r) {
        if (r && r.ok) {
          f.innerHTML = '<div class="stub"><b>Thank you!</b> Your message is in. If you asked for a reply and don\'t hear back within a week, please <a href="mailto:' + email + '">email us</a>.</div>';
        } else if (r && (r.error === "invalid" || r.error === "busy")) { btn.disabled = false; say(r.message, true); }
        else { btn.disabled = false; fallback((r && r.message) || "Something went wrong."); }
      })
      .catch(function () { btn.disabled = false; fallback("We couldn't send that just now."); });
  });
})();
