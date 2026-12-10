/**
 * BSAS: members-only sign-in for the website.
 *
 * How it works:
 *   1. A member types their email on the website's Members page.
 *   2. This script checks it against the "Members" tab of the Sheet it lives in.
 *      If it's there, it emails a 6-digit code (good for 10 minutes).
 *   3. The member types the code. The script hands back a sign-in pass that lasts 30 days.
 *   4. With that pass, the Members page asks this script for the members-only content:
 *      the "Loaner equipment" tab and the Natchez Trace permit file from Drive.
 *
 * Nothing members-only is stored in the website itself. Take someone off the Members tab and
 * their pass stops working straight away. Their officer jobs are read fresh each time.
 *
 * The Members Sheet's tabs:
 *   Members   Email | Name | Role
 *             Role is left blank for members. Officers get one or more jobs, separated
 *             by commas: calendar, membership, loaners, permit, leadership, links, faq, photos, outreach, etiquette.
 *             "admin" means every job. Jobs decide which cards the Site Admin page shows,
 *             and (with sharing-sync.gs) which Google files are shared with them.
 *   Settings  Setting | Value    (see SETTING_NAMES below)
 *
 * The loaner list can live in its own Sheet (Settings "Loaner sheet"), so the loan coordinator
 * can't see the member list. Its first tab is the list: first column = item name, other columns
 * shown as they are, a "Status" column gets a badge. If "Loaner sheet" is blank, the
 * "Loaner equipment" tab of this Sheet is used instead.
 * The permit can be one file ("Permit file") or a Drive folder ("Permit folder"): with a folder,
 * the newest file in it is the permit, so whoever looks after it just drops in each year's copy.
 *
 * Member profiles and the directory live in profiles.gs, in this same project (see "Member profiles" in SETUP.md).
 * The photo gallery lives in photos.gs, in this same project (see "Photo gallery" in SETUP.md).
 *
 * To set up, see "Members sign-in" in SETUP.md. Nothing in this file needs changing.
 */

var SIGNIN = {
  CODE_MINUTES: 10,          // how long an emailed code works
  CODE_TRIES: 5,             // wrong guesses allowed before the code is cancelled
  RESEND_SECONDS: 60,        // wait before another code can be sent to the same email
  PASS_DAYS: 30,             // how long a member stays signed in
  CLUB_NAME: "BSAS (Barnard-Seyfert Astronomical Society)"
};

var JOBS = ["calendar", "membership", "loaners", "permit", "leadership", "links", "faq", "photos", "outreach", "etiquette"];

var SETTING_NAMES = {
  permit: "permit file",           // Drive link (or ID) of the Natchez Trace permit
  permitFolder: "permit folder",   // or: a Drive folder; the newest file in it is the permit
  loanerSheet: "loaner sheet",     // link to the separate Loaner equipment Sheet (blank = tab in this Sheet)
  permitNote: "permit note",       // optional words shown above the permit button
  loanContact: "loan contact",     // email for loan requests
  loanNote: "loan note",           // optional words shown above the loaner list
  statusHours: "status hours before start", // public: hours before an event's start that its status is posted (default 3)
  memberCalendar: "member calendar", // ID of the private "BSAS Member Events" calendar (members-only events)
  outreachEmail: "outreach email",  // who is emailed about new event requests (star party, talk, etc.) (outreach.gs); never put it in the website
  outreachSheet: "outreach sheet",  // optional link to a separate Sheet for the requests (blank = a tab in this Sheet)
  volunteerEmail: "volunteer email", // who is emailed about new volunteer offers (volunteer.gs); never put it in the website
  volunteerSheet: "volunteer sheet", // optional link to a separate Sheet for the offers (blank = a tab in this Sheet)
  feedbackEmail: "feedback email",   // who is emailed about new feedback from the Meet us page (feedback.gs); never put it in the website
  feedbackSheet: "feedback sheet"    // optional link to a separate Sheet for the feedback (blank = a tab in this Sheet)
};

/* ---------------- Web app entry points ---------------- */

