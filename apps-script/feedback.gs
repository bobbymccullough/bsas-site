/**
 * BSAS: feedback messages from the form on the website's "Meet us" page (meet-us.html).
 *
 * Lives in the same Apps Script project as members-signin.gs, next to outreach.gs and volunteer.gs
 * (it reuses a few helpers from members-signin.gs; it does not need the others).
 *
 *   1. Anyone fills in the public form. No sign-in is needed. members-signin.gs hands it to handleFeedback_ below.
 *   2. The message becomes a new row, Status "New", in the "Feedback" tab, and an email goes to the address in the
 *      Settings tab. The visitor's address is the email's Reply-to, so Reply answers them. No email address is
 *      kept in the website.
 *   3. Officers use the Status column to keep track (New / Replied / Done / No action). Nothing else is automatic.
 *
 * Who gets the email: the Settings row "Feedback email". To send one category somewhere else, add a row named
 * "Feedback email Club", "Feedback email Members", "Feedback email Website", "Feedback email Star Party",
 * "Feedback email Other Event" or "Feedback email Something Else". A category without its own row uses "Feedback email".
 * Either may hold several addresses separated by commas.
 *
 * Spam protection is the same as the other forms: a hidden "honeypot" field and a minimum fill-in time
 * (robots fail both silently), at most 3 messages per email per hour and 30 per hour overall, length
 * limits, and spreadsheet formulas are defused. Nothing is ever sent to the visitor.
 *
 * Settings rows: "Feedback email", optional per-category rows, "Feedback sheet" (optional link to a separate Sheet;
 * blank = a tab in this Sheet). To set up, see "Feedback from the Meet us page" in SETUP.md.
 */

var FEEDBACK = {
  TAB: "Feedback",
  COLUMNS: ["Received", "Status", "Category", "Name", "Email", "Phone", "Subject", "Message", "Follow-up note"],
  STATUSES: ["New", "Replied", "Done", "No action"],
  CATEGORIES: { club: "Club", members: "Member(s)", website: "Website", starparty: "Star Party", event: "Other Event", other: "Something Else" },
  MIN_FILL_SECONDS: 4,
  PER_EMAIL_PER_HOUR: 3,
  PER_HOUR: 30,
  MAX: { name: 100, email: 120, phone: 40, subject: 150, message: 3000 }
};

/** Called from doPost for action "feedback". Always answers { ok: true } for robots so they learn nothing. */
function handleFeedback_(req) {
  if (!req || req.action !== "feedback") return null;
  var f = req.fields || {};
  if (String(f.website || "").trim()) return { ok: true };
  var opened = +req.opened || 0, now = Date.now();
  if (opened && now - opened < FEEDBACK.MIN_FILL_SECONDS * 1000) return { ok: true };

  var v = feedbackClean_(f);
  if (v.error) return { ok: false, error: "invalid", message: v.error };

  var cache = CacheService.getScriptCache();
  var hourKey = Utilities.formatDate(new Date(), "America/Chicago", "yyyyMMddHH");
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var ek = "fb:e:" + keyFor_(v.email) + hourKey, ak = "fb:all:" + hourKey;
    var en = +(cache.get(ek) || 0), an = +(cache.get(ak) || 0);
    if (en >= FEEDBACK.PER_EMAIL_PER_HOUR || an >= FEEDBACK.PER_HOUR)
      return { ok: false, error: "busy", message: "We've had a lot of messages just now. Please try again in an hour, or email us instead." };
    cache.put(ek, String(en + 1), 3600); cache.put(ak, String(an + 1), 3600);

    var sh = feedbackSheet_(), cols = feedbackColumns_(sh);
    var row = { "Received": new Date(), "Status": "New", "Category": v.category, "Name": v.name, "Email": v.email, "Phone": v.phone,
                "Subject": v.subject, "Message": v.message, "Follow-up note": "" };
    sh.appendRow(cols.map(function (c) { return c in row ? feedbackSafe_(row[c]) : ""; }));
  } finally { lock.releaseLock(); }

  feedbackNotify_(v);
  return { ok: true };
}

