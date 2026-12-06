/**
 * BSAS: the members' photo gallery and the Photo of the month.
 *
 * Lives in the same Apps Script project as members-signin.gs (the Members Sheet's script),
 * and uses its helpers (sign-in pass, Settings tab, jobs). It adds four things the website asks for:
 *   gallery      anyone: the photos shown on the Gallery page, and the current Photo of the month
 *   photoUpload  signed-in members: add a photo (the website has already shrunk it, see below)
 *   photoList    people with the "photos" job: every photo, hidden ones too, and how full the space is
 *   photoAdmin   people with the "photos" job: Photo of the month, Keep, Hide/Show, Mirror, Remove
 *
 * Where things are kept (made by setupPhotos, run once):
 *   "Photo gallery" folder in the BSAS Website folder: two files per photo, a large copy
 *       (longest side 3200 pixels, good for the homepage banner on big screens) and a small
 *       one for the gallery grid. Both can be seen by anyone with the link, so the site can show them.
 *   "Website: Photos" Sheet: one row per photo. The photo officer can fix words here too.
 *       Tab "Photos" is the gallery. Tab "Removed" keeps the details of photos that were removed.
 *
 * The website shrinks every photo in the member's browser before sending it, so a 50 MB file
 * turns into about 2-4 MB here. The full-size original stays with the photographer (or on AstroBin,
 * which the form asks for).
 *
 * Space: the Settings tab's "Photo space (GB)" (3 to start) is the most the gallery may use.
 * After each upload, if the photos are over it, the oldest ones are removed until they're back
 * under 90% of it. A photo is never removed automatically if its Keep column says yes, or if it
 * has ever been Photo of the month (choosing it also ticks Keep). Removed photos go to the Drive
 * trash (Google keeps them there for 30 days) and their details move to the "Removed" tab.
 * People with the photos job get an email whenever that happens.
 *
 * To set up, see "Photo gallery" in SETUP.md.
 */

var PHOTOS = {
  COLUMNS: ["ID", "Added", "Title", "Credit", "Description", "Equipment and details", "Full size link",
            "Show", "Keep", "Photo of the month", "Mirror on homepage", "Uploaded by", "Width", "Height", "MB",
            "Large file", "Small file"],
  TAB: "Photos",
  REMOVED_TAB: "Removed",
  FOLDER_NAME: "Photo gallery",
  SHEET_NAME: "Website: Photos",
  DEFAULT_SPACE_GB: 3,
  MAX_MB: 12,              // largest upload the script accepts (after the website has shrunk it)
  PER_DAY: 15,             // photos one member can add per day
  AUTO_REMOVE_MAX: 25,     // never removes more than this many in one go; emails instead
  CACHE_KEY: "gallery:v1"
};

var PHOTO_SETTINGS = {
  sheet: "photo sheet",
  folder: "photo folder",
  space: "photo space (gb)",
  newPhotos: "new photos"      // "show" (default) or "wait" (the photo officer shows each one)
};

/* ---------------- Web app actions (called from doPost in members-signin.gs) ---------------- */

function handlePhotos_(req) {
  switch (req.action) {
    case "gallery":     return gallery_();
    case "photoUpload": return photoUpload_(req);
    case "photoList":   return photoList_(req.token);
    case "photoAdmin":  return photoAdmin_(req);
  }
  return null;
}

function gallery_() {
  var cache = CacheService.getScriptCache(), hit = cache.get(PHOTOS.CACHE_KEY);
  if (hit) return JSON.parse(hit);
  var where = photoPlaces_();
  if (!where) return { ok: false, error: "not-set-up", message: "The gallery isn't set up yet." };
  var rows = photoRows_(where.sheet).filter(function (p) { return p.show; });
  var out = { ok: true, photos: rows.map(publicPhoto_), potm: publicPhoto_(currentPotm_(rows)) };
  var text = JSON.stringify(out);
  if (text.length < 90000) cache.put(PHOTOS.CACHE_KEY, text, 300);
  return out;
}

