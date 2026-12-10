/* Event detail page: built from the calendar entry plus standard text written once. */
(function () {
  "use strict";
  var B = window.BSAS, esc = B.esc;

  var STAR_PARTY = {
    expect: ["Members set up telescopes; walk up and take a look", "No tickets or registration needed", "Kids and friendly dogs are welcome; keep them close to the scopes in the dark"],
    bring: ["Warm layers: dress for 20 degrees colder than the forecast", "A red flashlight, if you have one; no white lights near the scopes", "A chair, and binoculars if you own them",
      'Optional: the free <a href="https://stellarium.com/products" target="_blank" rel="noopener noreferrer">Stellarium Mobile</a> sky-map app on your phone (<a href="https://apps.apple.com/app/id1458716890" target="_blank" rel="noopener noreferrer">iPhone</a> · <a href="https://play.google.com/store/apps/details?id=com.noctuasoftware.stellarium_free" target="_blank" rel="noopener noreferrer">Android</a>). Turn on its red night mode so it won\'t spoil your eyes in the dark']
  };
  var MEETING = {
    expect: ["A talk on an astronomy topic, plus club news", "Time to chat with members about gear and observing", "Visitors are always welcome"],
    bring: ["Questions about your telescope or what to buy", "Nothing else; just come along"]
  };

  document.addEventListener("DOMContentLoaded", function () {
    var root = document.getElementById("event-root");
    var id = B.params.get("id");
    B.loadEvents().then(function (res) {
      var ev = id ? res.all.filter(function (e) { return e.id === id; })[0] : res.events[0];
      if (!ev) { root.innerHTML = "<h1>Event not found</h1><p><a href=\"events.html\">See all events</a></p>" + (B.isMember() ? "" : "<p class=\"muted\">Looking for a members-only event? <a href=\"members.html\">Sign in</a> and open the link again.</p>"); return; }
      document.title = ev.title + " · " + B.shortDate(ev.start) + " · BSAS";
      var std = ev.kind === "meeting" && ev.source === "BSAS" ? MEETING : STAR_PARTY;   // the meeting text is about BSAS meetings only
      // Member-led events say who can come and whether to sign up in their own description
      if (ev.source !== "BSAS") std = { expect: std.expect.filter(function (x) { return !/registration/i.test(x); }), bring: std.bring };
      var cancelled = ev.status === "CANCELLED";
      var streamed = B.streamOn && ev.kind === "meeting" && !cancelled && ev.end >= B.now();
      var eyebrow = ev.source === "MEMBER ONLY" ? "Members only" : ev.membersOnly ? "Members' night" : ev.source === "NON-BSAS" ? (B.isStarParty(ev) ? "Star party run by another group" : "Event run by another group") : ev.kind === "meeting" ? "Member meeting · public welcome" :  B.isStarParty(ev) ? "Public star party · free, all ages" : "Club event";
      var map = ev.membersOnly ? "" : B.mapEmbed(ev);

      var html = '<p class="small"><a href="events.html">&larr; All events</a></p><div class="evpage"><div>' +
        '<div class="eyebrow">' + esc(eyebrow) + "</div><h1 style=\"font-size:clamp(30px,4vw,44px);margin:10px 0 12px\">" + esc(ev.title) + "</h1>" +
        '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">' + B.statusBadge(ev, true) + B.sourceTag(ev) + "</div>" +
        (cancelled ? '<p class="cancel-note">This event is cancelled. Please don\'t make the trip.</p>' : "") +
        '<dl class="meta"><dt>When</dt><dd>' + esc(B.longDate(ev.start)) + " · " + esc(B.timeRange(ev)) + "</dd><dt>Where</dt><dd>" + esc(ev.location || "To be announced") + "</dd>" +
        (ev.online ? "<dt>Online</dt><dd>Also on Zoom (link sent to the club Google Group)</dd>" : "") +
        (streamed ? '<dt>Watch</dt><dd>Streamed live on YouTube: <a href="live.html">watch it here on our website</a></dd>' : "") + "</dl>" +
        (ev.description ? '<p style="white-space:pre-line">' + B.linkify(ev.description) + "</p>" : "") +
        (ev.noStatus ? "" : '<div class="prose"><h2 style="font-size:22px">What to expect</h2><ul>' + std.expect.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>" +
        '<h2 style="font-size:22px">What to bring</h2><ul>' + std.bring.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul></div>") +
        (ev.kind === "observing" && !ev.membersOnly && !ev.noStatus ? '<div class="help"><b>Got a new telescope?</b> Bring it and come 30 minutes early. Members will help you set it up and find your first targets.</div>' : "") +
        "</div><aside class=\"evside\">" +
        (map ? '<div class="map-box" style="min-height:240px">' + map + '<div class="map-cap">' + esc(B.placeName(ev)) + "</div></div>" : "") +
        (streamed && B.liveMeeting([ev], B.now()) ? '<a class="btn btn-gold" href="live.html"><span class="live-dot" aria-hidden="true"></span>Watch live now</a>' : "") +
        (!cancelled && !ev.membersOnly ? '<a class="btn btn-primary" href="' + esc(B.directionsUrl(ev)) + '" target="_blank" rel="noopener">Get directions</a>' : "") +
        (!cancelled ? '<a class="btn btn-ghost" href="' + esc(B.googleCalUrl(ev)) + '" target="_blank" rel="noopener">Add to Google Calendar</a>' +
          '<a class="btn btn-ghost" download="bsas-event.ics" href="' + B.icsDownload(ev) + '">Add to Apple or Outlook calendar</a>' : "") +
        '<button class="btn btn-ghost" type="button" id="share-btn">Share this event</button>' +
        '<div data-fc></div>' +
        '<div class="tsky" id="ev-sky"><h3 style="font-size:18px">Sky that night</h3><p class="loading">Working it out…</p></div>' +
        "</aside></div>";
      root.innerHTML = html;

      B.fillForecast(root, ev);
      // Work out the sky for the event's own spot: where is it, and how dark is it there?
      var bm = (ev.description || "").match(/\bbortle(?:\s*(?:class|scale))?\s*[:#]?\s*([1-9])\b/i);
      var skyP = ev.membersOnly || !ev.location ? Promise.resolve(null) : Promise.race([B.geocode(ev), new Promise(function (r) { setTimeout(r, 5000, null); })]);
      skyP.then(function (ll) {
      try {
        var bortle = bm ? +bm[1] : ll ? B.sky.bortleGuess(ll[0], ll[1]) : null;
        var run = function (fn) { return ll ? B.sky.withPlace(ll[0], ll[1], fn) : fn(); };
        var n = run(function () { return B.sky.night(ev.start); });
        var deep = run(function () { return B.sky.deepSky(n, 3, { bortle: bortle }); });
        var where = !ll ? (ev.location && !ev.membersOnly ? "Shown for Nashville; we couldn't find this address on the map." : "Shown for Nashville.") :
          "Worked out for " + esc(B.placeName(ev)) + ".";
        var dark = !bortle ? "" : "<dt>Sky glow</dt><dd>About <b>Bortle " + bortle + "</b>" + (bm ? " (set by the organizer)" : " (our estimate from the distance to downtown Nashville)") +
          "<br><span class=\"small\">Faintest stars by eye: about magnitude " + [0, 7.6, 7.1, 6.6, 6.2, 5.6, 5.1, 4.6, 4.1, 3.6][bortle] + ". " +
          (ll ? '<a href="https://www.lightpollutionmap.info/#zoom=10.00&lat=' + ll[0].toFixed(4) + "&lon=" + ll[1].toFixed(4) + '" target="_blank" rel="noopener">Check the light pollution map</a>' : "") + "</span></dd>";
        document.getElementById("ev-sky").innerHTML = '<h3 style="font-size:18px">Sky that night <span class="tag-sky">SKY</span></h3>' +
          '<div class="moonrow">' + B.sky.moonSVG(n.moon.phaseDeg, 44) + "<div><b>" + esc(n.moon.name) + ", " + Math.round(n.moon.lit * 100) + "% lit</b><br>" + esc(n.moon.summary) + "</div></div>" +
          "<p class=\"small\" style=\"margin:0 0 8px\">" + where + "</p><dl>" + B.sky.darknessRows(n, esc) + dark +
          "<dt>Planets</dt><dd>" + (n.planets.filter(function (p) { return p.first < ev.end; }).map(function (p) { return "<b style=\"color:#fff\">" + esc(p.name) + "</b> " + esc(p.text); }).join("<br>") || "None bright during the event") + "</dd>" +
          "<dt>Deep sky</dt><dd>" + B.sky.deepSkyHTML(deep, esc) + "</dd></dl>";
      } catch (e) { console.error(e); document.getElementById("ev-sky").innerHTML = ""; }
      });

      document.getElementById("share-btn").addEventListener("click", function () {
        var data = { title: ev.title, text: ev.title + ", " + B.shortDate(ev.start) + " · BSAS", url: location.href };
        if (navigator.share) { navigator.share(data).catch(function () {}); return; }
        var b = this;
        (navigator.clipboard ? navigator.clipboard.writeText(location.href) : Promise.reject()).then(function () { b.textContent = "Link copied"; })
          .catch(function () { b.textContent = "Copy the address bar to share"; });
      });
    });
  });
})();