function doGet() {
  return json_({ ok: true, service: "BSAS members sign-in" });
}

function doPost(e) {
  var req;
  try { req = JSON.parse((e && e.postData && e.postData.contents) || "{}"); }
  catch (err) { return json_({ ok: false, error: "bad-request" }); }
  try {
    switch (req.action) {
      case "requestCode": return json_(requestCode_(req.email));
      case "verifyCode":  return json_(verifyCode_(req.email, req.code));
      case "content":     return json_(content_(req.token));
      case "permit":      return json_(permit_(req.token));
      case "events":      return json_(events_(req.token));
      case "settings":    return json_(publicSettings_());
      // The public "Request an event" form (outreach.gs, if it's been added to this project).
      case "outreach":
        return json_(typeof handleOutreach_ === "function" ? handleOutreach_(req) : { ok: false, error: "not-set-up", message: "The request form isn't switched on yet. Please email us instead." });
      // The public feedback form on the Meet us page (feedback.gs, if it's been added to this project).
      case "feedback":
        return json_(typeof handleFeedback_ === "function" ? handleFeedback_(req) : { ok: false, error: "not-set-up", message: "The feedback form isn't switched on yet. Please email us instead." });
      // The public volunteer form (volunteer.gs, if it's been added to this project).
      case "volunteer":
        return json_(typeof handleVolunteer_ === "function" ? handleVolunteer_(req) : { ok: false, error: "not-set-up", message: "The volunteer form isn't switched on yet. Please email us instead." });
      default:
        // Loaner equipment page and reservations (equipment.gs, if it's been added to this project).
        var equipment = typeof handleEquipment_ === "function" ? handleEquipment_(req) : null;
        if (equipment) return json_(equipment);
        // Star party etiquette and guidelines page (etiquette.gs, if it's been added to this project).
        var etiquette = typeof handleEtiquette_ === "function" ? handleEtiquette_(req) : null;
        if (etiquette) return json_(etiquette);
        // Member profiles and the directory (profiles.gs, if it's been added to this project).
        var profiles = typeof handleProfiles_ === "function" ? handleProfiles_(req) : null;
        if (profiles) return json_(profiles);
        // The photo gallery (photos.gs, if it's been added to this project) handles its own actions.
        var photos = typeof handlePhotos_ === "function" ? handlePhotos_(req) : null;
        return json_(photos || { ok: false, error: "bad-request" });
    }
  } catch (err) {
    console.error(err);
    return json_({ ok: false, error: "server", message: "Something went wrong. Please try again later." });
  }
}

/* ---------------- Steps ---------------- */

function requestCode_(email) {
  email = clean_(email);
  var sent = { ok: true, message: "If that email is on the member list, a code is on its way. Check your inbox (and spam)." };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, error: "bad-email", message: "That doesn't look like an email address." };
  var member = findMember_(email);
  if (!member) return sent;                       // same answer either way, so the list can't be guessed
  var cache = CacheService.getScriptCache(), key = keyFor_(email);
  if (cache.get("wait:" + key)) return { ok: false, error: "wait", message: "A code was just sent. Please wait a minute before asking again." };
  if (MailApp.getRemainingDailyQuota() < 1) return { ok: false, error: "quota", message: "The sign-in email limit for today has been reached. Please try again tomorrow." };

  var code = String(100000 + secureInt_(900000));
  cache.put("code:" + key, JSON.stringify({ h: hash_(email + "|" + code), n: 0 }), SIGNIN.CODE_MINUTES * 60);
  cache.put("wait:" + key, "1", SIGNIN.RESEND_SECONDS);
  MailApp.sendEmail({
    to: email,
    subject: "Your BSAS sign-in code: " + code,
    name: "BSAS website",
    body: "Hi" + (member.name ? " " + member.name : "") + ",\n\n" +
          "Your code for the BSAS members area is: " + code + "\n\n" +
          "It works for " + SIGNIN.CODE_MINUTES + " minutes. If you didn't ask for it, you can ignore this email.\n\n" +
          SIGNIN.CLUB_NAME
  });
  return sent;
}

