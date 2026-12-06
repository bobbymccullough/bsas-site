/**
 * BSAS: outreach requests ("Request a star party or talk" on the website).
 *
 * Lives in the same Apps Script project as members-signin.gs (the Members Sheet's script).
 *
 *   1. A school, scout troop, library or other group fills in the public form on the website.
 *      No sign-in is needed. members-signin.gs hands the request to handleOutreach_ below.
 *   2. The request becomes a new row, Status "New", in the "Outreach requests" tab, and an email goes
 *      to the address in the Settings tab ("Outreach email"). No email address is kept in the website.
 *   3. When an officer changes Status to "Accepted" (or "Scheduled"), processOutreach (every 15 minutes,
 *      or "BSAS website -> Create outreach events now") puts the event on the PRIVATE "BSAS Member
 *      Events" calendar (Settings "Member calendar"). Only signed-in members ever see it. The
 *      requester's contact details and notes are copied onto it, so members know who the event is for.
 *
 * Spam protection: a hidden "honeypot" field and a minimum fill-in time (robots fail both silently),
 * at most 3 requests per email per hour and 30 per hour overall, short length limits, and
 * spreadsheet formulas are defused. Nothing is ever sent to the person who filled in the form.
 *
 * Settings tab rows: "Outreach email" (who is told about new requests), "Outreach sheet" (optional link
 * to a separate Sheet so the outreach officer can't see the member list; blank = a tab in this Sheet).
 * To set up, see "Outreach requests" in SETUP.md.
 */

var OUTREACH = {
  TAB: "Outreach requests",
  COLUMNS: ["Received", "Status", "Group", "Contact name", "Email", "Phone", "Type", "Date", "Start time", "Hours",
            "Location", "Attendance", "Notes", "Event ID", "Calendar note"],
  STATUSES: ["New", "Accepted", "Declined"],
  TYPES: { "star party": "Star party", "talk": "Talk", "other": "Other" },
  DEFAULT_HOURS: 2,
  MIN_FILL_SECONDS: 4,       // a person can't fill in this form faster; robots can
  PER_EMAIL_PER_HOUR: 3,
  PER_HOUR: 30,
  MAX: { group: 120, contact: 100, email: 120, phone: 40, location: 250, attendance: 40, notes: 1500, time: 40 }
};

/* ---------------- Public form ---------------- */

/** Called from doPost for action "outreach". Always answers { ok: true } for robots so they learn nothing. */
function handleOutreach_(req) {
  if (!req || req.action !== "outreach") return null;
  var f = req.fields || {};
  // Robots: the hidden "website" field is filled in, or the form was "filled" in under a few seconds.
  if (String(f.website || "").trim()) return { ok: true };
  var opened = +req.opened || 0, now = Date.now();
  if (opened && now - opened < OUTREACH.MIN_FILL_SECONDS * 1000) return { ok: true };

  var v = outreachClean_(f);
  if (v.error) return { ok: false, error: "invalid", message: v.error };

  var cache = CacheService.getScriptCache();
  var hourKey = Utilities.formatDate(new Date(), "America/Chicago", "yyyyMMddHH");
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var ek = "out:e:" + keyFor_(v.email) + hourKey, ak = "out:all:" + hourKey;
    var en = +(cache.get(ek) || 0), an = +(cache.get(ak) || 0);
    if (en >= OUTREACH.PER_EMAIL_PER_HOUR || an >= OUTREACH.PER_HOUR)
      return { ok: false, error: "busy", message: "We've had a lot of requests just now. Please try again in an hour, or email us instead." };
    cache.put(ek, String(en + 1), 3600); cache.put(ak, String(an + 1), 3600);

    var sh = outreachSheet_(), cols = outreachColumns_(sh);
    var row = {
      "Received": new Date(), "Status": "New", "Group": v.group, "Contact name": v.contact, "Email": v.email, "Phone": v.phone,
      "Type": v.type, "Date": v.date, "Start time": v.time, "Hours": "", "Location": v.location,
      "Attendance": v.attendance, "Notes": v.notes, "Event ID": "", "Calendar note": ""
    };
    sh.appendRow(cols.map(function (c) { return c in row ? safeCell_(row[c]) : ""; }));
  } finally { lock.releaseLock(); }

  outreachNotify_(v);
  return { ok: true };
}

