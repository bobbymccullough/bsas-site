/**
 * BSAS: the members-only "Etiquette and Guidelines for BSAS Star Parties" page (etiquette.html).
 *
 * Lives in the same Apps Script project as members-signin.gs and uses its helpers. The words on the page are NOT in the
 * website: they come from a Google Sheet ("Website: Star party etiquette") that officers with the `etiquette` job (or
 * admins) edit. Changes show on the page within a minute or so. Only signed-in members are ever sent the text.
 *
 *   etiquette  a signed-in member: the rows of the Sheet, plus (for editors only) the link to open the Sheet
 *
 * The Sheet has one tab, "Etiquette", with the columns  Section | Location | Indent | Text. One row per line of text, in order.
 *   Section   a heading on the page, such as "Public Parties". Rows with the same Section are listed together, in the order
 *             they first appear. The Section "Intro" is the opening text, shown without a heading.
 *   Location  optional. Rows with a Location are grouped under that name as a bullet (Bowie Park, Bells Bend ...).
 *             To add a place, type its name here on each of its rows.
 *   Indent    0 = a bullet, 1 = a bullet under it, 2 = under that. Blank = 0. Type  p  for a plain paragraph (no bullet).
 *             On rows that have a Location, 0 is the first bullet under the place's name.
 *   Text      the words. **bold** and [link words](https://example.com) work. Blank Text rows are skipped.
 *
 * Settings tab row: "Etiquette sheet" = link to that Sheet (setupEtiquette fills it in). If it's missing, an "Etiquette" tab of this
 * Sheet is used. To set up, see "Star party etiquette page" in SETUP.md.
 */

var ETIQUETTE = {
  SHEET_NAME: "Website: Star party etiquette",
  TAB: "Etiquette",
  SETTING: "Etiquette sheet",
  COLUMNS: ["Section", "Location", "Indent", "Text"],
  MAX_ROWS: 400,
  MAX_TEXT: 1500
};

