/* The "BSAS Sky Events" Google Calendar.
   A nightly Google script (apps-script/sky-sync.gs) keeps one all-day event per date called
   "Comets and asteroids in view", listing what COBS and NASA JPL say is up from Nashville.
   Officers can also add their own sky notes to that calendar; those show in the month list.
   If the calendar isn't set up or can't be reached, the site just shows what it works out itself. */
(function () {
  "use strict";
  var B = window.BSAS, CFG = window.BSAS_CONFIG, A = window.Astronomy, S = B.sky;
  var obs = new A.Observer(CFG.site.latitude, CFG.site.longitude, CFG.site.elevationMeters);
  var DIRS = ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"];

  function conf() {
    var g = (CFG.skyEvents && CFG.skyEvents.google) || {};
    return { calendarId: g.calendarId, apiKey: g.apiKey || (CFG.events.google && CFG.events.google.apiKey) };
  }
  S.feedConfigured = function () { var c = conf(); return !!(c.calendarId && c.apiKey); };

  /* Returns a promise of { notes: [officer sky notes as list entries], inView: [{ date, objects }] }. */
  S.loadFeed = function (from, to) {
    var c = conf(), empty = { notes: [], inView: [] };
    if (!c.calendarId || !c.apiKey) return Promise.resolve(empty);
    var url = "https://www.googleapis.com/calendar/v3/calendars/" + encodeURIComponent(c.calendarId) +
      "/events?singleEvents=true&orderBy=startTime&maxResults=250&timeMin=" + encodeURIComponent(from.toISOString()) +
      "&timeMax=" + encodeURIComponent(to.toISOString()) + "&key=" + encodeURIComponent(c.apiKey);
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error("Sky Events calendar " + r.status);
      return r.json();
    }).then(function (j) {
      var out = { notes: [], inView: [] };
      (j.items || []).forEach(function (raw) {
        var allDay = !!(raw.start && raw.start.date && !raw.start.dateTime), date;
        if (allDay) { var a = raw.start.date.split("-").map(Number); date = B.zonedToDate(a[0], a[1], a[2], 12, 0); }
        else date = new Date(raw.start.dateTime);
        var desc = (raw.description || "").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "");
        if (/^comets and asteroids in view$/i.test((raw.summary || "").trim())) {
          var objects = [];
          desc.split("\n").forEach(function (l) {
            var p = l.split("|").map(function (x) { return x.trim(); });
            if ((p[0] === "COMET" || p[0] === "ASTEROID") && p.length >= 5) {
              var name = p[0] === "ASTEROID" ? p[1].replace(/\s*\([^)]*\)\s*$/, "") : p[1];   // "4 Vesta (A807 FA)" -> "4 Vesta"
              objects.push({ kind: p[0].toLowerCase(), name: name, mag: +p[2], ra: +p[3], dec: +p[4], trend: p[5] || "" });
            }
          });
          out.inView.push({ date: date, objects: objects });
        } else {
          out.notes.push({ date: date, allDay: allDay, title: raw.summary || "Sky event", note: desc.split("\n")[0].slice(0, 220), fromFeed: true });
        }
      });
      return out;
    }).catch(function (err) { console.warn("Sky Events calendar unavailable:", err); return empty; });
  };

  // The list nearest a date: tonight's if there is one, else the next, else the latest before it.
  S.inViewFor = function (inView, date) {
    var k = B.dayKey(date), after = null, before = null;
    inView.forEach(function (v) {
      var vk = B.dayKey(v.date);
      if (vk >= k && (!after || v.date < after.date)) after = v;
      if (vk < k && (!before || v.date > before.date)) before = v;
    });
    var v = after || before;
    return v && Math.abs(v.date - date) < 8 * 864e5 ? v : null;   // too far off to be useful
  };

  /* When and where to look for one object on the night of `date`. */
  S.describeObject = function (o, date) {
    var n = S.night(date);
    var a = n.dark || n.civilDusk, b = n.darkEnd || n.civilDawn;
    var best = null;
    if (a && b) {
      for (var t = a.getTime(); t <= b.getTime(); t += 15 * 6e4) {
        var h = A.Horizon(new Date(t), obs, o.ra, o.dec, "normal");
        if (!best || h.altitude > best.alt) best = { t: new Date(t), alt: h.altitude, az: h.azimuth };
      }
    }
    var gear = o.kind === "comet"
      ? (o.mag <= 5 ? "Naked eye from a dark site" : o.mag <= 8 ? "Binoculars" : "Small telescope")
      : (o.mag <= 6 ? "Binoculars (just naked eye from a dark site)" : o.mag <= 8 ? "Binoculars" : "Small telescope");
    var where = "";
    if (best && best.alt > 10) {
      var dir = DIRS[Math.round(((best.az % 360) + 360) % 360 / 45) % 8];
      where = "best around " + B.time(best.t) + ", " + (best.alt > 60 ? "high " : best.alt < 30 ? "low " : "") + "in the " + dir;
    } else where = "low in the sky, best near the start or end of the night";
    return { gear: gear, where: where, con: A.Constellation(o.ra, o.dec).name };
  };
})();
