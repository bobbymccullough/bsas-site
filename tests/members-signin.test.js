// Runs the members sign-in Apps Script against fake Google services.
// Usage: node tests/members-signin.test.js
const fs = require("fs"), vm = require("vm"), path = require("path"), assert = require("assert"), crypto = require("crypto");
const code = fs.readFileSync(path.join(__dirname, "../apps-script/members-signin.gs"), "utf8");

const sheetOf = (rows) => rows ? { getDataRange: () => ({ getDisplayValues: () => rows }) } : null;
const book = (t, name) => ({ getName: () => name, getSheetByName: n => sheetOf(t[n]), getSheets: () => Object.keys(t).map(k => sheetOf(t[k])) });
const pdf = (name, text, updated) => ({ getName: () => name, getLastUpdated: () => new Date(updated),
  getBlob: () => ({ getContentType: () => "application/pdf", getBytes: () => Array.from(Buffer.from(text)).map(x => (x > 127 ? x - 256 : x)) }) });
const files = { "1AbCdEfGhIjKlMnOpQrStUvWxYz012345": pdf("Natchez Trace permit 2027.pdf", "%PDF-1.4 test", "2026-11-01") };
const books = {}, folders = {};
function setup(tabs) {
  const mail = [], props = {}, cache = {};
  let now = Date.UTC(2026, 11, 5, 18);
  const toBytes = b => Array.from(b).map(x => (x > 127 ? x - 256 : x));
  const ctx = {
    console: { error() {}, log() {} }, Logger: { log() {} },
    Date: class extends Date { constructor(...a) { a.length ? super(...a) : super(now); } static now() { return now; } },
    Utilities: {
      getUuid: () => crypto.randomUUID(),
      computeHmacSha256Signature: (v, k) => toBytes(crypto.createHmac("sha256", k).update(v).digest()),
      base64EncodeWebSafe: s => Buffer.from(typeof s === "string" ? s : s.map(x => x & 255)).toString("base64").replace(/\+/g, "-").replace(/\//g, "_"),
      base64DecodeWebSafe: s => toBytes(Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/"), "base64")),
      base64Encode: b => Buffer.from(b.map(x => x & 255)).toString("base64"),
      newBlob: bytes => ({ getDataAsString: () => Buffer.from(bytes.map(x => x & 255)).toString("utf8") })
    },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => props[k] = v, deleteProperty: k => delete props[k] }) },
    CacheService: { getScriptCache: () => ({
      get: k => (cache[k] && cache[k].until > now ? cache[k].v : null),
      put: (k, v, s) => cache[k] = { v, until: now + s * 1000 }, remove: k => delete cache[k] }) },
    MailApp: { getRemainingDailyQuota: () => 100, sendEmail: m => mail.push(m) },
    SpreadsheetApp: {
      getActive: () => book(tabs, "Website: Members"),
      openById: id => { assert.ok(books[id], "unknown sheet " + id); return book(books[id], "Loaners"); } },
    DriveApp: {
      getFileById: id => { assert.ok(files[id], "unknown file " + id); return files[id]; },
      getFolderById: id => { const list = (folders[id] || []).slice(); return { getFiles: () => ({ hasNext: () => list.length > 0, next: () => list.shift() }) }; } },
    ContentService: { MimeType: { JSON: "json" }, createTextOutput: s => ({ setMimeType: () => JSON.parse(s) }) }
  };
  vm.createContext(ctx); vm.runInContext(code, ctx);
  const call = body => ctx.doPost({ postData: { contents: JSON.stringify(body) } });
  return { ctx, call, mail, props, tabs, advance: ms => now += ms };
}
const tabs = () => ({
  "Members": [["Email", "Name", "Role"], ["ann@example.com", "Ann", "admin"], [" Bob@Example.com ", "Bob", ""], ["", "", ""]],
  "Loaner equipment": [["Item", "Type", "Status"], ["8-inch Dobsonian", "Telescope", "Available"], ["15x70 binoculars", "Binoculars", "On loan"]],
  "Settings": [["Setting", "Value"], ["Permit file", "https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz012345/view"], ["Loan contact", "loans@example.com"]]
});
const codeFrom = m => m.subject.match(/(\d{6})$/)[1];

