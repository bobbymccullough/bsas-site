/**
 * BSAS: share the website's Google files to match the Role column.
 *
 * Lives in the same Apps Script project as members-signin.gs (the Members Sheet's script),
 * and uses its helpers. Every hour, and whenever you pick "BSAS website → Update sharing now",
 * it reads the Role column of the Members tab and:
 *   - shares each job's Google file (or folder, or the events calendar) with the people who have that job,
 *   - takes the sharing away again when the job is cleared from their row (or the row is deleted).
 * "admin" gets every job, plus the whole BSAS Website folder.
 *
 * It only ever takes away sharing that it added itself. Anyone you shared a file with by hand
 * keeps their access. The file owner is never touched.
 *
 * Safety brakes:
 *   - If the Members tab can't be read or has nobody on it, nothing changes.
 *   - If one run would take sharing away more than MAX_REMOVALS times, it adds what's needed but
 *     removes nothing, and says so in the "Sharing log" tab. Run confirmBigRemoval once if it's right.
 *
 * Every change is written to the "Sharing log" tab of the Members Sheet.
 * To set up, see "Automatic sharing" in SETUP.md.
 */

var SHARING = {
  // Google files the site reads. The Members Sheet, Loaner Sheet and permit folder come from
  // this Sheet itself and its Settings tab, so they aren't listed here.
  websiteFolder: "1-2LJgSI7KPD9U_jG96au8BfG5zImFMO5",                    // the "BSAS Website" Drive folder (admin)
  leadershipSheet: "1cvnfSK3IksApOoFuJvLUzKUoDoWQ_qqNYMm5oevuLZU",      // Website: Leadership
  linksSheet: "14oCqjqZr3F5k2dtPpG8neqJ4O3dboFkuwD2-xzJ3eOY",           // Website: Links
  faqSheet: "1nWrR16w4JPU-PeDQ1klXb7j_-5c0lybES4j7ixMW9HY",             // Website: FAQ
  photoFolder: "",                                                      // not needed: setupPhotos puts the photo folder and Sheet in the Settings tab
  calendarId: "51bed3853e38a6b5c2a0240b04ed735a3450069217dfe33cad52593610aa6f32@group.calendar.google.com", // events calendar
  MAX_REMOVALS: 5,
  LOG_TAB: "Sharing log",
  LOG_KEEP: 300
};

/* ---------------- What to run ---------------- */

/** Adds the "BSAS website" menu to the Members Sheet. Google runs this when the Sheet opens. */
function onOpen() {
  SpreadsheetApp.getUi().createMenu("BSAS website")
    .addItem("Update sharing now", "updateSharing")
    .addItem("Create outreach events now", "processOutreach")
    .addToUi();
}

/** Runs every hour once installSharingTrigger has been run, or from the menu. */
function updateSharing() { return syncSharing_(false); }

/** Run once by hand when the log says a big removal was held back and it's right. */
function confirmBigRemoval() { return syncSharing_(true); }

/** Run once by hand: makes updateSharing run every hour. Safe to run again. */
function installSharingTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === "updateSharing") ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger("updateSharing").timeBased().everyHours(1).create();
  Logger.log("Done. Sharing will be updated every hour.");
}

/* ---------------- The work ---------------- */

