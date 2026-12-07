/**
 * BSAS: copy astronomy events run by OTHER groups into the club Google Calendar,
 * so the website is a one-stop shop. They show as orange NON-BSAS "events".
 *
 * Sources:
 *   1. Vanderbilt Dyer Observatory  https://dyer.vanderbilt.edu/event-calendar-ticketing/
 *      (reads the event list on that page; skips anything that mentions Barnard-Seyfert,
 *       because those are our own events and already come from NSN)
 *   2. Astronomy on Tap, Nashville chapter only  https://astronomyontap.org/locations/nashville-tn/
 *      (reads the public data feed of their calendar and keeps only Nashville events)
 *
 * Runs once a night (see installOtherEventsTrigger). Like the NSN copy it ADDS new events,
 * UPDATES changed ones and REMOVES future ones that vanished from the source. It only ever
 * touches events it created itself (labelled invisibly), never events officers add by hand.
 * Safety brakes: if a source can't be read or looks wrong, nothing from that source is changed
 * and the script owner gets the error email from Google.
 *
 * To set up, see "Events from other groups" in SETUP.md. Lines to change are in SETTINGS.
 */

var OTHER_SETTINGS = {
  // The club calendar's ID (same one as in nsn-sync.gs).
  CALENDAR_ID: "51bed3853e38a6b5c2a0240b04ed735a3450069217dfe33cad52593610aa6f32@group.calendar.google.com",

  TIME_ZONE: "America/Chicago",
  DAYS_AHEAD: 400,

  DYER_URL: "https://dyer.vanderbilt.edu/event-calendar-ticketing/",
  DYER_ADDRESS: "Vanderbilt Dyer Observatory, 1000 Oman Dr, Brentwood, TN 37027",
  DYER_SKIP_WORDS: /barnard|seyfert astronomical|bsas/i,   // our own club's events: skip

  AOT_API: "https://astronomyontap.org/wp-json/tribe/events/v1/events?per_page=50&start_date={FROM}",
  AOT_PAGE: "https://astronomyontap.org/locations/nashville-tn/",

  // Safety brake: stop if one source would lose more than this many future events in one night.
  MAX_DELETES_PER_SOURCE: 4,

  // true = only write to the log what it WOULD do. Use for the first test run.
  DRY_RUN: false
};

var OTHER_TAG = "otherEventId";   // invisible label, e.g. "dyer:2026-12-04:telescope-night" or "aot:1234"

/** The nightly job. Also safe to run by hand. A problem with one source doesn't stop the other. */
function syncOtherEvents() {
  var cal = CalendarApp.getCalendarById(OTHER_SETTINGS.CALENDAR_ID);
  if (!cal) throw new Error("Can't open the club calendar. Check CALENDAR_ID in OTHER_SETTINGS.");
  var errors = [];
  [["dyer", fetchDyerEvents_], ["aot", fetchAotEvents_]].forEach(function (src) {
    try {
      reconcileSource_(cal, src[0], src[1]());
    } catch (e) {
      Logger.log("PROBLEM with " + src[0] + ": " + e.message);
      errors.push(src[0] + ": " + e.message);
    }
  });
  if (errors.length) throw new Error(errors.join("  |  "));
}

/** Run by hand: shows what each source returns. Changes nothing. */
function testOtherEvents() {
  var d = fetchDyerEvents_();
  Logger.log("Dyer Observatory: " + d.length + " events (own-club ones skipped).");
  d.forEach(function (e) { Logger.log("  " + describeOther_(e)); });
  var a = fetchAotEvents_();
  Logger.log("Astronomy on Tap Nashville: " + a.length + " events.");
  a.forEach(function (e) { Logger.log("  " + describeOther_(e)); });
}

/** Run once by hand to schedule the nightly job (about 4 am). */
function installOtherEventsTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === "syncOtherEvents") ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger("syncOtherEvents").timeBased().everyDays(1).atHour(4)
    .inTimezone(OTHER_SETTINGS.TIME_ZONE).create();
  Logger.log("Other-groups sync scheduled for about 4 am.");
}

/* ------------------------------------------------------------------------- */

