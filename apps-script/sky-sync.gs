/**
 * BSAS: which comets and asteroids are in view from Nashville, copied nightly into the
 * "BSAS Sky Events" Google Calendar, which the website's Sky this month page reads.
 *
 *   Comets:    COBS, the Comet Observation Database (https://cobs.si), whose planner
 *              uses real brightness estimates sent in by comet observers.
 *   Asteroids: NASA JPL's Small-Body Observability service (https://ssd-api.jpl.nasa.gov).
 *
 * Every night it asks both services about tonight and the same night of the week for the
 * next few weeks, and keeps one all-day event per date called "Comets and asteroids in view".
 * The website works out the best time and direction for each object from the positions.
 *
 * It only ever touches events it made itself (it marks them invisibly), so anything an
 * officer adds to the Sky Events calendar by hand is left alone.
 *
 * This file goes in the same Apps Script project as nsn-sync.gs. Every name here starts
 * with "sky" so the two files never get in each other's way.
 * To set up, see "Sky events calendar" in SETUP.md. The only lines to change are in SKY_SETTINGS.
 */

var SKY_SETTINGS = {
  // The "BSAS Sky Events" calendar's ID (Google Calendar > Settings for that calendar > Integrate calendar).
  CALENDAR_ID: "c07d3ab410a221b39a09424faf01f34741e7c3900aac261392f95273f1a69bfd@group.calendar.google.com",

  // Where we observe from.
  LATITUDE: 36.1627,
  LONGITUDE: -86.7816,
  ELEVATION_M: 150,
  TIME_ZONE: "America/Chicago",

  // Faintest objects to list. 11 suits a small telescope for comets; asteroids look like stars,
  // so 9.5 keeps it to the handful a club member can find in binoculars or a small scope.
  COMET_MAG_LIMIT: 11,
  ASTEROID_MAG_LIMIT: 9.5,
  MIN_ALTITUDE: 20,          // degrees above the horizon at some point in the dark hours
  MAX_PER_KIND: 6,           // at most this many comets and this many asteroids per night

  WEEKS_AHEAD: 4,            // tonight, plus the same night of the week for this many weeks

  COBS_URL: "https://cobs.si/api/planner.api",
  JPL_URL: "https://ssd-api.jpl.nasa.gov/sbwobs.api",

  // true = only write to the log what it WOULD do.
  DRY_RUN: false
};

var SKY_TAG_KEY = "skyEventId";
var SKY_TITLE = "Comets and asteroids in view";

/** The nightly job. Also safe to run by hand at any time. */
function syncSkyEvents() {
  var cal = CalendarApp.getCalendarById(SKY_SETTINGS.CALENDAR_ID);
  if (!cal) throw new Error("Can't open the Sky Events calendar. Check CALENDAR_ID in SKY_SETTINGS.");

  var dates = skyDates_();
  var first = skyDateObj_(dates[0]), last = new Date(skyDateObj_(dates[dates.length - 1]).getTime() + 2 * 864e5);

  // What we already have.
  var existing = {};
  cal.getEvents(new Date(first.getTime() - 864e5), last).forEach(function (ev) {
    var id = ev.getTag(SKY_TAG_KEY);
    if (id) existing[id] = ev;
  });

  var log = { added: [], updated: [], unchanged: 0, removed: [], failed: [] };
  dates.forEach(function (d) {
    var res = skyInView_(d);
    if (res.failed.length === 2) { log.failed.push(d + " (both services)"); delete existing["inview-" + d]; return; }   // keep what we had
    if (res.failed.length) log.failed.push(d + " (" + res.failed.join(", ") + ")");
    var id = "inview-" + d, ev = existing[id];
    var desc = skyDescription_(res);
    if (!ev) {
      log.added.push(d + ": " + res.comets.length + " comets, " + res.asteroids.length + " asteroids");
      if (!SKY_SETTINGS.DRY_RUN) cal.createAllDayEvent(SKY_TITLE, skyDateObj_(d), { description: desc }).setTag(SKY_TAG_KEY, id);
    } else if (res.failed.length) {
      log.unchanged++;            // one service was down: don't replace a full list with half of one
    } else if ((ev.getDescription() || "") !== desc) {
      log.updated.push(d + ": " + res.comets.length + " comets, " + res.asteroids.length + " asteroids");
      if (!SKY_SETTINGS.DRY_RUN) ev.setDescription(desc);
    } else log.unchanged++;
    delete existing[id];
  });
  if (log.failed.length === dates.length && log.failed.every(function (f) { return /both/.test(f); })) {
    throw new Error("Neither COBS nor NASA JPL answered for any date. Nothing was changed. If this repeats for a few nights, run testSkyDownload.");
  }
  // Future in-view events for dates we no longer cover: remove.
  var today = skyDateObj_(dates[0]);
  Object.keys(existing).forEach(function (id) {
    var ev = existing[id];
    if (/^inview-/.test(id) && ev.getStartTime() > today) {
      log.removed.push(id);
      if (!SKY_SETTINGS.DRY_RUN) ev.deleteEvent();
    }
  });

  Logger.log((SKY_SETTINGS.DRY_RUN ? "DRY RUN (nothing changed). " : "") + "Dates " + dates.join(", ") +
             ". Added " + log.added.length + ", updated " + log.updated.length + ", unchanged " + log.unchanged +
             ", removed " + log.removed.length + (log.failed.length ? ". Not reached: " + log.failed.join("; ") : "") + ".");
  ["added", "updated"].forEach(function (k) { log[k].forEach(function (line) { Logger.log("  " + k + ": " + line); }); });
  return log;
}

