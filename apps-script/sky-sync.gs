/**
 * BSAS: copy occultations, comets and asteroids from In-The-Sky.org into the
 * "BSAS Sky Events" Google Calendar, which the website's Sky this month page reads.
 *
 * Runs once a night (see installSkyNightlyTrigger). It downloads In-The-Sky.org's
 * calendar for Nashville (this year and next), keeps only the kinds of event the
 * website can't work out by itself, and then:
 *   - ADDS new ones to the Sky Events calendar,
 *   - UPDATES the name, time or description if In-The-Sky.org changed them,
 *   - REMOVES future ones that have disappeared from In-The-Sky.org.
 *
 * It only ever touches events it added itself (it marks them invisibly), so anything
 * an officer adds to the Sky Events calendar by hand is left alone.
 *
 * This file goes in the same Apps Script project as nsn-sync.gs. Every name here
 * starts with "sky" so the two files never get in each other's way.
 * To set up, see "Sky events calendar" in SETUP.md. The only lines to change are in SKY_SETTINGS.
 */

var SKY_SETTINGS = {
  // The "BSAS Sky Events" calendar's ID (Google Calendar > Settings for that calendar > Integrate calendar).
  CALENDAR_ID: "c07d3ab410a221b39a09424faf01f34741e7c3900aac261392f95273f1a69bfd@group.calendar.google.com",

  // In-The-Sky.org's yearly calendar. town=4644585 is Nashville; maxdiff=3 keeps events
  // you can see with a small telescope or less. {YEAR} is filled in automatically.
  FEED_URL: "https://in-the-sky.org/newscalyear_ical.php?year={YEAR}&maxdiff=3&town=4644585",

  // Which events to copy: anything whose name matches. The website already works out
  // moon phases, planets, meteor showers, eclipses, transits and Jupiter's moons itself.
  INCLUDE: /occult|comet|asteroid|dwarf planet|\b(1 Ceres|2 Pallas|3 Juno|4 Vesta)\b/i,
  // ...but never these, even if they match above.
  EXCLUDE: /^$/,

  DAYS_AHEAD: 400,
  TIME_ZONE: "America/Chicago",

  // Safety brake: if one run would remove more than this many events, stop and change nothing.
  MAX_DELETES_PER_RUN: 25,

  // true = only write to the log what it WOULD do.
  DRY_RUN: false
};

var SKY_TAG_KEY = "skyEventId";