function handleEtiquette_(req) {
  if (req.action !== "etiquette") return null;
  var who = checkPass_(req.token);
  if (!who) return signedOut_();
  var s = settings_(), id = fileId_(s[ETIQUETTE.SETTING.toLowerCase()]), sh, url = "";
  if (id) { var book = SpreadsheetApp.openById(id); sh = book.getSheetByName(ETIQUETTE.TAB) || book.getSheets()[0]; url = book.getUrl(); }
  else sh = SpreadsheetApp.getActive().getSheetByName(ETIQUETTE.TAB);
  if (!sh) return { ok: false, error: "not-set-up", message: "The guidelines aren't set up yet." };
  var t = tableOf_(sh), lower = t.columns.map(function (c) { return c.toLowerCase(); });
  var si = lower.indexOf("section"), li = lower.indexOf("location"), ii = lower.indexOf("indent"), xi = lower.indexOf("text");
  if (xi < 0) return { ok: false, error: "not-set-up", message: "The guidelines Sheet needs a Text column." };
  var rows = [];
  t.rows.forEach(function (r) {
    var text = String(r[xi] || "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim().slice(0, ETIQUETTE.MAX_TEXT);
    if (!text || rows.length >= ETIQUETTE.MAX_ROWS) return;
    var ind = String(ii >= 0 ? r[ii] : "").trim().toLowerCase();
    rows.push({ section: si >= 0 ? String(r[si] || "").trim() : "", location: li >= 0 ? String(r[li] || "").trim() : "",
                indent: ind === "p" ? "p" : Math.max(0, Math.min(3, parseInt(ind, 10) || 0)), text: text });
  });
  var jobs = who.jobs || [], canEdit = jobs.indexOf("admin") >= 0 || jobs.indexOf("etiquette") >= 0;
  return { ok: true, rows: rows, editUrl: canEdit ? url : "" };
}

/**
 * Run once: creates the "Website: Star party etiquette" Sheet (in the BSAS Website folder if it can be opened, else My Drive),
 * fills it with the club's current guidelines and saves its link in the Settings tab ("Etiquette sheet").
 * Safe to run again: if the link is already set it does nothing.
 */
function setupEtiquette() {
  var s = settings_();
  if (fileId_(s[ETIQUETTE.SETTING.toLowerCase()])) { Logger.log("Already set up: " + s[ETIQUETTE.SETTING.toLowerCase()]); return; }
  var book = SpreadsheetApp.create(ETIQUETTE.SHEET_NAME);
  try { if (typeof SHARING !== "undefined" && SHARING.websiteFolder) DriveApp.getFileById(book.getId()).moveTo(DriveApp.getFolderById(SHARING.websiteFolder)); }
  catch (err) { Logger.log("Couldn't open the BSAS Website folder, so the Sheet is in My Drive: " + err.message); }
  var sh = book.getSheets()[0];
  sh.setName(ETIQUETTE.TAB);
  var rows = [ETIQUETTE.COLUMNS].concat(etiquetteSeed_());
  sh.getRange(1, 1, rows.length, 4).setValues(rows);
  sh.setFrozenRows(1);
  sh.getRange(1, 1, 1, 4).setFontWeight("bold");
  sh.setColumnWidth(1, 130); sh.setColumnWidth(2, 140); sh.setColumnWidth(3, 60); sh.setColumnWidth(4, 700);
  sh.getRange(2, 4, rows.length, 1).setWrap(true);
  var notes = book.insertSheet("How to edit");
  notes.getRange(1, 1, 8, 1).setValues([
    ["How this Sheet works"],
    ["One row per line on the members-only page \"Etiquette and Guidelines for BSAS Star Parties\". Edit the Etiquette tab; changes show within a minute or so."],
    ["Section: the heading (Public Parties, Member Parties ...). Rows with the same Section stay together. Section \"Intro\" is the opening text, with no heading."],
    ["Location: optional. Rows with a place name (Bowie Park ...) are grouped under that name. To add a park, type its name in this column on each of its rows."],
    ["Indent: 0 = bullet, 1 = a bullet under it, 2 = under that. Blank = 0. Type p for a plain paragraph with no bullet."],
    ["Text: the words. **bold** and [link words](https://example.com) work. A row with no Text is ignored."],
    ["To add a new Section, type a new name in the Section column. To remove a line, delete its row."],
    ["Only people whose Role (in the Website: Members Sheet) includes etiquette, or admin, can edit this Sheet."]
  ]);
  notes.setColumnWidth(1, 800); notes.getRange(1, 1).setFontWeight("bold"); notes.getRange(2, 1, 7, 1).setWrap(true);
  etiquetteSetSetting_(ETIQUETTE.SETTING, book.getUrl());
  Logger.log("Created: " + book.getUrl());
  Logger.log("Done. The link is in the Settings tab. Next: Deploy > Manage deployments > New version (SETUP.md).");
}

function etiquetteSetSetting_(name, value) {
  var ss = SpreadsheetApp.getActive(), sh = ss.getSheetByName("Settings");
  if (!sh) { sh = ss.insertSheet("Settings"); sh.appendRow(["Setting", "Value"]); }
  var v = sh.getDataRange().getValues();
  for (var i = 1; i < v.length; i++) {
    if (String(v[i][0]).trim().toLowerCase() === name.toLowerCase()) { sh.getRange(i + 1, 2).setValue(value); return; }
  }
  sh.appendRow([name, value]);
}

function checkEtiquetteSetup() {
  var s = settings_(), id = fileId_(s[ETIQUETTE.SETTING.toLowerCase()]);
  Logger.log(id ? "Etiquette Sheet: " + s[ETIQUETTE.SETTING.toLowerCase()] : "Etiquette Sheet: NOT set. Run setupEtiquette first.");
}

// The club's guidelines as of December 2026: [Section, Location, Indent, Text]
function etiquetteSeed_() {
  var P = "Public Parties", M = "Member Parties";
  return [
    ["Intro", "", "p", "We have two types of regular star parties at BSAS."],
    ["Intro", "", "p", "**Public Star Parties:** everyone is welcome to attend, member or not. These are designed for public outreach and answering questions about astronomy."],
    ["Intro", "", "p", "**Private (or Member) Star Parties:** these are for members and a couple of guests. These are for members to get together and talk, laugh, and observe together."],
    ["Intro", "", "p", "Here are the guidelines for each type of party."],
    [P, "", 0, "First and foremost: you don't need to bring a telescope to attend."],
    [P, "", 1, "There are usually lots of questions at public star parties and the more people we have that know something about the night sky, the better things go."],
    [P, "", 1, "If you don't know a lot about the night sky, star parties are a great way to learn."],
    [P, "", 1, "If you are looking at purchasing scopes, there is usually a sampling of different scopes that you can look at and through."],
    [P, "", 1, "Bring binoculars if you have them. Most people don't realize how much you can see through binoculars."],
    [P, "", 0, "If you are bringing a scope, please arrive with time to give you the ability to set up before dark so no one is driving on or around other telescopes (and people!) in the field after dark."],
    [P, "", 0, "When packing up, make sure others aren't going to be left alone at the park unless they are going to be staying late."],
    [P, "Bowie Park", 0, "It's kind of a bit of a squirrely way into where the field is, so be careful."],
    [P, "Bowie Park", 0, "The park rangers close up behind us, so we have to leave before they can. Please don't expect to stay all night observing."],
    [P, "Bells Bend", 0, "If you ask, if it is a nice night and you want to stay just let the staff know; they will also let park police know if you want to be there at an odd hour."],
    [P, "Shelby Bottoms", 0, "We drive in down the bike trail, but the public need to park at the Nature Center and walk in from there."],
    [P, "Warner Park", 0, "The chain to the \"tarmac\" is often dummy locked. When folks come in they should put the chain back up. I've had to kick early public off the lot otherwise."],
    [P, "Warner Park", 0, "If it is a nice night and BSAS members want to stay Heather will let park police know."],
    [P, "Warner Park", 0, "We have a lot of issues with people driving around telescopes at the Nature Center and parking is a problem, so please be aware of what's going on."],
    [P, "Long Hunter State Park", 0, "We've typically set up at the group camp, but there was a lot of interest in using the field along the road just down from the Ranger station."],
    [P, "Long Hunter State Park", 0, "Parking is an issue here so please be aware of others."],
    [M, "", 0, "Again, you don't need a telescope to attend."],
    [M, "", 1, "If you have a scope, you are encouraged to bring it, but you don't have to."],
    [M, "", 0, "Try to arrive a little before dark so headlights don't become too much of an issue."],
    [M, "", 1, "If it is dark when you arrive, you can usually get away with using your parking lights and driving slow."],
    [M, "", 0, "If you leave before everyone is gone, please let those around you know so that they can avoid your vehicle lights."],
    [M, "", 1, "Also be aware of your dome lights, back up lights, day time running lights, etc."],
    [M, "", 0, "If you bring a flashlight, make it a red one."],
    [M, "", 1, "Keep it pointed to the ground and away from others' eyes and scopes."],
    [M, "", 0, "Some members will be doing astrophotography so be careful around mounts and watch for wires and don't bump the mount/scope."],
    [M, "", 0, "It's OK to ask questions and see what others are doing, but be respectful of their time."],
    [M, "", 0, "When packing up, make sure others aren't going to be left alone at the park unless they are going to be staying late."]
  ];
}
