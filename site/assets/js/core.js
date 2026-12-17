/* Shared helpers: dates in Nashville time, the calendar reader, and small UI bits. */
(function () {
  "use strict";
  var CFG = window.BSAS_CONFIG;
  var TZ = CFG.site.timeZone;
  var B = (window.BSAS = window.BSAS || {});

  /* ---------- "Now", with a test override (?date=2026-12-11) ---------- */
  var params = new URLSearchParams(location.search);
  B.params = params;
  // The date comes from ?date= in the address, or else the one an admin set on the Members page (kept for this browser tab).
  var DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  var SKEY = "bsas-date-override";
  function stored() { try { return sessionStorage.getItem(SKEY) || ""; } catch (e) { return ""; } }
  var overrideDate = (params.get("date") && DATE_RE.test(params.get("date"))) ? params.get("date") : (DATE_RE.test(stored()) ? stored() : "");
  B.dateOverride = function () { return overrideDate; };
  B.setDateOverride = function (d) { try { if (d) sessionStorage.setItem(SKEY, d); else sessionStorage.removeItem(SKEY); } catch (e) {} };
  B.now = function () {
    var d = overrideDate;
    if (d) {
      // Pretend it's 3 pm Nashville time on that day.
      var p = d.split("-").map(Number);
      return B.zonedToDate(p[0], p[1], p[2], 15, 0);
    }
    return new Date();
  };
  B.isPreviewDate = function () { return !!overrideDate; };

  /* ---------- Time zone helpers ---------- */
  function tzParts(date) {
    var f = new Intl.DateTimeFormat("en-US", {
      timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit"
    });
    var o = {};
    f.formatToParts(date).forEach(function (p) { o[p.type] = p.value; });
    return { y: +o.year, m: +o.month, d: +o.day, h: +o.hour % 24, mi: +o.minute, s: +o.second };
  }
  B.tzParts = tzParts;
  // A wall-clock time in Nashville -> real Date
  B.zonedToDate = function (y, m, d, h, mi) {
    var guess = Date.UTC(y, m - 1, d, h, mi);
    for (var i = 0; i < 2; i++) {
      var p = tzParts(new Date(guess));
      var asUTC = Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi);
      guess += Date.UTC(y, m - 1, d, h, mi) - asUTC;
    }
    return new Date(guess);
  };
  B.dayKey = function (date) { var p = tzParts(date); return p.y * 10000 + p.m * 100 + p.d; };
  B.startOfDay = function (date) { var p = tzParts(date); return B.zonedToDate(p.y, p.m, p.d, 0, 0); };
  B.daysBetween = function (a, b) {
    // whole calendar days from a to b, in Nashville
    var pa = tzParts(a), pb = tzParts(b);
    return Math.round((Date.UTC(pb.y, pb.m - 1, pb.d) - Date.UTC(pa.y, pa.m - 1, pa.d)) / 864e5);
  };

  function fmt(date, opts) { return new Intl.DateTimeFormat("en-US", Object.assign({ timeZone: TZ }, opts)).format(date); }
  B.fmt = fmt;
  B.time = function (date) {
    if (!date) return "";
    return fmt(date, { hour: "numeric", minute: "2-digit" }).replace(" AM", " am").replace(" PM", " pm").replace(":00 ", " ");
  };
  B.timeExact = function (date) {
    return fmt(date, { hour: "numeric", minute: "2-digit" }).replace(" AM", " am").replace(" PM", " pm");
  };
  B.dayName = function (date) { return fmt(date, { weekday: "short" }); };
  B.longDate = function (date) { return fmt(date, { weekday: "long", month: "long", day: "numeric" }); };
  B.shortDate = function (date) { return fmt(date, { weekday: "short", month: "short", day: "numeric" }); };
  B.monthShort = function (date) { return fmt(date, { month: "short" }).toUpperCase(); };
  B.dayNum = function (date) { return fmt(date, { day: "numeric" }); };
  B.monthYear = function (date) { return fmt(date, { month: "long", year: "numeric" }); };

  B.esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };

  /* ---------- Turning raw calendar entries into club events ---------- */
  var STATUS_RE = /^\s*(ON|WEATHER CHECK|CANCELL?ED)\s*[:\-–—|]\s*/i;
  var STATUS_TAIL_RE = /\s*[\[(](ON|WEATHER CHECK|CANCELL?ED)[\])]\s*$/i;

  function normStatus(w) {
    w = (w || "").toUpperCase();
    if (w.indexOf("CANCEL") === 0) return "CANCELLED";
    if (w === "WEATHER CHECK") return "WEATHER CHECK";
    if (w === "ON") return "ON";
    return "";
  }

  function slugify(s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60); }

  B.normalizeEvent = function (raw, memberOnly) {
    var title = raw.summary || "Untitled event";
    var status = "";
    var m = title.match(STATUS_RE);
    if (m) { status = normStatus(m[1]); title = title.replace(STATUS_RE, ""); }
    else if ((m = title.match(STATUS_TAIL_RE))) { status = normStatus(m[1]); title = title.replace(STATUS_TAIL_RE, ""); }
    var desc = raw.description || "";
    // Google Calendar descriptions can contain simple HTML
    // Keep the address of any link before the tags are stripped: "<a href=U>words</a>" becomes "words (U)"
    desc = desc.replace(/<a\s[^>]*?href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, function (all, url, label) {
      url = url.replace(/&amp;/g, "&");
      var text = label.replace(/<[^>]+>/g, "").trim();
      return !text || text.replace(/^https?:\/\//i, "").replace(/\/$/, "") === url.replace(/^https?:\/\//i, "").replace(/\/$/, "") ? url : text + " (" + url + ")";
    });
    desc = desc.replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|li)>/gi, "\n").replace(/<[^>]+>/g, "")
      .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
    // A status word (ON: / WEATHER CHECK: / CANCELLED: ) typed at the very start of the description counts like one in the title
    var dm = desc.match(STATUS_RE);
    if (dm && !status) { status = normStatus(dm[1]); }
    if (dm) desc = desc.replace(STATUS_RE, "");
    var fromNSN = /\bfrom nsn\b|\bnsn event\b|nightsky\.jpl\.nasa\.gov/i.test(desc);
    // A "NON-BSAS" label typed into an event is for the website only: hide it

    // "NO STATUS" (a label for the website only) = BSAS can't say if it's on, so no "Status by 3 pm"
    var noStatus = /\bno[- ]status\b/i.test(desc + " " + title);
    // "BSAS EVENT" typed into a hand-added event marks one the club hosts itself: full BSAS treatment
    var bsasFlag = /\bbsas[- ]event\b/i.test(desc + " " + title);
    title = title.replace(/\s*\bbsas[- ]event\b\s*[:\-–—|]?\s*/i, " ").trim() || title;
    title = title.replace(/\s*\bno[- ]status\b\s*[:\-–—|]?\s*/i, " ").trim() || title;
    title = title.replace(/\s*\bnon[- ]?bsas\b\s*[:\-–—|]?\s*/i, " ").trim() || title;
    var cleanDesc = desc.replace(/\b(?:non[- ]?bsas|no[- ]status|bsas[- ]event)\b[ \t]*[.:;,-]?/gi, "").split("\n").filter(function (l) { return !/^\s*from nsn\s*$/i.test(l); })
      .map(function (l) { return l.replace(/[ \t]+$/, ""); }).join("\n").replace(/\n{3,}/g, "\n\n").trim();

    var allDay = !!(raw.start && raw.start.date && !raw.start.dateTime);
    var start, end;
    if (allDay) {
      var a = raw.start.date.split("-").map(Number);
      start = B.zonedToDate(a[0], a[1], a[2], 0, 0);
      end = start;
    } else {
      start = new Date(raw.start.dateTime);
      end = raw.end && raw.end.dateTime ? new Date(raw.end.dateTime) : start;
    }

    var low = (title + " " + cleanDesc).toLowerCase();
    var kind = /meeting/.test(low) ? "meeting"
      : /star party|sidewalk|observ|dark-sky|dark sky|telescope night/.test(low) ? "observing"
      : /outreach|school|library|scout/.test(low) ? "outreach" : "other";
    var membersOnly = /members only|members' |member night/i.test(title + " " + cleanDesc) && kind !== "meeting";

    var p = tzParts(start);
    var id = raw.id && /^[a-z0-9-]+$/i.test(raw.id) ? raw.id
      : slugify(title) + "-" + p.y + "-" + String(p.m).padStart(2, "0") + "-" + String(p.d).padStart(2, "0");

    return {
      id: id, title: title, status: status, description: cleanDesc, location: raw.location || "",
      start: start, end: end, allDay: allDay, source: fromNSN || (bsasFlag && !memberOnly) ? "BSAS" : memberOnly ? "MEMBER ONLY" : "NON-BSAS",
      kind: kind, weatherDependent: fromNSN ? (kind === "observing" || kind === "outreach") : bsasFlag ? (kind !== "meeting" && !noStatus) : !noStatus, noStatus: noStatus, membersOnly: membersOnly && !memberOnly,
      online: /zoom/i.test(cleanDesc)
    };
  };

  /* ---------- Reading the calendar ---------- */
  function googleUrl(g, now, days) {
    var timeMin = B.startOfDay(now).toISOString();
    var timeMax = new Date(now.getTime() + days * 864e5).toISOString();
    return "https://www.googleapis.com/calendar/v3/calendars/" + encodeURIComponent(g.calendarId) +
      "/events?singleEvents=true&orderBy=startTime&maxResults=250&timeMin=" + encodeURIComponent(timeMin) +
      "&timeMax=" + encodeURIComponent(timeMax) + "&key=" + encodeURIComponent(g.apiKey);
  }

  // Minimal iCalendar (.ics) reader: enough for Google Calendar and NSN downloads.
  B.parseICS = function (text) {
    var lines = text.replace(/\r\n[ \t]/g, "").replace(/\n[ \t]/g, "").split(/\r?\n/);
    var out = [], cur = null;
    function icsDate(val, params) {
      var m = val.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/);
      if (!m) return null;
      if (!m[4]) return { date: m[1] + "-" + m[2] + "-" + m[3] };
      if (m[7]) return { dateTime: new Date(Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0))).toISOString() };
      // Floating or TZID time: treat as Nashville local time (NSN uses floating local times)
      return { dateTime: B.zonedToDate(+m[1], +m[2], +m[3], +m[4], +m[5]).toISOString() };
    }
    function unesc(v) { return v.replace(/\\n/gi, "\n").replace(/\\([,;\\])/g, "$1"); }
    lines.forEach(function (line) {
      if (line === "BEGIN:VEVENT") { cur = {}; return; }
      if (line === "END:VEVENT") { if (cur && cur.start) out.push(cur); cur = null; return; }
      if (!cur) return;
      var i = line.indexOf(":"); if (i < 0) return;
      var left = line.slice(0, i), val = line.slice(i + 1);
      var name = left.split(";")[0].toUpperCase();
      if (name === "UID") cur.uid = val;
      else if (name === "SUMMARY") cur.summary = unesc(val);
      else if (name === "DESCRIPTION") cur.description = unesc(val);
      else if (name === "LOCATION") cur.location = unesc(val);
      else if (name === "DTSTART") cur.start = icsDate(val, left);
      else if (name === "DTEND") cur.end = icsDate(val, left);
      else if (name === "STATUS" && /CANCELLED/i.test(val)) cur.cancelled = true;
    });
    return out.map(function (e) {
      if (e.cancelled && !STATUS_RE.test(e.summary || "")) e.summary = "CANCELLED: " + (e.summary || "");
      return e;
    });
  };

  function loadRaw(conf, now) {
    var days = conf.daysAhead || 400;
    if (conf.source === "google" && conf.google && conf.google.calendarId && conf.google.apiKey) {
      return fetch(googleUrl(conf.google, now, days)).then(function (r) {
        if (!r.ok) throw new Error("Google Calendar " + r.status);
        return r.json();
      }).then(function (j) { return { items: j.items || [], live: true }; });
    }
    if (conf.source === "ics" && conf.icsUrl) {
      return fetch(conf.icsUrl).then(function (r) {
        if (!r.ok) throw new Error("ICS " + r.status);
        return r.text();
      }).then(function (t) { return { items: B.parseICS(t), live: true }; });
    }
    return Promise.resolve({ items: window.BSAS_SAMPLE_EVENTS || [], live: false });
  }

  // Signed in? The sign-in pass is kept in this browser by the members page (30 days).
  B.isMember = function () {
    try { var p = JSON.parse(localStorage.getItem("bsas.memberPass") || "null"); return !!(p && p.token && p.expires > Date.now()); }
    catch (e) { return false; }
  };
  // Returns { events: [...upcoming, sorted], all: [...], live: bool, note: string }
  // The calendar is read once per page, however many parts of the page ask for it.
  var eventsPromise = null;
  B.loadEvents = function () { return eventsPromise || (eventsPromise = readEvents()); };
  function readEvents() {
    var now = B.now();
    var conf = CFG.events;
    var memberItems = [];
    // Members-only events live in a private calendar; the sign-in script hands them over only to signed-in members.
    var memberJob = !B.isMember() ? Promise.resolve() : (function () {
      var M = window.BSAS_CONFIG && window.BSAS_CONFIG.members, pass;
      try { pass = JSON.parse(localStorage.getItem("bsas.memberPass") || "null"); } catch (e) {}
      if (!M || !M.scriptUrl || !pass) return Promise.resolve();
      return fetch(M.scriptUrl, { method: "POST", body: JSON.stringify({ action: "events", token: pass.token }), redirect: "follow" })
        .then(function (r) { return r.json(); })
        .then(function (d) { if (d && d.ok) memberItems = d.items || []; })
        .catch(function () {});
    })();
    // The status deadline (hours before start) is a public setting kept in the Members Sheet's Settings tab.
    var hoursJob = (function () {
      var M = window.BSAS_CONFIG && window.BSAS_CONFIG.members;
      if (!M || !M.scriptUrl) return Promise.resolve();
      return Promise.race([
        fetch(M.scriptUrl, { method: "POST", body: JSON.stringify({ action: "settings" }), redirect: "follow" })
          .then(function (r) { return r.json(); })
          .then(function (d) { if (d && d.ok && +d.statusHours > 0) { B.statusHours = +d.statusHours; try { localStorage.setItem("bsas.statusHours", String(B.statusHours)); } catch (e) {} } }),
        new Promise(function (ok) { setTimeout(ok, 2500); })
      ]).catch(function () {});
    })();
    return Promise.all([hoursJob, loadRaw(conf, now).catch(function (err) {
      // On the real site, never show made-up events: show none and say so.
      console.warn("Calendar unavailable:", err);
      return { items: [], live: false, failed: true };
    }), memberJob]).then(function (both) {
      var res = both[1];
      // Public calendar events, plus (for signed-in members only) the private member calendar's events
      var all = res.items.map(function (r) { return B.normalizeEvent(r, false); })
        .concat(memberItems.map(function (r) { return B.normalizeEvent(r, true); }))
        .sort(function (a, b) { return a.start - b.start; });
      var cutoff = B.startOfDay(now);
      var upcoming = all.filter(function (e) { return e.end >= now || e.start >= cutoff; });
      var note = res.live ? "Live from the club Google Calendar · NSN events synced nightly"
        : res.failed ? "The club calendar could not be reached just now. Please try again in a few minutes."
        : "Sample events · will read the club Google Calendar";
      return { events: upcoming, all: all, live: res.live, note: note };
    });
  }

  /* ---------- Live meeting stream ---------- */
  var LIVE = CFG.liveStream || {};
  B.streamOn = !!(LIVE.youtubeChannelId && LIVE.meetingsAreStreamed);
  // The meeting that is on now (or about to start), or null.
  B.liveMeeting = function (events, now) {
    if (!B.streamOn) return null;
    var before = (LIVE.minutesBefore || 0) * 60000, after = (LIVE.minutesAfter || 0) * 60000;
    return events.filter(function (e) {
      return e.kind === "meeting" && e.status !== "CANCELLED" && now >= e.start - before && now <= e.end.getTime() + after;
    })[0] || null;
  };
  B.nextMeeting = function (events, now) {
    return events.filter(function (e) { return e.kind === "meeting" && e.status !== "CANCELLED" && e.end >= now; })[0] || null;
  };
  // "Live now" bar at the top of every page while a meeting is on. Checks again every minute.
  function liveBar(events) {
    var ev = B.liveMeeting(events, B.now()), bar = document.getElementById("live-bar");
    var onLivePage = /(^|\/)live\.html$/.test(location.pathname);
    if (!ev || onLivePage) { if (bar) bar.remove(); return; }
    if (bar) return;
    var main = document.getElementById("main"); if (!main) return;
    bar = document.createElement("div");
    bar.id = "live-bar"; bar.className = "live-bar"; bar.setAttribute("role", "status");
    var started = B.now() >= ev.start;
    bar.innerHTML = '<div class="wrap"><span class="live-dot" aria-hidden="true"></span><b>' + (started ? "Live now" : "Starting soon") + ":</b> " +
      B.esc(ev.title) + ' <a class="btn btn-gold" href="live.html">Watch the meeting</a></div>';
    main.insertBefore(bar, main.firstChild);
  }
  if (B.streamOn) document.addEventListener("DOMContentLoaded", function () {
    B.loadEvents().then(function (res) {
      liveBar(res.events);
      setInterval(function () { liveBar(res.events); }, 60000);
    });
  });

  /* ---------- Small shared renderers ---------- */
  // Hours before an event's start by which officers post its status. The Members Sheet's Settings tab
  // ("Status hours before start") sets it; the sign-in script hands it over, and 3 is used until then.
  B.statusHours = (function () { var v = 0; try { v = +localStorage.getItem("bsas.statusHours"); } catch (e) {} return v > 0 ? v : 3; })();
  B.statusLead = function () { return B.statusHours + (B.statusHours === 1 ? " hour" : " hours"); };
  B.statusDeadline = function (ev) {
    if (!ev || ev.allDay || !ev.start) return null;
    var d = new Date(+ev.start - B.statusHours * 36e5);
    var day = { year: "numeric", month: "numeric", day: "numeric" };
    return (fmt(d, day) === fmt(ev.start, day) ? "" : fmt(d, { weekday: "short" }) + " ") + B.timeExact(d);
  };
  B.statusBadge = function (ev, long) {
    if (ev.status === "ON") return '<span class="status go">' + (long ? "ON · from the club calendar" : "ON") + "</span>";
    if (ev.status === "WEATHER CHECK") return '<span class="status watch">WEATHER CHECK' + (long && B.statusDeadline(ev) ? " · decision by " + B.statusDeadline(ev) : "") + "</span>";
    if (ev.status === "CANCELLED") return '<span class="status off">CANCELLED</span>';
    if (ev.noStatus && ev.source === "NON-BSAS" && long) return '<span class="status pending">Hosted by another group. Check with the organizer for details.</span>';
    if (ev.weatherDependent) return '<span class="status pending">' + (B.statusDeadline(ev) ? (long ? "Status posted by " : "Status by ") + B.statusDeadline(ev) : "Status posted on the day") + "</span>";
    return "";
  };
  // "Star party" = a non-meeting, non-member-only event that is an NSN/BSAS observing event, or has "star party"
  // in its title or description, or shows a weather status. Everything else (NO STATUS events without that text, etc.) is an "event".
  B.isStarParty = function (ev) {
    if (ev.source === "MEMBER ONLY" || ev.membersOnly || ev.kind === "meeting") return false;
    if (ev.source === "BSAS" && ev.kind === "observing") return true;
    if (ev.weatherDependent && !ev.noStatus) return true;
    return /star[- ]?part(y|ies)/i.test((ev.title || "") + " " + (ev.description || ""));
  };
  B.sourceTag = function (ev) {
    return ev.source === "BSAS" ? '<span class="tag-bsas" title="Official BSAS event, also listed on NASA Night Sky Network">BSAS</span>'
      : ev.source === "MEMBER ONLY" ? '<span class="tag-member" title="Only visible to signed-in members">MEMBER ONLY</span>'
      : '<span class="tag-nonbsas" title="Run by another group, such as a state park, with BSAS members taking part">NON-BSAS</span>';
  };
  B.timeRange = function (ev) {
    if (ev.allDay) return "All day";
    var s = B.time(ev.start), e = B.time(ev.end);
    if (+ev.end === +ev.start) return s;
    var sameHalf = (s.slice(-2) === e.slice(-2));
    return (sameHalf ? s.replace(/ (am|pm)$/, "") : s) + " to " + e;
  };
  B.eventUrl = function (ev) {
    var u = "event.html?id=" + encodeURIComponent(ev.id);
    if (overrideDate) u += "&date=" + overrideDate;
    return u;
  };
  // Text to safe HTML where web addresses (and www. addresses) are clickable and open in a new tab.
  B.linkify = function (text) {
    var out = "", last = 0, re = /\b(?:https?:\/\/|www\.)[^\s<>"]+/gi, m;
    while ((m = re.exec(text))) {
      var url = m[0], tail = "";
      var t = url.match(/[.,;:!?)\]]+$/);
      if (t) { tail = t[0]; url = url.slice(0, -tail.length); }
      var href = /^www\./i.test(url) ? "https://" + url : url;
      out += B.esc(text.slice(last, m.index)) + '<a href="' + B.esc(href) + '" target="_blank" rel="noopener noreferrer">' + B.esc(url) + "</a>" + B.esc(tail);
      last = m.index + m[0].length;
    }
    return out + B.esc(text.slice(last));
  };
  B.placeName = function (ev) { return (ev.location || "").split(",")[0]; };
  B.directionsUrl = function (ev) {
    return "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(ev.location);
  };
  function gcalDate(d) { return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, ""); }
  B.googleCalUrl = function (ev) {
    return "https://calendar.google.com/calendar/render?action=TEMPLATE&text=" + encodeURIComponent(ev.title) +
      "&dates=" + gcalDate(ev.start) + "/" + gcalDate(ev.end) + "&location=" + encodeURIComponent(ev.location) +
      "&details=" + encodeURIComponent(ev.description + "\n\nBarnard-Seyfert Astronomical Society · bsasnashville.com");
  };
  B.icsDownload = function (ev) {
    var esc = function (s) { return String(s).replace(/([,;\\])/g, "\\$1").replace(/\n/g, "\\n"); };
    var body = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//BSAS//Website//EN", "BEGIN:VEVENT",
      "UID:" + ev.id + "@bsasnashville.com", "DTSTAMP:" + gcalDate(new Date()),
      "DTSTART:" + gcalDate(ev.start), "DTEND:" + gcalDate(ev.end),
      "SUMMARY:" + esc(ev.title), "LOCATION:" + esc(ev.location), "DESCRIPTION:" + esc(ev.description),
      "END:VEVENT", "END:VCALENDAR"].join("\r\n");
    return "data:text/calendar;charset=utf-8," + encodeURIComponent(body);
  };
  // Small OpenStreetMap embed; geocoding is not free, so known places are listed here.
  B.PLACES = {
    "Shelby Bottoms Nature Center": [36.1661, -86.7249],
    "Warner Park Nature Center": [36.0607, -86.9060],
    "Centennial Park": [36.1498, -86.8141]
  };
  // Officers can pin the exact spot by typing coordinates, such as "36.1661, -86.7249", in the location or on a line "Map: 36.1661, -86.7249" in the description.
  B.coordsIn = function (ev) {
    var m = (ev.location || "").match(/^\s*(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)\s*$/) ||
            (ev.description || "").match(/^\s*(?:map|coordinates|coords)\s*:\s*(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)\s*$/im);
    return m ? [parseFloat(m[1]), parseFloat(m[2])] : null;
  };
  // Where is the event? Known places and typed coordinates first, then a free OpenStreetMap lookup (remembered in this browser).
  B.geocode = function (ev) {
    var ll = B.PLACES[B.placeName(ev)] || B.coordsIn(ev);
    if (ll) return Promise.resolve(ll);
    if (!ev.location || !window.fetch) return Promise.resolve(null);
    var key = "bsas-geo:" + ev.location, hit = null;
    try { hit = JSON.parse(localStorage.getItem(key)); } catch (e) {}
    if (hit) return Promise.resolve(hit.ll);
    var parts = ev.location.split(",");
    var tries = [ev.location]; if (parts.length > 2) tries.push(parts.slice(1).join(","));
    var look = function (q) {
      return fetch("https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&q=" + encodeURIComponent(q))
        .then(function (r) { return r.json(); }).then(function (a) { return a && a[0] ? [parseFloat(a[0].lat), parseFloat(a[0].lon)] : null; });
    };
    var i = 0;
    return (function next() {
      if (i >= tries.length) return Promise.resolve(null);
      return look(tries[i++]).then(function (r) { return r || next(); });
    })().then(function (r) {
      try { if (r) localStorage.setItem(key, JSON.stringify({ ll: r })); } catch (e) {}
      return r;
    }).catch(function () { return null; });
  };

  /* ---------- Cloud forecast for an event (Open-Meteo, free, no key; CC BY 4.0) ----------
     Shows total cloud and the low/mid/high layers for the event's start hour and the hours after.
     Open-Meteo only forecasts about 16 days ahead; if anything fails the block simply stays hidden.
     Only the event's rounded coordinates (about 1 km) are sent to Open-Meteo. */
  function ccWord(c) { return c <= 10 ? "Clear" : c <= 30 ? "Mostly clear" : c <= 60 ? "Partly cloudy" : c <= 85 ? "Mostly cloudy" : "Overcast"; }
  B.cloudForecast = function (ev) {
    if (!ev || ev.membersOnly || !ev.location || ev.status === "CANCELLED" || !window.fetch) return Promise.resolve("");
    var real = Date.now();
    if (ev.end.getTime() < real || ev.start.getTime() > real + 15.5 * 864e5) return Promise.resolve("");
    return Promise.race([B.geocode(ev), new Promise(function (r) { setTimeout(r, 5000, null); })]).then(function (ll) {
      if (!ll) return "";
      var url = "https://api.open-meteo.com/v1/forecast?latitude=" + ll[0].toFixed(2) + "&longitude=" + ll[1].toFixed(2) +
        "&hourly=cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high&forecast_days=16&timezone=GMT";
      return fetch(url).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) {
        var H = d.hourly, t0 = Math.floor(ev.start.getTime() / 36e5) * 36e5, rows = [];
        for (var i = 0; i < H.time.length && rows.length < 6; i++) {
          var t = Date.parse(H.time[i] + ":00Z");
          if (t < t0 || H.cloud_cover[i] == null) continue;
          if (rows.length && t >= Math.max(ev.end.getTime(), t0 + 3 * 36e5)) break;
          rows.push({ t: new Date(t), c: H.cloud_cover[i], lo: H.cloud_cover_low[i], mi: H.cloud_cover_mid[i], hi: H.cloud_cover_high[i] });
        }
        if (!rows.length) return "";
        var first = rows[0], best = rows.reduce(function (a, r) { return r.c < a.c ? r : a; }, first);
        var hr = function (d) { return B.time(d).replace(/:00 /, " "); };
        var line = ccWord(first.c) + ", " + first.c + "% clouds at " + hr(first.t) +
          (rows.length > 1 && best !== first && best.c + 15 <= first.c ? ". Clearest around " + hr(best.t) + " (" + best.c + "%)" : "") + ".";
        var strip = rows.map(function (r) {
          return '<div class="cc-h" title="' + hr(r.t) + ": " + r.c + '% cloud"><span style="--cc:' + r.c + '"></span><em>' + hr(r.t).replace(/ (am|pm)/, "$1") + "</em></div>";
        }).join("");
        return '<div class="fc"><h4>Cloud forecast for ' + B.esc((ev.title || "").trim() || "event") + ' <span class="tag-sky">SKY</span></h4><p class="fc-line"><b>' + B.esc(line) + "</b></p>" +
          '<div class="cc-strip" style="grid-template-columns:repeat(' + rows.length + ',1fr)">' + strip + "</div>" +
          '<p class="small muted fc-layers">Low ' + first.lo + "% &middot; Mid " + first.mi + "% &middot; High " + first.hi + "% at " + hr(first.t) +
          ' (darker is clearer)</p><p class="small muted fc-note">A general weather-model forecast for the event\'s location, not the Clear Sky Chart. It can change, so check the status before you go. Data by <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo.com</a>.</p></div>';
      });
    }).catch(function () { return ""; });
  };
  // Fills every <div data-fc> inside root; stays empty (hidden) when no forecast is available.
  B.fillForecast = function (root, ev) {
    var els = (root || document).querySelectorAll("[data-fc]");
    if (!els.length) return;
    B.cloudForecast(ev).then(function (h) { for (var i = 0; i < els.length; i++) els[i].innerHTML = h; });
  };
  B.mapEmbed = function (ev) {
    var ll = B.PLACES[B.placeName(ev)] || B.coordsIn(ev);
    if (!ll) {
      // Any other address: let Google draw it (same search text as "Get directions")
      if (!ev.location) return "";
      return '<iframe class="map-frame" title="Map of ' + B.esc(B.placeName(ev)) + '" loading="lazy" src="https://maps.google.com/maps?output=embed&q=' +
        encodeURIComponent(ev.location) + '"></iframe>';
    }
    var d = 0.012;
    var bbox = [ll[1] - d * 1.6, ll[0] - d, ll[1] + d * 1.6, ll[0] + d].join(",");
    return '<iframe class="map-frame" title="Map of ' + B.esc(B.placeName(ev)) + '" loading="lazy" src="https://www.openstreetmap.org/export/embed.html?bbox=' +
      bbox + "&layer=mapnik&marker=" + ll[0] + "," + ll[1] + '"></iframe>';
  };

  /* ---------- Mobile menu ---------- */
  document.addEventListener("DOMContentLoaded", function () {
    var btn = document.querySelector(".menu-btn");
    var nav = document.getElementById("site-nav");
    if (btn && nav) btn.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      btn.setAttribute("aria-expanded", open ? "true" : "false");
    });
    // Members menu: show the admin entries only to signed-in people with a site job
    try {
      var mp = JSON.parse(localStorage.getItem("bsas.memberPass") || "null");
      if (mp && mp.expires > Date.now() && (mp.role === "admin" || (mp.jobs && mp.jobs.length))) document.body.classList.add("is-site-admin");
    } catch (e) {}
    // "The Sky" chooser: close it on a click elsewhere, on Escape, or once a choice is made
    document.querySelectorAll(".nav-drop").forEach(function (dd) {
      document.addEventListener("click", function (e) { if (dd.open && !dd.contains(e.target)) dd.open = false; });
      dd.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && dd.open) { dd.open = false; dd.querySelector("summary").focus(); }
      });
      dd.querySelectorAll("a").forEach(function (a) { a.addEventListener("click", function () { dd.open = false; }); });
    });
    // "Demo date" link in the footer: type any date to see the site as of that day
    var fb = document.querySelector(".foot-base");
    if (fb) {
      var dl = document.createElement("a");
      dl.href = "#"; dl.id = "demo-date-link"; dl.textContent = "Demo date"; dl.style.marginLeft = "12px";
      fb.appendChild(dl);
      var panel = document.createElement("div");
      panel.className = "demo-date-panel"; panel.hidden = true;
      panel.innerHTML = '<label>Show the site as of <input type="date" id="demo-date-in" value="' + overrideDate + '"></label> ' +
        '<button class="btn btn-gold" id="demo-date-go" type="button">Apply</button> <button class="btn btn-ghost" id="demo-date-clr" type="button">Back to today</button>';
      document.body.appendChild(panel);
      var reload = function (d) {
        B.setDateOverride(d);
        var u = new URL(location.href); u.searchParams.delete("date"); location.href = u.toString();
      };
      dl.addEventListener("click", function (e) { e.preventDefault(); panel.hidden = !panel.hidden; if (!panel.hidden) document.getElementById("demo-date-in").focus(); });
      document.getElementById("demo-date-go").addEventListener("click", function () {
        var v = document.getElementById("demo-date-in").value;
        if (DATE_RE.test(v)) reload(v);
      });
      document.getElementById("demo-date-clr").addEventListener("click", function () { reload(""); });
    }
    // Banner on every page while a date override is active
    if (overrideDate) {
      var nice = new Date(overrideDate + "T12:00:00Z").toLocaleDateString("en-US", { timeZone: "UTC", weekday: "long", month: "long", day: "numeric", year: "numeric" });
      var bar = document.createElement("div");
      bar.className = "date-banner"; bar.setAttribute("role", "status");
      bar.innerHTML = "Showing the site as of <b>" + nice + "</b>. <a href=\"#\" id=\"date-back\">Back to today</a>";
      document.body.insertBefore(bar, document.body.firstChild);
      document.getElementById("date-back").addEventListener("click", function (e) {
        e.preventDefault(); B.setDateOverride("");
        var u = new URL(location.href); u.searchParams.delete("date"); location.href = u.toString();
      });
    }
    // Carry a test preview date (?date=YYYY-MM-DD) across internal links
    var d = overrideDate;
    if (d) document.querySelectorAll('a[href$=".html"], a[href*=".html#"]').forEach(function (a) {
      var h = a.getAttribute("href");
      if (/^https?:/.test(h)) return;
      var parts = h.split("#");
      a.setAttribute("href", parts[0] + (parts[0].indexOf("?") > -1 ? "&" : "?") + "date=" + d + (parts[1] ? "#" + parts[1] : ""));
    });
    document.querySelectorAll("[data-paypal-donate]").forEach(function (a) { a.href = CFG.paypal.donateUrl; });
    var y = document.getElementById("year"); if (y) y.textContent = B.tzParts(B.now()).y;

    /* ---------- "On this page" list for long pages (4 or more headings) ---------- */
    var prose = document.querySelector(".content .prose");
    var heads = prose ? prose.querySelectorAll(":scope > h2") : [];
    if (heads.length >= 4) {
      var items = Array.prototype.map.call(heads, function (h, i) {
        if (!h.id) h.id = "s-" + (h.textContent.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || i);
        return '<li><a href="#' + h.id + '">' + B.esc(h.textContent) + "</a></li>";
      }).join("");
      var toc = document.createElement("nav");
      toc.className = "toc"; toc.setAttribute("aria-label", "On this page");
      toc.innerHTML = '<span class="k">On this page</span><ul>' + items + "</ul>";
      prose.insertBefore(toc, prose.firstChild);
    }

    /* ---------- Back-to-top button (shows after scrolling down a screen) ---------- */
    var top = document.createElement("a");
    top.href = "#main"; top.className = "to-top"; top.setAttribute("aria-label", "Back to top");
    top.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5l-7 7 1.4 1.4L11 8.8V20h2V8.8l4.6 4.6L19 12z"/></svg>';
    top.addEventListener("click", function (e) {
      e.preventDefault();
      var smooth = !(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
      window.scrollTo({ top: 0, behavior: smooth ? "smooth" : "auto" });
      var m = document.getElementById("main"); if (m) { m.setAttribute("tabindex", "-1"); m.focus({ preventScroll: true }); }
    });
    document.body.appendChild(top);
    var onScroll = function () { top.classList.toggle("show", window.scrollY > window.innerHeight * 0.8); };
    window.addEventListener("scroll", onScroll, { passive: true }); onScroll();
  });
  // Copy address / Open in Gmail buttons beside every mailto: link
  (function () {
    var cs = document.currentScript, src = cs && cs.src ? cs.src.replace(/core\.js(\?.*)?$/, "mailtools.js$1") : "assets/js/mailtools.js";
    var s = document.createElement("script"); s.src = src; s.defer = true; document.head.appendChild(s);
  })();
})();
