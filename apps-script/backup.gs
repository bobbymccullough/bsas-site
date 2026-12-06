/**
 * BSAS: nightly backup of the website's Google Sheets and calendars.
 *
 * Lives in the same Apps Script project as members-signin.gs and sharing-sync.gs (the Members
 * Sheet's script), and uses their list of the site's files. Each run makes a new dated folder inside
 * "BSAS Website backups" in your own My Drive, holding:
 *   - an Excel (.xlsx) copy of every Sheet the site uses (Members, Loaner equipment, Leadership,
 *     Links, FAQ), every tab included,
 *   - a calendar file (.ics) for the events calendar and the Sky Events calendar
 *     (a year back to two years ahead), which Google Calendar can import.
 *
 * The backups folder sits OUTSIDE the "BSAS Website" folder on purpose, so it isn't shared with
 * the admins and nobody who can edit the site's files can delete the backups.
 *
 * Backups older than KEEP_DAYS are moved to Drive's Trash (the newest KEEP_AT_LEAST are always kept).
 * If anything can't be saved, old backups are left alone and you get an email.
 * To set up, see "Nightly backups" in SETUP.md.
 */

var BACKUP = {
  FOLDER_NAME: "BSAS Website backups",       // made in your My Drive the first time
  KEEP_DAYS: 30,
  KEEP_AT_LEAST: 10,
  CALENDARS: [
    { name: "BSAS events calendar", id: "51bed3853e38a6b5c2a0240b04ed735a3450069217dfe33cad52593610aa6f32@group.calendar.google.com" },
    { name: "BSAS Sky Events calendar", id: "c07d3ab410a221b39a09424faf01f34741e7c3900aac261392f95273f1a69bfd@group.calendar.google.com" }
  ],
  DAYS_BACK: 365,
  DAYS_AHEAD: 730,
  HOUR: 3                                     // nightly, about 3 am (the project's time zone)
};

/* ---------------- What to run ---------------- */

/** Takes a backup now. Runs every night once installBackupTrigger has been run. */
function backupNow() {
  var tz = Session.getScriptTimeZone() || "America/Chicago";
  var stamp = Utilities.formatDate(new Date(), tz, "yyyy-MM-dd HHmm");
  var day = stamp.slice(0, 10);
  var home = backupFolder_();
  var dest = home.createFolder(stamp);
  var saved = [], problems = [];

  sheetsToBackUp_().forEach(function (s, i) {
    if (i) Utilities.sleep(1500);   // Google refuses exports asked for too quickly
    try {
      var blob = exportXlsx_(s.id).setName(s.name + " " + day + ".xlsx");
      dest.createFile(blob);
      saved.push(s.name);
    } catch (err) { problems.push(s.name + ": " + err.message); }
  });

  calendarsToBackUp_().forEach(function (c) {
    try {
      var cal = CalendarApp.getCalendarById(c.id);
      if (!cal) throw new Error("couldn't open it");
      var now = new Date();
      var from = new Date(now.getTime() - BACKUP.DAYS_BACK * 864e5), to = new Date(now.getTime() + BACKUP.DAYS_AHEAD * 864e5);
      var events = cal.getEvents(from, to);
      dest.createFile(Utilities.newBlob(icsOf_(c.name, events), "text/calendar", c.name + " " + day + ".ics"));
      saved.push(c.name + " (" + events.length + " events)");
    } catch (err) { problems.push(c.name + ": " + err.message); }
  });

  var note = "BSAS website backup, " + stamp + "\n\nSaved:\n- " + saved.join("\n- ") +
    (problems.length ? "\n\nCOULDN'T SAVE:\n- " + problems.join("\n- ") : "") +
    "\n\nHow to use these: see \"Nightly backups\" in SETUP.md (github.com/bobbymccullough/bsas-site).\n";
  dest.createFile(Utilities.newBlob(note, "text/plain", "About this backup.txt"));

  var trashed = 0;
  if (problems.length) {
    MailApp.sendEmail(Session.getEffectiveUser().getEmail(), "BSAS website backup had a problem",
      note + "\nOld backups were left alone. Backups folder: " + home.getUrl() + "\n");
  } else {
    trashed = pruneOld_(home, new Date());
  }
  Logger.log(note + (trashed ? "\nMoved " + trashed + " old backup(s) to Drive's Trash." : "") + "\nBackups folder: " + home.getUrl());
  return { saved: saved, problems: problems, trashed: trashed, folder: dest.getUrl() };
}

/** Run once by hand: makes backupNow run every night. Safe to run again. */
function installBackupTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === "backupNow") ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger("backupNow").timeBased().everyDays(1).atHour(BACKUP.HOUR).create();
  Logger.log("Done. A backup will be taken every night around " + BACKUP.HOUR + " am.");
}

/* ---------------- The work ---------------- */

