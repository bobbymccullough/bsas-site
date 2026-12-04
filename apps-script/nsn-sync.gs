/**
 * BSAS: copy our NASA Night Sky Network (NSN) events into the club Google Calendar.
 *
 * Runs once a night (see installNightlyTrigger). For every BSAS event on NSN it:
 *   - ADDS it to the club calendar if it isn't there yet,
 *   - UPDATES the name, time or place if NSN changed them,
 *   - REMOVES it if it has disappeared from NSN (future events only),
 *   - marks it "CANCELLED: " if NSN says it was cancelled.
 *
 * It matches events by their NSN event number, which it stores invisibly on each
 * calendar event. It never touches events officers added by hand, and it keeps any
 * "ON: / WEATHER CHECK: / CANCELLED: " word an officer put at the start of a title.
 *
 * To set up, see Part 2 of SETUP.md. The only lines to change are in SETTINGS.
 */

var SETTINGS = {
  // The club calendar's ID (Google Calendar > Settings for the calendar > Integrate calendar).
  CALENDAR_ID: "51bed3853e38a6b5c2a0240b04ed735a3450069217dfe33cad52593610aa6f32@group.calendar.google.com",

  // How far ahead to copy events, in days.
  DAYS_AHEAD: 400,

  // NSN public download for our club (no login needed).
  NSN_ICAL_URL: "https://nightsky.jpl.nasa.gov/events/ical/?view=list&club_name=Barnard" +
                "&event_date_begin={FROM}&event_date_end={TO}",

  // Link shown in each event's description. {ID} becomes the NSN event number.
  NSN_EVENT_LINK: "https://nightsky.jpl.nasa.gov/events/bsas/{ID}/",

  TIME_ZONE: "America/Chicago",

  // Safety brake: if a single run would delete more than this many events,
  // it stops and emails the script owner instead (something is probably wrong at NSN).
  MAX_DELETES_PER_RUN: 5,

  // true = only write to the log what it WOULD do. Use for the first test run.
  DRY_RUN: false
};

var TAG_KEY = "nsnEventId";           // invisible label stored on each synced event
var STATUS_RE = /^\s*(ON|WEATHER CHECK|CANCELL?ED)\s*[:\-–—|]\s*/i;

