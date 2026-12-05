/* Lunar occultations: the Moon passing in front of a planet, a bright star or the Pleiades,
   worked out for Nashville in the visitor's browser with Astronomy Engine.
   Times are for the Moon's edge passing the star, accurate to about a minute. */
(function () {
  "use strict";
  var B = window.BSAS, CFG = window.BSAS_CONFIG, A = window.Astronomy, S = B.sky;
  var obs = new A.Observer(CFG.site.latitude, CFG.site.longitude, CFG.site.elevationMeters);
  var MOON_R_KM = 1737.4, AU_KM = 149597870.7, D2R = Math.PI / 180;

  // Bright stars the Moon can pass in front of (J2000 RA h m s, Dec d m s, magnitude).
  var STARS = [
    ["Aldebaran", 4, 35, 55.24, 16, 30, 33.5, 0.85], ["Regulus", 10, 8, 22.31, 11, 58, 1.9, 1.35],
    ["Spica", 13, 25, 11.58, -11, 9, 40.8, 0.97], ["Antares", 16, 29, 24.46, -26, 25, 55.2, 1.06],
    ["Elnath", 5, 26, 17.51, 28, 36, 26.8, 1.65], ["Nunki", 18, 55, 15.93, -26, 17, 48.2, 2.05],
    ["Dschubba (Delta Scorpii)", 16, 0, 20.01, -22, 37, 18.1, 2.29], ["Acrab (Beta Scorpii)", 16, 5, 26.23, -19, 48, 19.6, 2.62],
    ["Porrima (Gamma Virginis)", 12, 41, 39.64, -1, 26, 57.7, 2.74], ["Zubenelgenubi (Alpha Librae)", 14, 50, 52.71, -16, 2, 30.4, 2.75],
    ["Kaus Borealis (Lambda Sagittarii)", 18, 27, 58.24, -25, 25, 18.1, 2.81], ["Deneb Algedi (Delta Capricorni)", 21, 47, 2.44, -16, 7, 38.2, 2.81],
    ["Tejat (Mu Geminorum)", 6, 22, 57.63, 22, 30, 48.9, 2.87], ["Pi Scorpii", 15, 58, 51.11, -26, 6, 50.8, 2.89],
    // The Pleiades: reported together as one event
    ["Alcyone", 3, 47, 29.08, 24, 6, 18.5, 2.87, "Pleiades"], ["Atlas", 3, 49, 9.74, 24, 3, 12.3, 3.62, "Pleiades"],
    ["Electra", 3, 44, 52.54, 24, 6, 48.0, 3.70, "Pleiades"], ["Maia", 3, 45, 49.61, 24, 22, 3.9, 3.87, "Pleiades"],
    ["Merope", 3, 46, 19.57, 23, 56, 54.1, 4.18, "Pleiades"], ["Taygeta", 3, 45, 12.50, 24, 28, 2.2, 4.30, "Pleiades"]
  ].map(function (s) {
    var ra = (s[1] + s[2] / 60 + s[3] / 3600) * 15 * D2R;
    var sg = s[4] < 0 || (s[4] === 0 && 1 / s[4] < 0) ? -1 : 1;
    var dec = sg * (Math.abs(s[4]) + s[5] / 60 + s[6] / 3600) * D2R;
    return { name: s[0], mag: s[7], group: s[8] || "", v: { x: Math.cos(dec) * Math.cos(ra), y: Math.cos(dec) * Math.sin(ra), z: Math.sin(dec) } };
  });
  var PLANETS = [["Mercury", -0.5], ["Venus", -4], ["Mars", 0.5], ["Jupiter", -2.2], ["Saturn", 0.6], ["Uranus", 5.7], ["Neptune", 7.8]];

  function unit(v) { var l = Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z); return { x: v.x / l, y: v.y / l, z: v.z / l, l: l }; }
  function angle(a, b) { return Math.acos(Math.max(-1, Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z))) / D2R; }

  function moonAt(t) {
    var e = A.Equator("Moon", t, obs, true, true), u = unit(e.vec);
    return { u: u, r: Math.asin(MOON_R_KM / (u.l * AU_KM)) / D2R };
  }
  var rot = null, rotDay = null;
  function targetDir(tg, t) {
    if (tg.planet) return unit(A.Equator(tg.planet, t, obs, true, true).vec);
    var day = Math.floor(t.getTime() / 864e5);
    if (day !== rotDay) { rot = A.Rotation_EQJ_EQD(t); rotDay = day; }   // precession to the date
    var v = A.RotateVector(rot, new A.Vector(tg.v.x, tg.v.y, tg.v.z, A.MakeTime(t)));
    return unit(v);
  }
  // How far the target is outside the Moon's edge, in degrees (negative = hidden).
  function gap(tg, ms) { var t = new Date(ms), m = moonAt(t); return angle(m.u, targetDir(tg, t)) - m.r; }

  function seen(tg, t, needDark) {
    if (S.horiz("Moon", t).altitude < 3) return false;
    var sun = S.horiz("Sun", t).altitude;
    return needDark ? sun < -6 : sun < -6 || tg.mag < -1.5;
  }

  // All occultations between two dates. Returns [{ date, title, note, target, minor, cat: "occultations" }].
  S.occultations = function (from, to) {
    var targets = STARS.slice().concat(PLANETS.map(function (p) { return { name: p[0], planet: p[0], mag: p[1] }; }));
    var hits = [];
    // The Moon's place every hour, worked out once and shared by all the targets.
    var hourly = [];
    for (var h = from.getTime(); h < to.getTime() + 36e5; h += 36e5) hourly.push(moonAt(new Date(h)));
    function coarseGap(tg, i) { var t = new Date(from.getTime() + i * 36e5), m = hourly[i]; return angle(m.u, targetDir(tg, t)) - m.r; }
    targets.forEach(function (tg) {
      // Planets: look every 6 hours (wide net); stars: every hour. The Moon moves about
      // half a degree an hour, so nothing slips between steps.
      var every = tg.planet ? 6 : 1, net = tg.planet ? 5 : 1.6;
      var doneTo = -Infinity;
      for (var i = 0; i < hourly.length - 1; i += every) {
        var ti = from.getTime() + i * 36e5;
        if (ti <= doneTo || coarseGap(tg, i) > net) continue;
        // Close: step every 2 minutes through this stretch (and on past a disappearance until it reappears).
        var a0 = Math.max(ti - every * 36e5, doneTo), a1 = ti + (every + 1) * 36e5;
        var prev = gap(tg, a0), prevT = a0, D = null, R = null;
        for (var u = a0 + 12e4; u <= a1 || (D && !R && u <= D.getTime() + 5 * 36e5); u += 12e4) {
          var g = gap(tg, u);
          if ((prev > 0) !== (g > 0)) {
            var lo = prevT, hi = u;
            for (var k = 0; k < 8; k++) { var mid = (lo + hi) / 2; if ((gap(tg, mid) > 0) === (prev > 0)) lo = mid; else hi = mid; }
            if (g <= 0 && !D) D = new Date(hi); else if (g > 0 && D) { R = new Date(hi); break; }
          }
          prev = g; prevT = u;
        }
        doneTo = R ? R.getTime() : a1;
        if (D && R && D >= from && D < to) hits.push({ tg: tg, D: D, R: R });
      }
    });

    // Turn them into list entries; the Pleiades stars become one entry per pass.
    var out = [], pleiades = [];
    hits.forEach(function (h) {
      var waxing = A.MoonPhase(h.D) < 180;
      var dSeen = seen(h.tg, h.D, !h.tg.planet && h.tg.mag > 1.5), rSeen = seen(h.tg, h.R, !h.tg.planet && h.tg.mag > 1.5);
      if (!dSeen && !rSeen) return;
      if (h.tg.group === "Pleiades") { pleiades.push({ h: h, dSeen: dSeen, rSeen: rSeen }); return; }
      var lit = Math.round(A.Illumination("Moon", h.D).phase_fraction * 100);
      var parts = [];
      if (dSeen) parts.push("disappears " + B.time(h.D) + " on the Moon's " + (waxing ? "dark" : "bright") + " edge");
      if (rSeen) parts.push("reappears " + B.time(h.R) + " on the " + (waxing ? "bright" : "dark") + " edge");
      var daylight = S.horiz("Sun", dSeen ? h.D : h.R).altitude > -6;
      out.push({ date: dSeen ? h.D : h.R, cat: "occultations", target: h.tg.name,
        title: "Moon hides " + h.tg.name,
        note: h.tg.name + " " + parts.join(", ") + ". Moon " + lit + "% lit" +
          (daylight ? "; in daylight, so you'll need a telescope" : h.tg.planet || h.tg.mag < 1.5 ? "; binoculars show it well" : "; best in binoculars or a small telescope") + ".",
        minor: !h.tg.planet && h.tg.mag > 1.5 });
    });
    // Group Pleiades stars hidden within a few hours of each other.
    pleiades.sort(function (a, b) { return a.h.D - b.h.D; });
    var grp = null;
    pleiades.forEach(function (p) {
      if (!grp || p.h.D - grp.last > 6 * 36e5) { grp = { first: p.h.D, last: p.h.R, names: [], start: p.dSeen ? p.h.D : p.h.R }; out.push(grp); }
      grp.names.push(p.h.tg.name); if (p.h.R > grp.last) grp.last = p.h.R;
    });
    out = out.map(function (e) {
      if (!e.names) return e;
      return { date: e.start, cat: "occultations", target: "Pleiades", title: "Moon passes over the Pleiades",
        note: "The Moon hides " + e.names.join(", ") + " between about " + B.time(e.first) + " and " + B.time(e.last) + ". Lovely in binoculars." };
    });
    return out.sort(function (a, b) { return a.date - b.date; });
  };
})();