/** The nightly job. Also safe to run by hand at any time. */
function syncSkyEvents() {
  if (!SKY_SETTINGS.CALENDAR_ID) throw new Error("Paste the Sky Events calendar's ID into CALENDAR_ID in SKY_SETTINGS first.");
  var cal = CalendarApp.getCalendarById(SKY_SETTINGS.CALENDAR_ID);
  if (!cal) throw new Error("Can't open the Sky Events calendar. Check CALENDAR_ID in SKY_SETTINGS.");

  var now = new Date();
  var from = new Date(now.getTime() - 24 * 3600 * 1000);
  var to = new Date(now.getTime() + SKY_SETTINGS.DAYS_AHEAD * 24 * 3600 * 1000);

  // 1. What In-The-Sky.org says, for every year the window touches.
  var feed = skyFetchWindow_(from, to);
  var wanted = feed.filter(function (e) { return e.start >= from && e.start < to && skyWanted_(e.title); });
  var byId = {};
  wanted.forEach(function (e) { byId[e.id] = e; });

  // 2. What our calendar already has from In-The-Sky.org.
  var existing = {};
  cal.getEvents(from, to).forEach(function (ev) {
    var id = ev.getTag(SKY_TAG_KEY);
    if (id) existing[id] = ev;
  });

  // 3. Safety brakes, checked before anything is changed.
  var existingCount = Object.keys(existing).length;
  if (feed.length === 0 && existingCount > 0) {
    throw new Error("In-The-Sky.org returned no events. Nothing was changed. If this repeats for a few nights, check the site.");
  }
  var toRemove = Object.keys(existing).filter(function (id) {
    return !byId[id] && existing[id].getStartTime() > now;
  });
  if (toRemove.length > SKY_SETTINGS.MAX_DELETES_PER_RUN) {
    throw new Error(toRemove.length + " sky events would be removed in one night (limit " +
                    SKY_SETTINGS.MAX_DELETES_PER_RUN + "). Nothing was changed.");
  }

  var log = { added: [], updated: [], removed: [], unchanged: 0 };

  // 4. Add or update.
  wanted.forEach(function (n) {
    var ev = existing[n.id];
    var desc = skyDescription_(n);
    if (!ev) {
      log.added.push(skyDescribe_(n));
      if (SKY_SETTINGS.DRY_RUN) return;
      var created = n.allDay ? cal.createAllDayEvent(n.title, n.start, { description: desc })
                             : cal.createEvent(n.title, n.start, n.end, { description: desc });
      created.setTag(SKY_TAG_KEY, n.id);
      return;
    }
    var changes = [];
    if (ev.getTitle() !== n.title) changes.push("title");
    var timesDiffer = ev.getStartTime().getTime() !== n.start.getTime() ||
                      (!n.allDay && ev.getEndTime().getTime() !== n.end.getTime());
    if (timesDiffer) changes.push("time");
    if ((ev.getDescription() || "") !== desc) changes.push("description");
    if (!changes.length) { log.unchanged++; return; }
    log.updated.push(skyDescribe_(n) + " (" + changes.join(", ") + ")");
    if (SKY_SETTINGS.DRY_RUN) return;
    if (changes.indexOf("title") > -1) ev.setTitle(n.title);
    if (timesDiffer) { if (n.allDay) ev.setAllDayDate(n.start); else ev.setTime(n.start, n.end); }
    if (changes.indexOf("description") > -1) ev.setDescription(desc);
  });

  // 5. Remove future events In-The-Sky.org no longer lists.
  toRemove.forEach(function (id) {
    var ev = existing[id];
    log.removed.push(ev.getTitle() + " on " + skyFmt_(ev.getStartTime()));
    if (!SKY_SETTINGS.DRY_RUN) ev.deleteEvent();
  });

  Logger.log((SKY_SETTINGS.DRY_RUN ? "DRY RUN (nothing changed). " : "") +
             "In-The-Sky.org events: " + feed.length + ", of which " + wanted.length + " are occultations, comets or asteroids. " +
             "Added " + log.added.length + ", updated " + log.updated.length + ", removed " + log.removed.length +
             ", unchanged " + log.unchanged + ".");
  ["added", "updated", "removed"].forEach(function (k) {
    log[k].forEach(function (line) { Logger.log("  " + k + ": " + line); });
  });
  return log;
}

/** Run once by hand to schedule the nightly job (about 3 am Nashville time). */
function installSkyNightlyTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === "syncSkyEvents") ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger("syncSkyEvents").timeBased().everyDays(1).atHour(3)
    .inTimezone(SKY_SETTINGS.TIME_ZONE).create();
  Logger.log("Nightly sky events copy scheduled for about 3 am.");
}

/** Run by hand to check that Google can reach In-The-Sky.org. Changes nothing. */
function testSkyDownload() {
  var year = Number(Utilities.formatDate(new Date(), SKY_SETTINGS.TIME_ZONE, "yyyy"));
  var events = skyFetchYear_(year);
  var keep = events.filter(function (e) { return skyWanted_(e.title); });
  Logger.log("In-The-Sky.org returned " + events.length + " events for " + year + ". " +
             keep.length + " would be copied (occultations, comets, asteroids):");
  keep.forEach(function (e) { Logger.log("  " + skyDescribe_(e)); });
  Logger.log("A few it skips, because the website works them out itself: " +
             events.filter(function (e) { return !skyWanted_(e.title); }).slice(0, 5)
               .map(function (e) { return e.title; }).join("; "));
}

/* ------------------------------------------------------------------------- */

function skyWanted_(title) {
  return SKY_SETTINGS.INCLUDE.test(title) && !SKY_SETTINGS.EXCLUDE.test(title);
}

function skyFetchWindow_(from, to) {
  var y1 = Number(Utilities.formatDate(from, SKY_SETTINGS.TIME_ZONE, "yyyy"));
  var y2 = Number(Utilities.formatDate(to, SKY_SETTINGS.TIME_ZONE, "yyyy"));
  var all = [];
  for (var y = y1; y <= y2; y++) {
    try {
      all = all.concat(skyFetchYear_(y));
    } catch (err) {
      // Next year's calendar may not be published yet; this year's must work.
      if (y === y1) throw err;
      Logger.log("Skipping " + y + ": " + err.message);
    }
  }
  return all;
}

function skyFetchYear_(year) {
  var url = SKY_SETTINGS.FEED_URL.replace("{YEAR}", year);
  var res = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true });
  var code = res.getResponseCode();
  var text = res.getContentText("UTF-8");
  if (code !== 200) throw new Error("In-The-Sky.org download failed (HTTP " + code + "). Nothing was changed.");
  if (text.indexOf("BEGIN:VCALENDAR") === -1) {
    throw new Error("In-The-Sky.org sent something that isn't a calendar file (perhaps a robot check). " +
                    "Nothing was changed. Start of reply: " + text.slice(0, 200));
  }
  return skyParseIcs_(text);
}

/** Small iCalendar reader: enough for In-The-Sky.org's download. */
function skyParseIcs_(text) {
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
    else if (name === "SUMMARY") cur.summary = skyUnescape_(val);
    else if (name === "DESCRIPTION") cur.description = skyUnescape_(val);
    else if (name === "URL") cur.url = val.trim();
    else if (name === "DTSTART") { cur.start = skyParseDate_(val, left); cur.allDay = /^\d{8}$/.test(val.trim()); }
    else if (name === "DTEND") cur.end = skyParseDate_(val, left);
  });
  return out.filter(function (e) { return e.start && (e.uid || e.summary); }).map(function (e) {
    var end = e.end && e.end > e.start ? e.end : new Date(e.start.getTime() + (e.allDay ? 864e5 : 30 * 60 * 1000));
    var title = (e.summary || "Sky event").replace(/\s+/g, " ").trim();
    return {
      id: e.uid || (title + "|" + e.start.getTime()),
      title: title,
      description: (e.description || "").trim(),
      url: e.url || ((e.description || "").match(/https?:\/\/in-the-sky\.org\/\S+/) || [""])[0],
      start: e.start, end: end, allDay: !!e.allDay
    };
  });
}

function skyParseDate_(val, left) {
  val = val.trim();
  var m = val.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/);
  if (!m) return null;
  var stamp = m[1] + "-" + m[2] + "-" + m[3] + " " + (m[4] || "00") + ":" + (m[5] || "00") + ":" + (m[6] || "00");
  if (m[7]) return Utilities.parseDate(stamp, "UTC", "yyyy-MM-dd HH:mm:ss");
  var tz = (left.match(/TZID=([^;:]+)/) || [])[1] || SKY_SETTINGS.TIME_ZONE;
  return Utilities.parseDate(stamp, tz, "yyyy-MM-dd HH:mm:ss");
}

function skyUnescape_(v) { return v.replace(/\\n/gi, "\n").replace(/\\([,;\\])/g, "$1").trim(); }

// What the website shows under the event: a short summary, then the link for more.
function skyDescription_(n) {
  var text = n.description.replace(/https?:\/\/\S+/g, "").replace(/\s+/g, " ").trim();
  if (text.length > 400) text = text.slice(0, 400).replace(/\s+\S*$/, "") + "…";
  return "From In-The-Sky.org\n" + text + (n.url ? "\nMore: " + n.url : "") +
         "\n(Copied every night. Changes made here are overwritten.)";
}

function skyDescribe_(n) { return n.title + " on " + skyFmt_(n.start); }
function skyFmt_(d) { return Utilities.formatDate(d, SKY_SETTINGS.TIME_ZONE, "EEE MMM d, h:mm a"); }