/** The nightly job. Also safe to run by hand at any time. */
function syncNsnEvents() {
  var cal = CalendarApp.getCalendarById(SETTINGS.CALENDAR_ID);
  if (!cal) throw new Error("Can't open the club calendar. Check CALENDAR_ID in SETTINGS.");

  var now = new Date();
  var from = new Date(now.getTime() - 24 * 3600 * 1000);
  var to = new Date(now.getTime() + SETTINGS.DAYS_AHEAD * 24 * 3600 * 1000);

  // 1. What NSN says.
  var nsnEvents = fetchNsnEvents_(from, to);
  var byId = {};
  nsnEvents.forEach(function (e) { byId[e.id] = e; });

  // 2. What our calendar already has from NSN.
  var existing = {};
  cal.getEvents(from, to).forEach(function (ev) {
    var id = ev.getTag(TAG_KEY);
    if (!id) {
      // An NSN event without the invisible label, e.g. after the calendar was moved to another
      // account by export and import. Recognise it by the "NSN event #123" line and adopt it,
      // so it isn't added a second time.
      var m = (ev.getDescription() || "").match(/NASA Night Sky Network event #(\d+)/);
      if (m && !existing[m[1]]) {
        id = m[1];
        if (!SETTINGS.DRY_RUN) ev.setTag(TAG_KEY, id);
      }
    }
    if (id) existing[id] = ev;
  });

  // 3. Safety: an empty NSN answer while we hold upcoming NSN events usually means NSN
  //    had a hiccup, not that every event was cancelled. Stop rather than wipe the calendar.
  var existingCount = Object.keys(existing).length;
  if (nsnEvents.length === 0 && existingCount > 0) {
    throw new Error("NSN returned no events but the calendar has " + existingCount +
                    " upcoming NSN events. Nothing was changed. If this repeats for a few nights, check NSN.");
  }

  // Second safety brake, checked before anything is changed: too many removals at once.
  var toRemove = Object.keys(existing).filter(function (id) {
    return !byId[id] && existing[id].getStartTime() > now;
  });
  if (toRemove.length > SETTINGS.MAX_DELETES_PER_RUN) {
    throw new Error(toRemove.length + " NSN events would be removed in one night (limit " +
                    SETTINGS.MAX_DELETES_PER_RUN + "). Nothing was changed. If that's really right, " +
                    "raise MAX_DELETES_PER_RUN for one run.");
  }

  var log = { added: [], updated: [], removed: [], unchanged: 0 };

  // 4. Add or update.
  nsnEvents.forEach(function (n) {
    var ev = existing[n.id];
    if (!ev) {
      log.added.push(describe_(n));
      if (!SETTINGS.DRY_RUN) {
        var created = cal.createEvent(titleFor_(n, ""), n.start, n.end,
                                      { location: n.location, description: descriptionFor_(n) });
        created.setTag(TAG_KEY, n.id);
      }
      return;
    }
    var changes = [];
    var current = ev.getTitle();
    var m = current.match(STATUS_RE);
    var officerStatus = m ? m[0] : "";                       // keep what the officer set
    var wantTitle = titleFor_(n, officerStatus);
    if (current !== wantTitle) changes.push("title");
    var timesDiffer = ev.getStartTime().getTime() !== n.start.getTime() ||
                      ev.getEndTime().getTime() !== n.end.getTime();
    if (timesDiffer) changes.push("time");
    if ((ev.getLocation() || "") !== (n.location || "")) changes.push("place");
    if (!/\bfrom nsn\b/i.test(ev.getDescription() || "")) changes.push("description");

    if (!changes.length) { log.unchanged++; return; }
    log.updated.push(describe_(n) + " (" + changes.join(", ") + ")");
    if (SETTINGS.DRY_RUN) return;
    if (changes.indexOf("title") > -1) ev.setTitle(wantTitle);
    if (timesDiffer) ev.setTime(n.start, n.end);
    if (changes.indexOf("place") > -1) ev.setLocation(n.location || "");
    if (changes.indexOf("description") > -1) {
      ev.setDescription(((ev.getDescription() || "") + "\n\n" + descriptionFor_(n)).trim());
    }
  });

  // 5. Remove future events that are no longer on NSN (checked against the brake above).
  toRemove.forEach(function (id) {
    var ev = existing[id];
    log.removed.push(ev.getTitle() + " on " + fmt_(ev.getStartTime()));
    if (!SETTINGS.DRY_RUN) ev.deleteEvent();
  });

  Logger.log((SETTINGS.DRY_RUN ? "DRY RUN (nothing changed). " : "") +
             "NSN events: " + nsnEvents.length + ". Added " + log.added.length +
             ", updated " + log.updated.length + ", removed " + log.removed.length +
             ", unchanged " + log.unchanged + ".");
  ["added", "updated", "removed"].forEach(function (k) {
    log[k].forEach(function (line) { Logger.log("  " + k + ": " + line); });
  });
  return log;
}

/** Run once by hand to schedule the nightly job (about 2 am Nashville time). */
function installNightlyTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === "syncNsnEvents") ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger("syncNsnEvents").timeBased().everyDays(1).atHour(2)
    .inTimezone(SETTINGS.TIME_ZONE).create();
  Logger.log("Nightly sync scheduled for about 2 am.");
}

/** Run by hand to check that Google can reach NSN. Changes nothing. */
function testNsnDownload() {
  var now = new Date();
  var events = fetchNsnEvents_(now, new Date(now.getTime() + SETTINGS.DAYS_AHEAD * 864e5));
  Logger.log("NSN returned " + events.length + " events.");
  events.forEach(function (e) { Logger.log("  " + describe_(e) + (e.cancelled ? " [cancelled]" : "")); });
}

/* ------------------------------------------------------------------------- */