// Not on the list: same friendly answer, no email.
let t = setup(tabs());
let r = t.call({ action: "requestCode", email: "stranger@example.com" });
assert.ok(r.ok); assert.strictEqual(t.mail.length, 0);
assert.strictEqual(t.call({ action: "requestCode", email: "nope" }).error, "bad-email");

// Member (case and spaces ignored): code emailed, can't resend for a minute.
r = t.call({ action: "requestCode", email: "BOB@example.com" });
assert.ok(r.ok); assert.strictEqual(t.mail.length, 1); assert.strictEqual(t.mail[0].to, "bob@example.com");
assert.ok(t.mail[0].body.includes("Hi Bob"));
assert.strictEqual(t.call({ action: "requestCode", email: "bob@example.com" }).error, "wait");
const bobCode = codeFrom(t.mail[0]);

// Wrong code, then right code gives a pass.
const wrong = bobCode === "123456" ? "654321" : "123456";
assert.strictEqual(t.call({ action: "verifyCode", email: "bob@example.com", code: wrong }).error, "wrong-code");
r = t.call({ action: "verifyCode", email: "bob@example.com", code: bobCode });
assert.ok(r.ok, JSON.stringify(r)); assert.strictEqual(r.role, "member"); assert.strictEqual(r.name, "Bob");
const bobPass = r.token;
// A code only works once.
assert.strictEqual(t.call({ action: "verifyCode", email: "bob@example.com", code: bobCode }).error, "expired");

// Content with the pass.
r = t.call({ action: "content", token: bobPass });
assert.ok(r.ok); assert.strictEqual(r.role, "member");
assert.deepStrictEqual(r.loaners.columns, ["Item", "Type", "Status"]); assert.strictEqual(r.loaners.rows.length, 2);
assert.strictEqual(r.loaners.contact, "loans@example.com"); assert.strictEqual(r.permit.available, true);
r = t.call({ action: "permit", token: bobPass });
assert.ok(r.ok); assert.strictEqual(r.mimeType, "application/pdf"); assert.strictEqual(Buffer.from(r.data, "base64").toString(), "%PDF-1.4 test");

// Forged or tampered passes are refused.
const [body, sig] = bobPass.split(".");
const forgedBody = Buffer.from("ann@example.com|" + (Date.now() + 9e12)).toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
assert.strictEqual(t.call({ action: "content", token: forgedBody + "." + sig }).error, "signed-out");
assert.strictEqual(t.call({ action: "content", token: "junk" }).error, "signed-out");
assert.strictEqual(t.call({ action: "permit" }).error, "signed-out");

// Five wrong guesses cancel a code.
t.advance(61e3);
t.call({ action: "requestCode", email: "ann@example.com" });
const annCode = codeFrom(t.mail[t.mail.length - 1]);
const bad = annCode === "111111" ? "222222" : "111111";
for (let i = 0; i < 5; i++) t.call({ action: "verifyCode", email: "ann@example.com", code: bad });
assert.strictEqual(t.call({ action: "verifyCode", email: "ann@example.com", code: annCode }).error, "expired");

// Codes expire after 10 minutes.
t.advance(61e3);
t.call({ action: "requestCode", email: "ann@example.com" });
const annCode2 = codeFrom(t.mail[t.mail.length - 1]);
t.advance(11 * 60e3);
assert.strictEqual(t.call({ action: "verifyCode", email: "ann@example.com", code: annCode2 }).error, "expired");

// Admin role comes through; role is read fresh each time.
t.call({ action: "requestCode", email: "ann@example.com" });
r = t.call({ action: "verifyCode", email: "ann@example.com", code: codeFrom(t.mail[t.mail.length - 1]) });
assert.strictEqual(r.role, "admin");
const annPass = r.token;
t.tabs["Members"][1][2] = "member";
assert.strictEqual(t.call({ action: "content", token: annPass }).role, "member");

// Removing someone from the list signs them out at once.
t.tabs["Members"].splice(2, 1);
assert.strictEqual(t.call({ action: "content", token: bobPass }).error, "signed-out");