function outreachClean_(f) {
  function s(k, max) { return String(f[k] == null ? "" : f[k]).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim().slice(0, max); }
  var M = OUTREACH.MAX;
  var v = { group: s("group", M.group), contact: s("contact", M.contact), email: s("email", M.email).toLowerCase(), phone: s("phone", M.phone),
            type: OUTREACH.TYPES[s("type", 20).toLowerCase()] || "", date: s("date", 10), time: s("time", M.time),
            location: s("location", M.location), attendance: s("attendance", M.attendance), notes: s("notes", M.notes) };
  if (!v.group) return { error: "Please tell us the name of your group." };
  if (!v.contact) return { error: "Please tell us who we should contact." };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email)) return { error: "That email address doesn't look right." };
  if (!v.type) return { error: "Please choose what you'd like: a star party, a talk, or something else." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v.date)) return { error: "Please pick a date (a rough one is fine; we'll work out the details together)." };
  var d = new Date(v.date + "T12:00:00");
  if (isNaN(d.getTime()) || Utilities.formatDate(d, "America/Chicago", "yyyy-MM-dd") !== v.date) return { error: "That date doesn't look right." };
  if (v.date < Utilities.formatDate(new Date(), "America/Chicago", "yyyy-MM-dd")) return { error: "That date has already passed. Please pick a future date." };
  if (!v.location) return { error: "Please tell us where the event would be (an address or a place name)." };
  return v;
}

// A cell starting with = + - @ could run as a formula in Sheets. A leading apostrophe makes it plain text.
function safeCell_(x) { return typeof x === "string" && /^[=+\-@]/.test(x) ? "'" + x : x; }

function outreachNotify_(v) {
  var to = String(settings_()[SETTING_NAMES.outreachEmail] || "").trim();
  if (!to || MailApp.getRemainingDailyQuota() < 1) return;
  var link = outreachSheetUrl_();
  try {
    MailApp.sendEmail({
      to: to, replyTo: v.email, name: "BSAS website",
      subject: "Outreach request: " + v.type + " for " + v.group,
      body: "A new request came in on the BSAS website.\n\n" +
            "Group: " + v.group + "\nContact: " + v.contact + "\nEmail: " + v.email + (v.phone ? "\nPhone: " + v.phone : "") + "\n" +
            "What: " + v.type + "\nPreferred date: " + v.date + (v.time ? "\nPreferred time: " + v.time : "") + "\n" +
            "Where: " + v.location + (v.attendance ? "\nExpected attendance: " + v.attendance : "") + "\n" +
            (v.notes ? "\nNotes:\n" + v.notes + "\n" : "") +
            "\nReply to this email to answer them directly." +
            (link ? "\n\nAll requests, and the Status column: " + link : "") +
            "\nChange Status to Accepted to put it on the members-only calendar, or Declined if you can't do it."
    });
  } catch (err) { console.error(err); }
}

/* ---------------- The sheet ---------------- */

function outreachSheet_() {
  var link = String(settings_()[SETTING_NAMES.outreachSheet] || "").trim(), id = fileId_(link), book, sh;
  book = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActive();
  sh = book.getSheetByName(OUTREACH.TAB) || (id ? book.getSheets()[0] : null);
  if (!sh) sh = book.insertSheet(OUTREACH.TAB);
  if (sh.getLastRow() === 0) {
    sh.appendRow(OUTREACH.COLUMNS); sh.setFrozenRows(1);
    try {
      sh.getRange("B2:B1000").setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(OUTREACH.STATUSES, true).setAllowInvalid(true).build());
    } catch (e) { /* the fake/limited Sheet has no validation: fine */ }
  }
  return sh;
}

function outreachSheetUrl_() {
  var id = fileId_(settings_()[SETTING_NAMES.outreachSheet]);
  return id ? "https://docs.google.com/spreadsheets/d/" + id + "/edit" : SpreadsheetApp.getActive().getUrl();
}

// The header row, with any column that's missing added at the end (so older sheets keep working).
function outreachColumns_(sh) {
  var cols = sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), 1)).getValues()[0].map(function (c) { return String(c).trim(); });
  OUTREACH.COLUMNS.forEach(function (c) {
    if (cols.indexOf(c) < 0) { sh.getRange(1, cols.length + 1).setValue(c); cols.push(c); }
  });
  return cols;
}

/* ---------------- Accepted requests -> the members-only calendar ---------------- */