function fetchNsnEvents_(from, to) {
  var url = SETTINGS.NSN_ICAL_URL
    .replace("{FROM}", Utilities.formatDate(from, SETTINGS.TIME_ZONE, "yyyy-MM-dd"))
    .replace("{TO}", Utilities.formatDate(to, SETTINGS.TIME_ZONE, "yyyy-MM-dd"));
  var res = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true });
  var code = res.getResponseCode();
  var text = res.getContentText("UTF-8");
  if (code !== 200) throw new Error("NSN download failed (HTTP " + code + "). Nothing was changed.");
  if (text.indexOf("BEGIN:VCALENDAR") === -1) {
    throw new Error("NSN sent something that isn't a calendar file. Nothing was changed. Start of reply: " +
                    text.slice(0, 200));
  }
  return parseIcs_(text);
}

/** Small iCalendar reader: enough for the NSN download. */
function parseIcs_(text) {
  var lines = text.replace(/\r\n[ \t]/g, "").replace(/\n[ \t]/g, "").split(/\r?\n/);
  var out = [], cur = null;
  lines.forEach(function (line) {
    if (line === "BEGIN:VEVENT") { cur = {}; return; }
    if (line === "END:VEVENT") { if (cur) out.push(cur); cur = null; return; }
    if (!cur) return;
    var i = line.indexOf(":");
    if (i < 0) return;
    var left = line.slice(0, i), val = line.slice(i + 1);
    var name = left.split(";")[0].toUpperCase();
    if (name === "UID") cur.uid = val.trim();
    else if (name === "SUMMARY") cur.summary = unescapeIcs_(val);
    else if (name === "LOCATION") cur.location = unescapeIcs_(val);
    else if (name === "DTSTART") cur.start = parseIcsDate_(val, left);
    else if (name === "DTEND") cur.end = parseIcsDate_(val, left);
    else if (name === "STATUS") cur.cancelled = /CANCELLED/i.test(val);
  });
  return out.filter(function (e) { return e.uid && e.start; }).map(function (e) {
    var digits = String(e.uid).match(/\d+/);
    var end = e.end && e.end > e.start ? e.end : new Date(e.start.getTime() + 2 * 3600 * 1000);
    return {
      id: digits ? digits[0] : e.uid,
      title: (e.summary || "NSN event").replace(STATUS_RE, "").trim(),
      location: (e.location || "").trim(),
      start: e.start, end: end,
      cancelled: !!e.cancelled || /^\s*CANCELL?ED\b/i.test(e.summary || "")
    };
  });
}

function parseIcsDate_(val, left) {
  val = val.trim();
  var m = val.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/);
  if (!m) return null;
  var stamp = m[1] + "-" + m[2] + "-" + m[3] + " " + (m[4] || "00") + ":" + (m[5] || "00") + ":" + (m[6] || "00");
  if (m[7]) return Utilities.parseDate(stamp, "UTC", "yyyy-MM-dd HH:mm:ss");
  var tz = (left.match(/TZID=([^;:]+)/) || [])[1] || SETTINGS.TIME_ZONE;  // NSN times are Nashville local
  return Utilities.parseDate(stamp, tz, "yyyy-MM-dd HH:mm:ss");
}

function unescapeIcs_(v) { return v.replace(/\\n/gi, "\n").replace(/\\([,;\\])/g, "$1").trim(); }

function titleFor_(n, officerStatus) {
  if (n.cancelled) return "CANCELLED: " + n.title;
  return (officerStatus || "") + n.title;
}

function descriptionFor_(n) {
  return "From NSN\nNASA Night Sky Network event #" + n.id + ": " + SETTINGS.NSN_EVENT_LINK.replace("{ID}", n.id) +
         "\n(Name, time and place are copied from NSN every night. Edit them on NSN, not here.)";
}

function describe_(n) { return n.title + " on " + fmt_(n.start) + " (NSN #" + n.id + ")"; }
function fmt_(d) { return Utilities.formatDate(d, SETTINGS.TIME_ZONE, "EEE MMM d, h:mm a"); }