function reconcileSource_(cal, prefix, events) {
  var S = OTHER_SETTINGS;
  var now = new Date();
  var from = new Date(now.getTime() - 24 * 3600 * 1000);
  var to = new Date(now.getTime() + S.DAYS_AHEAD * 24 * 3600 * 1000);

  var byId = {};
  events.forEach(function (e) { byId[e.id] = e; });

  var existing = {};
  cal.getEvents(from, to).forEach(function (ev) {
    var id = ev.getTag(OTHER_TAG);
    if (id && id.indexOf(prefix + ":") === 0) existing[id] = ev;
  });

  // Brake 1: an empty answer while we hold upcoming events from this source = probably a hiccup.
  var existingCount = Object.keys(existing).length;
  if (events.length === 0 && existingCount > 0) {
    throw new Error(prefix + " returned no events but the calendar has " + existingCount +
                    " from it. Nothing was changed. If this repeats for several nights, check the source.");
  }
  // Brake 2: too many removals at once.
  var toRemove = Object.keys(existing).filter(function (id) {
    return !byId[id] && existing[id].getStartTime() > now;
  });
  if (toRemove.length > S.MAX_DELETES_PER_SOURCE) {
    throw new Error(prefix + ": " + toRemove.length + " events would be removed in one night (limit " +
                    S.MAX_DELETES_PER_SOURCE + "). Nothing was changed for this source.");
  }

  var log = { added: [], updated: [], removed: [], unchanged: 0 };
  events.forEach(function (n) {
    var ev = existing[n.id];
    var desc = descriptionOther_(n);
    if (!ev) {
      log.added.push(describeOther_(n));
      if (!S.DRY_RUN) {
        var c = cal.createEvent(n.title, n.start, n.end, { location: n.location, description: desc });
        c.setTag(OTHER_TAG, n.id);
      }
      return;
    }
    var changes = [];
    if (ev.getTitle() !== n.title) changes.push("title");
    if (ev.getStartTime().getTime() !== n.start.getTime() || ev.getEndTime().getTime() !== n.end.getTime()) changes.push("time");
    if ((ev.getLocation() || "") !== (n.location || "")) changes.push("place");
    if ((ev.getDescription() || "") !== desc) changes.push("description");
    if (!changes.length) { log.unchanged++; return; }
    log.updated.push(describeOther_(n) + " (" + changes.join(", ") + ")");
    if (S.DRY_RUN) return;
    ev.setTitle(n.title);
    ev.setTime(n.start, n.end);
    ev.setLocation(n.location || "");
    ev.setDescription(desc);
  });
  toRemove.forEach(function (id) {
    log.removed.push(existing[id].getTitle() + " on " + fmtOther_(existing[id].getStartTime()));
    if (!S.DRY_RUN) existing[id].deleteEvent();
  });

  Logger.log((S.DRY_RUN ? "DRY RUN (nothing changed). " : "") + prefix + ": " + events.length + " events. Added " +
             log.added.length + ", updated " + log.updated.length + ", removed " + log.removed.length +
             ", unchanged " + log.unchanged + ".");
  ["added", "updated", "removed"].forEach(function (k) {
    log[k].forEach(function (line) { Logger.log("  " + k + ": " + line); });
  });
}

/* ---- Dyer Observatory ---------------------------------------------------- */

function fetchDyerEvents_() {
  var S = OTHER_SETTINGS;
  var res = UrlFetchApp.fetch(S.DYER_URL, { muteHttpExceptions: true, followRedirects: true });
  if (res.getResponseCode() !== 200) throw new Error("Dyer page failed (HTTP " + res.getResponseCode() + ").");
  var html = res.getContentText("UTF-8");
  var items = html.split('class="event-list__item"').slice(1);
  if (!items.length) throw new Error("Dyer page has no event list any more (page layout changed?).");

  var out = [], bad = 0;
  items.forEach(function (chunk) {
    chunk = chunk.split("</li>")[0];
    var dateTxt = textOf_(chunk, "event-list__date");
    var timeTxt = textOf_(chunk, "event-list__time");
    var loc = textOf_(chunk, "event-list__location");
    var title = (chunk.match(/<h3[^>]*>([\s\S]*?)<\/h3>/) || [])[1];
    title = title ? stripTags_(title) : "";
    var blurb = (chunk.match(/event-list__title-dek[^>]*>([\s\S]*?)<\/div>/) || [])[1] || "";
    var link = (chunk.match(/<a\s[^>]*href="([^"]+)"/) || [])[1] || "";
    var start = parseDyerDate_(dateTxt, timeTxt);
    if (!title || !start) { bad++; return; }
    if (S.DYER_SKIP_WORDS.test(title + " " + stripTags_(blurb) + " " + loc)) return;   // our own club
    if (/shelby bottoms/i.test(loc) && /star party/i.test(title)) return;            // joint star parties are ours

    var end = new Date(start.getTime() + 2 * 3600 * 1000);
    var place = /dyer observatory/i.test(loc) ? S.DYER_ADDRESS : loc;
    out.push({
      id: "dyer:" + Utilities.formatDate(start, S.TIME_ZONE, "yyyy-MM-dd") + ":" + slugOther_(title),
      title: title, start: start, end: end, location: place,
      blurb: stripTags_(blurb.replace(/<\/p>/gi, "\n")), link: link,
      source: "Vanderbilt Dyer Observatory", sourcePage: S.DYER_URL
    });
  });
  if (bad && bad === items.length) throw new Error("Couldn't read any Dyer event (page layout changed?).");
  return out;
}

function textOf_(chunk, cls) {
  var m = new RegExp('class="' + cls + '[^"]*"[^>]*>([\\s\\S]*?)</', "i").exec(chunk);
  return m ? stripTags_(m[1]) : "";
}

