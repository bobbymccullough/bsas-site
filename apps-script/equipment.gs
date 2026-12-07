/**
 * BSAS: the members-only Loaner equipment page and equipment reservations.
 *
 * Lives in the same Apps Script project as members-signin.gs and uses its helpers. It adds two actions:
 *   equipment  a signed-in member: the loaner list grouped by type, plus their own name, email and phone to pre-fill the form
 *   reserve    a signed-in member: reserve one item. The reservation is saved on a "Reservations" tab
 *              and emailed to the "Loan contact" in the Settings tab and to everyone whose Role includes "loaners" (admins too).
 *
 * The list is the same loaner Sheet as before (Settings "Loaner sheet"). Its first column is the item name.
 * Optional columns: "Type" (also "Equipment type" or "Category": the page groups items by it),
 * "Status" (Available / On loan ...) and anything else (Notes, Description ...), all shown on the item.
 * Reservations go on a "Reservations" tab of the loaner Sheet (or of the Members Sheet if no loaner Sheet is set).
 *
 * To set up, see "Equipment page and reservations" in SETUP.md.
 */

var EQUIP = {
  TAB: "Reservations",
  COLUMNS: ["Received", "Status", "Item", "Type", "Name", "Email", "Phone", "Wanted", "Message", "Signed in as"],
  STATUSES: ["New", "Confirmed", "Picked up", "Returned", "Cancelled"],
  TYPE_COLUMNS: ["type", "equipment type", "category"],
  PER_MEMBER_PER_HOUR: 5,
  MAX: { name: 100, email: 200, phone: 40, wanted: 200, message: 1000 }
};

function handleEquipment_(req) {
  switch (req.action) {
    case "equipment": return equipmentGet_(req.token);
    case "reserve":   return equipmentReserve_(req);
  }
  return null;
}

function equipmentGet_(token) {
  var who = checkPass_(token);
  if (!who) return signedOut_();
  var s = settings_(), L = loaners_(s), items = equipmentItems_(L);
  var me = equipmentMe_(who);
  return { ok: true, note: L.note, contact: L.contact, items: items, me: me };
}

// The list as items: { id, name, type, status, details: [{label, value}] }. id is the row number in the list.
function equipmentItems_(L) {
  var lower = L.columns.map(function (c) { return c.toLowerCase(); });
  var ti = -1;
  EQUIP.TYPE_COLUMNS.forEach(function (n) { if (ti < 0) ti = lower.indexOf(n); });
  var si = lower.indexOf("status");
  return L.rows.map(function (row, n) {
    var details = [];
    L.columns.forEach(function (c, i) {
      if (i === 0 || i === ti || i === si || !String(row[i] || "").trim()) return;
      details.push({ label: c, value: String(row[i]).trim() });
    });
    return { id: n, name: String(row[0] || "").trim(), type: ti >= 0 ? String(row[ti] || "").trim() : "",
             status: si >= 0 ? String(row[si] || "").trim() : "", details: details };
  }).filter(function (it) { return it.name; });
}

// The signed-in member's name, email and phone (phone from the Members tab "Phone" column, else their saved profile).
function equipmentMe_(who) {
  var phone = "", t = readTab_("Members"), cols = t.columns.map(function (c) { return c.toLowerCase(); });
  var ei = cols.indexOf("email"), pi = cols.indexOf("phone");
  if (pi >= 0) t.rows.forEach(function (r) { if (clean_(r[ei]) === who.email) phone = String(r[pi] || "").trim(); });
  if (!phone && typeof profileRow_ === "function") {
    try { var p = profileRow_(who.email); if (p) phone = String(p.Phone || "").trim(); } catch (e) { /* no profiles tab: fine */ }
  }
  return { name: who.name, email: who.email, phone: phone };
}

function equipmentReserve_(req) {
  var who = checkPass_(req.token);
  if (!who) return signedOut_();
  var f = req.form || {};
  function s(k, max) { return String(f[k] == null ? "" : f[k]).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim().slice(0, max); }
  var M = EQUIP.MAX, v = { name: s("name", M.name), email: s("email", M.email).toLowerCase(), phone: s("phone", M.phone),
                          wanted: s("wanted", M.wanted), message: s("message", M.message) };
  if (!v.name) return { ok: false, error: "invalid", message: "Please tell us your name." };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email)) return { ok: false, error: "invalid", message: "That email address doesn't look right." };

  var settings = settings_(), L = loaners_(settings), items = equipmentItems_(L), item = null;
  items.forEach(function (it) { if (it.id === Number(f.id) && it.name === String(f.item || "")) item = it; });
  if (!item) return { ok: false, error: "gone", message: "That item is no longer on the list. Please reload the page and choose again." };

  var lock = LockService.getScriptLock(), cache = CacheService.getScriptCache();
  lock.waitLock(20000);
  try {
    var hourKey = Utilities.formatDate(new Date(), "America/Chicago", "yyyyMMddHH"), key = "eq:" + keyFor_(who.email) + hourKey;
    var n = +(cache.get(key) || 0);
    if (n >= EQUIP.PER_MEMBER_PER_HOUR) return { ok: false, error: "busy", message: "That's a lot of reservations just now. Please try again in an hour." };
    cache.put(key, String(n + 1), 3600);
    var sh = equipmentSheet_(L), cols = equipmentColumns_(sh);
    var row = { "Received": new Date(), "Status": "New", "Item": item.name, "Type": item.type, "Name": v.name, "Email": v.email,
                "Phone": v.phone, "Wanted": v.wanted, "Message": v.message, "Signed in as": who.email };
    sh.appendRow(cols.map(function (c) { return c in row ? equipmentSafe_(row[c]) : ""; }));
  } finally { lock.releaseLock(); }

  var notified = equipmentNotify_(v, item, L, settings);
  return { ok: true, notified: notified, message: "Thanks! Your reservation request for " + item.name + " has been sent." +
           (notified ? " The loaner team will contact you soon." : " The loaner team has it on their list and will be in touch.") };
}

