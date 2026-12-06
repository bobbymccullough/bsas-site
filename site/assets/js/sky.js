/* Tonight's Sky, Sky events this month, and ISS passes.
   Everything here is worked out in the visitor's browser with two free libraries:
   Astronomy Engine (MIT) and satellite.js (MIT). No server, no cost.            */
(function () {
  "use strict";
  var B = window.BSAS, CFG = window.BSAS_CONFIG, A = window.Astronomy;
  var S = (B.sky = {});
  var obs = new A.Observer(CFG.site.latitude, CFG.site.longitude, CFG.site.elevationMeters);
  var PLANETS = ["Mercury", "Venus", "Mars", "Jupiter", "Saturn"];
  var DIRS = ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"];
  var DIRS_SHORT = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  function dir(az, short) { var i = Math.round(((az % 360) + 360) % 360 / 45) % 8; return (short ? DIRS_SHORT : DIRS)[i]; }
  function t(x) { return x ? (x.date || x) : null; }
  function riseSet(body, direction, start, days) { var r = A.SearchRiseSet(body, obs, direction, start, days || 1); return r ? r.date : null; }
  function altAt(body, start, dir_, alt, days) { var r = A.SearchAltitude(body, obs, dir_, start, days || 1, alt); return r ? r.date : null; }
  function horiz(body, date) {
    var eq = A.Equator(body, date, obs, true, true);
    return A.Horizon(date, obs, eq.ra, eq.dec, "normal");
  }
  S.horiz = horiz;
  // Run `fn` as if standing at another spot (an event's location), then put the club's own spot back.
  S.withPlace = function (lat, lon, fn) {
    var keep = obs;
    obs = new A.Observer(lat, lon, 150);
    try { return fn(); } finally { obs = keep; }
  };

  /* ---------- What you need to see it: three small icons ----------
     gear is "eye", "bino", "scope", or two of them ("bino scope" = either works).
     Hover (computer) or tap (phone) any icon for a balloon that explains all three. */
  var GEAR = {
    eye: { name: "Naked eye", tip: "Just your eyes, no equipment needed.",
      svg: '<path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>' },
    bino: { name: "Binoculars", tip: "Ordinary binoculars (7x50 or 10x50) show it well.",
      svg: '<circle cx="6.5" cy="15" r="4"/><circle cx="17.5" cy="15" r="4"/><path d="M9 11.5 8 5h-3L3.2 12M15 11.5 16 5h3l1.8 7M10.5 15h3M9.5 7.5h5"/>' },
    scope: { name: "Telescope", tip: "Needs a telescope; a small one is enough.",
      svg: '<path d="M3 11.5 17 6l1.6 4L4.6 15.5z"/><path d="M18.6 5.2l2.6-1 1.6 4-2.6 1M11 13.5 7 21M11 13.5l4 7.5M11 13.5V21"/>' }
  };
  function gearSVG(k) {
    return '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + GEAR[k].svg + "</svg>";
  }
  S.gearHTML = function (gear, extra) {
    var keys = String(gear || "").split(/\s+/).filter(function (k) { return GEAR[k]; });
    if (!keys.length) return "";
    var words = keys.map(function (k) { return GEAR[k].name.toLowerCase(); }).join(" or ") + (extra ? ", " + extra : "");
    return '<button type="button" class="gear-icons" data-gear="' + keys.join(" ") + '" aria-label="See it with: ' + B.esc(words) + '. What the icons mean"' + ">" +
      keys.map(gearSVG).join("") + "</button>" + (extra ? '<span class="gear-extra">' + B.esc(extra) + "</span>" : "");
  };

  // One shared balloon for the whole page.
  (function () {
    var tip = null, owner = null, shownAt = 0, lastPointer = "mouse", hideTimer = null;
    function build() {
      tip = document.createElement("div");
      tip.className = "gear-tip"; tip.id = "gear-tip"; tip.setAttribute("role", "tooltip"); tip.hidden = true;
      document.body.appendChild(tip);
      tip.addEventListener("mouseenter", function () { clearTimeout(hideTimer); });
      tip.addEventListener("mouseleave", function () { if (lastPointer === "mouse") hide(); });
    }
    function show(btn) {
      if (!tip) build();
      clearTimeout(hideTimer);
      var on = (btn.getAttribute("data-gear") || "").split(" ");
      tip.innerHTML = '<b class="gt-h">What you need to see it</b>' + ["eye", "bino", "scope"].map(function (k) {
        return '<div class="gt-row' + (on.indexOf(k) >= 0 ? " on" : "") + '">' + gearSVG(k) + "<span><b>" + GEAR[k].name + "</b> " + GEAR[k].tip + "</span></div>";
      }).join("") + '<div class="gt-foot">Highlighted: what this one needs. Two icons mean either works.</div>';
      tip.hidden = false;
      owner = btn; shownAt = Date.now();
      btn.setAttribute("aria-describedby", "gear-tip"); btn.setAttribute("aria-expanded", "true");
      var r = btn.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight, vw = document.documentElement.clientWidth;
      var left = Math.max(8, Math.min(r.left + r.width / 2 - w / 2, vw - w - 8));
      var below = r.bottom + 8 + h < window.innerHeight || r.top - h - 8 < 0;
      tip.style.left = (left + window.scrollX) + "px";
      tip.style.top = ((below ? r.bottom + 8 : r.top - h - 8) + window.scrollY) + "px";
    }
    function hide() {
      if (!tip || tip.hidden) return;
      tip.hidden = true;
      if (owner) { owner.removeAttribute("aria-describedby"); owner.setAttribute("aria-expanded", "false"); }
      owner = null;
    }
    function gearBtn(e) { return e.target && e.target.closest ? e.target.closest(".gear-icons") : null; }
    document.addEventListener("pointerdown", function (e) { lastPointer = e.pointerType || "mouse"; if (!gearBtn(e) && !(tip && tip.contains(e.target))) hide(); }, true);
    document.addEventListener("mouseover", function (e) { var b = gearBtn(e); if (b && lastPointer === "mouse") show(b); });
    document.addEventListener("mouseout", function (e) {
      var b = gearBtn(e); if (!b || lastPointer !== "mouse") return;
      if (e.relatedTarget && (b.contains(e.relatedTarget) || (tip && tip.contains(e.relatedTarget)))) return;
      hideTimer = setTimeout(hide, 150);
    });
    document.addEventListener("click", function (e) {
      var b = gearBtn(e); if (!b) return;
      e.preventDefault();
      // A tap toggles; a click with the mouse just keeps it open.
      if (owner === b && lastPointer !== "mouse" && Date.now() - shownAt > 300) hide(); else show(b);
    });
    document.addEventListener("focusin", function (e) { var b = gearBtn(e); if (b) show(b); });
    document.addEventListener("focusout", function (e) { if (gearBtn(e) && lastPointer === "mouse") hide(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") hide(); });
    window.addEventListener("resize", hide);
  })();

  /* ---------- Label for a sky event: what it's about ----------
     MOON, MARS, METEORS, ECLIPSE...; general events like a solstice stay SKY. */
  S.tagFor = function (e) {
    if (e.tag) return e.tag;
    if (/transit of/i.test(e.title)) return "TRANSIT";
    if (/eclipse/i.test(e.title)) return "ECLIPSE";
    if (/meteor/i.test(e.title)) return "METEORS";
    if (e.cat === "occultations") return "OCCULTATION";
    if (e.cat === "jupiter") return "JUPITER";
    if (e.fromFeed) return "CLUB NOTE";
    if (e.obj) return e.obj.toUpperCase();
    return "SKY";
  };

  function moonPhaseName(deg) {
    if (deg < 6 || deg > 354) return "New moon";
    if (deg < 84) return "Waxing crescent";
    if (deg < 96) return "First quarter";
    if (deg < 174) return "Waxing gibbous";
    if (deg < 186) return "Full moon";
    if (deg < 264) return "Waning gibbous";
    if (deg < 276) return "Last quarter";
    return "Waning crescent";
  }
  S.moonPhaseName = moonPhaseName;

  // Moon drawn as SVG: lit part depends on phase angle (0 new, 180 full)
  S.moonSVG = function (deg, size) {
    size = size || 44;
    var r = 50, k = Math.cos(deg * Math.PI / 180); // +1 new, -1 full
    var waxing = deg < 180;
    // terminator ellipse x-radius
    var rx = Math.abs(k) * r;
    var litRight = waxing;
    // Path: outer half circle on lit side, then terminator back
    var sweepOuter = litRight ? 1 : 0;
    var sweepInner = (k > 0) ? (litRight ? 0 : 1) : (litRight ? 1 : 0);
    var d = "M50,0 A50,50 0 0 " + sweepOuter + " 50,100 A" + rx.toFixed(2) + ",50 0 0 " + sweepInner + " 50,0 Z";
    return '<svg class="moon-svg" width="' + size + '" height="' + size + '" viewBox="0 0 100 100" aria-hidden="true">' +
      '<circle cx="50" cy="50" r="49" fill="#1b1d33" stroke="#3a3f63" stroke-width="1"/>' +
      '<path d="' + d + '" fill="#f1ead2"/></svg>';
  };

  /* ---------- One night ---------- */
  // Returns the facts for the night that starts on the evening of `date` (Nashville time).
  S.night = function (date) {
    var p = B.tzParts(date);
    var dayStart = B.zonedToDate(p.y, p.m, p.d, 0, 0);
    if (p.h < 5) dayStart = new Date(dayStart.getTime() - 864e5); // after midnight: still "tonight"
    var noon = new Date(dayStart.getTime() + 12 * 36e5);
    var sunset = riseSet("Sun", -1, noon);
    var civilDusk = altAt("Sun", noon, -1, -6);
    var dark = altAt("Sun", noon, -1, -18);
    var darkEnd = dark ? altAt("Sun", dark, +1, -18) : null;
    var civilDawn = altAt("Sun", civilDusk || noon, +1, -6);
    var sunrise = riseSet("Sun", +1, sunset || noon);

    // Moon
    var dusk = civilDusk || sunset;
    var phase = A.MoonPhase(dusk);
    var illum = A.Illumination("Moon", dusk).phase_fraction;
    var moonUpAtDusk = horiz("Moon", dusk).altitude > 0;
    var moonSet = riseSet("Moon", -1, dusk, 1);
    var moonRise = riseSet("Moon", +1, dusk, 1);
    var moon = { phaseDeg: phase, name: moonPhaseName(phase), lit: illum, upAtDusk: moonUpAtDusk };
    if (moonUpAtDusk) {
      moon.set = moonSet && moonSet < sunrise ? moonSet : null;
      moon.summary = moon.set ? "Sets " + B.time(moon.set) : "Up all night";
    } else {
      moon.rise = moonRise && moonRise < sunrise ? moonRise : null;
      moon.summary = moon.rise ? "Rises " + B.time(moon.rise) : "Below the horizon all night";
    }
    // Moon-free darkness between full dark and the end of darkness
    var dw = null;
    if (dark && darkEnd) {
      var step = 10 * 6e4, best = null, cur = null;
      for (var tt = dark.getTime(); tt <= darkEnd.getTime(); tt += step) {
        var down = horiz("Moon", new Date(tt)).altitude < 0;
        if (down) { if (!cur) cur = { from: new Date(tt) }; cur.to = new Date(tt); }
        else if (cur) { if (!best || cur.to - cur.from > best.to - best.from) best = cur; cur = null; }
      }
      if (cur && (!best || cur.to - cur.from > best.to - best.from)) best = cur;
      if (best) {
        // Snap the 10-minute samples to exact moonset / moonrise / darkness times
        var q = 15 * 6e4;
        if (best.from - dark < q) best.from = dark;
        else { var ms = riseSet("Moon", -1, new Date(best.from.getTime() - q), 1); if (ms && Math.abs(ms - best.from) < q) best.from = ms; }
        if (darkEnd - best.to < q) best.to = darkEnd;
        else { var mr = riseSet("Moon", +1, new Date(best.to.getTime() - q), 1); if (mr && Math.abs(mr - best.to) < q) best.to = mr; }
      }
      dw = best;
    }
    moon.darkWindow = dw;
    if (dw && dark && Math.abs(dw.from - dark) < 15 * 6e4 && Math.abs(dw.to - darkEnd) < 15 * 6e4) moon.note = "No moonlight once it's fully dark";
    else if (dw && Math.abs(dw.from - dark) < 15 * 6e4) moon.note = "Truly dark from " + B.time(dark) + " until moonrise";
    else if (dw) moon.note = "Moon-free sky from " + B.time(dw.from) + (dw.to - darkEnd > -15 * 6e4 ? " until dawn" : " to " + B.time(dw.to));
    else moon.note = illum > 0.6 ? "Bright moonlight all night; good for the moon itself and planets" : "The moon is up through the dark hours";

    // Planets
    var planets = [];
    if (civilDusk && civilDawn) {
      PLANETS.forEach(function (body) {
        var samples = [];
        for (var tt = civilDusk.getTime(); tt <= civilDawn.getTime(); tt += 10 * 6e4) {
          var d = new Date(tt), h = horiz(body, d);
          samples.push({ t: d, alt: h.altitude, az: h.azimuth });
        }
        var vis = samples.filter(function (s) { return s.alt > 8; });
        if (!vis.length) return;
        var first = vis[0], last = vis[vis.length - 1];
        var top = vis.reduce(function (a, b) { return b.alt > a.alt ? b : a; });
        var mag = A.Illumination(body, top.t).mag;
        var text, when;
        var atDusk = first.t - civilDusk < 11 * 6e4;
        var tillDawn = civilDawn - last.t < 11 * 6e4;
        if (atDusk) {
          var high = first.alt > 40 ? "high in the " : first.alt < 20 ? "low in the " : "in the ";
          text = high + dir(first.az) + " at dusk";
          var set = riseSet(body, -1, civilDusk, 1);
          if (set && set < civilDawn) text += ", sets " + B.time(set);
          else text += ", up all night";
          when = 0;
        } else {
          var rise = riseSet(body, +1, civilDusk, 1);
          var morning = first.t - civilDusk > 7 * 36e5 && tillDawn;
          text = morning ? "before dawn, " + (last.alt < 20 ? "low " : "") + "in the " + dir(last.az) + (rise ? " (rises " + B.time(rise) + ")" : "")
            : "rises " + (rise ? B.time(rise) : B.time(first.t)) + ", best around " + B.time(top.t) + " in the " + dir(top.az);
          when = first.t - civilDusk;
        }
        planets.push({ name: body, text: text, mag: mag, when: when, first: first.t });
      });
      planets.sort(function (a, b) { return a.when - b.when; });
    }

    return {
      date: dayStart, sunset: sunset, civilDusk: civilDusk, dark: dark, darkEnd: darkEnd, civilDawn: civilDawn,
      sunrise: sunrise, moon: moon, planets: planets
    };
  };

  S.planetSentence = function (planets) {
    if (!planets.length) return "No bright planets tonight";
    return planets.map(function (p) { return p.name + " " + p.text; }).join("; ");
  };

  /* ---------- Sky events in a month ---------- */
  var SHOWERS = [
    { m: 1, d: 3, name: "Quadrantid meteor shower peak", span: "", note: "Short, sharp peak; best before dawn" },
    { m: 4, d: 22, name: "Lyrid meteor shower peak", note: "Best after midnight" },
    { m: 5, d: 6, name: "Eta Aquariid meteor shower peak", note: "Best in the hour before dawn" },
    { m: 7, d: 30, name: "Southern Delta Aquariid meteor shower peak", note: "Best after midnight" },
    { m: 8, d: 12, name: "Perseid meteor shower peak", span: "12–13", note: "One of the best of the year" },
    { m: 10, d: 21, name: "Orionid meteor shower peak", note: "Best after midnight" },
    { m: 11, d: 17, name: "Leonid meteor shower peak", note: "Best before dawn" },
    { m: 12, d: 13, name: "Geminid meteor shower peak", span: "13–14", note: "The year's richest shower" },
    { m: 12, d: 22, name: "Ursid meteor shower peak", note: "A modest shower" }
  ];

  S.monthEvents = function (refDate) {
    var p = B.tzParts(refDate);
    var mStart = B.zonedToDate(p.y, p.m, 1, 0, 0);
    var mEnd = p.m === 12 ? B.zonedToDate(p.y + 1, 1, 1, 0, 0) : B.zonedToDate(p.y, p.m + 1, 1, 0, 0);
    var out = [];
    function inMonth(d) { return d >= mStart && d < mEnd; }
    function add(date, title, note, opts) { out.push(Object.assign({ date: date, title: title, note: note || "" }, opts || {})); }

    // Moon phases
    var q = A.SearchMoonQuarter(new Date(mStart.getTime() - 864e5));
    for (var i = 0; i < 8 && q.time.date < mEnd; i++) {
      var d = q.time.date;
      if (inMonth(d)) {
        if (q.quarter === 0) add(d, "New moon", "Darkest skies of the month", { obj: "Moon" });
        if (q.quarter === 2) add(d, "Full moon", "Rises around sunset", { obj: "Moon", gear: "eye" });
        if (q.quarter === 1) add(d, "First quarter moon", "Best night for craters along the terminator", { minor: true, obj: "Moon", gear: "bino" });
        if (q.quarter === 3) add(d, "Last quarter moon", "Rises around midnight", { minor: true, obj: "Moon", gear: "eye" });
      }
      q = A.NextMoonQuarter(q);
    }
    // Seasons
    var s = A.Seasons(p.y);
    [["mar_equinox", "March equinox", "Equal day and night; spring begins"],
     ["jun_solstice", "June solstice", "Shortest night of the year"],
     ["sep_equinox", "September equinox", "Equal day and night; autumn begins"],
     ["dec_solstice", "December solstice", "Longest night of the year"]].forEach(function (x) {
      var d = s[x[0]].date; if (inMonth(d)) add(d, x[1], x[2]);
    });
    // Eclipses
    var le = A.SearchLunarEclipse(new Date(mStart.getTime() - 864e5));
    if (le && inMonth(le.peak.date)) {
      var up = horiz("Moon", le.peak.date).altitude > 0;
      add(le.peak.date, le.kind.charAt(0).toUpperCase() + le.kind.slice(1) + " lunar eclipse",
        up ? "Visible from Nashville; peak " + B.time(le.peak.date) : "Not visible from Nashville", { obj: "Moon", gear: up ? "eye" : "" });
    }
    var se = A.SearchLocalSolarEclipse(new Date(mStart.getTime() - 864e5), obs);
    if (se && inMonth(se.peak.time.date)) {
      add(se.peak.time.date, se.kind.charAt(0).toUpperCase() + se.kind.slice(1) + " solar eclipse",
        "Seen from Nashville; peak " + B.time(se.peak.time.date) + ". Never look at the sun without a proper solar filter", { obj: "Sun", gear: "eye", gearNote: "eclipse glasses" });
    }
    // Transits of Mercury and Venus across the sun (rare: next Mercury one is 2032)
    ["Mercury", "Venus"].forEach(function (body) {
      var tr = A.SearchTransit(body, new Date(mStart.getTime() - 864e5));
      if (tr && inMonth(tr.peak.date)) {
        var seen = [tr.start.date, tr.peak.date, tr.finish.date].some(function (x) { return horiz("Sun", x).altitude > 0; });
        add(tr.peak.date, "Transit of " + body + " across the sun",
          seen ? "Visible from Nashville, " + B.time(tr.start.date) + " to " + B.time(tr.finish.date) +
            ". Never look at the sun without a proper solar filter" : "Not visible from Nashville (the sun is down)",
          { kind: "transit", obj: body, gear: seen ? "scope" : "", gearNote: seen ? "solar filter" : "" });
      }
    });
    // Planet oppositions and greatest elongations
    ["Mars", "Jupiter", "Saturn"].forEach(function (body) {
      var r = A.SearchRelativeLongitude(body, 0, mStart);
      if (r && inMonth(r.date)) add(r.date, body + " at opposition", "Biggest and brightest of the year; up all night", { obj: body, gear: "eye" });
    });
    ["Mercury", "Venus"].forEach(function (body) {
      var e = A.SearchMaxElongation(body, new Date(mStart.getTime() - 864e5));
      if (e && inMonth(e.time.date)) add(e.time.date, body + " at greatest " + (e.visibility === "evening" ? "evening" : "morning") + " elongation",
        "Easiest to see, low in the " + (e.visibility === "evening" ? "west after sunset" : "east before sunrise"), { obj: body, gear: "eye" });
    });
    // Moon near bright planets (checked each evening at 7 pm)
    for (var day = 1; day <= 31; day++) {
      var eve = B.zonedToDate(p.y, p.m, day, 19, 0);
      if (!inMonth(eve)) break;
      var mv = A.GeoVector("Moon", eve, true);
      ["Venus", "Mars", "Jupiter", "Saturn"].forEach(function (body) {
        var sep = A.AngleBetween(mv, A.GeoVector(body, eve, true));
        if (sep < 4) {
          var already = out.some(function (e) { return e.pair === body && Math.abs(e.date - eve) < 2.5 * 864e5; });
          var hz = horiz(body, eve);
          if (!already) add(eve, "Moon near " + body, (hz.altitude > 5 ? "Look " + dir(hz.azimuth) + " in the evening" : "Best seen later in the night"), { pair: body, minor: true, obj: "Moon", gear: "eye" });
        }
      });
    }
    // Meteor showers
    SHOWERS.forEach(function (sh) {
      if (sh.m !== p.m) return;
      var peakNight = B.zonedToDate(p.y, sh.m, sh.d, 23, 0);
      var lit = A.Illumination("Moon", peakNight).phase_fraction;
      var mnote = lit < 0.3 ? "little moonlight" : lit > 0.7 ? "bright moon washes out fainter meteors" : "moon " + Math.round(lit * 100) + "% lit";
      add(B.zonedToDate(p.y, sh.m, sh.d, 12, 0), sh.name, sh.note + "; " + mnote, { span: sh.span, gear: "eye" });
    });

    out.sort(function (a, b) { return a.date - b.date; });
    return { month: mStart, events: out };
  };


  /* ---------- Rare events ahead (Sky this month page) ---------- */
  // The next eclipses and transits that can actually be seen from Nashville.
  S.rareAhead = function (from) {
    var out = [], i, le, se, tr;
    le = A.SearchLunarEclipse(from);
    for (i = 0; i < 12 && le; i++, le = A.NextLunarEclipse(le.peak)) {
      if (le.kind !== "penumbral" && horiz("Moon", le.peak.date).altitude > 0) {
        out.push({ date: le.peak.date, title: (le.kind === "total" ? "Total" : "Partial") + " lunar eclipse", note: "Peak " + B.time(le.peak.date) });
        break;
      }
    }
    se = A.SearchLocalSolarEclipse(from, obs);
    for (i = 0; i < 12 && se; i++, se = A.NextLocalSolarEclipse(se.peak.time, obs)) {
      if (se.peak.altitude > 0) {
        out.push({ date: se.peak.time.date, title: se.kind.charAt(0).toUpperCase() + se.kind.slice(1) + " solar eclipse",
          note: Math.round(se.obscuration * 100) + "% of the sun covered at peak, " + B.time(se.peak.time.date) });
        break;
      }
    }
    ["Mercury", "Venus"].forEach(function (body) {
      tr = A.SearchTransit(body, from);
      for (i = 0; i < 6 && tr; i++, tr = A.NextTransit(body, tr.finish)) {
        if ([tr.start.date, tr.peak.date, tr.finish.date].some(function (x) { return horiz("Sun", x).altitude > 0; })) {
          out.push({ date: tr.peak.date, title: "Transit of " + body + " across the sun", note: "Seen from Nashville" });
          break;
        }
      }
    });
    return out.sort(function (a, b) { return a.date - b.date; });
  };

  /* ---------- Deep-sky picks ---------- */
  var DSO_LABEL = { open: "star cluster", globular: "globular cluster", planetary: "planetary nebula", nebula: "nebula", galaxy: "galaxy" };
  var DSO_TYPE_PEN = { open: 0, globular: 0.3, planetary: 0, nebula: 0.5, galaxy: 1.5 };
  var DSO_MOON_PEN = { open: 1, globular: 2, planetary: 1, nebula: 3, galaxy: 4 };
  function sep(ra1, de1, ra2, de2) {
    var r = Math.PI / 180;
    var c = Math.sin(de1 * r) * Math.sin(de2 * r) + Math.cos(de1 * r) * Math.cos(de2 * r) * Math.cos((ra1 - ra2) * r);
    return Math.acos(Math.max(-1, Math.min(1, c))) / r;
  }
  // Faintest star a person can see by eye under each Bortle class (1 = darkest, 9 = inner city).
  var LIMIT_MAG = [0, 7.6, 7.1, 6.6, 6.2, 5.6, 5.1, 4.6, 4.1, 3.6];
  // Rough guess of the sky class from the distance to downtown Nashville. It is only a guess: a
  // park inside the city can be darker and a hilltop with a floodlight brighter. Officers can
  // say better by writing "Bortle 3" in the event description.
  S.bortleGuess = function (lat, lon) {
    var r = Math.PI / 180, la = CFG.site.latitude, lo = CFG.site.longitude;
    var c = Math.sin(lat * r) * Math.sin(la * r) + Math.cos(lat * r) * Math.cos(la * r) * Math.cos((lon - lo) * r);
    var km = 6371 * Math.acos(Math.max(-1, Math.min(1, c)));
    if (km > 150) return null;     // too far away for this guess to mean anything
    return km < 6 ? 8 : km < 14 ? 7 : km < 25 ? 6 : km < 40 ? 5 : km < 70 ? 4 : 3;
  };
  function gear(o, bortle) {
    if (bortle) {
      var lim = LIMIT_MAG[bortle], eff = o[5] + DSO_TYPE_PEN[o[2]];
      if (eff <= lim - 0.8) return "eye";
      if (eff <= lim + 1.8) return "bino";
      return "scope";
    }
    if (o[5] <= 4.5) return "eye";
    if (o[5] <= 7 || (o[2] === "open" && o[5] <= 7.5)) return "bino";
    return "scope";
  }
  // Best targets about an hour after full dark. `night` comes from S.night().
  S.deepSky = function (night, count, opts) {
    var bortle = opts && opts.bortle;
    var cat = window.BSAS_DSO || [];
    var t = night.dark ? new Date(night.dark.getTime() + 36e5) : night.civilDusk ? new Date(night.civilDusk.getTime() + 90 * 6e4) : null;
    if (!t || !cat.length) return { at: null, picks: [] };
    var meq = A.Equator("Moon", t, obs, true, true);
    var mh = A.Horizon(t, obs, meq.ra, meq.dec, "normal");
    var lit = A.Illumination("Moon", t).phase_fraction;
    var moonUp = mh.altitude > 0;
    var scored = [];
    cat.forEach(function (o) {
      var h = A.Horizon(t, obs, o[3] / 15, o[4], "normal");
      if (h.altitude < 25) return;
      var eff = o[5] + DSO_TYPE_PEN[o[2]] + (o[2] === "galaxy" && o[6] > 60 ? 1 : 0);
      if (moonUp) {
        eff += lit * DSO_MOON_PEN[o[2]];
        if (sep(o[3], o[4], meq.ra * 15, meq.dec) < 25) eff += 2;
      }
      if (h.altitude < 35) eff += (35 - h.altitude) / 8;
      if (bortle > 4 && (o[2] === "galaxy" || o[2] === "nebula")) eff += (bortle - 4) * 0.4;   // glow hides faint, spread-out objects first
      scored.push({ id: o[0], name: o[1], con: A.Constellation(o[3] / 15, o[4]).name, type: o[2], label: DSO_LABEL[o[2]], mag: o[5], gear: gear(o, bortle), gearNote: o[2] === "galaxy" && o[5] > 9 ? "dark site" : "",
        alt: h.altitude, az: h.azimuth, where: (h.altitude > 60 ? "high " : h.altitude < 35 ? "low " : "") + "in the " + dir(h.azimuth), score: eff });
    });
    scored.sort(function (a, b) { return a.score - b.score; });
    var picks = [], perType = {};
    for (var i = 0; i < scored.length && picks.length < (count || 5); i++) {
      var o = scored[i];
      if ((perType[o.type] || 0) >= 2) continue;
      perType[o.type] = (perType[o.type] || 0) + 1;
      picks.push(o);
    }
    return { at: t, picks: picks, brightMoon: moonUp && lit > 0.5 };
  };

  S.deepSkyHTML = function (res, esc) {
    if (!res.picks.length) return "Nothing well placed tonight";
    return res.picks.map(function (p) {
      return '<span class="planet"><b>' + esc(p.id) + (p.name ? " · " + esc(p.name) : "") + "</b> " + esc(p.label) + " in " + esc(p.con) +
        " " + S.gearHTML(p.gear, p.gearNote) + " · " + esc(p.where) + "</span>";
    }).join("") + (res.brightMoon ? '<span class="small" style="color:#8d86b8">Bright moon tonight, so clusters lead the list.</span>' : "");
  };

  /* ---------- Darkness rows (shared by home and event pages) ---------- */
  function dur(ms) { var m = Math.round(ms / 6e4); return Math.floor(m / 60) + " h " + String(m % 60).padStart(2, "0") + " m"; }
  S.duration = dur;
  S.darknessRows = function (n, esc) {
    var html = "<dt>Sun</dt><dd>Sets " + esc(B.time(n.sunset)) + " · rises " + esc(B.time(n.sunrise)) + "</dd>";
    if (n.dark && n.darkEnd) {
      html += "<dt>Astro dark</dt><dd>Astronomical dusk <b>" + esc(B.timeExact(n.dark)) + "</b><br>Astronomical dawn <b>" + esc(B.timeExact(n.darkEnd)) +
        "</b><br><span class=\"small\">" + dur(n.darkEnd - n.dark) + " of full darkness (sun 18° below the horizon)</span></dd>";
      var w = n.moon.darkWindow;
      html += "<dt>Moon-free</dt><dd>" + (w ? esc(B.timeExact(w.from)) + " to " + esc(B.timeExact(w.to)) + " · <b>" + dur(w.to - w.from) + "</b>" +
        (w.to - w.from > (n.darkEnd - n.dark) - 20 * 6e4 ? " (all of it)" : "") : "None tonight; the moon is up through full darkness") + "</dd>";
    } else {
      html += "<dt>Astro dark</dt><dd>The sun doesn't get 18° below the horizon tonight</dd>";
    }
    return html;
  };

  /* ---------- ISS passes ---------- */
  function tleEpoch(line1) {
    var yy = +line1.substr(18, 2), doy = parseFloat(line1.substr(20, 12));
    var year = yy < 57 ? 2000 + yy : 1900 + yy;
    return new Date(Date.UTC(year, 0, 1) + (doy - 1) * 864e5);
  }
  function fetchWithTimeout(url, ms) {
    return Promise.race([fetch(url), new Promise(function (_, rej) { setTimeout(function () { rej(new Error("timeout")); }, ms); })]);
  }
  function parseTLE(txt) {
    try { var j = JSON.parse(txt); if (j.line1 && j.line2) return { line1: j.line1, line2: j.line2 }; } catch (e) { /* not JSON */ }
    var lines = txt.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
    var l1 = lines.filter(function (l) { return /^1 /.test(l); })[0], l2 = lines.filter(function (l) { return /^2 /.test(l); })[0];
    return l1 && l2 ? { line1: l1, line2: l2 } : null;
  }
  S.getTLE = function () {
    var urls = (CFG.iss.tleUrls || []).slice();
    var cached = null;
    try { cached = JSON.parse(localStorage.getItem("bsas-iss-tle") || "null"); } catch (e) { /* storage off */ }
    function fallback() {
      var cands = [cached, window.BSAS_ISS_TLE].filter(Boolean);
      cands.sort(function (a, b) { return tleEpoch(b.line1) - tleEpoch(a.line1); });
      return cands[0] ? Object.assign({ from: "saved copy" }, cands[0]) : null;
    }
    if (cached && Math.abs(Date.now() - tleEpoch(cached.line1)) < 1.5 * 864e5) return Promise.resolve(Object.assign({ from: "saved copy" }, cached));
    function next() {
      if (!urls.length) return Promise.resolve(fallback());
      var u = urls.shift();
      return fetchWithTimeout(u, 6000).then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
        .then(function (txt) {
          var tle = parseTLE(txt); if (!tle) throw new Error("bad TLE");
          try { localStorage.setItem("bsas-iss-tle", JSON.stringify(tle)); } catch (e) { /* ignore */ }
          return Object.assign({ from: "live" }, tle);
        }).catch(function () { return next(); });
    }
    return next();
  };

  S.issPasses = function (tle, from, days) {
    var sat = window.satellite;
    var rec = sat.twoline2satrec(tle.line1, tle.line2);
    var gd = { latitude: CFG.site.latitude * Math.PI / 180, longitude: CFG.site.longitude * Math.PI / 180, height: CFG.site.elevationMeters / 1000 };
    var AU = 149597870.7, RE = 6371;
    var passes = [], cur = null;
    var end = from.getTime() + days * 864e5;
    for (var tt = from.getTime(); tt < end; tt += 15000) {
      var d = new Date(tt);
      var pv = sat.propagate(rec, d);
      if (!pv || !pv.position) continue;
      var gmst = sat.gstime(d);
      var look = sat.ecfToLookAngles(gd, sat.eciToEcf(pv.position, gmst));
      var el = look.elevation * 180 / Math.PI;
      var visible = false;
      if (el > 10) {
        var sunAlt = horiz("Sun", d).altitude;
        if (sunAlt < -6) {
          var sv = A.GeoVector("Sun", d, false);
          var sx = sv.x * AU, sy = sv.y * AU, sz = sv.z * AU, sl = Math.sqrt(sx * sx + sy * sy + sz * sz);
          sx /= sl; sy /= sl; sz /= sl;
          var p = pv.position, proj = p.x * sx + p.y * sy + p.z * sz;
          var px = p.x - proj * sx, py = p.y - proj * sy, pz = p.z - proj * sz;
          var inShadow = proj < 0 && Math.sqrt(px * px + py * py + pz * pz) < RE;
          visible = !inShadow;
        }
      }
      if (visible) {
        var az = look.azimuth * 180 / Math.PI;
        if (!cur) cur = { start: d, startAz: az, maxEl: el, maxAt: d };
        cur.end = d; cur.endAz = az;
        if (el > cur.maxEl) { cur.maxEl = el; cur.maxAt = d; }
      } else if (cur) {
        if (cur.end - cur.start >= 60000) passes.push(cur);
        cur = null;
      }
    }
    if (cur && cur.end - cur.start >= 60000) passes.push(cur);
    return passes.map(function (ps) {
      ps.minutes = Math.max(1, Math.round((ps.end - ps.start) / 6e4));
      ps.from = dir(ps.startAz, true); ps.to = dir(ps.endAz, true);
      ps.bright = ps.maxEl >= 40;
      return ps;
    });
  };

  S.tleAgeDays = function (tle, now) { return (now - tleEpoch(tle.line1)) / 864e5; };
})();