function verifyCode_(email, code) {
  email = clean_(email); code = String(code || "").replace(/\D/g, "");
  var cache = CacheService.getScriptCache(), key = "code:" + keyFor_(email);
  var saved = cache.get(key);
  var expired = { ok: false, error: "expired", message: "That code has expired or was used up. Ask for a new one." };
  if (!saved) return expired;
  saved = JSON.parse(saved);
  if (saved.n >= SIGNIN.CODE_TRIES) { cache.remove(key); return expired; }
  if (code.length !== 6 || hash_(email + "|" + code) !== saved.h) {
    saved.n++;
    if (saved.n >= SIGNIN.CODE_TRIES) cache.remove(key);
    else cache.put(key, JSON.stringify(saved), SIGNIN.CODE_MINUTES * 60);
    return { ok: false, error: "wrong-code", message: "That code isn't right. Check the latest email and try again." };
  }
  cache.remove(key);
  var member = findMember_(email);
  if (!member) return { ok: false, error: "not-member", message: "That email is no longer on the member list." };
  var exp = Date.now() + SIGNIN.PASS_DAYS * 864e5;
  return { ok: true, token: makePass_(email, exp), expires: exp, name: member.name, role: member.role, jobs: member.jobs };
}

/** Settings anyone may read (no sign-in): only the status deadline, in hours before an event starts. */
function publicSettings_() {
  var h = parseFloat(String(settings_()[SETTING_NAMES.statusHours] || "").replace(/[^\d.]/g, ""));
  return { ok: true, statusHours: h > 0 && h <= 72 ? h : 3 };
}

function content_(token) {
  var who = checkPass_(token);
  if (!who) return signedOut_();
  var s = settings_(), L = loaners_(s);
  return {
    ok: true, email: who.email, name: who.name, role: who.role, jobs: who.jobs,
    loaners: { note: L.note, contact: L.contact, columns: L.columns, rows: L.rows },
    permit: { available: !!permitFile_(s), note: s[SETTING_NAMES.permitNote] || "" }
  };
}

/**
 * Members-only events, from the private "BSAS Member Events" calendar (Settings "Member calendar").
 * Only signed-in members get them: the calendar is never public, so addresses stay private.
 * Returned in the same shape as Google's public calendar answer, so the website reads both alike.
 */
function events_(token) {
  var who = checkPass_(token);
  if (!who) return signedOut_();
  var id = (settings_()[SETTING_NAMES.memberCalendar] || "").trim();
  if (!id) return { ok: true, items: [] };
  var cal = CalendarApp.getCalendarById(id);
  if (!cal) return { ok: false, error: "no-calendar", message: "The member calendar can't be opened. Ask an officer." };
  var from = new Date(Date.now() - 864e5), to = new Date(Date.now() + 400 * 864e5);
  var items = cal.getEvents(from, to).map(function (e) {
    var allDay = e.isAllDayEvent();
    var item = {
      id: "m" + String(e.getId()).split("@")[0].replace(/[^a-z0-9]/gi, "").toLowerCase(),
      summary: e.getTitle(), location: e.getLocation() || "", description: e.getDescription() || ""
    };
    if (allDay) {
      item.start = { date: Utilities.formatDate(e.getAllDayStartDate(), "America/Chicago", "yyyy-MM-dd") };
      item.end = { date: Utilities.formatDate(e.getAllDayEndDate(), "America/Chicago", "yyyy-MM-dd") };
    } else {
      item.start = { dateTime: e.getStartTime().toISOString() };
      item.end = { dateTime: e.getEndTime().toISOString() };
    }
    return item;
  });
  return { ok: true, items: items };
}

function permit_(token) {
  var who = checkPass_(token);
  if (!who) return signedOut_();
  var file = permitFile_(settings_());
  if (!file) return { ok: false, error: "no-permit", message: "The permit hasn't been added yet. Ask an officer." };
  var blob = file.getBlob();
  return { ok: true, name: file.getName(), mimeType: blob.getContentType(), data: Utilities.base64Encode(blob.getBytes()) };
}

/* ---------------- Sign-in pass ---------------- */