// Every Google Sheet the site uses, from the sharing list (so new Sheets added there are backed up too).
function sheetsToBackUp_() {
  var seen = {};
  return things_().filter(function (t) {
    if (t.kind !== "file" || !t.id || seen[t.id]) return false;
    return (seen[t.id] = true);
  }).map(function (t) { return { name: t.name, id: t.id }; });
}

// The two fixed calendars, plus the private member-events calendar named in the Settings tab (if any).
function calendarsToBackUp_() {
  var list = BACKUP.CALENDARS.slice();
  var id = (settings_()[SETTING_NAMES.memberCalendar] || "").trim();
  if (id) list.push({ name: "BSAS Member Events calendar", id: id });
  return list;
}

function exportXlsx_(id) {
  var url = "https://docs.google.com/spreadsheets/d/" + id + "/export?format=xlsx";
  var opts = { headers: { Authorization: "Bearer " + ScriptApp.getOAuthToken() }, muteHttpExceptions: true };
  for (var tries = 0; ; tries++) {
    var res = UrlFetchApp.fetch(url, opts);
    if (res.getResponseCode() === 200) return res.getBlob();
    if (tries >= 2) throw new Error("Google said " + res.getResponseCode());
    Utilities.sleep(5000 * (tries + 1));
  }
}

function backupFolder_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty("BACKUP_FOLDER");
  if (id) {
    try { var f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (err) {}
  }
  var found = DriveApp.getRootFolder().getFoldersByName(BACKUP.FOLDER_NAME);
  var folder = found.hasNext() ? found.next() : DriveApp.getRootFolder().createFolder(BACKUP.FOLDER_NAME);
  props.setProperty("BACKUP_FOLDER", folder.getId());
  return folder;
}

// Moves dated backup folders older than KEEP_DAYS to the Trash, always keeping the newest KEEP_AT_LEAST.
// Only touches folders named like "2026-12-06 0300"; anything else in there is left alone.
function pruneOld_(home, now) {
  var list = [], it = home.getFolders();
  while (it.hasNext()) {
    var f = it.next(), m = /^(\d{4})-(\d\d)-(\d\d) \d{4}$/.exec(f.getName());
    if (m) list.push({ folder: f, name: f.getName(), when: new Date(+m[1], +m[2] - 1, +m[3]) });
  }
  list.sort(function (a, b) { return a.name < b.name ? 1 : a.name > b.name ? -1 : 0; });   // newest first
  var cutoff = now.getTime() - BACKUP.KEEP_DAYS * 864e5, n = 0;
  list.slice(BACKUP.KEEP_AT_LEAST).forEach(function (x) {
    if (x.when.getTime() < cutoff) { x.folder.setTrashed(true); n++; }
  });
  return n;
}

/* ---------------- Calendar file (.ics) ---------------- */

function icsOf_(name, events) {
  var lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//BSAS//Website backup//EN", "CALSCALE:GREGORIAN",
               "X-WR-CALNAME:" + icsText_(name)];
  var stamp = icsUtc_(new Date());
  events.forEach(function (e) {
    lines.push("BEGIN:VEVENT", "UID:" + icsText_(e.getId()), "DTSTAMP:" + stamp);
    if (e.isAllDayEvent()) {
      lines.push("DTSTART;VALUE=DATE:" + icsDay_(e.getAllDayStartDate()), "DTEND;VALUE=DATE:" + icsDay_(e.getAllDayEndDate()));
    } else {
      lines.push("DTSTART:" + icsUtc_(e.getStartTime()), "DTEND:" + icsUtc_(e.getEndTime()));
    }
    lines.push("SUMMARY:" + icsText_(e.getTitle()));
    if (e.getLocation()) lines.push("LOCATION:" + icsText_(e.getLocation()));
    if (e.getDescription()) lines.push("DESCRIPTION:" + icsText_(e.getDescription()));
    lines.push("END:VEVENT");
  });
  lines.push("END:VCALENDAR");
  return lines.map(icsFold_).join("\r\n") + "\r\n";
}

function icsText_(s) {
  return String(s == null ? "" : s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}
function pad2_(n) { return (n < 10 ? "0" : "") + n; }
function icsUtc_(d) {
  return d.getUTCFullYear() + pad2_(d.getUTCMonth() + 1) + pad2_(d.getUTCDate()) + "T" +
         pad2_(d.getUTCHours()) + pad2_(d.getUTCMinutes()) + pad2_(d.getUTCSeconds()) + "Z";
}
function icsDay_(d) { return d.getFullYear() + pad2_(d.getMonth() + 1) + pad2_(d.getDate()); }
// Lines longer than 75 characters continue on the next line, starting with a space.
function icsFold_(line) {
  var out = [];
  while (line.length > 74) { out.push(line.slice(0, 74)); line = " " + line.slice(74); }
  out.push(line);
  return out.join("\r\n");
}