/** Run once by hand to schedule the nightly job (about 3 am Nashville time). */
function installSkyNightlyTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === "syncSkyEvents") ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger("syncSkyEvents").timeBased().everyDays(1).atHour(3)
    .inTimezone(SKY_SETTINGS.TIME_ZONE).create();
  Logger.log("Nightly comets and asteroids copy scheduled for about 3 am.");
}

/** Run by hand to check that Google can reach COBS and NASA JPL. Changes nothing. */
function testSkyDownload() {
  var d = skyDates_()[0];
  var res = skyInView_(d);
  Logger.log("Tonight (" + d + "): " + res.comets.length + " comets and " + res.asteroids.length + " asteroids in view.");
  res.comets.concat(res.asteroids).forEach(function (o) { Logger.log("  " + o.kind + " " + o.name + ", magnitude " + o.mag); });
  if (res.failed.length) Logger.log("Could not reach: " + res.failed.join(", ") + ". " + res.errors.join(" | "));
}

/* ------------------------------------------------------------------------- */

// Tonight, then every 7 days, as yyyy-MM-dd in Nashville time.
function skyDates_() {
  var out = [], now = new Date();
  for (var w = 0; w <= SKY_SETTINGS.WEEKS_AHEAD; w++) {
    out.push(Utilities.formatDate(new Date(now.getTime() + w * 7 * 864e5), SKY_SETTINGS.TIME_ZONE, "yyyy-MM-dd"));
  }
  return out;
}
function skyDateObj_(d) { return Utilities.parseDate(d + " 00:00:00", SKY_SETTINGS.TIME_ZONE, "yyyy-MM-dd HH:mm:ss"); }

// Both lists for one night. Returns { comets, asteroids, failed: [names], errors: [text] }.
function skyInView_(d) {
  var res = { comets: [], asteroids: [], failed: [], errors: [] };
  try { res.comets = skyComets_(d); } catch (e) { res.failed.push("COBS"); res.errors.push(e.message); }
  try { res.asteroids = skyAsteroids_(d); } catch (e) { res.failed.push("NASA JPL"); res.errors.push(e.message); }
  return res;
}

function skyGetJson_(url, who) {
  var r = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true });
  var code = r.getResponseCode(), text = r.getContentText("UTF-8");
  if (code !== 200) throw new Error(who + " answered HTTP " + code + ": " + text.slice(0, 150));
  try { return JSON.parse(text); } catch (e) { throw new Error(who + " sent something that isn't data: " + text.slice(0, 150)); }
}

