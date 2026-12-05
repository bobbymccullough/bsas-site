/* Occultations, comets and asteroids from the "BSAS Sky Events" Google Calendar.
   A nightly Google script (apps-script/sky-sync.gs) copies them there from In-The-Sky.org.
   If the calendar isn't set up or can't be reached, the site simply shows the events it
   works out itself. */
(function () {
  "use strict";
  var B = window.BSAS, CFG = window.BSAS_CONFIG, S = B.sky;

  function conf() {
    var g = (CFG.skyEvents && CFG.skyEvents.google) || {};
    return { calendarId: g.calendarId, apiKey: g.apiKey || (CFG.events.google && CFG.events.google.apiKey) };
  }
  S.feedConfigured = function () { var c = conf(); return !!(c.calendarId && c.apiKey); };

  function kindOf(title) {
    if (/occult/i.test(title)) return "occultation";
    if (/comet/i.test(title)) return "comet";
    if (/asteroid|dwarf planet|ceres|vesta|pallas|juno/i.test(title)) return "asteroid";
    if (/transit/i.test(title)) return "transit";
    return "other";
  }

  // Returns a promise of [{ date, allDay, title, note, url, kind, fromFeed: true }].
  S.loadFeed = function (from, to) {
    var c = conf();
    if (!c.calendarId || !c.apiKey) return Promise.resolve([]);
    var url = "https://www.googleapis.com/calendar/v3/calendars/" + encodeURIComponent(c.calendarId) +
      "/events?singleEvents=true&orderBy=startTime&maxResults=250&timeMin=" + encodeURIComponent(from.toISOString()) +
      "&timeMax=" + encodeURIComponent(to.toISOString()) + "&key=" + encodeURIComponent(c.apiKey);
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error("Sky Events calendar " + r.status);
      return r.json();
    }).then(function (j) {
      return (j.items || []).map(function (raw) {
        var allDay = !!(raw.start && raw.start.date && !raw.start.dateTime), date;
        if (allDay) { var a = raw.start.date.split("-").map(Number); date = B.zonedToDate(a[0], a[1], a[2], 12, 0); }
        else date = new Date(raw.start.dateTime);
        var desc = (raw.description || "").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "");
        var lines = desc.split("\n").map(function (l) { return l.trim(); }).filter(Boolean);
        var link = "", text = [];
        lines.forEach(function (l) {
          var m = l.match(/^More:\s*(https?:\/\/\S+)/i);
          if (m) link = m[1];
          else if (!/^from in-the-sky\.org$|^\(copied every night/i.test(l)) text.push(l);
        });
        var note = text.join(" ");
        var first = note.match(/^.{20,220}?[.!?](\s|$)/);       // first sentence is plenty
        return { date: date, allDay: allDay, title: raw.summary || "Sky event", note: first ? first[0].trim() : note.slice(0, 220),
          url: link, kind: kindOf(raw.summary || ""), fromFeed: true };
      });
    }).catch(function (err) { console.warn("Sky Events calendar unavailable:", err); return []; });
  };
})();
