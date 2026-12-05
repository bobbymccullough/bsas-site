/* Sky this month page: every sky event in a month, Jupiter's moons and Great Red Spot,
   and the next rare events visible from Nashville. */
(function () {
  "use strict";
  var B = window.BSAS, esc = B.esc, S;
  var $ = function (id) { return document.getElementById(id); };

  var CATS = [["all", "All"], ["moon", "Moon and planets"], ["meteors", "Meteor showers"], ["eclipses", "Eclipses and transits"],
    ["occultations", "Occultations"], ["comets", "Comets and asteroids"], ["jupiter", "Jupiter"]];
  var TAGS = { moon: "SKY", meteors: "METEORS", eclipses: "ECLIPSE", occultations: "OCCULTATION", comets: "COMET", jupiter: "JUPITER" };

  function catOf(e) {
    if (e.cat) return e.cat;
    if (e.fromFeed) return e.kind === "occultation" ? "occultations" : e.kind === "transit" ? "eclipses" : "comets";
    if (/meteor/i.test(e.title)) return "meteors";
    if (/eclipse|transit/i.test(e.title)) return "eclipses";
    return "moon";
  }
  function monthFromUrl(now) {
    var m = (B.params.get("month") || "").match(/^(\d{4})-(\d{1,2})$/);
    if (m && +m[2] >= 1 && +m[2] <= 12) return B.zonedToDate(+m[1], +m[2], 15, 12, 0);
    return now;
  }
  function monthParam(y, m) { if (m < 1) { y--; m = 12; } if (m > 12) { y++; m = 1; } return y + "-" + String(m).padStart(2, "0"); }

  function row(e, todayKey) {
    var k = B.dayKey(e.date), c = catOf(e);
    var label = B.monthShort(e.date) + " " + (e.span || B.dayNum(e.date));
    var when = e.fromFeed && !e.allDay ? B.time(e.date) + " · " : "";
    return '<li data-cat="' + c + '" class="' + (k < todayKey ? "past" : k === todayKey ? "today" : "") + '"><span class="d">' + esc(label) + "</span><div>" +
      '<span class="t">' + esc(e.title) + '</span><span class="tag-sky">' + (/transit of/i.test(e.title) ? "TRANSIT" : TAGS[c]) + "</span>" +
      "<small>" + esc(when + (e.note || "")) +
      (e.url ? ' <a href="' + esc(e.url) + '" target="_blank" rel="noopener">More at In-The-Sky.org</a>' : "") + "</small></div></li>";
  }

  function drawList(events, todayKey, filter) {
    var list = events.filter(function (e) { return filter === "all" || catOf(e) === filter; });
    $("sky-list").innerHTML = list.map(function (e) { return row(e, todayKey); }).join("") ||
      '<li><span class="d"></span><div class="muted">' + (filter === "all" ? "Nothing special this month." : "Nothing of this kind this month.") + "</div></li>";
  }

  function jupiterHTML(res, month) {
    if (!res.nights.length) return '<p class="muted">Jupiter isn\'t well placed in the evening sky this month, so there are no moon or Red Spot events to show.</p>';
    var html = "";
    if (res.doubleShadows.length) {
      html += '<div class="jup-hi"><b>Don\'t miss:</b> ' + res.doubleShadows.map(function (d) {
        return "two moon shadows on Jupiter at once (" + esc(d.moons.join(" and ")) + "), " + esc(B.shortDate(d.from)) + ", " +
          esc(B.time(d.from)) + " to " + esc(B.time(d.to));
      }).join("; ") + ".</div>";
    }
    html += '<div class="jup-nights">' + res.nights.map(function (n) {
      return '<div class="jup-night"><h4>' + esc(B.shortDate(n.date)) + " night</h4><ul>" + n.items.map(function (e) {
        return '<li class="' + (e.kind === "grs" ? "grs" : e.kind === "shadow" ? "shadow" : "") + '"><span class="tm">' + esc(B.time(e.date)) + "</span>" + esc(e.text) + "</li>";
      }).join("") + "</ul></div>";
    }).join("") + "</div>";
    return html;
  }

  document.addEventListener("DOMContentLoaded", function () {
    S = B.sky;
    var now = B.now(), ref = monthFromUrl(now), p = B.tzParts(ref);
    var res = S.monthEvents(ref);
    var mStart = res.month, mEnd = p.m === 12 ? B.zonedToDate(p.y + 1, 1, 1, 0, 0) : B.zonedToDate(p.y, p.m + 1, 1, 0, 0);
    var todayKey = B.dayKey(now), filter = "all";

    $("sky-month").textContent = B.monthYear(mStart);
    var prev = $("sky-prev"), next = $("sky-next");
    prev.href = "?month=" + monthParam(p.y, p.m - 1); next.href = "?month=" + monthParam(p.y, p.m + 1);
    prev.textContent = "← " + B.monthYear(B.zonedToDate(+monthParam(p.y, p.m - 1).slice(0, 4), +monthParam(p.y, p.m - 1).slice(5), 15, 12, 0));
    next.textContent = B.monthYear(B.zonedToDate(+monthParam(p.y, p.m + 1).slice(0, 4), +monthParam(p.y, p.m + 1).slice(5), 15, 12, 0)) + " →";

    var events = res.events.slice();
    drawList(events, todayKey, filter);
    $("sky-filters").innerHTML = CATS.map(function (c) {
      return '<button type="button" data-f="' + c[0] + '" aria-pressed="' + (c[0] === "all") + '">' + c[1] + "</button>";
    }).join("");
    $("sky-filters").addEventListener("click", function (ev) {
      var b = ev.target.closest("button"); if (!b) return;
      filter = b.getAttribute("data-f");
      $("sky-filters").querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      drawList(events, todayKey, filter);
    });

    // Occultations, comets and asteroids from the Sky Events calendar.
    if (S.feedConfigured()) {
      $("sky-src").textContent = "Worked out in your browser · occultations, comets and asteroids from In-The-Sky.org";
      S.loadFeed(mStart, mEnd).then(function (feed) {
        events = events.concat(feed).sort(function (a, b) { return a.date - b.date; });
        drawList(events, todayKey, filter);
      });
    } else {
      $("sky-src").textContent = "Worked out in your browser · occultations, comets and asteroids coming soon";
    }

    // Jupiter takes a second or two, so let the page draw first.
    setTimeout(function () {
      try {
        var jFrom = B.zonedToDate(p.y, p.m, 1, 12, 0);
        var jTo = new Date(mEnd.getTime() + 12 * 36e5);
        var j = S.jupiterNights(jFrom, jTo);
        $("jup-body").innerHTML = jupiterHTML(j, mStart);
        $("jup-grs").textContent = Math.round(S.grsLongitude(mStart)) + "°";
        j.doubleShadows.forEach(function (d) {
          events.push({ date: d.from, title: "Two moon shadows on Jupiter", cat: "jupiter",
            note: d.moons.join(" and ") + " cast shadows on Jupiter at the same time, " + B.time(d.from) + " to " + B.time(d.to) + ". Needs a telescope." });
        });
        if (j.doubleShadows.length) { events.sort(function (a, b) { return a.date - b.date; }); drawList(events, todayKey, filter); }
      } catch (e) { console.error(e); $("jup-body").innerHTML = '<p class="muted">Jupiter\'s moons could not be worked out in this browser.</p>'; }
      try {
        $("rare-list").innerHTML = S.rareAhead(now).map(function (e) {
          return "<li><b>" + esc(e.title) + "</b><span>" + esc(B.longDate(e.date)) + ", " + B.tzParts(e.date).y + "</span><small>" + esc(e.note) + "</small></li>";
        }).join("");
      } catch (e) { console.error(e); }
    }, 30);
  });
})();
