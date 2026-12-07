/* Homepage: smart switching hero, Coming up, Tonight's Sky, Sky events, ISS. */
(function () {
  "use strict";
  var B = window.BSAS, CFG = window.BSAS_CONFIG, esc = B.esc;
  var $ = function (id) { return document.getElementById(id); };

  function relDay(ev, now) {
    var n = B.daysBetween(now, ev.start);
    if (n <= 0) return ev.kind === "meeting" ? "Today" : "Tonight";
    if (n === 1) return "Tomorrow";
    return "In " + n + " days";
  }
  function kindLabel(ev) {
    if (ev.membersOnly) return "Members' night";
    if (ev.source === "MEMBER ONLY") return "Members-only event";
    if (ev.source === "NON-BSAS") return B.isStarParty(ev) ? "Star party · run by another group" : "Event · run by another group";
    if (ev.kind === "meeting") return "Member meeting · public welcome";
    if (B.isStarParty(ev)) return (/star party/i.test(ev.title) ? "Public star party" : "Public observing") + " · free, all ages";
    if (ev.kind === "outreach") return "Outreach event";
    return "Club event";
  }

  /* ---------- Smart switching ---------- */
  function pickLayout(events, now) {
    // A BSAS event within smartSwitchDays takes over the hero. Any other near event is highlighted atop Coming up; the hero stays.
    var forced = B.params.get("layout");
    var cand = events.filter(function (e) { return e.kind !== "other" && e.end >= now; });
    var near = cand.filter(function (e) { return B.daysBetween(now, e.start) <= CFG.smartSwitchDays; });
    if (forced === "event") near = cand;
    var feat = null;
    if (near.length) {
      var day = B.daysBetween(now, near[0].start);
      var same = near.filter(function (e) { return B.daysBetween(now, e.start) === day; });
      feat = same.filter(function (e) { return e.source === "BSAS"; })[0] || same[0]; // BSAS wins a same-day clash
    }
    var swap = !!(feat && feat.source === "BSAS" && forced !== "showcase");
    return { mode: swap ? "event" : "showcase", swap: swap, ev: cand.filter(function (e) { return e.source === "BSAS"; })[0], // tile: BSAS events only
       feat: forced === "showcase" ? null : feat, forced: !!forced };
  }

  function renderEventHero(ev, now, why, asHero) {
    var cancelled = ev.status === "CANCELLED";
    var html = '<section class="hero-event' + (asHero ? "" : " feature") + '" aria-labelledby="next-title"><div class="wrap"><div class="grid">' +
      '<div class="next-card' + (cancelled ? " is-cancelled" : "") + '">' +
      '<div class="eyebrow">' + esc(relDay(ev, now)) + " · " + esc(kindLabel(ev)) + "</div>" +
      '<h2 id="next-title">' + esc(ev.title) + "</h2>" +
      '<div class="badges">' + B.statusBadge(ev, true) + B.sourceTag(ev) + "</div>" +
      (cancelled ? '<p class="cancel-note">This event is cancelled. Please don\'t make the trip.</p>' : "") +
      '<dl class="meta"><dt>When</dt><dd>' + esc(B.longDate(ev.start)) + " · " + esc(B.timeRange(ev)) + "</dd>" +
      "<dt>Where</dt><dd>" + esc(ev.location || "To be announced") + "</dd>" +
      (ev.kind === "observing" && !ev.membersOnly && ev.source === "BSAS" ? "<dt>Cost</dt><dd>Free, all ages, no registration</dd>" : "") +
      (ev.online ? "<dt>Online</dt><dd>Also on Zoom; link in the event details</dd>" : "") +
      (ev.kind === "meeting" && B.streamOn && !cancelled ? '<dt>Watch</dt><dd>Streamed live on YouTube, <a href="live.html">right here on our website</a></dd>' : "") +
      "</dl>" +
      '<div class="btns">' +
      (B.liveMeeting([ev], now) ? '<a class="btn btn-gold" href="live.html"><span class="live-dot" aria-hidden="true"></span>Watch live now</a>' : "") +
      (!cancelled && !ev.membersOnly ? '<a class="btn btn-primary" href="' + esc(B.directionsUrl(ev)) + '" target="_blank" rel="noopener">Get directions</a>' : "") +
      (!cancelled ? '<a class="btn btn-ghost" href="' + esc(B.googleCalUrl(ev)) + '" target="_blank" rel="noopener">Add to Google Calendar</a>' : "") +
      '<a class="btn btn-ghost" href="' + esc(B.eventUrl(ev)) + '">Event details</a>' +
      "</div></div>";
    var map = ev.membersOnly ? "" : B.mapEmbed(ev);
    html += '<div class="map-box">' + (map || '<div style="flex:1;display:grid;place-items:center;color:#8a92ad;padding:20px;text-align:center">' +
      (ev.membersOnly ? "Members get directions to the dark-sky site by email." : "Map appears here when the place is known.") + "</div>") +
      '<div class="map-cap">' + esc(B.placeName(ev) || "Location") + "</div></div>";
    html += "</div>" + (why ? '<p class="mode-note">' + why + "</p>" : "") + "</div></section>";
    return html;
  }

  /* ---------- Photo of the month ----------
     Comes from the members' photo gallery (the photo officer picks it on the Gallery page).
     If the gallery isn't set up or can't be reached, the built-in photo in config.js is used. */
  var PH = window.BSAS_PHOTOS, potm = null;
  function potmFromConfig() {
    var P = CFG.photoOfTheMonth;
    return { id: "config", title: P.title, credit: P.member, month: P.month, details: P.details, mirror: !!P.flipOnHomepage,
             image: new URL(P.image, location.href).href, imageSmall: new URL(P.imageSmall, location.href).href };
  }
  function potmFromGallery(p) {
    return { id: p.id, title: p.title, credit: p.credit, month: p.potm, details: p.description, mirror: !!p.mirror, large: p.large, link: p.link };
  }
  // Resolves with the Photo of the month to show first; a newer one found later is swapped in.
  var potmReady = (function () {
    if (!PH || !PH.ready) return Promise.resolve(potmFromConfig());
    var c = PH.cached(), first = c && c.data.potm ? potmFromGallery(c.data.potm) : null;
    var fresh = PH.load().then(function (d) { return d && d.ok && d.potm ? potmFromGallery(d.potm) : potmFromConfig(); })
      .catch(function () { return null; });
    fresh.then(function (p) { if (p && potm && p.id !== potm.id) applyPotm(p); });
    if (first) return Promise.resolve(first);
    return Promise.race([fresh, new Promise(function (ok) { setTimeout(ok, 3500); })])
      .then(function (p) { return p || potmFromConfig(); });
  })();

  function applyPotm(p) {
    potm = p;
    var hero = document.querySelector(".hero-show");
    if (hero) {
      hero.classList.toggle("flip", p.mirror);
      var cr = hero.querySelector(".credit");
      if (cr) { cr.textContent = "Photo of the month: " + p.title + " · " + p.credit; cr.hidden = false; }
      var setBg = function (src) { if (potm === p) hero.style.setProperty("--hero-img", "url('" + String(src).replace(/'/g, "%27") + "')"); };
      if (p.large) PH.preload(p.large, PH.widthFor(window.innerWidth)).then(setBg).catch(function () { setBg(potmFromConfig().image); });
      else setBg(p.image);
    }
    var I = $("potm-img");
    if (I) {
      I.alt = "Photo of the month: " + p.title;
      if (p.large) {
        var n = 0;
        I.onerror = function () { if (++n < 2) I.src = PH.url(p.large, PH.widthFor(760), n); else I.src = potmFromConfig().imageSmall; };
        I.src = PH.url(p.large, PH.widthFor(760), 0);
      } else I.src = p.imageSmall;
      $("photo-h").textContent = p.title;
      $("potm-month").textContent = "Photo of the month" + (p.month ? " · " + p.month : "");
      $("potm-text").textContent = "By " + p.credit + (/[.!?]$/.test(p.credit) ? "" : ".") + (p.details ? " " + p.details : "");
      var full = $("potm-full");
      if (full) { full.hidden = !p.link; if (p.link) full.href = p.link; }
    }
  }
  document.addEventListener("DOMContentLoaded", function () { potmReady.then(applyPotm); });

  function renderShowcaseHero(next, now) {
    // The photo and its credit are filled in by applyPotm once it's known.
    var html = '<section class="hero-show" aria-labelledby="hero-title"><div class="wrap">' +
      '<div class="badge">90 years under Nashville skies</div>' +
      '<h1 id="hero-title">The sky has been our meeting place since 1928.</h1>' +
      '<p class="lead">Free public star parties, monthly talks, and a community that will help you find your first galaxy.</p>' +
      '<div class="btns"><a class="btn btn-gold" href="faq.html">Start here: your first night out</a>' +
      '<a class="btn btn-ghost" href="events.html">See upcoming events</a></div></div>' +
      '<a class="credit" href="#photo" hidden></a></section>';
    return html + renderTiles(next);
  }

  function renderTiles(next) {
    var html = '<div class="wrap"><div class="tiles">' +
      '<a class="tile" href="#tonight"><span class="k">Tonight\'s sky</span><b id="tile-sky">Working it out…</b><span id="tile-sky-sub"></span><span class="tag-sky">SKY</span></a>';
    if (next) {
      html += '<a class="tile" href="' + esc(B.eventUrl(next)) + '"><span class="k">Next ' + (next.kind === "meeting" ? "meeting" : B.isStarParty(next) ? "star party" : "event") + "</span><b>" +
        esc(B.shortDate(next.start)) + "</b>" + esc(B.placeName(next)) + " · " + esc(B.time(next.start)) + " " + B.sourceTag(next) +
        (next.status ? '<div style="margin-top:8px">' + B.statusBadge(next) + "</div>" : "") + "</a>";
    }
    else html += '<a class="tile" href="events.html"><span class="k">Next BSAS event</span><b>See all events</b>Nothing from BSAS on the calendar yet</a>';
    html += '<a class="tile" href="hatch.html"><span class="k">90th anniversary</span><b>Hatch Show poster</b>Limited run of 100 prints, $20 at meetings</a></div></div>';
    return html;
  }

  function renderComingUp(events, feat) {
    var rest = events.filter(function (e) { return e !== feat; });
    if (!rest.length && !feat) return '<p class="muted">No upcoming events on the calendar yet.</p>';
    return '<ul class="ev-list">' + rest.slice(0, 5).map(B.eventRow).join("") + "</ul>";
  }

  B.eventRow = function (ev) {
    var sub = [B.dayName(ev.start) + " " + B.timeRange(ev), B.placeName(ev)].concat(ev.online ? ["also on Zoom"] : []).join(" · ");
    return '<li class="ev-row' + (ev.status === "CANCELLED" ? " is-cancelled" : "") + '"><div class="date">' + B.monthShort(ev.start) + "<b>" + B.dayNum(ev.start) + "</b></div>" +
      '<div><a class="title" href="' + esc(B.eventUrl(ev)) + '">' + esc(ev.title) + "</a>" + B.sourceTag(ev) +
      '<div class="sub">' + esc(sub) + "</div></div>" +
      '<div class="right">' + (B.statusBadge(ev) || '<span class="tag-kind">' + (ev.kind === "meeting" ? "Meeting" : "Event") + "</span>") + "</div></li>";
  };

  /* ---------- Tonight's sky ---------- */
  function renderTonight(now) {
    var n = B.sky.night(now);
    var m = n.moon;
    var isToday = B.daysBetween(new Date(), now) === 0;
    $("tonight-when").textContent = isToday ? "Nashville · worked out in your browser" : "Nashville · " + B.shortDate(n.date);
    $("tsky-body").innerHTML =
      '<div class="moonrow">' + B.sky.moonSVG(m.phaseDeg, 52) + "<div><b>" + esc(m.name) + ", " + Math.round(m.lit * 100) + "% lit</b><br>" +
      esc(m.summary) + " · " + esc(m.note) + "</div></div>" +
      "<dl>" + B.sky.darknessRows(n, esc) +
      "<dt>Planets</dt><dd>" + (n.planets.length ? n.planets.map(function (p) {
        return '<span class="planet"><b>' + esc(p.name) + "</b> " + esc(p.text) + "</span>";
      }).join("") : "No bright planets tonight") + "</dd>" +
      "<dt>Deep sky</dt><dd>" + (function () { var r = B.sky.deepSky(n, 5); return (r.at ? '<span class="small" style="color:#8d86b8;display:block;margin-bottom:2px">Best around ' + esc(B.time(r.at)) + "</span>" : "") + B.sky.deepSkyHTML(r, esc); })() + "</dd>" +
      '<dt>ISS</dt><dd id="iss-line"><span class="loading">Checking orbit data…</span></dd></dl>' +
      '<p class="foot-note">Times are for Nashville.</p>';
    var tile = $("tile-sky");
    if (tile) {
      tile.textContent = m.name + ", " + m.summary.toLowerCase();
      var p0 = n.planets[0];
      $("tile-sky-sub").textContent = p0 ? p0.name + " " + p0.text.split(",")[0] : "Sunset " + B.time(n.sunset);
    }
  }

  // ISS: passes tonight (until sunrise) show here; later ones go to "Coming up in the sky"
  // until their day comes.
  function issText(p) {
    return p.minutes + " min, " + p.from + " to " + p.to + ", " + Math.round(p.maxEl) + "° high" + (p.bright ? " (bright)" : "");
  }
  function renderISS(now) {
    var el = $("iss-line");
    B.sky.getTLE().then(function (tle) {
      if (!tle) { el.innerHTML = 'Orbit data unavailable. See <a href="https://spotthestation.nasa.gov/" target="_blank" rel="noopener">NASA Spot the Station</a>.'; return; }
      var age = B.sky.tleAgeDays(tle, now);
      if (Math.abs(age) > CFG.iss.maxTleAgeDays) {
        el.innerHTML = "Pass times need fresh orbit data" + (B.isPreviewDate() ? " for this preview date" : "") +
          '. See <a href="https://spotthestation.nasa.gov/" target="_blank" rel="noopener">NASA Spot the Station</a>.';
        return;
      }
      // Let the page paint first; the search takes a moment.
      setTimeout(function () {
        var all = B.sky.issPasses(tle, now, CFG.iss.daysToSearch);
        var n = B.sky.night(now), tonightEnd = n.sunrise || new Date(now.getTime() + 12 * 36e5);
        var tonight = all.filter(function (p) { return p.start < tonightEnd; });
        var later = all.filter(function (p) { return p.start >= tonightEnd; });
        var saved = tle.from === "saved copy" ? '<br><span class="small muted">From saved orbit data, ' + Math.round(age) + " days old</span>" : "";
        if (tonight.length) {
          el.innerHTML = tonight.map(function (p, i) {
            return (i ? "<br>" : "") + "<b>" + esc(B.timeExact(p.start)) + "</b> · " + issText(p);
          }).join("") + saved;
        } else {
          el.innerHTML = "No visible passes tonight" + (later.length ? '. Next one: <a href="#skyev-list">' + esc(B.shortDate(later[0].start)) + "</a>" : " or in the next " + CFG.iss.daysToSearch + " days") + saved;
        }
        // The next two later passes join the "Coming up in the sky" list.
        if (B.skyHighlights) B.skyHighlights.add("iss", later.slice(0, 2).map(function (p) {
          return { date: p.start, tag: "ISS", gear: "eye", title: "Space Station pass" + (p.bright ? ", bright" : ""), note: B.timeExact(p.start) + " · " + issText(p) };
        }));
      }, 30);
    });
  }

  /* ---------- Coming up in the sky: the next few highlights ----------
     The full list (occultations, comets, Jupiter's moons...) is on sky.html. */
  var SKY_HIGHLIGHTS = 5;
  function renderSkyEvents(now) {
    var p = B.tzParts(now);
    var nextMonth = B.zonedToDate(p.m === 12 ? p.y + 1 : p.y, p.m === 12 ? 1 : p.m + 1, 15, 12, 0);
    var from = B.startOfDay(now), to = new Date(from.getTime() + 45 * 864e5);
    var todayKey = B.dayKey(now);
    // Everything that feeds the list, by source; each source can arrive at its own pace.
    var parts = {
      computed: B.sky.monthEvents(now).events.concat(B.sky.monthEvents(nextMonth).events)
        .filter(function (e) { return !e.minor && e.date >= from && e.date < to; })
    };
    function draw() {
      var list = [];
      Object.keys(parts).forEach(function (k) { list = list.concat(parts[k]); });
      list = list.sort(function (a, b) { return a.date - b.date; }).slice(0, SKY_HIGHLIGHTS);
      $("skyev-list").innerHTML = list.map(function (e) {
        var k = B.dayKey(e.date);
        var label = B.monthShort(e.date) + " " + (e.span || B.dayNum(e.date));
        var when = e.fromFeed && !e.allDay ? B.time(e.date) + " · " : "";
        return '<li class="' + (k === todayKey ? "today" : "") + '"><span class="d">' + esc(label) + "</span><div><span class=\"t\">" +
          esc(e.title) + '</span><span class="tag-sky">' + esc(B.sky.tagFor(e)) + "</span>" + B.sky.gearHTML(e.gear, e.gearNote) + '<small>' + esc(when + (e.note || "")) + "</small></div></li>";
      }).join("") || '<li><span class="d"></span><div class="muted">A quiet few weeks in the sky.</div></li>';
    }
    B.skyHighlights = { add: function (key, items) { parts[key] = items || []; draw(); } };
    $("skyev-month").textContent = "Next few weeks";
    draw();
    // Occultations take a moment, so add them (and the comet list) after the page has drawn.
    setTimeout(function () {
      try { if (B.sky.occultations) B.skyHighlights.add("occ", B.sky.occultations(from, to).filter(function (e) { return !e.minor; })); } catch (e) { console.error(e); }
      if (!B.sky.feedConfigured || !B.sky.feedConfigured()) return;
      B.sky.loadFeed(from, to).then(function (feed) {
        var v = B.sky.inViewFor(feed.inView, now), more = [];
        if (v && B.dayKey(v.date) === todayKey) v.objects.filter(function (o) { return o.kind === "comet" ? o.mag <= 8 : o.mag <= 6.5; }).forEach(function (o) {
          var d = B.sky.describeObject(o, v.date);
          more.push({ date: v.date, tag: o.kind === "comet" ? "COMET" : "ASTEROID", gear: "bino", title: (o.kind === "comet" ? "Comet " : "Asteroid ") + o.name + " in binocular range",
            note: "Magnitude " + o.mag.toFixed(1) + ", in " + d.con + ", " + d.where });
        });
        B.skyHighlights.add("feed", more.concat(feed.notes));
      });
    }, 60);
  }

  /* ---------- Test preview panel ----------
     Hidden unless the address ends in ?preview (or a ?date= / ?layout= is given),
     so visitors never see it but testers can still try other days and layouts. */
  function renderProto(layout) {
    if (!(B.params.has("preview") || B.params.get("date") || B.params.get("layout"))) return;
    var cur = { layout: B.params.get("layout") || "", date: B.params.get("date") || "" };
    function link(k, v, label) {
      var p = new URLSearchParams(location.search);
      if (v) p.set(k, v); else p.delete(k);
      var q = p.toString();
      return '<a href="index.html' + (q ? "?" + q : "") + '"' + (cur[k] === v ? ' aria-current="true"' : "") + ">" + label + "</a>";
    }
    var box = document.createElement("div");
    box.className = "proto";
    box.innerHTML = "<details><summary>Test preview</summary><div class=\"body\">" +
      "<p style=\"margin:0 0 8px\">Showing the <b style=\"color:#fff\">" + (layout.mode === "event" ? "next event" : "dark-sky showcase") + "</b> layout" +
      (layout.forced ? " (chosen here)" : " (picked automatically from the calendar)") + ".</p>" +
      '<span class="k">Event highlight</span><div class="opts">' + link("layout", "", "Automatic") + link("layout", "event", "Feature next event") + link("layout", "showcase", "No highlight") + "</div>" +
      '<span class="k">Pretend today is</span><div class="opts">' + link("date", "", "Real today") +
      link("date", "2026-12-11", "Dec 11 · star party tomorrow") + link("date", "2027-01-08", "Jan 8 · cancelled event") +
      link("date", "2027-01-23", "Jan 23 · weather check") + "</div>" +
      '<p class="small" style="margin:0">Only shown on addresses ending in ?preview. Sample dates only make sense with sample events.</p></div></details>';
    document.body.appendChild(box);
  }

  /* ---------- Go ---------- */
  document.addEventListener("DOMContentLoaded", function () {
    var now = B.now();
    var heroSlot = $("hero-slot");
    // Sky first: it needs no network.
    try { renderSkyEvents(now); } catch (e) { console.error(e); $("skyev-list").innerHTML = "<li>Sky events could not be worked out.</li>"; }

    B.loadEvents().then(function (res) {
      var layout = pickLayout(res.events, now);
      document.body.setAttribute("data-layout", layout.mode);
      heroSlot.innerHTML = layout.swap ? renderEventHero(layout.feat, now, "", true) + renderTiles(layout.ev) : renderShowcaseHero(layout.ev, now);
      if (potm) applyPotm(potm); else potmReady.then(applyPotm);
      $("coming-src").textContent = res.note;
      $("coming-list").innerHTML = (layout.feat && !layout.swap ? renderEventHero(layout.feat, now, "") : "") + renderComingUp(res.events, layout.feat);
      try { renderTonight(now); renderISS(now); } catch (e) { console.error(e); $("tsky-body").innerHTML = "<p>Tonight's sky could not be worked out in this browser.</p>"; }
      renderProto(layout);
    });
  });
})();
