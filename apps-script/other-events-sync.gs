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
 *   3. State park programs within about 200 miles of Nashville: Tennessee State Parks (tnstateparks.com)
 *      and Kentucky State Parks (parks.ky.gov). Only astronomy-type programs are kept (words like
 *      astronomy, stargazing, star party, night sky, telescope, planetarium, meteor, eclipse).
 *      To add another state, write a reader like fetchTnParkEvents_ and add one line to OTHER_SOURCES.
 *
 * Runs once a night (see installOtherEventsTrigger). Like the NSN copy it ADDS new events,
 * UPDATES changed ones and REMOVES future ones that vanished from the source. It only ever
 * touches events it created itself (labelled invisibly), never events officers add by hand.
 * If an officer edits one of the copied events (title, time, place or description, e.g. to add a status),
 * the script notices and leaves that event alone from then on: no updates, no removal, no duplicate.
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

  // State parks: keep events whose title or text mention any of these words.
  PARK_KEYWORDS: /astronom|stargaz|star\s*gaz|star party|night sky|telescope|planetarium|meteor|eclipse|constellation|milky way|comet/i,
  // The Tennessee site searches by word; we ask it once per word below, then check each event ourselves.
  TN_URL: "https://tnstateparks.com/happenings",
  TN_BASE: "https://tnstateparks.com",
  TN_SEARCH_WORDS: ["astronomy", "stargazing", "star party", "night sky", "telescope", "meteor", "eclipse", "planetarium"],
  TN_MAX_DETAIL_PAGES: 30,
  KY_URL: "https://parks.ky.gov/events",
  // Parks farther than this from Nashville are skipped (needs the address to be found on a map).
  MAX_MILES: 200,
  NASHVILLE: { lat: 36.1627, lon: -86.7816 },

  // Safety brake: stop if one source would lose more than this many future events in one night.
  MAX_DELETES_PER_SOURCE: 4,

  // true = only write to the log what it WOULD do. Use for the first test run.
  DRY_RUN: false
};

// One line per source. prefix = label inside the invisible event id; dedupe = skip events the calendar already has;
// allowEmpty = "no matches tonight" is normal (state parks only sometimes run astronomy programs).
var OTHER_SOURCES = [
  { prefix: "dyer", name: "Vanderbilt Dyer Observatory", fetch: function () { return fetchDyerEvents_(); } },
  { prefix: "aot",  name: "Astronomy on Tap Nashville",  fetch: function () { return fetchAotEvents_(); } },
  // Tennessee is OFF: tnstateparks.com answers Google's servers with "403 Forbidden". To turn it back on (after the
  // park allows it or offers a feed), remove the two slashes in front of the next line.
  // { prefix: "tnsp", name: "Tennessee State Parks",       fetch: function () { return fetchTnParkEvents_(); }, dedupe: true, allowEmpty: true },
  { prefix: "kysp", name: "Kentucky State Parks",        fetch: function () { return fetchKyParkEvents_(); }, dedupe: true, allowEmpty: true }
];

var OTHER_SUM_TAG = "otherEventSum";   // invisible fingerprint of what this script last wrote, to notice hand edits
var OTHER_TAG = "otherEventId";   // invisible label, e.g. "dyer:2026-12-04:telescope-night" or "aot:1234"

/** The nightly job. Also safe to run by hand. A problem with one source doesn't stop the other. */
function syncOtherEvents() {
  var cal = CalendarApp.getCalendarById(OTHER_SETTINGS.CALENDAR_ID);
  if (!cal) throw new Error("Can't open the club calendar. Check CALENDAR_ID in OTHER_SETTINGS.");
  var errors = [];
  OTHER_SOURCES.forEach(function (src) {
    try {
      var found = src.fetch();
      if (src.dedupe) found = dropDuplicates_(cal, found);
      reconcileSource_(cal, src.prefix, found, src.allowEmpty);
    } catch (e) {
      Logger.log("PROBLEM with " + src.prefix + ": " + e.message);
      errors.push(src.prefix + ": " + e.message);
    }
  });
  if (errors.length) throw new Error(errors.join("  |  "));
}