// The "Loan contact" setting plus everyone whose Role on the Members tab includes "loaners" (admins included).
function equipmentRecipients_(settings, L) {
  var t = readTab_("Members"), cols = t.columns.map(function (c) { return c.toLowerCase(); });
  var ei = cols.indexOf("email"), ri = cols.indexOf("role"), out = [];
  if (ei >= 0 && ri >= 0) t.rows.forEach(function (r) {
    var e = String(r[ei] || "").trim();
    if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) && jobsFrom_(r[ri]).indexOf("loaners") >= 0 && out.indexOf(e) < 0) out.push(e);
  });
  // The "Loan contact" setting (the loaner Sheet's own Settings tab, else the Members Sheet's) is always emailed too.
  var contact = String((L && L.contact) || settings[SETTING_NAMES.loanContact] || "").trim();
  if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(contact) && out.indexOf(contact) < 0) out.push(contact);
  return out;
}

function equipmentNotify_(v, item, L, settings) {
  if (MailApp.getRemainingDailyQuota() < 2) return false;
  var to = equipmentRecipients_(settings, L), sent = false;
  var details = item.details.map(function (d) { return d.label + ": " + d.value; }).join("\n");
  if (to.length) {
    try {
      MailApp.sendEmail({
        to: to.join(","), replyTo: v.email, name: "BSAS website",
        subject: "Equipment reservation: " + item.name + " (" + v.name + ")",
        body: v.name + " would like to borrow:\n\n" + item.name + (item.type ? " (" + item.type + ")" : "") +
              (item.status ? "\nStatus on the list: " + item.status : "") + (details ? "\n" + details : "") + "\n\n" +
              "Name: " + v.name + "\nEmail: " + v.email + (v.phone ? "\nPhone: " + v.phone : "") + "\n" +
              (v.wanted ? "When: " + v.wanted + "\n" : "") + (v.message ? "\nMessage:\n" + v.message + "\n" : "") +
              "\nReply to this email to answer them directly. Please also update the Status on the list and the Reservations tab: " + equipmentSheetUrl_(L)
      });
      sent = true;
    } catch (err) { console.error(err); }
  }
  try {   // a copy for the member, to the address they chose
    MailApp.sendEmail({
      to: v.email, name: "BSAS website", subject: "Your BSAS reservation request: " + item.name,
      body: "Hi " + v.name + ",\n\nWe received your request to borrow: " + item.name + ".\n" + (v.wanted ? "When: " + v.wanted + "\n" : "") +
            "The BSAS loaner team will contact you using the details you gave:\n" + v.email + (v.phone ? "\n" + v.phone : "") +
            (L.note ? "\n\nNote from the club: " + L.note : "") + "\n\nBarnard-Seyfert Astronomical Society"
    });
  } catch (err2) { console.error(err2); }
  return sent;
}

function equipmentBook_(L) {
  var id = fileId_(settings_()[SETTING_NAMES.loanerSheet]);
  return id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActive();
}
function equipmentSheet_(L) {
  var book = equipmentBook_(L), sh = book.getSheetByName(EQUIP.TAB) || book.insertSheet(EQUIP.TAB);
  if (sh.getLastRow() === 0) {
    sh.appendRow(EQUIP.COLUMNS); sh.setFrozenRows(1);
    try { sh.getRange("B2:B1000").setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(EQUIP.STATUSES, true).setAllowInvalid(true).build()); }
    catch (e) { /* limited Sheet: fine */ }
  }
  return sh;
}
function equipmentSheetUrl_(L) { try { return equipmentBook_(L).getUrl(); } catch (e) { return ""; } }
function equipmentColumns_(sh) {
  var cols = sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), 1)).getValues()[0].map(function (c) { return String(c).trim(); });
  EQUIP.COLUMNS.forEach(function (c) { if (cols.indexOf(c) < 0) { sh.getRange(1, cols.length + 1).setValue(c); cols.push(c); } });
  return cols;
}
function equipmentSafe_(x) { return typeof x === "string" && /^[=+\-@]/.test(x) ? "'" + x : x; }

/** Run once by hand: makes the Reservations tab, lists who will be emailed, and asks for permissions. */
function checkEquipmentSetup() {
  var s = settings_(), L = loaners_(s), items = equipmentItems_(L);
  var types = {}; items.forEach(function (it) { types[it.type || "(no type)"] = (types[it.type || "(no type)"] || 0) + 1; });
  Logger.log("Loaner list: " + items.length + " items. By type: " + JSON.stringify(types));
  if (items.length && !items.some(function (it) { return it.type; })) Logger.log('Tip: add a "Type" column to the loaner list to group items into sections.');
  var sh = equipmentSheet_(L); equipmentColumns_(sh);
  Logger.log("Reservations tab is ready in " + sh.getParent().getName() + ".");
  var to = equipmentRecipients_(s, L);
  Logger.log(to.length ? "Reservations will be emailed to: " + to.join(", ") : 'Nobody has the "loaners" Role, and Settings "Loan contact" is blank: reservations are saved but nobody is emailed.');
  Logger.log("Emails left today: " + MailApp.getRemainingDailyQuota());
}