function feedbackClean_(f) {
  function s(k, max) { return String(f[k] == null ? "" : f[k]).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim().slice(0, max); }
  var M = FEEDBACK.MAX;
  var v = { category: FEEDBACK.CATEGORIES[s("category", 20).toLowerCase()] || "",
            name: s("name", M.name), email: s("email", M.email).toLowerCase(), phone: s("phone", M.phone),
            subject: s("subject", M.subject).replace(/[\r\n]+/g, " "), message: s("message", M.message) };
  if (!v.category) return { error: "Please choose what your message is about." };
  if (!v.name) return { error: "Please tell us your name." };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email)) return { error: "That email address doesn't look right." };
  if (!v.subject) return { error: "Please add a subject." };
  if (!v.message) return { error: "Please write a message." };
  return v;
}

// The address for this category: its own Settings row if there is one, else "Feedback email".
function feedbackRecipient_(category) {
  var s = settings_(), base = SETTING_NAMES.feedbackEmail;
  var own = String(s[base + " " + String(category).toLowerCase().replace("(s)", "s")] || "").trim();
  return own || String(s[base] || "").trim();
}

function feedbackNotify_(v) {
  var to = feedbackRecipient_(v.category);
  if (!to || MailApp.getRemainingDailyQuota() < 1) return;
  var link = feedbackSheetUrl_();
  try {
    MailApp.sendEmail({
      to: to, replyTo: v.email, name: "BSAS website",
      subject: "Feedback (" + v.category + "): " + v.subject,
      body: "Someone sent feedback on the BSAS website (Meet us page).\n\n" +
            "About: " + v.category + "\nName: " + v.name + "\nEmail: " + v.email + (v.phone ? "\nPhone: " + v.phone : "") + "\n" +
            "Subject: " + v.subject + "\n\n" + v.message + "\n" +
            "\nReply to this email to answer them directly." +
            (link ? "\n\nAll feedback, and the Status column: " + link : "")
    });
  } catch (err) { console.error(err); }
}

function feedbackSheet_() {
  var link = String(settings_()[SETTING_NAMES.feedbackSheet] || "").trim(), id = fileId_(link), book, sh;
  book = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActive();
  sh = book.getSheetByName(FEEDBACK.TAB) || (id ? book.getSheets()[0] : null);
  if (!sh) sh = book.insertSheet(FEEDBACK.TAB);
  if (sh.getLastRow() === 0) {
    sh.appendRow(FEEDBACK.COLUMNS); sh.setFrozenRows(1);
    try {
      sh.getRange("B2:B1000").setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(FEEDBACK.STATUSES, true).setAllowInvalid(true).build());
    } catch (e) { /* the fake/limited Sheet has no validation: fine */ }
  }
  return sh;
}

function feedbackSheetUrl_() {
  var id = fileId_(settings_()[SETTING_NAMES.feedbackSheet]);
  return id ? "https://docs.google.com/spreadsheets/d/" + id + "/edit" : SpreadsheetApp.getActive().getUrl();
}

// The header row, with any column that's missing added at the end (so older sheets keep working).
function feedbackColumns_(sh) {
  var cols = sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), 1)).getValues()[0].map(function (c) { return String(c).trim(); });
  FEEDBACK.COLUMNS.forEach(function (c) {
    if (cols.indexOf(c) < 0) { sh.getRange(1, cols.length + 1).setValue(c); cols.push(c); }
  });
  return cols;
}

/** Run once by hand: checks the Settings and the tab, and asks Google for the permissions. */
function checkFeedbackSetup() {
  var s = settings_();
  Logger.log(s[SETTING_NAMES.feedbackEmail] ? "Feedback email: set." : "Feedback email: NOT set (Settings tab, 'Feedback email'). Messages are saved but nobody is emailed (unless every category has its own row).");
  var sh = feedbackSheet_(); feedbackColumns_(sh);
  Logger.log("Feedback: " + Math.max(sh.getLastRow() - 1, 0) + " rows in " + sh.getParent().getName() + ".");
  Logger.log("Emails left today: " + MailApp.getRemainingDailyQuota());
}

// A cell starting with = + - @ could run as a formula in Sheets. A leading apostrophe makes it plain text.
function feedbackSafe_(x) { return typeof x === "string" && /^[=+\-@]/.test(x) ? "'" + x : x; }