/** Every 15 minutes (installOutreachTrigger) or from the menu. Safe to run any time, any number of times. */
function processOutreach() { return processOutreach_(); }

function processOutreach_() {
  var calId = String(settings_()[SETTING_NAMES.memberCalendar] || "").trim();
  var cal = calId ? CalendarApp.getCalendarById(calId) : null;
  var sh = outreachSheet_(), cols = outreachColumns_(sh), out = [];
  if (!cal) { outreachToast_("The member calendar isn't set (Settings tab, 'Member calendar'). Nothing was created."); return out; }
  var last = sh.getLastRow();
  if (last < 2) return out;
  var range = sh.getRange(2, 1, last - 1, cols.length), data = range.getValues(), shown = range.getDisplayValues();
  var col = {}; cols.forEach(function (c, i) { col[c] = i; });

  data.forEach(function (r, i) {
    // Dates and times are read as shown in the Sheet ("3/14/2027", "7:30 PM"): a raw time value can be a few minutes off.
    r[col["Date"]] = shown[i][col["Date"]]; r[col["Start time"]] = shown[i][col["Start time"]];
    var status = String(r[col["Status"]] || "").trim().toLowerCase();
    var id = String(r[col["Event ID"]] || "").trim();
    var res = null;
    if (status === "accepted" || status === "scheduled") res = outreachSync_(cal, r, col, id);
    else if (id && (status === "declined" || status === "cancelled" || status === "canceled")) res = outreachRemove_(cal, id);
    if (!res) return;
    if (res.id !== undefined) sh.getRange(i + 2, col["Event ID"] + 1).setValue(res.id);
    sh.getRange(i + 2, col["Calendar note"] + 1).setValue(res.note);
    if (res.log) out.push(res.log);
  });
  if (out.length) outreachToast_(out.join(" "));
  return out;
}

// Event ID cell holds "<calendar event id>|<fingerprint of what the event was made from>".
function outreachSync_(cal, r, col, idCell) {
  var group = String(r[col["Group"]]).trim(), type = String(r[col["Type"]]).trim() || "Event";
  var when = outreachWhen_(r[col["Date"]], r[col["Start time"]], r[col["Hours"]]);
  if (!when) return { note: "Needs a valid Date (like 2027-03-14). Fix the Date cell; the event is made on the next run.", log: "" };
  var location = String(r[col["Location"]]).trim(), att = String(r[col["Attendance"]]).trim();
  var title = (type === "Other" ? "Outreach" : "Outreach " + type.toLowerCase()) + ": " + group;
  var contact = String(r[col["Contact name"]]).trim(), email = String(r[col["Email"]]).trim(), phone = String(r[col["Phone"]]).trim();
  var notes = String(r[col["Notes"]]).trim();
  var desc = "Outreach request accepted by BSAS (members only: this calendar is never public).\nGroup: " + group + "\nType: " + type +
    (contact ? "\nContact: " + contact : "") + (email ? "\nEmail: " + email : "") + (phone ? "\nPhone: " + phone : "") +
    (att ? "\nExpected attendance: " + att : "") + (notes ? "\nNotes: " + notes : "") +
    (when.allDay ? "\nTime to be confirmed." : "") +
    "\nWant to help? Ask the outreach officer.";
  var fp = [title, when.key, location, desc].join("|"), parts = idCell.split("|"), evId = parts[0], oldFp = parts.slice(1).join("|");
  var ev = null;
  if (evId) {
    try { ev = cal.getEventById(evId); } catch (e) { ev = null; }
    if (!ev) return { note: "The calendar event was deleted by hand. Clear the Event ID cell to make it again.", log: "" };
    if (fp === oldFp) return null;                      // nothing changed: leave the calendar alone (and any hand edits)
    if (when.allDay) { ev.setAllDayDate(when.start); } else { ev.setTime(when.start, when.end); }
    ev.setTitle(title); ev.setLocation(location); ev.setDescription(desc);
    return { id: evId + "|" + fp, note: "Calendar event updated " + outreachStamp_() + ".", log: "Updated outreach event: " + title + "." };
  }
  ev = when.allDay ? cal.createAllDayEvent(title, when.start, { location: location, description: desc })
                   : cal.createEvent(title, when.start, when.end, { location: location, description: desc });
  return { id: ev.getId() + "|" + fp,
           note: (when.allDay ? "On the members-only calendar as an all-day event (no start time given). Add a Start time to fix it. " : "On the members-only calendar. ") + outreachStamp_() + ".",
           log: "Created outreach event: " + title + "." };
}