function syncSharing_(allowBig) {
  var people = peopleByJob_();
  if (!people) { log_([["held", "", "everything", "The Members tab has nobody on it, or no Email column. Nothing changed."]]); return []; }

  var props = PropertiesService.getScriptProperties();
  var added = JSON.parse(props.getProperty("SHARING_ADDED") || "{}");   // what this script shared: { thing key: [emails] }
  var me = clean_(Session.getEffectiveUser().getEmail());
  var plan = [], problems = [];

  things_().forEach(function (t) {
    if (!t.id) return;
    var want = {};
    t.jobs.forEach(function (j) { (people[j] || []).forEach(function (e) { want[e] = true; }); });
    var now;
    try { now = currentEditors_(t); }
    catch (err) { problems.push(["problem", "", t.name, "Couldn't open it: " + err.message]); return; }
    var mine = (added[t.key] || []).filter(function (e) { return !!e; });
    Object.keys(want).forEach(function (e) {
      if (e !== me && e !== now.owner && !now.editors[e]) plan.push({ t: t, email: e, add: true });
    });
    mine.forEach(function (e) {
      if (!want[e] && e !== me && e !== now.owner) plan.push({ t: t, email: e, add: false });
    });
    // Forget anyone who no longer has access (someone removed them by hand).
    added[t.key] = mine.filter(function (e) { return want[e] && now.editors[e]; });
  });

  var removals = plan.filter(function (p) { return !p.add; });
  var holdRemovals = !allowBig && removals.length > SHARING.MAX_REMOVALS;
  var rows = [];
  if (holdRemovals) rows.push(["held", "", removals.length + " removals",
    "More than " + SHARING.MAX_REMOVALS + " at once, so nothing was taken away. If that's right, run confirmBigRemoval once."]);

  plan.forEach(function (p) {
    var key = p.t.key;
    if (!p.add && holdRemovals) { added[key] = (added[key] || []).concat([p.email]); return; }  // keep tracking it
    try {
      if (p.add) { share_(p.t, p.email); added[key] = (added[key] || []).concat([p.email]); rows.push(["shared", p.email, p.t.name, "as Editor"]); }
      else { unshare_(p.t, p.email); rows.push(["removed", p.email, p.t.name, "job cleared"]); }
    } catch (err) {
      if (!p.add) added[key] = (added[key] || []).concat([p.email]);   // try again next time
      rows.push(["problem", p.email, p.t.name, friendly_(err)]);
    }
  });

  Object.keys(added).forEach(function (k) { if (!added[k].length) delete added[k]; });
  props.setProperty("SHARING_ADDED", JSON.stringify(added));
  // A problem (say, an email that isn't a Google account) is logged once, not every hour.
  var all = problems.concat(rows.filter(function (r) { return r[0] === "problem"; }));
  var seen = JSON.parse(props.getProperty("SHARING_PROBLEMS") || "[]"), nowSeen = [];
  all.forEach(function (r) { nowSeen.push(r.slice(1).join("|")); });
  props.setProperty("SHARING_PROBLEMS", JSON.stringify(nowSeen));
  rows = problems.concat(rows).filter(function (r) { return r[0] !== "problem" || seen.indexOf(r.slice(1).join("|")) < 0; });
  if (rows.length) log_(rows);
  toast_(rows.length ? rows.length + " change(s) or note(s): see the Sharing log tab." : "Sharing already matches the Role column.");
  return rows;
}

// { calendar: [emails], ..., admin: [emails] } from the Members tab, or null if it can't be read.
function peopleByJob_() {
  var t = readTab_("Members"), cols = t.columns.map(function (c) { return c.toLowerCase(); });
  var ei = cols.indexOf("email"), ri = cols.indexOf("role");
  if (ei < 0 || !t.rows.length) return null;
  var out = {};
  t.rows.forEach(function (r) {
    var email = clean_(r[ei]);
    if (!email || email.indexOf("@") < 0) return;
    jobsFrom_(ri >= 0 ? r[ri] : "").forEach(function (j) { (out[j] = out[j] || []).push(email); });
  });
  return out;
}