// A pass is "email|expiry" plus a signature only this script can make.
function makePass_(email, exp) {
  var body = b64_(email + "|" + exp);
  return body + "." + sign_(body);
}

// Returns the member if the pass is genuine, not expired, and the email is still on the list.
function checkPass_(token) {
  var parts = String(token || "").split(".");
  if (parts.length !== 2 || sign_(parts[0]) !== parts[1]) return null;
  var raw = Utilities.newBlob(Utilities.base64DecodeWebSafe(parts[0])).getDataAsString().split("|");
  if (raw.length !== 2 || !(+raw[1] > Date.now())) return null;
  return findMember_(raw[0]);
}

function sign_(text) {
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(text, secret_())).replace(/=+$/, "");
}

function secret_() {
  var p = PropertiesService.getScriptProperties(), s = p.getProperty("PASS_SECRET");
  if (!s) { s = Utilities.getUuid() + Utilities.getUuid(); p.setProperty("PASS_SECRET", s); }
  return s;
}

/** Run this by hand to sign everyone out (every pass stops working). */
function signEveryoneOut() {
  PropertiesService.getScriptProperties().deleteProperty("PASS_SECRET");
  Logger.log("Done. Everyone will need a new code to sign in.");
}

/** Run this by hand once after setup: it checks the tabs and asks Google for the permissions. */
function checkSetup() {
  var m = readTab_("Members");
  Logger.log("Members tab: " + m.rows.length + " people. Columns: " + m.columns.join(", "));
  var ri = m.columns.map(function (c) { return c.toLowerCase(); }).indexOf("role");
  var counts = {};
  m.rows.forEach(function (r) { jobsFrom_(ri >= 0 ? r[ri] : "").forEach(function (j) { counts[j] = (counts[j] || 0) + 1; }); });
  Logger.log("Officer jobs: " + (JOBS.map(function (j) { return j + " " + (counts[j] || 0); }).join(", ")));
  var s = settings_(), L = loaners_(s);
  Logger.log("Loaner list (" + L.from + "): " + L.rows.length + " items.");
  var f = permitFile_(s);
  Logger.log(f ? "Permit: " + f.getName() : "Permit: not set (Settings tab, 'Permit folder' or 'Permit file').");
  var mc = (s[SETTING_NAMES.memberCalendar] || "").trim();
  if (!mc) Logger.log("Member calendar: not set (Settings tab, 'Member calendar').");
  else {
    var mcal = CalendarApp.getCalendarById(mc);
    Logger.log(mcal ? "Member calendar: " + mcal.getName() : "Member calendar: can't be opened. Check the ID in the Settings tab.");
  }
  Logger.log("Emails left today: " + MailApp.getRemainingDailyQuota());
  secret_();
}

/* ---------------- Sheet helpers ---------------- */

function findMember_(email) {
  email = clean_(email);
  if (!email) return null;
  var t = readTab_("Members"), cols = t.columns.map(function (c) { return c.toLowerCase(); });
  var ei = cols.indexOf("email"), ni = cols.indexOf("name"), ri = cols.indexOf("role");
  if (ei < 0) throw new Error('The Members tab needs an "Email" column.');
  for (var i = 0; i < t.rows.length; i++) {
    if (clean_(t.rows[i][ei]) === email) {
      var jobs = jobsFrom_(ri >= 0 ? t.rows[i][ri] : "");
      return { email: email, name: ni >= 0 ? String(t.rows[i][ni]).trim() : "",
               role: jobs.length ? "admin" : "member", jobs: jobs };
    }
  }
  return null;
}

// "Calendar, loaners" -> ["calendar", "loaners"]. "admin" -> every job. Unknown words are ignored.
function jobsFrom_(cell) {
  var words = String(cell || "").toLowerCase().split(/[\s,;\/+&]+/).filter(String);
  if (words.indexOf("admin") >= 0) return ["admin"].concat(JOBS);
  var aliases = { loaner: "loaners", loan: "loaners", loans: "loaners", members: "membership", member_list: "membership",
                  events: "calendar", photo: "photos", officers: "leadership", board: "leadership", permits: "permit", link: "links", resources: "links", faqs: "faq", questions: "faq", talks: "outreach", talk: "outreach", starparty: "etiquette", guidelines: "etiquette" };
  var out = [];
  words.forEach(function (w) { w = aliases[w] || w; if (JOBS.indexOf(w) >= 0 && out.indexOf(w) < 0) out.push(w); });
  return out;
}