// Passes expire after 30 days, and signEveryoneOut cancels all passes.
assert.ok(t.call({ action: "content", token: annPass }).ok);
t.advance(31 * 864e5);
assert.strictEqual(t.call({ action: "content", token: annPass }).error, "signed-out");
t.call({ action: "requestCode", email: "ann@example.com" });
const p = t.call({ action: "verifyCode", email: "ann@example.com", code: codeFrom(t.mail[t.mail.length - 1]) }).token;
assert.ok(t.call({ action: "content", token: p }).ok);
t.ctx.signEveryoneOut();
assert.strictEqual(t.call({ action: "content", token: p }).error, "signed-out");

// No permit set: content says so, permit call explains.
const t2 = setup(Object.assign(tabs(), { "Settings": [["Setting", "Value"]] }));
t2.call({ action: "requestCode", email: "ann@example.com" });
const p2 = t2.call({ action: "verifyCode", email: "ann@example.com", code: codeFrom(t2.mail[0]) }).token;
assert.strictEqual(t2.call({ action: "content", token: p2 }).permit.available, false);
assert.strictEqual(t2.call({ action: "permit", token: p2 }).error, "no-permit");
assert.strictEqual(t2.call({ action: "dance" }).error, "bad-request");


// Officer jobs: several per person, "admin" means all, aliases and odd spacing are fine.
{
  const jf = setup(tabs()).ctx.jobsFrom_, j = x => JSON.parse(JSON.stringify(jf(x)));
  assert.deepStrictEqual(j("Calendar, loaners"), ["calendar", "loaners"]);
  assert.deepStrictEqual(j("loan; Members  +permit"), ["loaners", "membership", "permit"]);
  assert.deepStrictEqual(j("member"), []); assert.deepStrictEqual(j(""), []);
  assert.deepStrictEqual(j("Admin"), ["admin", "calendar", "membership", "loaners", "permit", "leadership", "links", "faq", "photos"]);
  assert.deepStrictEqual(j("FAQs"), ["faq"]);
  assert.deepStrictEqual(j("Resources"), ["links"]);
}

// Separate loaner Sheet, permit folder (newest file wins), jobs come back after sign-in.
{
  books["1LoanerSheetIdAbCdEfGhIjKlMnOpQr"] = {
    "Loaner equipment": [["Item", "Status"], ["ETX-90", "Available"]],
    "Settings": [["Setting", "Value"], ["Loan contact", "loancoord@example.com"]] };
  folders["1PermitFolderIdAbCdEfGhIjKlMnOp"] = [pdf("Permit 2026.pdf", "%PDF old", "2026-01-02"), pdf("Permit 2027.pdf", "%PDF new", "2026-12-01")];
  const t3 = setup({
    "Members": [["Email", "Name", "Role"], ["cal@example.com", "Cal", "calendar, loaners"], ["mem@example.com", "Mem", ""]],
    "Loaner equipment": [["Item"], ["Old tab item"]],
    "Settings": [["Setting", "Value"], ["Loaner sheet", "https://docs.google.com/spreadsheets/d/1LoanerSheetIdAbCdEfGhIjKlMnOpQr/edit"],
                 ["Permit folder", "https://drive.google.com/drive/folders/1PermitFolderIdAbCdEfGhIjKlMnOp?usp=sharing"], ["Loan contact", "fallback@example.com"]] });
  t3.call({ action: "requestCode", email: "cal@example.com" });
  const v = t3.call({ action: "verifyCode", email: "cal@example.com", code: codeFrom(t3.mail[0]) });
  assert.deepStrictEqual(v.jobs, ["calendar", "loaners"]); assert.strictEqual(v.role, "admin");
  const c = t3.call({ action: "content", token: v.token });
  assert.deepStrictEqual(c.jobs, ["calendar", "loaners"]);
  assert.deepStrictEqual(c.loaners.rows, [["ETX-90", "Available"]]);
  assert.strictEqual(c.loaners.contact, "loancoord@example.com");
  assert.strictEqual(c.permit.available, true);
  const pr = t3.call({ action: "permit", token: v.token });
  assert.strictEqual(pr.name, "Permit 2027.pdf"); assert.strictEqual(Buffer.from(pr.data, "base64").toString(), "%PDF new");
  t3.advance(61e3);
  t3.call({ action: "requestCode", email: "mem@example.com" });
  const m = t3.call({ action: "verifyCode", email: "mem@example.com", code: codeFrom(t3.mail[1]) });
  assert.deepStrictEqual(m.jobs, []); assert.strictEqual(m.role, "member");
}

console.log("members sign-in: all checks passed");