function outreachRemove_(cal, idCell) {
  var evId = String(idCell).split("|")[0], ev = null;
  try { ev = cal.getEventById(evId); } catch (e) { ev = null; }
  if (ev) ev.deleteEvent();
  return { id: "", note: "Status is Declined, so the calendar event was removed " + outreachStamp_() + ".", log: "Removed an outreach event (declined)." };
}

function outreachStamp_() { return "(" + Utilities.formatDate(new Date(), "America/Chicago", "MMM d, h:mm a") + ")"; }

// Date cell (a real date, or 2027-03-14, or 3/14/2027) + Start time ("19:00", "7 pm", "7:30pm") + Hours (default 2).
function outreachWhen_(dateCell, timeCell, hoursCell) {
  var y, m, d;
  if (Object.prototype.toString.call(dateCell) === "[object Date]" && !isNaN(dateCell.getTime())) {
    y = dateCell.getFullYear(); m = dateCell.getMonth() + 1; d = dateCell.getDate();
  } else {
    var s = String(dateCell || "").trim(), a = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/), b = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (a) { y = +a[1]; m = +a[2]; d = +a[3]; } else if (b) { y = +b[3]; m = +b[1]; d = +b[2]; } else return null;
  }
  if (!(m >= 1 && m <= 12 && d >= 1 && d <= 31)) return null;
  var key = y + "-" + m + "-" + d, t = outreachTime_(timeCell);
  var hours = parseFloat(String(hoursCell || "").replace(/[^\d.]/g, ""));
  if (!(hours > 0 && hours <= 24)) hours = OUTREACH.DEFAULT_HOURS;
  if (!t) return { allDay: true, start: new Date(y, m - 1, d), key: key + "|allday" };
  var start = new Date(y, m - 1, d, t.h, t.min);
  return { allDay: false, start: start, end: new Date(start.getTime() + hours * 3600e3), key: key + "|" + t.h + ":" + t.min + "|" + hours };
}

function outreachTime_(cell) {
  if (Object.prototype.toString.call(cell) === "[object Date]" && !isNaN(cell.getTime())) return { h: cell.getHours(), min: cell.getMinutes() };
  var s = String(cell || "").trim().toLowerCase();
  var m = s.match(/^(\d{1,2})(?::(\d{2}))?(?::\d{2})?\s*([ap])\.?m?\.?$/) || s.match(/^(\d{1,2}):(\d{2})(?::\d{2})?()$/);
  if (!m) return null;                                    // "evening", "after school", blank: no exact time
  var h = +m[1], min = +(m[2] || 0), ap = m[3];
  if (ap) { if (h < 1 || h > 12) return null; h = h % 12 + (ap === "p" ? 12 : 0); }
  if (h > 23 || min > 59) return null;
  return { h: h, min: min };
}

function outreachToast_(text) {
  try { SpreadsheetApp.getActive().toast(text, "BSAS outreach", 8); } catch (e) { /* not open in a browser: fine */ }
}

/** Run once by hand: checks the Settings and the tab, and asks Google for the permissions. */
function checkOutreachSetup() {
  var s = settings_();
  Logger.log(s[SETTING_NAMES.outreachEmail] ? "Outreach email: set." : "Outreach email: NOT set (Settings tab, 'Outreach email'). Requests are saved but nobody is emailed.");
  var sh = outreachSheet_(); outreachColumns_(sh);
  Logger.log("Outreach requests: " + Math.max(sh.getLastRow() - 1, 0) + " rows in " + sh.getParent().getName() + ".");
  var calId = String(s[SETTING_NAMES.memberCalendar] || "").trim(), cal = calId ? CalendarApp.getCalendarById(calId) : null;
  Logger.log(cal ? "Member calendar: " + cal.getName() : "Member calendar: NOT set or can't be opened (Settings tab, 'Member calendar'). Accepted requests can't be put on it.");
  Logger.log("Emails left today: " + MailApp.getRemainingDailyQuota());
}

/** Run once by hand: makes processOutreach run every 15 minutes. Safe to run again. */
function installOutreachTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === "processOutreach") ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger("processOutreach").timeBased().everyMinutes(15).create();
  Logger.log("Done. Accepted requests are checked every 15 minutes.");
}
