/**
 * BSAS: member profiles and the members-only member directory.
 *
 * Lives in the same Apps Script project as members-signin.gs and uses its helpers
 * (sign-in pass, Members tab). It adds three things the website asks for:
 *   profileGet   a signed-in member: their own profile (name and email come from the Members tab)
 *   profileSave  a signed-in member: save THEIR OWN profile (nobody can save anyone else's)
 *   profiles     a signed-in member: the shared profiles of all members, for the directory
 *
 * Profiles are kept on a "Member profiles" tab of the Members Sheet (made automatically on the first save).
 * Every field is optional. A member decides what shows:
 *   - "Keep my profile private" hides the whole profile from the directory.
 *   - Email, phone and address each have their own "show" box and are hidden unless ticked.
 *   - Hidden details are never sent to other members' browsers, not just hidden on the page.
 * Name and email always come from the Members tab, so they can't be faked and stay current.
 * Someone taken off the Members tab disappears from the directory straight away.
 * The photo is shrunk by the website to a small picture and stored in the row itself,
 * so it is never a public link.
 *
 * To set up, see "Member profiles" in SETUP.md.
 */

var PROFILES = {
  TAB: "Member profiles",
  COLUMNS: ["Email", "Private", "Interest", "Bio", "Phone", "Show phone", "Address", "Show address", "Show email", "Links", "Photo", "Updated"],
  MAX_BIO: 600, MAX_PHONE: 40, MAX_ADDRESS: 200, MAX_LINKS: 6, MAX_LABEL: 40, MAX_URL: 300,
  MAX_PHOTO: 45000,          // characters; a Sheet cell holds 50,000
  INTERESTS: ["observer", "astrophotographer", "both"]
};

function handleProfiles_(req) {
  switch (req.action) {
    case "profileGet":  return profileGet_(req.token);
    case "profileSave": return profileSave_(req);
    case "profiles":    return profiles_(req.token);
  }
  return null;
}

function profileGet_(token) {
  var who = checkPass_(token);
  if (!who) return signedOut_();
  var row = profileRow_(who.email);
  return { ok: true, name: who.name, email: who.email, exists: !!row, profile: row ? ownProfile_(row) : null };
}

function profileSave_(req) {
  var who = checkPass_(req.token);
  if (!who) return signedOut_();
  var p = req.profile || {};
  var interest = String(p.interest || "").toLowerCase();
  if (PROFILES.INTERESTS.indexOf(interest) < 0) interest = "";
  var photo = String(p.photo || "");
  if (photo && (!/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(photo) || photo.length > PROFILES.MAX_PHOTO)) {
    return { ok: false, error: "bad-photo", message: "That photo is too big or the wrong kind. Please choose a different one." };
  }
  var links = [];
  (Array.isArray(p.links) ? p.links : []).forEach(function (l) {
    var url = String((l && l.url) || "").trim(), label = String((l && l.label) || "").trim();
    if (!url) return;
    if (!/^https?:\/\//i.test(url)) url = "https://" + url;
    if (!/^https?:\/\/[^\s<>"']+\.[^\s<>"']+$/i.test(url) || url.length > PROFILES.MAX_URL) return;
    if (links.length < PROFILES.MAX_LINKS) links.push({ label: label.slice(0, PROFILES.MAX_LABEL), url: url });
  });
  var rec = {
    Email: who.email, Private: p.isPrivate ? "yes" : "no", Interest: interest,
    Bio: String(p.bio || "").trim().slice(0, PROFILES.MAX_BIO),
    Phone: String(p.phone || "").trim().slice(0, PROFILES.MAX_PHONE), "Show phone": p.showPhone ? "yes" : "no",
    Address: String(p.address || "").trim().slice(0, PROFILES.MAX_ADDRESS), "Show address": p.showAddress ? "yes" : "no",
    "Show email": p.showEmail ? "yes" : "no", Links: JSON.stringify(links), Photo: photo,
    Updated: new Date().toISOString()
  };
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sh = profileSheet_(), vals = sh.getDataRange().getValues(), at = 0;
    for (var i = 1; i < vals.length; i++) { if (clean_(vals[i][0]) === who.email) { at = i + 1; break; } }
    var row = PROFILES.COLUMNS.map(function (c) { return rec[c]; });
    if (at) sh.getRange(at, 1, 1, row.length).setValues([row]); else sh.appendRow(row);
  } finally { lock.releaseLock(); }
  return { ok: true, message: rec.Private === "yes" ? "Saved. Your profile is private: other members can't see it." : "Saved. Other members can now see the parts you chose to share." };
}

function profiles_(token) {
  var who = checkPass_(token);
  if (!who) return signedOut_();
  var names = {}, t = readTab_("Members"), cols = t.columns.map(function (c) { return c.toLowerCase(); });
  var ei = cols.indexOf("email"), ni = cols.indexOf("name");
  t.rows.forEach(function (r) { names[clean_(r[ei])] = ni >= 0 ? String(r[ni]).trim() : ""; });
  var out = [];
  profileRows_().forEach(function (r) {
    if (r.Private === "yes" || !(r.email in names)) return;
    var email = r.email;
    out.push({
      name: names[email] || "BSAS member", interest: r.Interest, bio: r.Bio, photo: r.Photo, links: parseLinks_(r.Links),
      email: r["Show email"] === "yes" ? email : "",
      phone: r["Show phone"] === "yes" ? r.Phone : "",
      address: r["Show address"] === "yes" ? r.Address : "",
      me: email === who.email
    });
  });
  out.sort(function (a, b) { return a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1; });
  return { ok: true, profiles: out };
}

/* ---------------- Helpers ---------------- */

function ownProfile_(r) {
  return { isPrivate: r.Private === "yes", interest: r.Interest, bio: r.Bio, phone: r.Phone, showPhone: r["Show phone"] === "yes",
           address: r.Address, showAddress: r["Show address"] === "yes", showEmail: r["Show email"] === "yes",
           links: parseLinks_(r.Links), photo: r.Photo };
}

function parseLinks_(text) { try { var l = JSON.parse(text || "[]"); return Array.isArray(l) ? l : []; } catch (e) { return []; } }

function profileRow_(email) {
  var all = profileRows_();
  for (var i = 0; i < all.length; i++) if (all[i].email === email) return all[i];
  return null;
}

// Every saved profile as an object keyed by column name (plus .email, lowercased).
function profileRows_() {
  var sh = SpreadsheetApp.getActive().getSheetByName(PROFILES.TAB);
  if (!sh) return [];
  var v = sh.getDataRange().getValues();
  return v.slice(1).filter(function (r) { return String(r[0]).trim(); }).map(function (r) {
    var o = { email: clean_(r[0]) };
    PROFILES.COLUMNS.forEach(function (c, i) { o[c] = String(r[i] == null ? "" : r[i]); });
    return o;
  });
}

function profileSheet_() {
  var book = SpreadsheetApp.getActive(), sh = book.getSheetByName(PROFILES.TAB);
  if (!sh) {
    sh = book.insertSheet(PROFILES.TAB);
    sh.appendRow(PROFILES.COLUMNS);
    sh.setFrozenRows(1);
  }
  return sh;
}

/** Run by hand once (optional): makes the "Member profiles" tab and asks for permissions. */
function checkProfilesSetup() {
  var sh = profileSheet_();
  Logger.log("Member profiles tab is ready: " + (sh.getLastRow() - 1) + " profiles saved so far.");
  Logger.log("Reminder: this tab holds members' phone numbers and addresses. Share the Members Sheet only with people who should see them.");
}
