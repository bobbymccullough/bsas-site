/**
 * BSAS: volunteer offers ("Tell us you'd like to help" on the website's Volunteer page).
 *
 * Lives in the same Apps Script project as members-signin.gs, next to outreach.gs (it reuses a few
 * helpers from members-signin.gs; it does not need outreach.gs).
 *
 *   1. Anyone fills in the public form on volunteer-form.html. No sign-in is needed.
 *      members-signin.gs hands the offer to handleVolunteer_ below.
 *   2. The offer becomes a new row, Status "New", in the "Volunteer offers" tab, and an email goes to the
 *      address in the Settings tab ("Volunteer email"). No email address is kept in the website.
 *   3. Officers use the Status column to keep track (New / Contacted / Placed / Not now). Nothing else is automatic.
 *
 * Spam protection is the same as the outreach form: a hidden "honeypot" field and a minimum fill-in time
 * (robots fail both silently), at most 3 offers per email per hour and 30 per hour overall, short length
 * limits, and spreadsheet formulas are defused. Nothing is ever sent to the person who filled in the form.
 *
 * Settings tab rows: "Volunteer email" (who is told about new offers), "Volunteer sheet" (optional link to a
 * separate Sheet; blank = a tab in this Sheet). To set up, see "Volunteer offers" in SETUP.md.
 */

var VOLUNTEER = {
  TAB: "Volunteer offers",
  COLUMNS: ["Received", "Status", "Name", "Email", "Phone", "BSAS member", "Ways to help", "Availability", "Skills and gear", "Notes", "Follow-up note"],
  STATUSES: ["New", "Contacted", "Placed", "Not now"],
  WAYS: { greeter: "Star party greeter", calendar: "Calendar backup", outreach: "Outreach helper", setup: "Setup and teardown",
          website: "Website or photos", meetings: "Meetings (hosting, snacks, video)", other: "Something else" },
  MEMBER: { yes: "Yes", no: "Not yet", "": "" },
  MIN_FILL_SECONDS: 4,
  PER_EMAIL_PER_HOUR: 3,
  PER_HOUR: 30,
  MAX: { name: 100, email: 120, phone: 40, availability: 300, skills: 600, notes: 1500 }
};

/** Called from doPost for action "volunteer". Always answers { ok: true } for robots so they learn nothing. */
function handleVolunteer_(req) {
  if (!req || req.action !== "volunteer") return null;
  var f = req.fields || {};
  if (String(f.website || "").trim()) return { ok: true };
  var opened = +req.opened || 0, now = Date.now();
  if (opened && now - opened < VOLUNTEER.MIN_FILL_SECONDS * 1000) return { ok: true };

  var v = volunteerClean_(f);
  if (v.error) return { ok: false, error: "invalid", message: v.error };

  var cache = CacheService.getScriptCache();
  var hourKey = Utilities.formatDate(new Date(), "America/Chicago", "yyyyMMddHH");
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var ek = "vol:e:" + keyFor_(v.email) + hourKey, ak = "vol:all:" + hourKey;
    var en = +(cache.get(ek) || 0), an = +(cache.get(ak) || 0);
    if (en >= VOLUNTEER.PER_EMAIL_PER_HOUR || an >= VOLUNTEER.PER_HOUR)
      return { ok: false, error: "busy", message: "We've had a lot of messages just now. Please try again in an hour, or email us instead." };
    cache.put(ek, String(en + 1), 3600); cache.put(ak, String(an + 1), 3600);

    var sh = volunteerSheet_(), cols = volunteerColumns_(sh);
    var row = { "Received": new Date(), "Status": "New", "Name": v.name, "Email": v.email, "Phone": v.phone, "BSAS member": v.member,
                "Ways to help": v.ways.join(", "), "Availability": v.availability, "Skills and gear": v.skills, "Notes": v.notes, "Follow-up note": "" };
    sh.appendRow(cols.map(function (c) { return c in row ? volunteerSafe_(row[c]) : ""; }));
  } finally { lock.releaseLock(); }

  volunteerNotify_(v);
  return { ok: true };
}