/** Run by hand: shows what each source returns. Changes nothing. */
function testOtherEvents() {
  OTHER_SOURCES.forEach(function (src) {
    try {
      var list = src.fetch();
      Logger.log(src.name + ": " + list.length + " events.");
      list.forEach(function (e) { Logger.log("  " + describeOther_(e)); });
    } catch (e) {
      Logger.log("PROBLEM reading " + src.name + ": " + e.message);
    }
  });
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

function reconcileSource_(cal, prefix, events, allowEmpty) {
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

  // An event someone has edited by hand since the script wrote it is PROTECTED: never updated, never removed.
  var protectedEv = {}, protectedKeys = {};
  Object.keys(existing).forEach(function (id) {
    var ev = existing[id], sum = ev.getTag(OTHER_SUM_TAG);
    if (sum && sum !== fingerprintOther_(ev.getTitle(), ev.getStartTime(), ev.getEndTime(), ev.getLocation(), ev.getDescription())) {
      protectedEv[id] = true;
      var m = /Details and tickets: (\S+)/.exec(ev.getDescription() || "");
      protectedKeys[(m ? m[1] : "") + "|" + Utilities.formatDate(ev.getStartTime(), S.TIME_ZONE, "yyyy-MM-dd")] = true;
    }
  });
  var nProtected = Object.keys(protectedEv).length;

  // Brake 1: an empty answer while we hold upcoming events from this source = probably a hiccup.
  var existingCount = Object.keys(existing).length;
  if (events.length === 0 && existingCount > 0 && !allowEmpty) {
    throw new Error(prefix + " returned no events but the calendar has " + existingCount +
                    " from it. Nothing was changed. If this repeats for several nights, check the source.");
  }
  // Brake 2: too many removals at once.
  var toRemove = Object.keys(existing).filter(function (id) {
    return !byId[id] && !protectedEv[id] && existing[id].getStartTime() > now;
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
      // Same source page on the same day as a protected (hand-edited) event: it's the same event, don't duplicate it.
      if (protectedKeys[(n.link || "") + "|" + Utilities.formatDate(n.start, S.TIME_ZONE, "yyyy-MM-dd")]) return;
      log.added.push(describeOther_(n));
      if (!S.DRY_RUN) {
        var c = cal.createEvent(n.title, n.start, n.end, { location: n.location, description: desc });
        c.setTag(OTHER_TAG, n.id);
        c.setTag(OTHER_SUM_TAG, fingerprintOther_(n.title, n.start, n.end, n.location, desc));
      }
      return;
    }
    if (protectedEv[n.id]) return;
    var changes = [];
    if (ev.getTitle() !== n.title) changes.push("title");
    if (ev.getStartTime().getTime() !== n.start.getTime() || ev.getEndTime().getTime() !== n.end.getTime()) changes.push("time");
    if ((ev.getLocation() || "") !== (n.location || "")) changes.push("place");
    if ((ev.getDescription() || "") !== desc) changes.push("description");
    if (!changes.length) {
      log.unchanged++;
      // Events copied before hand-edit protection existed get their fingerprint now.
      if (!S.DRY_RUN && !ev.getTag(OTHER_SUM_TAG)) ev.setTag(OTHER_SUM_TAG, fingerprintOther_(n.title, n.start, n.end, n.location, desc));
      return;
    }
    log.updated.push(describeOther_(n) + " (" + changes.join(", ") + ")");
    if (S.DRY_RUN) return;
    ev.setTitle(n.title);
    ev.setTime(n.start, n.end);
    ev.setLocation(n.location || "");
    ev.setDescription(desc);
    ev.setTag(OTHER_SUM_TAG, fingerprintOther_(n.title, n.start, n.end, n.location, desc));
  });
  toRemove.forEach(function (id) {
    log.removed.push(existing[id].getTitle() + " on " + fmtOther_(existing[id].getStartTime()));
    if (!S.DRY_RUN) existing[id].deleteEvent();
  });

  Logger.log((S.DRY_RUN ? "DRY RUN (nothing changed). " : "") + prefix + ": " + events.length + " events. Added " +
             log.added.length + ", updated " + log.updated.length + ", removed " + log.removed.length +
             ", unchanged " + log.unchanged + (nProtected ? ", left alone because edited by hand " + nProtected : "") + ".");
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

/* ---- State parks (Tennessee, Kentucky) ------------------------------------ */

/** Run by hand if Tennessee fails: logs exactly what the park site answers to Google's servers. Changes nothing. */
function testTnAccess() {
  var res = UrlFetchApp.fetch(OTHER_SETTINGS.TN_URL + "?search=astronomy", { muteHttpExceptions: true, followRedirects: true });
  var body = res.getContentText("UTF-8");
  Logger.log("HTTP " + res.getResponseCode() + ", " + body.length + " characters.");
  Logger.log("Server headers: " + JSON.stringify(res.getHeaders()).slice(0, 600));
  Logger.log("Start of answer: " + body.replace(/\s+/g, " ").slice(0, 300));
}

/** Tennessee: ask the park events page for each search word, then read each event's own page. */
function fetchTnParkEvents_() {
  var S = OTHER_SETTINGS, links = {}, n = 0;
  S.TN_SEARCH_WORDS.forEach(function (w) {
    var res = UrlFetchApp.fetch(S.TN_URL + "?search=" + encodeURIComponent(w), { muteHttpExceptions: true, followRedirects: true });
    if (res.getResponseCode() !== 200) throw new Error("Tennessee State Parks search failed (HTTP " + res.getResponseCode() + ").");
    var html = res.getContentText("UTF-8");
    if (!/happenings/i.test(html)) throw new Error("Tennessee State Parks page looks different (page layout changed?).");
    var m, re = /href="(\/events\/[^"#?]+)"/g;
    while ((m = re.exec(html))) links[m[1]] = true;
  });
  var out = [], now = new Date(), cut = new Date(now.getTime() - 24 * 3600 * 1000), read = 0, failed = 0;
  Object.keys(links).slice(0, S.TN_MAX_DETAIL_PAGES).forEach(function (path) {
    var res = UrlFetchApp.fetch(S.TN_BASE + path, { muteHttpExceptions: true, followRedirects: true });
    if (res.getResponseCode() !== 200) { failed++; return; }
    var e = parseTnParkEvent_(res.getContentText("UTF-8"), path);
    if (!e) { failed++; return; }
    read++;
    if (e.start < cut || !S.PARK_KEYWORDS.test(e.title + " " + e.blurb)) return;
    if (S.DYER_SKIP_WORDS.test(e.title + " " + e.blurb)) return;
    if (!parkInRange_(e)) return;
    out.push(e);
  });
  if (failed && !read) throw new Error("Couldn't read any Tennessee State Parks event page (page layout changed?).");
  return out;
}

function parseTnParkEvent_(html, path) {
  var S = OTHER_SETTINGS;
  var title = (/<h2 class="font-semibold">([\s\S]*?)<\/h2>/.exec(html) || [])[1];
  var dateTxt = (/class="event-date[^"]*"[\s\S]*?<span>([\s\S]*?)<\/span>\s*<\/div>/.exec(html) || [])[1];
  if (!title || !dateTxt) return null;
  title = stripTags_(title).replace(/\s*\[[^\]]*\]\s*$/, "");   // "[5:00 PM]" tails are noise
  dateTxt = stripTags_(dateTxt);
  var park = stripTags_((/class="event-parks[^"]*"[\s\S]*?<a [^>]*>([\s\S]*?)<\/a>/.exec(html) || [])[1] || "");
  var d = /([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})/.exec(dateTxt.replace(/^[A-Za-z]{3},\s*/, ""));
  if (!d) return null;
  var times = dateTxt.match(/(\d{1,2})(?::(\d{2}))?\s*([AP])M/gi) || [];
  var start = parkDate_(d[1], d[2], d[3], times[0] || "7:00 PM");
  if (!start) return null;
  var end = (times[1] && !/[A-Za-z]{3},/.test(dateTxt.split(/ to |–|-/)[1] || "")) ? parkDate_(d[1], d[2], d[3], times[1]) : null;
  if (!end || end <= start) end = new Date(start.getTime() + 2 * 3600 * 1000);
  var body = (/Event Details<\/h2>([\s\S]*?)<div class="event-info/.exec(html) || [])[1] || "";
  var text = stripTags_(body.replace(/<\/(p|li|h\d)>/gi, "\n").replace(/<br\s*\/?>/gi, "\n"));
  var coords = /Coordinates:\s*(-?\d{1,2}\.\d+),\s*(-?\d{1,3}\.\d+)/i.exec(text);
  var addr = /(\d+[^\n,]{3,40})\n([A-Za-z .'-]+,\s*TN\s*\d{5})/.exec(text);
  var place = addr ? (park ? park + ", " : "") + addr[1] + ", " + addr[2] : (park ? park + ", Tennessee" : "Tennessee");
  var link = (/href="(https:\/\/reserve\.tnstateparks\.com[^"]+)"/.exec(html) || [])[1] || (S.TN_BASE + path);
  return {
    id: "tnsp:" + slugOther_(path.split("/").pop()) + ":" + Utilities.formatDate(start, S.TIME_ZONE, "yyyy-MM-dd"),
    title: title, start: start, end: end, location: place, park: park,
    lat: coords ? parseFloat(coords[1]) : null, lon: coords ? parseFloat(coords[2]) : null,
    blurb: text.replace(/\n{3,}/g, "\n\n").slice(0, 700), link: S.TN_BASE + path, register: link !== S.TN_BASE + path ? link : "",
    source: "Tennessee State Parks", sourcePage: S.TN_BASE + path
  };
}

/** Kentucky: the events page carries its whole list as data inside the page, so one fetch is enough. */
function fetchKyParkEvents_() {
  var S = OTHER_SETTINGS;
  var res = UrlFetchApp.fetch(S.KY_URL, { muteHttpExceptions: true, followRedirects: true });
  if (res.getResponseCode() !== 200) throw new Error("Kentucky State Parks page failed (HTTP " + res.getResponseCode() + ").");
  var list = extractKyEvents_(res.getContentText("UTF-8"));
  var out = [], now = new Date(), cut = new Date(now.getTime() - 24 * 3600 * 1000);
  list.forEach(function (e) {
    var text = stripTags_((e.content || "").replace(/<\/(p|li|h\d)>/gi, "\n")) + " " + stripTags_(e.summary || e.description || "");
    if (!S.PARK_KEYWORDS.test(e.title + " " + text)) return;
    if (S.DYER_SKIP_WORDS.test(e.title + " " + text)) return;
    var loc = e.location || {};
    var park = stripTags_(e.locationName || e.resolvedListingTitle || "");
    var place = [park, loc.street, loc.city, "KY " + (loc.zip || "")].filter(function (x) { return x && x !== "KY "; }).join(", ");
    var gm = /(-?\d{1,2}\.\d+),\s*(-?\d{1,3}\.\d+)\s*$/.exec(e.googleMapsLink || "");
    var tm = /(\d{1,2})(?::(\d{2}))?\s*([AP])\.?M/i.exec(text);
    var dates = String(e.multiDates || "").split(",").filter(function (x) { return /^\d{8}$/.test(x); });
    if (!dates.length) {
      var ds = /([A-Za-z]+)\s+(\d{1,2})\s+(\d{4})/.exec(e.eventStart || "");
      if (ds) dates = [ds[3] + pad_(monthNum_(ds[1]) + 1) + pad_(ds[2])];
    }
    dates.forEach(function (ymd) {
      var start = Utilities.parseDate(ymd.slice(0, 4) + "-" + ymd.slice(4, 6) + "-" + ymd.slice(6, 8) + " " +
        (tm ? pad_(parseInt(tm[1], 10) % 12 + (/p/i.test(tm[3]) ? 12 : 0)) + ":" + pad_(tm[2] || "00") : "20:00") + ":00",
        S.TIME_ZONE, "yyyy-MM-dd HH:mm:ss");
      if (start < cut) return;
      var ev = {
        id: "kysp:" + String(e.id).slice(0, 8) + ":" + ymd, title: stripTags_(e.title), start: start,
        end: new Date(start.getTime() + 2 * 3600 * 1000), location: place, park: park,
        lat: gm ? parseFloat(gm[1]) : null, lon: gm ? parseFloat(gm[2]) : null,
        blurb: text.replace(/\n{3,}/g, "\n\n").trim().slice(0, 700), link: e.url || S.KY_URL,
        source: "Kentucky State Parks", sourcePage: e.url || S.KY_URL
      };
      if (parkInRange_(ev)) out.push(ev);
    });
  });
  return out;
}

/** Pulls the "events":[ ... ] list out of the Kentucky page (counting brackets, ignoring ones inside quotes). */
function extractKyEvents_(html) {
  var at = html.indexOf("ListEvents");
  var s = at < 0 ? -1 : html.indexOf('"events":[', at);
  if (s < 0) throw new Error("Kentucky State Parks page has no event list any more (page layout changed?).");
  var i = s + 9, depth = 0, inStr = false, esc = false;
  for (; i < html.length; i++) {
    var c = html.charAt(i);
    if (inStr) { if (esc) esc = false; else if (c === "\\") esc = true; else if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true;
    else if (c === "[" || c === "{") depth++;
    else if (c === "]" || c === "}") { depth--; if (depth === 0) break; }
  }
  try { return JSON.parse(html.slice(s + 9, i + 1)); }
  catch (e) { throw new Error("Kentucky State Parks event list isn't readable data any more."); }
}

/** True if the park is within MAX_MILES of Nashville. If its place can't be found on a map, keep it. */
function parkInRange_(ev) {
  var S = OTHER_SETTINGS, lat = ev.lat, lon = ev.lon;
  if (lat == null && typeof Maps !== "undefined") {
    try {
      var r = Maps.newGeocoder().setRegion("us").geocode(ev.location);
      if (r && r.results && r.results.length) { lat = r.results[0].geometry.location.lat; lon = r.results[0].geometry.location.lng; ev.lat = lat; ev.lon = lon; }
    } catch (e) { /* keep it */ }
  }
  if (lat == null) return true;
  var rad = Math.PI / 180, dLat = (lat - S.NASHVILLE.lat) * rad, dLon = (lon - S.NASHVILLE.lon) * rad;
  var h = Math.pow(Math.sin(dLat / 2), 2) + Math.cos(S.NASHVILLE.lat * rad) * Math.cos(lat * rad) * Math.pow(Math.sin(dLon / 2), 2);
  var miles = 3958.8 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return miles <= S.MAX_MILES;
}

/** Drops events the calendar already has from someone else (e.g. a joint BSAS or NSN star party at the same park that day). */
function dropDuplicates_(cal, events) {
  if (!events.length) return events;
  var S = OTHER_SETTINGS;
  var from = new Date(Math.min.apply(null, events.map(function (e) { return e.start.getTime(); })) - 24 * 3600 * 1000);
  var to = new Date(Math.max.apply(null, events.map(function (e) { return e.end.getTime(); })) + 24 * 3600 * 1000);
  var mine = cal.getEvents(from, to).filter(function (ev) { return !ev.getTag(OTHER_TAG); });
  return events.filter(function (e) {
    var core = String(e.park || "").replace(/\b(state|resort|historic|natural|area|site|park)\b/gi, "").replace(/\s+/g, " ").trim().toLowerCase();
    var day = Utilities.formatDate(e.start, S.TIME_ZONE, "yyyy-MM-dd");
    var dup = mine.some(function (ev) {
      if (Utilities.formatDate(ev.getStartTime(), S.TIME_ZONE, "yyyy-MM-dd") !== day) return false;
      var blob = (ev.getTitle() + " " + (ev.getLocation() || "") + " " + (ev.getDescription() || "")).toLowerCase();
      return (core.length > 3 && blob.indexOf(core) >= 0) || blob.indexOf(e.title.toLowerCase()) >= 0;
    });
    if (dup) Logger.log("  skipped (already on the calendar): " + describeOther_(e));
    return !dup;
  });
}

function parkDate_(mon, day, year, timeTxt) {
  var m = monthNum_(mon);
  var t = /(\d{1,2})(?::(\d{2}))?\s*([AP])M/i.exec(timeTxt);
  if (m < 0 || !t) return null;
  var h = parseInt(t[1], 10) % 12 + (/p/i.test(t[3]) ? 12 : 0);
  return Utilities.parseDate(year + "-" + pad_(m + 1) + "-" + pad_(day) + " " + pad_(h) + ":" + (t[2] || "00") + ":00",
    OTHER_SETTINGS.TIME_ZONE, "yyyy-MM-dd HH:mm:ss");
}
function monthNum_(name) {
  return ["jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec"].indexOf(String(name).slice(0, 3).toLowerCase());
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
         (n.lat != null ? "\nMap: " + n.lat.toFixed(5) + ", " + n.lon.toFixed(5) : "") +
         (n.link ? "\nDetails and tickets: " + n.link : "") +
         (n.register ? "\nRegister: " + n.register : "") +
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
/** A short fingerprint of an event's text and times. If it no longer matches, someone edited the event by hand. */
function fingerprintOther_(title, start, end, location, desc) {
  var str = [title || "", start.getTime(), end.getTime(), location || "", desc || ""].join("|"), h = 5381;
  for (var i = 0; i < str.length; i++) h = ((h * 33) ^ str.charCodeAt(i)) >>> 0;
  return String(h);
}
function slugOther_(s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
function pad_(n) { n = String(n); return n.length < 2 ? "0" + n : n; }
function describeOther_(n) { return n.title + " on " + fmtOther_(n.start) + " (" + n.id + ")"; }
function fmtOther_(d) { return Utilities.formatDate(d, OTHER_SETTINGS.TIME_ZONE, "EEE MMM d, h:mm a"); }