// Everything that gets shared, and which jobs get it.
function things_() {
  var s = settings_();
  return [
    { key: "folder:website", kind: "folder", name: "BSAS Website folder", id: SHARING.websiteFolder, jobs: ["admin"] },
    { key: "calendar", kind: "calendar", name: "Events calendar", id: SHARING.calendarId, jobs: ["calendar"] },
    { key: "calendar:members", kind: "calendar", name: "Member events calendar", id: (s[SETTING_NAMES.memberCalendar] || "").trim(), jobs: ["calendar"] },
    { key: "sheet:members", kind: "file", name: "Website: Members", id: SpreadsheetApp.getActive().getId(), jobs: ["membership"] },
    { key: "sheet:loaners", kind: "file", name: "Website: Loaner equipment", id: fileId_(s[SETTING_NAMES.loanerSheet]), jobs: ["loaners"] },
    { key: "folder:permit", kind: "folder", name: "Natchez Trace permit folder", id: folderId_(s[SETTING_NAMES.permitFolder]), jobs: ["permit"] },
    { key: "sheet:leadership", kind: "file", name: "Website: Leadership", id: SHARING.leadershipSheet, jobs: ["leadership"] },
    { key: "sheet:links", kind: "file", name: "Website: Links", id: SHARING.linksSheet, jobs: ["links"] },
    { key: "sheet:faq", kind: "file", name: "Website: FAQ", id: SHARING.faqSheet, jobs: ["faq"] },
    { key: "sheet:outreach", kind: "file", name: "Outreach requests", id: fileId_(s[SETTING_NAMES.outreachSheet]), jobs: ["outreach"] },
    { key: "sheet:etiquette", kind: "file", name: "Website: Star party etiquette", id: fileId_(s["etiquette sheet"]), jobs: ["etiquette"] },
    { key: "folder:photos", kind: "folder", name: "Photo gallery folder", id: folderId_(s["photo folder"]) || SHARING.photoFolder, jobs: ["photos"] },
    { key: "sheet:photos", kind: "file", name: "Website: Photos", id: fileId_(s["photo sheet"]), jobs: ["photos"] }
  ];
}

/* ---------------- Google Drive and Calendar ---------------- */

function driveItem_(t) { return t.kind === "folder" ? DriveApp.getFolderById(t.id) : DriveApp.getFileById(t.id); }

function currentEditors_(t) {
  var editors = {}, owner = "";
  if (t.kind === "calendar") {
    if (typeof Calendar === "undefined") throw new Error('turn on the "Google Calendar API" service (SETUP.md, Automatic sharing step B)');
    (Calendar.Acl.list(t.id).items || []).forEach(function (rule) {
      if (rule.scope && rule.scope.type === "user") {
        if (rule.role === "owner") owner = owner || clean_(rule.scope.value);
        if (rule.role === "writer" || rule.role === "owner") editors[clean_(rule.scope.value)] = true;
      }
    });
    return { editors: editors, owner: owner };
  }
  var item = driveItem_(t);
  item.getEditors().forEach(function (u) { editors[clean_(u.getEmail())] = true; });
  var o = item.getOwner(); owner = o ? clean_(o.getEmail()) : "";
  return { editors: editors, owner: owner };
}

function share_(t, email) {
  if (t.kind === "calendar") {
    Calendar.Acl.insert({ role: "writer", scope: { type: "user", value: email } }, t.id);
  } else {
    driveItem_(t).addEditor(email);   // Google emails them a "shared with you" note
  }
}

function unshare_(t, email) {
  if (t.kind === "calendar") Calendar.Acl.remove(t.id, "user:" + email);
  else driveItem_(t).removeEditor(email);
}

function friendly_(err) {
  var m = String(err && err.message || err);
  if (/invalid argument|not a valid|no account|does not have a google account|access denied/i.test(m))
    return "Google wouldn't share this with that email, most likely because it isn't a Google account " +
           "(folders need one). They can make a free one with this same email at accounts.google.com/signup " +
           "(choose \"Use your existing email\"), or give you a Gmail address for their row.";
  return m;
}

/* ---------------- The "Sharing log" tab ---------------- */

function toast_(text) {
  try { SpreadsheetApp.getActive().toast(text, "BSAS sharing", 8); } catch (e) { /* not open in a browser: fine */ }
}

function log_(rows) {
  var book = SpreadsheetApp.getActive(), sh = book.getSheetByName(SHARING.LOG_TAB);
  if (!sh) { sh = book.insertSheet(SHARING.LOG_TAB); sh.appendRow(["When", "What happened", "Email", "File", "Note"]); sh.setFrozenRows(1); }
  var when = new Date();
  rows.forEach(function (r) { Logger.log(r.join(" | ")); });
  // Newest at the top, just under the headings.
  sh.insertRowsAfter(1, rows.length);
  sh.getRange(2, 1, rows.length, 5).setValues(rows.map(function (r) { return [when].concat(r); }));
  var extra = sh.getLastRow() - 1 - SHARING.LOG_KEEP;
  if (extra > 0) sh.deleteRows(SHARING.LOG_KEEP + 2, extra);
}
