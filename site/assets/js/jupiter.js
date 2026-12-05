/* Jupiter's four big moons and the Great Red Spot, worked out in the visitor's browser
   with Astronomy Engine. Used by the Sky this month page.

   Moon events: a moon (or its shadow) crossing Jupiter's face, a moon hiding behind
   Jupiter, and a moon going dark in Jupiter's shadow. Times are for the moon's centre,
   so they can differ by a minute or two from printed tables.
   Great Red Spot: when it crosses the middle of the disk (best seen for about an hour
   either side). Its position drifts, so config.js holds the latest measured longitude. */
(function () {
  "use strict";
  var B = window.BSAS, CFG = window.BSAS_CONFIG, A = window.Astronomy, S = B.sky;
  var AU_KM = 149597870.7, C_AU_PER_DAY = 173.1446327;
  var R_EQ = 71492, R_POL = 66854;          // Jupiter radii, km
  var MOONS = [["io", "Io"], ["europa", "Europa"], ["ganymede", "Ganymede"], ["callisto", "Callisto"]];

  function dot(a, b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
  function unit(v) { var l = Math.sqrt(dot(v, v)); return { x: v.x / l, y: v.y / l, z: v.z / l }; }

  // Distance of a point (offset m from Jupiter's centre, km) from the centre of Jupiter's
  // outline as seen along direction u, in Jupiter radii (allowing for its flattening).
  function diskRadius(m, u, pole) {
    var k = dot(m, u), p = { x: m.x - k * u.x, y: m.y - k * u.y, z: m.z - k * u.z };
    var kp = dot(pole, u), np = unit({ x: pole.x - kp * u.x, y: pole.y - kp * u.y, z: pole.z - kp * u.z });
    var a = dot(p, np), b2 = dot(p, p) - a * a;
    // The polar radius seen at this tilt lies between the true polar and equatorial radii.
    var rp = Math.sqrt(R_POL * R_POL + (R_EQ * R_EQ - R_POL * R_POL) * kp * kp);
    return { r: Math.sqrt(b2 / (R_EQ * R_EQ) + (a * a) / (rp * rp)), front: k < 0 };
  }

  // State of each moon at one moment: which of the four things is happening.
  var POLE = null;   // Jupiter's pole barely moves; worked out once per search
  function stateAt(ms) {
    var t = new Date(ms);
    var J = A.GeoVector("Jupiter", t, true);                 // Earth to Jupiter, light-time corrected
    var lt = Math.sqrt(dot(J, J)) / C_AU_PER_DAY;           // days
    var back = new Date(ms - lt * 864e5);
    var moons = A.JupiterMoons(back);
    var H = A.HelioVector("Jupiter", back);                  // Sun to Jupiter
    var u = unit(J), s = unit(H), pole = POLE || (POLE = A.RotationAxis("Jupiter", back).north);
    var out = {};
    MOONS.forEach(function (mn) {
      var v = moons[mn[0]], m = { x: v.x * AU_KM, y: v.y * AU_KM, z: v.z * AU_KM };
      var e = diskRadius(m, u, pole), sh = diskRadius(m, s, pole);
      out[mn[0]] = {
        transit: e.front && e.r < 1,
        occult: !e.front && e.r < 1,
        shadow: sh.front && sh.r < 1,                        // between Sun and Jupiter: shadow on the clouds
        eclipse: !sh.front && sh.r < 1                       // behind Jupiter as seen from the Sun
      };
    });
    return out;
  }

  var WORDS = {
    transit: ["starts to cross Jupiter", "finishes crossing Jupiter"],
    shadow: ["'s shadow starts to cross Jupiter", "'s shadow leaves Jupiter"],
    occult: ["disappears behind Jupiter", "reappears from behind Jupiter"],
    eclipse: ["disappears into Jupiter's shadow", "reappears from Jupiter's shadow"]
  };

  // Can people in Nashville see it? Jupiter well up and the sky dark enough.
  function goodView(date) {
    return S.horiz("Jupiter", date).altitude >= 10 && S.horiz("Sun", date).altitude <= -8;
  }

  /* Moon events between two dates that are visible from Nashville.
     Returns [{ date, moon, kind, start (bool), text }], plus doubleShadows: [{from, to}]. */
  S.jupiterMoonEvents = function (from, to) {
    POLE = null;
    // Only look while Jupiter can be seen (checked every 10 minutes, with a little margin).
    var spans = [], span = null, look = 10 * 6e4;
    for (var g = from.getTime(); g <= to.getTime(); g += look) {
      if (goodView(new Date(g))) { if (!span) spans.push(span = { a: Math.max(from.getTime(), g - look), b: 0 }); span.b = Math.min(to.getTime(), g + look); }
      else span = null;
    }
    // Every moon event lasts well over 5 minutes, so 5-minute steps can't miss one.
    var step = 5 * 6e4, raw = [], dbl = [], dblCur = null;
    spans.forEach(function (sp) {
      var prev = stateAt(sp.a), prevT = sp.a;
      for (var tt = sp.a + step; tt <= sp.b + step - 1; tt += step) {
        if (tt > sp.b) tt = sp.b;
        var cur = stateAt(tt);
        MOONS.forEach(function (mn) {
          ["transit", "shadow", "occult", "eclipse"].forEach(function (kind) {
            var a = prev[mn[0]][kind], b = cur[mn[0]][kind];
            if (a === b) return;
            // Narrow the change down to a few seconds.
            var lo = prevT, hi = tt;
            for (var i = 0; i < 7; i++) {
              var mid = (lo + hi) / 2;
              if (stateAt(mid)[mn[0]][kind] === a) lo = mid; else hi = mid;
            }
            raw.push({ date: new Date(Math.round(hi / 6e4) * 6e4), moon: mn[1], key: mn[0], kind: kind, start: b });
          });
        });
        var shadows = MOONS.filter(function (mn) { return cur[mn[0]].shadow; }).map(function (mn) { return mn[1]; });
        if (shadows.length >= 2) { if (!dblCur) dblCur = { from: new Date(tt), moons: shadows }; dblCur.to = new Date(tt); }
        else if (dblCur) { dbl.push(dblCur); dblCur = null; }
        prev = cur; prevT = tt;
      }
      if (dblCur) { dbl.push(dblCur); dblCur = null; }
    });
    if (dblCur) dbl.push(dblCur);

    var events = raw.filter(function (e) {
      if (!goodView(e.date)) return false;
      // A moon going into or out of Jupiter's shadow can't be seen while it's behind Jupiter.
      if (e.kind === "eclipse" && stateAt(e.date.getTime())[e.key].occult) return false;
      return true;
    }).map(function (e) {
      var w = WORDS[e.kind][e.start ? 0 : 1];
      e.text = e.moon + (w.charAt(0) === "'" ? w : " " + w);
      return e;
    });
    // Keep only the part of each double shadow that can be seen, and only if it lasts 10 minutes or more.
    var doubles = [];
    dbl.forEach(function (d) {
      var a = null, b = null;
      for (var t = d.from.getTime(); t <= d.to.getTime(); t += 5 * 6e4) {
        if (goodView(new Date(t))) { if (!a) a = t; b = t; }
      }
      if (a && b - a >= 10 * 6e4) doubles.push({ from: new Date(a), to: new Date(b), moons: d.moons });
    });
    return { events: events, doubleShadows: doubles };
  };

  /* ---------- Great Red Spot ---------- */
  // Longitude of the middle of Jupiter's disk in "System II" (Meeus, Astronomical Algorithms ch. 43).
  S.jupiterCM2 = function (date) {
    var r_ = Math.PI / 180;
    var d = date.getTime() / 864e5 + 2440587.5 - 2451545.0 + 69 / 86400;   // TT, near enough
    var V = 172.74 + 0.00111588 * d;
    var M = 357.529 + 0.9856003 * d;
    var N = 20.020 + 0.0830853 * d + 0.329 * Math.sin(V * r_);
    var J = 66.115 + 0.9025179 * d - 0.329 * Math.sin(V * r_);
    var Aa = 1.915 * Math.sin(M * r_) + 0.020 * Math.sin(2 * M * r_);
    var Bb = 5.555 * Math.sin(N * r_) + 0.168 * Math.sin(2 * N * r_);
    var K = J + Aa - Bb;
    var R = 1.00014 - 0.01671 * Math.cos(M * r_) - 0.00014 * Math.cos(2 * M * r_);
    var r = 5.20872 - 0.25208 * Math.cos(N * r_) - 0.00611 * Math.cos(2 * N * r_);
    var Delta = Math.sqrt(r * r + R * R - 2 * r * R * Math.cos(K * r_));
    var psi = Math.asin(R / Delta * Math.sin(K * r_)) / r_;
    var w2 = 187.23 + 870.1869088 * (d - Delta / 173) + psi - Bb;
    return ((w2 % 360) + 360) % 360;
  };

  // Where the Red Spot is, from the measured longitude and drift in config.js.
  S.grsLongitude = function (date) {
    var g = (CFG.skyEvents && CFG.skyEvents.greatRedSpot) || { longitude: 91, measured: "2026-06-01", driftPerMonth: 1.75 };
    var months = (date - new Date(g.measured + "T00:00:00Z")) / (30.44 * 864e5);
    return ((g.longitude + g.driftPerMonth * months) % 360 + 360) % 360;
  };

  // Times the Red Spot crosses the middle of the disk, visible from Nashville.
  S.grsTransits = function (from, to) {
    var out = [], t = from.getTime(), rate = 870.27 / 864e5;   // degrees per millisecond
    while (t < to.getTime()) {
      // System II longitude of the central meridian grows with time; step to the next match.
      var diff = ((S.grsLongitude(new Date(t)) - S.jupiterCM2(new Date(t))) % 360 + 360) % 360;
      t += diff / rate;
      for (var i = 0; i < 3; i++) {
        var dd = S.grsLongitude(new Date(t)) - S.jupiterCM2(new Date(t));
        dd = ((dd + 540) % 360) - 180;
        t += dd / rate;
      }
      var d = new Date(Math.round(t / 6e4) * 6e4);
      if (d >= from && d < to && goodView(d)) out.push({ date: d, text: "Great Red Spot crosses the middle of Jupiter", kind: "grs" });
      t += 9 * 36e5;   // the next crossing is about 9 h 56 m later
    }
    return out;
  };

  /* Everything for the Jupiter section of the page, grouped by night. */
  S.jupiterNights = function (from, to) {
    var res = S.jupiterMoonEvents(from, to);
    var all = res.events.concat(S.grsTransits(from, to)).sort(function (a, b) { return a.date - b.date; });
    var nights = [], byKey = {};
    all.forEach(function (e) {
      var nd = new Date(e.date.getTime() - 12 * 36e5);       // after midnight still belongs to the evening before
      var k = B.dayKey(nd);
      if (!byKey[k]) { byKey[k] = { date: B.startOfDay(nd), items: [] }; nights.push(byKey[k]); }
      byKey[k].items.push(e);
    });
    return { nights: nights, doubleShadows: res.doubleShadows };
  };
})();