function loaners_(s) {
  var link = s[SETTING_NAMES.loanerSheet], id = fileId_(link);
  var note = s[SETTING_NAMES.loanNote] || "", contact = s[SETTING_NAMES.loanContact] || "";
  if (!id) { var t = readTab_("Loaner equipment"); t.note = note; t.contact = contact; t.from = "tab in this Sheet"; return t; }
  var book = SpreadsheetApp.openById(id), list = book.getSheetByName("Loaner equipment") || book.getSheets()[0];
  var t2 = tableOf_(list);
  var own = book.getSheetByName("Settings");     // the loaner Sheet can carry its own contact and note
  if (own) {
    var os = {};
    tableOf_(own).rows.forEach(function (r) { if (r[0]) os[String(r[0]).trim().toLowerCase()] = String(r[1] || "").trim(); });
    note = os[SETTING_NAMES.loanNote] || note; contact = os[SETTING_NAMES.loanContact] || contact;
  }
  t2.note = note; t2.contact = contact; t2.from = "Sheet " + book.getName();
  return t2;
}

function permitFile_(s) {
  var folderId = folderId_(s[SETTING_NAMES.permitFolder]) || folderId_(s[SETTING_NAMES.permit]);
  if (folderId) {
    var it = DriveApp.getFolderById(folderId).getFiles(), newest = null;
    while (it.hasNext()) { var f = it.next(); if (!newest || f.getLastUpdated() > newest.getLastUpdated()) newest = f; }
    if (newest) return newest;
  }
  var id = fileId_(s[SETTING_NAMES.permit]);
  return id ? DriveApp.getFileById(id) : null;
}

function readTab_(name) {
  return tableOf_(SpreadsheetApp.getActive().getSheetByName(name));
}

function tableOf_(sh) {
  if (!sh) return { columns: [], rows: [] };
  var v = sh.getDataRange().getDisplayValues();
  if (!v.length) return { columns: [], rows: [] };
  var columns = v[0].map(function (c) { return String(c).trim(); });
  var rows = v.slice(1).filter(function (r) { return r.some(function (c) { return String(c).trim() !== ""; }); });
  return { columns: columns, rows: rows };
}

function settings_() {
  var t = readTab_("Settings"), out = {};
  t.rows.forEach(function (r) { if (r[0]) out[String(r[0]).trim().toLowerCase()] = String(r[1] || "").trim(); });
  return out;
}

/* ---------------- Small helpers ---------------- */

function folderId_(v) {
  var m = String(v || "").trim().match(/\/folders\/([\w-]{20,})/);
  return m ? m[1] : "";
}
function fileId_(v) {
  v = String(v || "").trim();
  var m = v.match(/\/d\/([\w-]{20,})/) || v.match(/[?&]id=([\w-]{20,})/) || v.match(/^([\w-]{20,})$/);
  return m ? m[1] : "";
}
function clean_(email) { return String(email || "").trim().toLowerCase(); }
function keyFor_(email) { return hash_("k|" + email).slice(0, 40); }
function hash_(text) {
  return Utilities.computeHmacSha256Signature(text, secret_()).map(function (b) { return ((b & 255) + 256).toString(16).slice(1); }).join("");
}
function b64_(text) { return Utilities.base64EncodeWebSafe(text).replace(/=+$/, ""); }
function secureInt_(max) {
  // Utilities.getUuid() is random enough for a 6-digit code that only works for 10 minutes.
  return parseInt(Utilities.getUuid().replace(/-/g, "").slice(0, 12), 16) % max;
}
function signedOut_() { return { ok: false, error: "signed-out", message: "Please sign in again." }; }
function json_(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }
