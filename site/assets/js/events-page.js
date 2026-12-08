/* Events page: every upcoming event, grouped by month, with simple filters. */
(function () {
  "use strict";
  var B = window.BSAS, esc = B.esc;
  function rowHTML(ev) {
    var sub = [B.dayName(ev.start) + " " + B.timeRange(ev), B.placeName(ev)].concat(ev.online ? ["also on Zoom"] : []).join(" · ");
    return '<li class="ev-row' + (ev.status === "CANCELLED" ? " is-cancelled" : "") + '"><div class="date">' + B.monthShort(ev.start) + "<b>" + B.dayNum(ev.start) + "</b></div>" +
      '<div><a class="title" href="' + esc(B.eventUrl(ev)) + '">' + esc(ev.title) + "</a>" + B.sourceTag(ev) +
      '<div class="sub">' + esc(sub) + "</div></div>" +
      '<div class="right">' + (B.statusBadge(ev) || '<span class="tag-kind">' + (ev.kind === "meeting" ? "Meeting" : "Event") + "</span>") + "</div></li>";
  }
  document.addEventListener("DOMContentLoaded", function () {
    var root = document.getElementById("events-all");
    // Members: a way in, then straight back here
    if ((window.BSAS_CONFIG.members || {}).scriptUrl) {
      var note = document.createElement("p");
      note.className = "small muted";
      note.style.margin = "0 0 14px";
      note.innerHTML = B.isMember() ? "You're signed in, so member-only events are included in this list."
        : 'BSAS also holds member-only events, such as dark-sky nights at private sites. You must be a signed-in member to see them. <a href="members.html?next=events.html">Members: sign in here</a>, or <a href="join.html">join the club</a>.';
      root.parentNode.insertBefore(note, root);
    }
    B.loadEvents().then(function (res) {
      document.getElementById("events-src").textContent = res.note;
      var lead = document.getElementById("status-lead"); if (lead) lead.textContent = B.statusLead();
      function draw(f) {
        var list = res.events.filter(function (e) {
          if (f === "all") return true;
          if (f === "members") return e.membersOnly || e.source === "MEMBER ONLY";
          if (e.membersOnly || e.source === "MEMBER ONLY") return false;
          if (f === "observing") return B.isStarParty(e);
          if (f === "other") return e.kind !== "meeting" && !B.isStarParty(e);
          return e.kind === f;
        });
        if (!list.length) { root.innerHTML = '<p class="muted">No events of this kind on the calendar yet.</p>'; return; }
        var html = "", month = "";
        function isClub(e) { return e.source === "BSAS" && e.status !== "CANCELLED"; }
        var club = list.filter(isClub).slice(0, 3), note = "";
        if (!club.length && f !== "all") {
          club = res.events.filter(isClub).slice(0, 1);
          if (club.length) note = '<p class="small muted" style="margin:0 0 8px">No BSAS events match this filter. Next BSAS event overall:</p>';
        }
        if (club.length) html += '<div class="bsas-hl"><h2 class="month-h" style="margin-top:0">Next BSAS events</h2>' + note + '<ul class="ev-list">' + club.map(rowHTML).join("") + '</ul></div><h2 class="month-h">' + (f === "all" ? "All upcoming events" : "Upcoming events for this filter") + '</h2>';
        list.forEach(function (e) {
          var m = B.monthYear(e.start);
          if (m !== month) { html += (month ? "</ul>" : "") + '<h3 class="sub-h">' + esc(m) + '</h3><ul class="ev-list">'; month = m; }
          html += rowHTML(e);
        });
        root.innerHTML = html + "</ul>";
      }
      var want = (new URLSearchParams(location.search).get("filter") || "all").toLowerCase();
      if (want === "star-parties") want = "observing";
      var btn = document.querySelector('.filters button[data-f="' + want + '"]');
      if (!btn) { btn = document.querySelector('.filters button[data-f="all"]'); want = "all"; }
      document.querySelectorAll(".filters button").forEach(function (x) { x.setAttribute("aria-pressed", x === btn ? "true" : "false"); });
      draw(want);
      document.querySelectorAll(".filters button").forEach(function (b) {
        b.addEventListener("click", function () {
          document.querySelectorAll(".filters button").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
          draw(b.getAttribute("data-f"));
        });
      });
    });
  });
})();