function skyComets_(d) {
  var S = SKY_SETTINGS;
  var url = S.COBS_URL + "?date=" + d + "&lat=" + S.LATITUDE + "&long=" + S.LONGITUDE + "&alt=" + S.ELEVATION_M +
            "&sun_alt=-12&lim_mag=" + S.COMET_MAG_LIMIT + "&min_alt=" + S.MIN_ALTITUDE + "&filter=1";
  var j = skyGetJson_(url, "COBS");
  if (!j.comet_list && j.message) return [];          // "nothing found" comes back as a message
  if (!j.comet_list) throw new Error("COBS answer had no comet list: " + JSON.stringify(j).slice(0, 150));
  return j.comet_list.map(function (c) {
    return { kind: "COMET", name: c.comet_fullname || c.comet_name, mag: Number(c.magnitude),
             ra: skySexa_(c.best_ra), dec: skySexa_(c.best_dec), trend: c.trend || "" };
  }).filter(function (c) { return isFinite(c.mag) && c.ra !== null && c.dec !== null; })
    .sort(function (a, b) { return a.mag - b.mag; }).slice(0, S.MAX_PER_KIND);
}

function skyAsteroids_(d) {
  var S = SKY_SETTINGS;
  var url = S.JPL_URL + "?lat=" + S.LATITUDE + "&lon=" + S.LONGITUDE + "&alt=" + (S.ELEVATION_M / 1000) +
            "&obs-time=" + d + "&sb-kind=a&vmag-max=" + S.ASTEROID_MAG_LIMIT + "&elev-min=" + S.MIN_ALTITUDE +
            "&mag-required=true&output-sort=vmag&maxoutput=" + S.MAX_PER_KIND;
  var j = skyGetJson_(url, "NASA JPL");
  if (!j.fields || !j.data) {
    if (Number(j.total_objects) === 0 || Number(j.count) === 0) return [];
    throw new Error("NASA JPL answer had no table: " + JSON.stringify(j).slice(0, 150));
  }
  function col(re) { for (var i = 0; i < j.fields.length; i++) if (re.test(j.fields[i])) return i; return -1; }
  var iName = col(/full\s*name/i), iDes = col(/designation/i), iRa = col(/^r\.?\s*a/i), iDec = col(/^dec/i), iMag = col(/v\s*mag|^v$/i);
  if (iRa < 0 || iDec < 0 || iMag < 0) throw new Error("NASA JPL table has unexpected columns: " + j.fields.join(", "));
  return j.data.map(function (row) {
    var name = String(row[iName >= 0 ? iName : iDes] || "").replace(/\s+/g, " ").trim();
    return { kind: "ASTEROID", name: name, mag: Number(row[iMag]), ra: skySexa_(row[iRa]), dec: skySexa_(row[iDec]), trend: "" };
  }).filter(function (a) { return a.name && isFinite(a.mag) && a.ra !== null && a.dec !== null; });
}

// "13:37:06.00", "13 37 06", "-05:12:30.4" or a plain number -> decimal (hours or degrees).
function skySexa_(v) {
  if (typeof v === "number") return v;
  var s = String(v || "").trim(), m = s.match(/^([+-]?)(\d+)[:\s]+(\d+)(?:[:\s]+(\d+(?:\.\d+)?))?/);
  if (!m) { var n = parseFloat(s); return isFinite(n) ? n : null; }
  var x = Number(m[2]) + Number(m[3]) / 60 + Number(m[4] || 0) / 3600;
  return m[1] === "-" ? -x : x;
}

// One line per object, which the website reads: KIND | name | magnitude | RA hours | Dec degrees | trend
function skyDescription_(res) {
  var lines = res.comets.concat(res.asteroids).map(function (o) {
    return [o.kind, o.name.replace(/\|/g, "/"), o.mag.toFixed(1), o.ra.toFixed(4), o.dec.toFixed(3), o.trend].join(" | ");
  });
  return "From COBS (comets) and NASA JPL (asteroids)\n" + (lines.length ? lines.join("\n") : "Nothing bright enough tonight.") +
         "\n(Copied every night. Changes made here are overwritten.)";
}
