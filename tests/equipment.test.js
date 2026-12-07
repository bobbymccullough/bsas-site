// Runs the equipment script (apps-script/equipment.gs with members-signin.gs) against fake Google services.
// Usage: node tests/equipment.test.js
const fs = require("fs"), vm = require("vm"), path = require("path"), assert = require("assert"), crypto = require("crypto");
const read = f => fs.readFileSync(path.join(__dirname, "../apps-script", f), "utf8");
const tabs = {
  Members: [["Email", "Name", "Role", "Phone"], ["ann@example.com", "Ann Lee", "", "615-555-0100"], ["bob@example.com", "Bob Ray", "loaners", ""], ["cy@example.com", "Cy Poe", "admin", ""], ["di@example.com", "Di Fox", "calendar", ""]],
  Settings: [["Setting", "Value"], ["Loan note", "Return it clean."], ["Loan contact", "loans@example.com"]],
  "Loaner equipment": [["Item", "Type", "Status", "Notes"], ["6in Dob", "Telescope", "Available", "Needs collimation"], ["10x50", "Binoculars", "On loan", ""], ["Star atlas", "", "Available", ""]]
};
const mails = [], props = {};
const mkSheet = name => ({
  getDataRange: () => ({ getDisplayValues: () => tabs[name].map(r => r.map(String)), getValues: () => tabs[name].map(r => r.slice()) }),
  getRange: (r, c) => ({ setValues: v => { tabs[name][r - 1] = v[0].slice(); }, getValues: () => [tabs[name][0] || []], setValue: v => { tabs[name][0][c - 1] = v; }, setDataValidation() {} }),
  getLastRow: () => tabs[name].length, getLastColumn: () => (tabs[name][0] || []).length,
  appendRow: r => tabs[name].push(r.slice()), setFrozenRows() {}, getParent: () => book
});
const book = { getSheetByName: n => tabs[n] ? mkSheet(n) : null, insertSheet: n => { tabs[n] = []; return mkSheet(n); }, getName: () => "Book", getUrl: () => "https://sheet" };
const ctx = {
  console, Logger: { log() {} },
  Utilities: {
    getUuid: () => crypto.randomUUID(), formatDate: () => "2026120712",
    computeHmacSha256Signature: (v, k) => Array.from(crypto.createHmac("sha256", k).update(v).digest()).map(x => (x > 127 ? x - 256 : x)),
    base64EncodeWebSafe: t => Buffer.from(t).toString("base64url"), base64DecodeWebSafe: s => Array.from(Buffer.from(s, "base64url")),
    newBlob: b => ({ getDataAsString: () => Buffer.from(b).toString() })
  },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => props[k] = v }) },
  CacheService: { getScriptCache: () => ({ get: () => null, put() {}, remove() {} }) },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  SpreadsheetApp: { getActive: () => book, newDataValidation: () => ({ requireValueInList() { return this; }, setAllowInvalid() { return this; }, build() {} }) },
  MailApp: { getRemainingDailyQuota: () => 50, sendEmail: m => mails.push(m) },
  ContentService: { MimeType: { JSON: "json" }, createTextOutput: s => ({ setMimeType: () => JSON.parse(s) }) }
};
vm.createContext(ctx);
vm.runInContext(read("members-signin.gs"), ctx); vm.runInContext(read("equipment.gs"), ctx);
const call = b => ctx.doPost({ postData: { contents: JSON.stringify(b) } });
const tok = email => vm.runInContext(`makePass_(${JSON.stringify(email)}, Date.now() + 1e9)`, ctx);

assert.strictEqual(call({ action: "equipment", token: "x" }).error, "signed-out");
assert.strictEqual(call({ action: "reserve", token: "x", form: {} }).error, "signed-out");
let r = call({ action: "equipment", token: tok("ann@example.com") });
assert.ok(r.ok && r.items.length === 3 && r.note === "Return it clean.");
assert.strictEqual(r.items[0].type, "Telescope"); assert.deepStrictEqual(r.items[0].details, [{ label: "Notes", value: "Needs collimation" }]);
assert.deepStrictEqual(r.me, { name: "Ann Lee", email: "ann@example.com", phone: "615-555-0100" });
// validation
assert.strictEqual(call({ action: "reserve", token: tok("ann@example.com"), form: { id: 0, item: "6in Dob", name: "", email: "a@b.co" } }).error, "invalid");
assert.strictEqual(call({ action: "reserve", token: tok("ann@example.com"), form: { id: 0, item: "WRONG", name: "A", email: "a@b.co" } }).error, "gone");
// reserve with edited contact
r = call({ action: "reserve", token: tok("ann@example.com"), form: { id: 0, item: "6in Dob", name: "Ann L", email: "ann.other@example.com", phone: "", wanted: "Friday", message: "=SUM(1)" } });
assert.ok(r.ok && r.notified);
assert.strictEqual(tabs.Reservations.length, 2);
const row = tabs.Reservations[1];
assert.strictEqual(row[2], "6in Dob"); assert.strictEqual(row[5], "ann.other@example.com"); assert.strictEqual(row[9], "ann@example.com"); assert.strictEqual(row[8], "'=SUM(1)");
// loaner team = loaners role + admin, not calendar-only
assert.strictEqual(mails[0].to, "bob@example.com,cy@example.com,loans@example.com");
assert.strictEqual(mails[0].replyTo, "ann.other@example.com");
assert.strictEqual(mails[1].to, "ann.other@example.com");
console.log("equipment tests passed");
