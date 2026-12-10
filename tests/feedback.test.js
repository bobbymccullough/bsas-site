// Runs the feedback form script (apps-script/feedback.gs, together with
// members-signin.gs) against fake Google services.   Usage: node tests/feedback.test.js
const fs = require("fs"), vm = require("vm"), path = require("path"), assert = require("assert"), crypto = require("crypto");
const read = f => fs.readFileSync(path.join(__dirname, "../apps-script", f), "utf8");

function world(settings) {
  const mail = [], props = {}, cache = {}, events = [];
  let now = Date.UTC(2026, 11, 6, 18);
  const members = [["Email", "Name", "Role"], ["ann@example.com", "Ann", "admin"]];
  const settingsRows = [["Setting", "Value"]].concat(Object.entries(settings));
  const tabs = {};            // tab name -> 2D array
  const mkSheet = (name) => {
    const sh = {
      name, getParent: () => ({ getName: () => "Website: Members" }), setFrozenRows() {},
      getLastRow: () => tabs[name].length, getLastColumn: () => Math.max(0, ...tabs[name].map(r => r.length)),
      appendRow: r => { tabs[name].push(r.slice()); },
      getRange: (r, c, nr, nc) => ({
        getValues: () => { const out = []; for (let i = 0; i < (nr || 1); i++) out.push(Array.from({ length: nc || 1 }, (_, j) => (tabs[name][r - 1 + i] || [])[c - 1 + j] ?? "")); return out; },
        getDisplayValues: () => { const out = []; for (let i = 0; i < (nr || 1); i++) out.push(Array.from({ length: nc || 1 }, (_, j) => String((tabs[name][r - 1 + i] || [])[c - 1 + j] ?? ""))); return out; },
        setValue: v => { tabs[name][r - 1] = tabs[name][r - 1] || []; tabs[name][r - 1][c - 1] = v; },
        setDataValidation() {}
      }),
      getDataRange: () => ({ getDisplayValues: () => tabs[name].map(r => r.map(String)) })
    };
    return sh;
  };
  tabs.Members = members; tabs.Settings = settingsRows;
  const book = {
    getSheetByName: n => tabs[n] ? mkSheet(n) : null,
    insertSheet: n => { tabs[n] = []; return mkSheet(n); },
    getSheets: () => Object.keys(tabs).map(mkSheet), getUrl: () => "https://docs.google.com/spreadsheets/d/MEMBERS/edit", getName: () => "Website: Members"
  };
  // Fake calendar
  let evSeq = 1;
  const cal = {
    getName: () => "BSAS Member Events",
    createEvent: (title, start, end, o) => mk({ title, start, end, allDay: false, ...o }),
    createAllDayEvent: (title, start, o) => mk({ title, start, allDay: true, ...o }),
    getEventById: id => events.find(e => e.id === id && !e.deleted) || null
  };
  function mk(o) {
    const e = { id: "ev" + evSeq++, ...o, deleted: false };
    e.getId = () => e.id; e.deleteEvent = () => { e.deleted = true; };
    e.setTime = (s, en) => { e.start = s; e.end = en; e.allDay = false; }; e.setAllDayDate = s => { e.start = s; e.allDay = true; };
    e.setTitle = t => { e.title = t; }; e.setLocation = l => { e.location = l; }; e.setDescription = d => { e.description = d; };
    events.push(e); return e;
  }
  const pad = n => String(n).padStart(2, "0");
  const ctx = {
    console: { error: (...a) => console.log("ERR", ...a), log() {} }, Logger: { log() {} },
    Date: class extends Date { constructor(...a) { a.length ? super(...a) : super(now); } static now() { return now; } },
    Utilities: {
      formatDate: (d, tz, f) => f === "yyyy-MM-dd" ? d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate())
        : f === "yyyyMMddHH" ? "" + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + pad(d.getHours()) : "stamp",
      getUuid: () => crypto.randomUUID(),
      computeHmacSha256Signature: (v, k) => Array.from(crypto.createHmac("sha256", k).update(v).digest()).map(x => (x > 127 ? x - 256 : x))
    },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => props[k] = v, deleteProperty: k => delete props[k] }) },
    CacheService: { getScriptCache: () => ({ get: k => (cache[k] && cache[k].until > now ? cache[k].v : null), put: (k, v, s) => cache[k] = { v, until: now + s * 1000 }, remove: k => delete cache[k] }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    MailApp: { getRemainingDailyQuota: () => 100, sendEmail: m => mail.push(m) },
    SpreadsheetApp: { getActive: () => book, openById: () => book, newDataValidation: () => ({ requireValueInList() { return this; }, setAllowInvalid() { return this; }, build() { return {}; } }) },
    CalendarApp: { getCalendarById: id => id === "private@group.calendar.google.com" ? cal : null },
    ContentService: { MimeType: { JSON: "json" }, createTextOutput: s => ({ setMimeType: () => JSON.parse(s) }) }
  };
  vm.createContext(ctx);
  vm.runInContext(read("members-signin.gs"), ctx); vm.runInContext(read("feedback.gs"), ctx);
  const call = body => ctx.doPost({ postData: { contents: JSON.stringify(body) } });
  const rows = () => (tabs["Feedback"] || []);
  return { ctx, call, mail, events, tabs, rows, advance: ms => now += ms, ctxRun: c => vm.runInContext(c, ctx) };
}
const SET = { "Feedback email": "fb@example.org", "Feedback email Website": "web@example.org" };
const good = (o) => Object.assign({ category: "club", name: "Sam Lee", email: "sam@example.com", phone: "615-555-0101", subject: "Great meeting", message: "Loved it", website: "" }, o);
const send = (w, f) => w.call({ action: "feedback", fields: f, opened: Date.UTC(2026, 11, 6, 17) });