function volunteerClean_(f) {
  function s(k, max) { return String(f[k] == null ? "" : f[k]).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim().slice(0, max); }
  var M = VOLUNTEER.MAX, ways = [];
  var raw = Array.isArray(f.ways) ? f.ways : (f.ways ? [f.ways] : []);
  raw.slice(0, 10).forEach(function (w) { var n = VOLUNTEER.WAYS[String(w).toLowerCase().slice(0, 20)]; if (n && ways.indexOf(n) < 0) ways.push(n); });
  var v = { name: s("name", M.name), email: s("email", M.email).toLowerCase(), phone: s("phone", M.phone),
            member: VOLUNTEER.MEMBER[s("member", 5).toLowerCase()] || "", ways: ways,
            availability: s("availability", M.availability), skills: s("skills", M.skills), notes: s("notes", M.notes) };
  if (!v.name) return { error: "Please tell us your name." };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email)) return { error: "That email address doesn't look right." };
  if (!v.ways.length && !v.notes) return { error: "Please choose at least one way you'd like to help, or tell us in the notes." };
  return v;
}

function volunteerNotify_(v) {
  var to = String(settings_()[SETTING_NAMES.volunteerEmail] || "").trim();
  if (!to || MailApp.getRemainingDailyQuota() < 1) return;
  var link = volunteerSheetUrl_();
  try {
    MailApp.sendEmail({
      to: to, replyTo: v.email, name: "BSAS website",
      subject: "Volunteer offer: " + v.name,
      body: "Someone offered to help on the BSAS website.\n\n" +
            "Name: " + v.name + "\nEmail: " + v.email + (v.phone ? "\nPhone: " + v.phone : "") +
            (v.member ? "\nBSAS member: " + v.member : "") + "\n" +
            "Would like to help with: " + (v.ways.length ? v.ways.join(", ") : "(not chosen; see notes)") + "\n" +
            (v.availability ? "Availability: " + v.availability + "\n" : "") +
            (v.skills ? "Skills and gear: " + v.skills + "\n" : "") +
            (v.notes ? "\nNotes:\n" + v.notes + "\n" : "") +
            "\nReply to this email to answer them directly." +
            (link ? "\n\nAll offers, and the Status column: " + link : "")
    });
  } catch (err) { console.error(err); }
}

function volunteerSheet_() {
  var link = String(settings_()[SETTING_NAMES.volunteerSheet] || "").trim(), id = fileId_(link), book, sh;
  book = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActive();
  sh = book.getSheetByName(VOLUNTEER.TAB) || (id ? book.getSheets()[0] : null);
  if (!sh) sh = book.insertSheet(VOLUNTEER.TAB);
  if (sh.getLastRow() === 0) {
    sh.appendRow(VOLUNTEER.COLUMNS); sh.setFrozenRows(1);
    try {
      sh.getRange("B2:B1000").setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(VOLUNTEER.STATUSES, true).setAllowInvalid(true).build());
    } catch (e) { /* the fake/limited Sheet has no validation: fine */ }
  }
  return sh;
}

function volunteerSheetUrl_() {
  var id = fileId_(settings_()[SETTING_NAMES.volunteerSheet]);
  return id ? "https://docs.google.com/spreadsheets/d/" + id + "/edit" : SpreadsheetApp.getActive().getUrl();
}

// The header row, with any column that's missing added at the end (so older sheets keep working).
function volunteerColumns_(sh) {
  var cols = sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), 1)).getValues()[0].map(function (c) { return String(c).trim(); });
  VOLUNTEER.COLUMNS.forEach(function (c) {
    if (cols.indexOf(c) < 0) { sh.getRange(1, cols.length + 1).setValue(c); cols.push(c); }
  });
  return cols;
}

/** Run once by hand: checks the Settings and the tab, and asks Google for the permissions. */
function checkVolunteerSetup() {
  var s = settings_();
  Logger.log(s[SETTING_NAMES.volunteerEmail] ? "Volunteer email: set." : "Volunteer email: NOT set (Settings tab, 'Volunteer email'). Offers are saved but nobody is emailed.");
  var sh = volunteerSheet_(); volunteerColumns_(sh);
  Logger.log("Volunteer offers: " + Math.max(sh.getLastRow() - 1, 0) + " rows in " + sh.getParent().getName() + ".");
  Logger.log("Emails left today: " + MailApp.getRemainingDailyQuota());
}

// A cell starting with = + - @ could run as a formula in Sheets. A leading apostrophe makes it plain text.
function volunteerSafe_(x) { return typeof x === "string" && /^[=+\-@]/.test(x) ? "'" + x : x; }