function parseDyerDate_(dateTxt, timeTxt) {
  var d = /([A-Za-z]+)\.?\s+(\d{1,2}),?\s+(\d{4})/.exec(dateTxt);
  if (!d) return null;
  var mon = ["jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec"].indexOf(d[1].slice(0, 3).toLowerCase());
  if (mon < 0) return null;
  var h = 19, min = 0;   // if no time is given, assume evening
  var t = /(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m/i.exec(timeTxt);
  if (t) {
    h = parseInt(t[1], 10) % 12 + (/p/i.test(t[3]) ? 12 : 0);
    min = t[2] ? parseInt(t[2], 10) : 0;
  }
  var stamp = d[3] + "-" + pad_(mon + 1) + "-" + pad_(d[2]) + " " + pad_(h) + ":" + pad_(min) + ":00";
  return Utilities.parseDate(stamp, OTHER_SETTINGS.TIME_ZONE, "yyyy-MM-dd HH:mm:ss");
}

/* ---- Astronomy on Tap (Nashville only) ------------------------------------ */

function fetchAotEvents_() {
  var S = OTHER_SETTINGS;
  var url = S.AOT_API.replace("{FROM}", Utilities.formatDate(new Date(), S.TIME_ZONE, "yyyy-MM-dd"));
  var out = [], pages = 0;
  while (url && pages < 10) {
    pages++;
    var res = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true });
    if (res.getResponseCode() !== 200) throw new Error("Astronomy on Tap feed failed (HTTP " + res.getResponseCode() + ").");
    var data;
    try { data = JSON.parse(res.getContentText("UTF-8")); }
    catch (e) { throw new Error("Astronomy on Tap feed isn't readable data any more."); }
    if (!data || !data.events) throw new Error("Astronomy on Tap feed has no 'events' list (format changed?).");
    data.events.forEach(function (e) {
      var v = e.venue || {};
      var inNashville = /^nashville$/i.test(v.city || "") || /\b(AoT|Astronomy on Tap)[^a-z]{0,4}Nashville\b/i.test(stripTags_(e.title || ""));
      if (!inNashville || !e.start_date) return;
      var start = Utilities.parseDate(e.start_date, S.TIME_ZONE, "yyyy-MM-dd HH:mm:ss");
      var end = e.end_date ? Utilities.parseDate(e.end_date, S.TIME_ZONE, "yyyy-MM-dd HH:mm:ss") : new Date(start.getTime() + 2 * 3600 * 1000);
      if (end <= start) end = new Date(start.getTime() + 2 * 3600 * 1000);
      var place = [v.venue, v.address, v.city, v.stateprovince || v.state].filter(function (x) { return x; }).map(stripTags_).join(", ");
      out.push({
        id: "aot:" + e.id, title: stripTags_(e.title || "Astronomy on Tap Nashville"),
        start: start, end: end, location: place,
        blurb: stripTags_((e.description || "").replace(/<\/p>/gi, "\n")).slice(0, 600), link: e.url || S.AOT_PAGE,
        source: "Astronomy on Tap Nashville", sourcePage: S.AOT_PAGE
      });
    });
    url = data.next_rest_url || "";
  }
  return out;
}

/* ---- shared helpers --------------------------------------------------------- */

/**
 * The words NON-BSAS and NO STATUS are labels for the website (it hides them):
 * orange "other group" tag, and no "Status by..." line, because we can't say if it's on.
 */
function descriptionOther_(n) {
  return "NON-BSAS NO STATUS\n" +
         (n.blurb ? n.blurb + "\n\n" : "") +
         "Run by " + n.source + ", not BSAS." +
         (n.link ? "\nDetails and tickets: " + n.link : "") +
         "\nSource: " + n.sourcePage +
         "\n(Copied automatically every night. Change it at the source, not here.)";
}

function stripTags_(s) {
  s = String(s || "").replace(/<[^>]+>/g, " ");
  // Sites sometimes encode twice ("&amp;#8216;"), so decode until nothing changes.
  for (var i = 0; i < 4; i++) {
    var d = decodeEntities_(s);
    if (d === s) break;
    s = d;
  }
  return s.replace(/[ \t\u00a0]+/g, " ").replace(/ ?\n ?/g, "\n").trim();
}
function decodeEntities_(s) {
  var named = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "\u2019", lsquo: "\u2018",
                rdquo: "\u201d", ldquo: "\u201c", ndash: "\u2013", mdash: "\u2014", hellip: "\u2026" };
  return s.replace(/&#(\d+);/g, function (m, n) { return String.fromCharCode(parseInt(n, 10)); })
    .replace(/&#x([0-9a-f]+);/gi, function (m, n) { return String.fromCharCode(parseInt(n, 16)); })
    .replace(/&([a-z]+);/gi, function (m, n) { return named.hasOwnProperty(n.toLowerCase()) ? named[n.toLowerCase()] : m; });
}
function slugOther_(s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
function pad_(n) { n = String(n); return n.length < 2 ? "0" + n : n; }
function describeOther_(n) { return n.title + " on " + fmtOther_(n.start) + " (" + n.id + ")"; }
function fmtOther_(d) { return Utilities.formatDate(d, OTHER_SETTINGS.TIME_ZONE, "EEE MMM d, h:mm a"); }