let w = world(SET);
assert.deepStrictEqual(send(w, good()), { ok: true });
const head0 = w.rows()[0], row = w.rows()[1], c = n => row[head0.indexOf(n)];
assert.strictEqual(c("Status"), "New"); assert.strictEqual(c("Category"), "Club"); assert.strictEqual(c("Subject"), "Great meeting");
assert.strictEqual(w.mail.length, 1); assert.strictEqual(w.mail[0].to, "fb@example.org"); assert.strictEqual(w.mail[0].replyTo, "sam@example.com");
assert.ok(w.mail[0].subject.includes("Club") && w.mail[0].body.includes("Loved it"));
assert.ok(!/@[a-z0-9-]+\.(com|net|org)/i.test(read("feedback.gs").replace(/\bsam@|@group|@google/g, "")), "no email address in feedback.gs");

// per-category recipient, falling back to the general one
assert.ok(send(w, good({ category: "website", email: "a@b.example" })).ok); assert.strictEqual(w.mail[1].to, "web@example.org");
assert.ok(send(w, good({ category: "members", email: "c@d.example" })).ok); assert.strictEqual(w.mail[2].to, "fb@example.org");
assert.strictEqual(w.rows()[3][head0.indexOf("Category")], "Member(s)");

w = world(SET);
assert.deepStrictEqual(send(w, good({ website: "http://spam" })), { ok: true });
assert.deepStrictEqual(w.call({ action: "feedback", fields: good(), opened: Date.UTC(2026, 11, 6, 18) - 1000 }), { ok: true });
assert.strictEqual(w.rows().length, 0); assert.strictEqual(w.mail.length, 0);

w = world(SET);
for (const bad of [{ category: "" }, { category: "bogus" }, { name: "" }, { email: "nope" }, { subject: "" }, { message: "" }]) { const r = send(w, good(bad)); assert.strictEqual(r.ok, false, JSON.stringify(bad)); assert.ok(r.message); }

w = world(SET);
for (let i = 0; i < 3; i++) assert.ok(send(w, good({ name: "=HYPERLINK(\"x\")" + i })).ok);
assert.strictEqual(send(w, good()).error, "busy");
assert.ok(w.rows()[1][w.rows()[0].indexOf("Name")].startsWith("'="));
w.advance(3601e3); assert.ok(send(w, good()).ok);

w = world({});
assert.ok(send(w, good()).ok); assert.strictEqual(w.rows().length, 2); assert.strictEqual(w.mail.length, 0);
console.log("feedback tests passed");