function photoUpload_(req) {
  var who = checkPass_(req.token);
  if (!who) return signedOut_();
  var where = photoPlaces_();
  if (!where) return { ok: false, error: "not-set-up", message: "The gallery isn't set up yet. Ask the photo officer." };
  var f = req.photo || {};
  var title = text_(f.title, 120), credit = text_(f.credit, 120);
  if (!title || !credit) return { ok: false, error: "missing", message: "Please give the photo a title and say who to credit." };
  if (f.permission !== true) return { ok: false, error: "permission", message: "Please tick the box to say the club may show this photo." };
  var link = String(f.link || "").trim();
  if (link && !/^https?:\/\/[^\s<>"]+$/i.test(link)) return { ok: false, error: "bad-link", message: "The full-size link should start with https://" };
  if (!f.large || !f.small) return { ok: false, error: "no-photo", message: "The photo didn't come through. Please try again." };

  var large = Utilities.base64Decode(String(f.large)), small = Utilities.base64Decode(String(f.small));
  var mb = (large.length + small.length) / 1048576;
  if (mb > PHOTOS.MAX_MB) return { ok: false, error: "too-big", message: "That photo is still too big after shrinking. Please try a smaller copy." };
  if (!isJpeg_(large) || !isJpeg_(small)) return { ok: false, error: "bad-photo", message: "That doesn't look like a photo. Please try a JPEG or PNG." };

  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var rows = photoRows_(where.sheet), today = Utilities.formatDate(new Date(), "America/Chicago", "yyyy-MM-dd");
    var mine = rows.filter(function (p) { return p.uploadedBy === who.email && p.added === today; }).length;
    if (mine >= PHOTOS.PER_DAY && who.jobs.indexOf("photos") < 0)
      return { ok: false, error: "limit", message: "That's " + PHOTOS.PER_DAY + " photos today. Please add more tomorrow." };

    var id = "p" + Utilities.getUuid().replace(/-/g, "").slice(0, 9);   // starts with a letter so the Sheet never turns it into a number
    var base = today + " " + title.replace(/[\\\/:*?"<>|]+/g, " ").slice(0, 60) + " (" + id + ")";
    var lf = where.folder.createFile(Utilities.newBlob(large, "image/jpeg", base + " large.jpg"));
    var sf = where.folder.createFile(Utilities.newBlob(small, "image/jpeg", base + " small.jpg"));
    [lf, sf].forEach(function (file) { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); });
    var show = String(settings_()[PHOTO_SETTINGS.newPhotos] || "show").toLowerCase().indexOf("wait") < 0 || who.jobs.indexOf("photos") >= 0;
    var row = {
      "ID": id, "Added": today, "Title": title, "Credit": credit,
      "Description": text_(f.description, 2000), "Equipment and details": text_(f.details, 1000), "Full size link": link,
      "Show": show ? "yes" : "no", "Keep": "", "Photo of the month": "", "Mirror on homepage": "",
      "Uploaded by": who.email, "Width": +f.width || "", "Height": +f.height || "", "MB": Math.round(mb * 100) / 100,
      "Large file": lf.getId(), "Small file": sf.getId()
    };
    var sh = photoTab_(where.sheet);
    var cols = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(function (c) { return String(c).trim(); });
    sh.appendRow(cols.map(function (c) { return row[c] === undefined ? "" : row[c]; }));
    forgetGallery_();
    var space = makeSpace_(where, id);
    return { ok: true, id: id, shown: show, space: space.summary,
             message: show ? "Thanks! Your photo is in the gallery." : "Thanks! The photo officer will add it to the gallery soon." };
  } finally { lock.releaseLock(); }
}

function photoList_(token) {
  var who = photoOfficer_(token);
  if (who.error) return who;
  var where = photoPlaces_();
  if (!where) return { ok: false, error: "not-set-up", message: "The gallery isn't set up yet. Run setupPhotos in the Members Sheet's script." };
  var rows = photoRows_(where.sheet);
  return {
    ok: true,
    photos: rows.map(function (p) {
      var o = publicPhoto_(p); o.show = p.show; o.keep = p.keep; o.mb = p.mb; o.uploadedBy = p.uploadedBy; return o;
    }),
    potm: publicPhoto_(currentPotm_(rows.filter(function (p) { return p.show; }))),
    space: spaceSummary_(rows),
    sheetUrl: where.sheet.getUrl(), folderUrl: where.folder.getUrl()
  };
}

function photoAdmin_(req) {
  var who = photoOfficer_(req.token);
  if (who.error) return who;
  var where = photoPlaces_();
  if (!where) return { ok: false, error: "not-set-up", message: "The gallery isn't set up yet." };
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var sh = photoTab_(where.sheet), t = sheetTable_(sh), r = t.find(String(req.id || ""));
    if (r < 0) return { ok: false, error: "not-found", message: "That photo isn't in the Sheet any more. Reload the page." };
    var on = req.value === true || req.value === "yes";
    switch (req.op) {
      case "potm":
        var month = text_(req.month, 40) || Utilities.formatDate(new Date(), "America/Chicago", "MMMM yyyy");
        t.set(r, "Photo of the month", month); t.set(r, "Keep", "yes"); t.set(r, "Show", "yes"); break;
      case "keep":   t.set(r, "Keep", on ? "yes" : ""); break;
      case "show":   t.set(r, "Show", on ? "yes" : "no"); break;
      case "mirror": t.set(r, "Mirror on homepage", on ? "yes" : ""); break;
      case "remove": removePhotos_(where, [r], "Removed by " + (who.name || who.email)); break;
      default: return { ok: false, error: "bad-request" };
    }
    forgetGallery_();
    return { ok: true };
  } finally { lock.releaseLock(); }
}

/* ---------------- Space ---------------- */

/** Run by hand any time to see how full the gallery is (and make space if it's over). */
function checkPhotoSpace() {
  var where = photoPlaces_();
  if (!where) { Logger.log("The gallery isn't set up yet. Run setupPhotos first."); return; }
  var r = makeSpace_(where);
  Logger.log(r.summary.text + (r.removed.length ? " Removed: " + r.removed.join("; ") : ""));
  var used = DriveApp.getStorageUsed(), limit = DriveApp.getStorageLimit();
  if (limit > 0) Logger.log("Whole Google account: " + gb_(used) + " of " + gb_(limit) + " used (Gmail, Drive and Photos share this).");
}

function spaceSummary_(rows) {
  var limitGb = +String(settings_()[PHOTO_SETTINGS.space] || "").replace(/[^\d.]/g, "") || PHOTOS.DEFAULT_SPACE_GB;
  var usedMb = rows.reduce(function (s, p) { return s + (p.mb || 0); }, 0);
  var kept = rows.filter(isProtected_).reduce(function (s, p) { return s + (p.mb || 0); }, 0);
  var pct = Math.round(usedMb / (limitGb * 1024) * 100);
  return { usedMb: Math.round(usedMb), exactMb: usedMb, keptMb: Math.round(kept), limitGb: limitGb, percent: pct, photos: rows.length,
           text: "The gallery uses " + gb_(usedMb * 1048576) + " of its " + limitGb + " GB (" + pct + "%), " + rows.length + " photos." };
}

// If the photos are over the limit, removes the oldest unprotected ones until they're under 90% of it.
// justAdded: the photo that was just uploaded, which is never removed straight away.
function makeSpace_(where, justAdded) {
  var sh = photoTab_(where.sheet), rows = photoRows_(where.sheet), sum = spaceSummary_(rows);
  var limitMb = sum.limitGb * 1024, used = sum.exactMb, removed = [], picks = [];
  if (used > limitMb) {
    var candidates = rows.filter(function (p) { return !isProtected_(p) && p.id !== justAdded; })
      .sort(function (a, b) { return a.added < b.added ? -1 : a.added > b.added ? 1 : a.row - b.row; });
    for (var i = 0; i < candidates.length && used > limitMb * 0.9; i++) { picks.push(candidates[i]); used -= candidates[i].mb || 0; }
    var people = photoPeople_();
    if (picks.length > PHOTOS.AUTO_REMOVE_MAX) {
      tell_(people, "BSAS gallery is full", "The photo gallery is over its space (" + sum.text + ") but making room would remove " +
        picks.length + " photos at once, so nothing was removed. Please look at the Gallery page, tick Keep on photos to keep, " +
        "remove some by hand, or raise \"Photo space (GB)\" in the Members Sheet's Settings tab.");
      return { summary: sum, removed: [] };
    }
    if (picks.length) {
      removePhotos_(where, picks.map(function (p) { return p.row - 2; }), "Removed automatically to make space");
      removed = picks.map(function (p) { return p.title + " (" + p.credit + ", " + p.added + ")"; });
      forgetGallery_();
      tell_(people, "BSAS gallery: oldest photos removed to make space",
        "The gallery reached its space limit, so these photos were removed (oldest first, never ones marked Keep or past Photos of the month):\n\n- " +
        removed.join("\n- ") + "\n\nTheir details are on the \"Removed\" tab of the Website: Photos Sheet, and the files stay in the Google Drive trash for 30 days if one needs to come back.");
      sum = spaceSummary_(photoRows_(where.sheet));
    } else if (used > limitMb) {
      tell_(people, "BSAS gallery is full", "The photo gallery is over its space and every photo is marked Keep, so nothing could be removed. " +
        "Untick Keep on some photos, remove some on the Gallery page, or raise \"Photo space (GB)\" in the Members Sheet's Settings tab. " + sum.text);
    }
  }
  return { summary: sum, removed: removed };
}

// rowIdx: positions in the Photos tab, 0 = first photo row.
function removePhotos_(where, rowIdx, why) {
  var sh = photoTab_(where.sheet), t = sheetTable_(sh), gone = photoTab_(where.sheet, PHOTOS.REMOVED_TAB);
  var gcols = gone.getRange(1, 1, 1, Math.max(1, gone.getLastColumn())).getValues()[0].map(function (c) { return String(c).trim(); });
  rowIdx.slice().sort(function (a, b) { return b - a; }).forEach(function (i) {
    var rec = t.record(i);
    ["Large file", "Small file"].forEach(function (c) {
      try { if (rec[c]) DriveApp.getFileById(String(rec[c])).setTrashed(true); } catch (err) { console.error(err); }
    });
    rec["Removed"] = Utilities.formatDate(new Date(), "America/Chicago", "yyyy-MM-dd") + ": " + why;
    gone.appendRow(gcols.map(function (c) { return rec[c] === undefined ? "" : rec[c]; }));
    sh.deleteRow(i + 2);
  });
}

function isProtected_(p) { return p.keep || !!p.potm; }

/* ---------------- Setup ---------------- */

/** Run once by hand: makes the "Photo gallery" folder and the "Website: Photos" Sheet, and
 *  writes their links into this Sheet's Settings tab. Safe to run again: it reuses what's there. */
function setupPhotos() {
  var s = settings_();
  var parent = null;
  try { if (typeof SHARING !== "undefined" && SHARING.websiteFolder) parent = DriveApp.getFolderById(SHARING.websiteFolder); }
  catch (err) { Logger.log("Couldn't open the BSAS Website folder, so using My Drive: " + err.message); }

  var folder = null, fid = folderId_(s[PHOTO_SETTINGS.folder]);
  if (fid) folder = DriveApp.getFolderById(fid);
  else {
    folder = parent ? parent.createFolder(PHOTOS.FOLDER_NAME) : DriveApp.createFolder(PHOTOS.FOLDER_NAME);
    setSetting_("Photo folder", folder.getUrl());
  }

  var book, sid = fileId_(s[PHOTO_SETTINGS.sheet]);
  if (sid) book = SpreadsheetApp.openById(sid);
  else {
    book = SpreadsheetApp.create(PHOTOS.SHEET_NAME);
    if (parent) DriveApp.getFileById(book.getId()).moveTo(parent);
    setSetting_("Photo sheet", book.getUrl());
  }
  var tab = photoTab_(book), gone = photoTab_(book, PHOTOS.REMOVED_TAB);
  var first = book.getSheets()[0];
  if (first.getName() !== PHOTOS.TAB && first.getName() !== PHOTOS.REMOVED_TAB && first.getLastRow() === 0) book.deleteSheet(first);
  [tab, gone].forEach(function (sh) { sh.setFrozenRows(1); sh.getRange(1, 1, 1, sh.getLastColumn()).setFontWeight("bold"); });

  if (!s[PHOTO_SETTINGS.space]) setSetting_("Photo space (GB)", PHOTOS.DEFAULT_SPACE_GB);
  if (!s[PHOTO_SETTINGS.newPhotos]) setSetting_("New photos", "show");
  forgetGallery_();
  Logger.log("Photo folder: " + folder.getUrl());
  Logger.log("Photo Sheet: " + book.getUrl());
  Logger.log("Done. Both links are now in the Settings tab. Next: Deploy > Manage deployments > New version (SETUP.md).");
}

/* ---------------- Helpers ---------------- */

function photoPlaces_() {
  var s = settings_(), sid = fileId_(s[PHOTO_SETTINGS.sheet]), fid = folderId_(s[PHOTO_SETTINGS.folder]);
  if (!sid || !fid) return null;
  return { sheet: SpreadsheetApp.openById(sid), folder: DriveApp.getFolderById(fid) };
}

// The Photos (or Removed) tab, made with the right column headings if it isn't there yet.
// Headings that are missing are added at the end, so older Sheets keep working.
function photoTab_(book, name) {
  name = name || PHOTOS.TAB;
  var want = name === PHOTOS.REMOVED_TAB ? PHOTOS.COLUMNS.concat(["Removed"]) : PHOTOS.COLUMNS;
  var sh = book.getSheetByName(name) || book.insertSheet(name);
  var have = sh.getLastColumn() ? sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(function (c) { return String(c).trim(); }) : [];
  var missing = want.filter(function (c) { return have.indexOf(c) < 0; });
  if (missing.length) sh.getRange(1, have.length + 1, 1, missing.length).setValues([missing]);
  return sh;
}

// Reads and writes one tab by column heading.
function sheetTable_(sh) {
  var v = sh.getDataRange().getValues(), cols = v[0].map(function (c) { return String(c).trim(); });
  return {
    find: function (id) { for (var i = 1; i < v.length; i++) if (String(v[i][cols.indexOf("ID")]) === id && id) return i - 1; return -1; },
    record: function (i) { var o = {}; cols.forEach(function (c, k) { o[c] = v[i + 1][k]; }); return o; },
    set: function (i, col, val) { var k = cols.indexOf(col); if (k >= 0) { sh.getRange(i + 2, k + 1).setValue(val); v[i + 1][k] = val; } }
  };
}

function photoRows_(book) {
  var sh = photoTab_(book), v = sh.getDataRange().getDisplayValues();
  var cols = v[0].map(function (c) { return String(c).trim().toLowerCase(); });
  function get(r, name) { var k = cols.indexOf(name.toLowerCase()); return k >= 0 ? String(r[k]).trim() : ""; }
  var out = [];
  for (var i = 1; i < v.length; i++) {
    var r = v[i], large = get(r, "Large file");
    if (!large) continue;
    out.push({
      row: i + 1, id: get(r, "ID"), added: isoDate_(get(r, "Added")), title: get(r, "Title"), credit: get(r, "Credit"),
      description: get(r, "Description"), details: get(r, "Equipment and details"), link: get(r, "Full size link"),
      show: !/^(no|n|hide|hidden|false|wait)$/i.test(get(r, "Show")), keep: yes_(get(r, "Keep")),
      potm: get(r, "Photo of the month"), mirror: yes_(get(r, "Mirror on homepage")),
      uploadedBy: clean_(get(r, "Uploaded by")), width: +get(r, "Width") || 0, height: +get(r, "Height") || 0,
      mb: +get(r, "MB") || 0, large: fileId_(large) || large, small: fileId_(get(r, "Small file")) || get(r, "Small file")
    });
  }
  return out.sort(function (a, b) { return a.added < b.added ? 1 : a.added > b.added ? -1 : b.row - a.row; });
}

// The Photo of the month: the row whose month is the latest (e.g. "December 2026").
function currentPotm_(rows) {
  var best = null, bestT = -Infinity;
  rows.forEach(function (p) {
    if (!p.potm) return;
    var t = Date.parse("1 " + p.potm);
    if (isNaN(t)) t = Date.parse(p.potm);
    if (isNaN(t)) t = 0;
    if (t > bestT || (t === bestT && best && p.row > best.row)) { best = p; bestT = t; }
  });
  return best;
}

function publicPhoto_(p) {
  if (!p) return null;
  return { id: p.id, added: p.added, title: p.title, credit: p.credit, description: p.description, details: p.details,
           link: p.link, potm: p.potm, mirror: p.mirror, width: p.width, height: p.height, large: p.large, small: p.small };
}

function photoOfficer_(token) {
  var who = checkPass_(token);
  if (!who) return signedOut_();
  if (who.jobs.indexOf("photos") < 0) return { ok: false, error: "not-allowed", message: "Only the photo officer can do that." };
  return who;
}

// Emails of everyone with the photos job (admins included).
function photoPeople_() {
  var t = readTab_("Members"), cols = t.columns.map(function (c) { return c.toLowerCase(); });
  var ei = cols.indexOf("email"), ri = cols.indexOf("role");
  if (ei < 0 || ri < 0) return [];
  return t.rows.filter(function (r) { return jobsFrom_(r[ri]).indexOf("photos") >= 0 && clean_(r[ei]); })
               .map(function (r) { return clean_(r[ei]); });
}

function tell_(emails, subject, body) {
  if (!emails.length) { console.log(subject + ": " + body); return; }
  try { MailApp.sendEmail({ to: emails.join(","), subject: subject, name: "BSAS website", body: body + "\n\nBSAS website" }); }
  catch (err) { console.error(err); }
}

function setSetting_(name, value) {
  var sh = SpreadsheetApp.getActive().getSheetByName("Settings");
  if (!sh) { sh = SpreadsheetApp.getActive().insertSheet("Settings"); sh.appendRow(["Setting", "Value"]); }
  var v = sh.getDataRange().getValues();
  for (var i = 1; i < v.length; i++) {
    if (String(v[i][0]).trim().toLowerCase() === name.toLowerCase()) { sh.getRange(i + 1, 2).setValue(value); return; }
  }
  sh.appendRow([name, value]);
}

function forgetGallery_() { CacheService.getScriptCache().remove(PHOTOS.CACHE_KEY); }
function isJpeg_(bytes) { return bytes.length > 3 && (bytes[0] & 255) === 0xFF && (bytes[1] & 255) === 0xD8; }
function yes_(v) { return /^(yes|y|true|keep|x|✓|✔)$/i.test(String(v || "").trim()); }
function text_(v, max) { return String(v == null ? "" : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim().slice(0, max); }
function gb_(bytes) { return bytes >= 1073741824 ? (bytes / 1073741824).toFixed(1) + " GB" : Math.round(bytes / 1048576) + " MB"; }
function isoDate_(v) {
  if (/^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0, 10);
  var d = new Date(v);
  return isNaN(d) ? v : Utilities.formatDate(d, "America/Chicago", "yyyy-MM-dd");
}
