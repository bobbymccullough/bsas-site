// Runs the outreach request form + accepted-request calendar script (apps-script/outreach.gs, together with
// members-signin.gs) against fake Google services.   Usage: node tests/outreach.test.js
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
    console: { error() {}, log() {} }, Logger: { log() {} },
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
  vm.runInContext(read("members-signin.gs"), ctx); vm.runInContext(read("outreach.gs"), ctx);
  const call = body => ctx.doPost({ postData: { contents: JSON.stringify(body) } });
  const rows = () => (tabs["Outreach requests"] || []);
  return { ctx, call, mail, events, tabs, rows, advance: ms => now += ms, ctxRun: c => vm.runInContext(c, ctx) };
}
const SET = { "Outreach email": "outreach@example.org", "Member calendar": "private@group.calendar.google.com" };
const good = (o) => Object.assign({ group: "Oak Hill Elementary", contact: "Pat Smith", email: "pat@school.example", phone: "615-555-0100",
  type: "Star party", date: "2027-03-14", time: "19:00", location: "100 Oak St, Nashville, TN", attendance: "60", notes: "Science night", website: "" }, o);
const send = (w, f, extra) => w.call(Object.assign({ action: "outreach", fields: f, opened: Date.UTC(2026, 11, 6, 17) }, extra));

// 1. A good request: saved as New, emailed to the Settings address, no address in the code.
let w = world(SET);
let r = send(w, good());
assert.deepStrictEqual(r, { ok: true });
assert.strictEqual(w.rows().length, 2);
const head = w.rows()[0], row = w.rows()[1], c = n => row[head.indexOf(n)];
assert.strictEqual(c("Status"), "New"); assert.strictEqual(c("Group"), "Oak Hill Elementary"); assert.strictEqual(c("Date"), "2027-03-14");
assert.strictEqual(w.mail.length, 1); assert.strictEqual(w.mail[0].to, "outreach@example.org"); assert.strictEqual(w.mail[0].replyTo, "pat@school.example");
assert.ok(w.mail[0].body.includes("Oak Hill Elementary"));
assert.ok(!/@[a-z0-9-]+\.(com|net|org)/i.test(read("outreach.gs").replace(/\bpat@|@group|@google/g, "")), "no email address in outreach.gs");

// 2. Robots: honeypot filled, too fast. Pretend success, save nothing.
w = world(SET);
assert.deepStrictEqual(send(w, good({ website: "http://spam" })), { ok: true });
assert.deepStrictEqual(w.call({ action: "outreach", fields: good(), opened: Date.UTC(2026, 11, 6, 18) - 1000 }), { ok: true });
assert.strictEqual(w.rows().length, 0); assert.strictEqual(w.mail.length, 0);

// 3. Bad input is explained.
w = world(SET);
for (const bad of [{ group: "" }, { contact: "" }, { email: "nope" }, { type: "party bus" }, { date: "tomorrow" }, { date: "2026-01-01" }, { date: "2027-02-31" }, { location: "" }]) {
  r = send(w, good(bad)); assert.strictEqual(r.ok, false, JSON.stringify(bad)); assert.ok(r.message);
}
assert.strictEqual(w.rows().length, 0);

// 4. Rate limits: 3 per email per hour; then fine again after the hour. Formulas are defused.
w = world(SET);
for (let i = 0; i < 3; i++) assert.ok(send(w, good({ group: "=HYPERLINK(\"x\")" + i })).ok);
assert.strictEqual(send(w, good()).error, "busy");
assert.ok(w.rows()[1][w.rows()[0].indexOf("Group")].startsWith("'="));
assert.ok(send(w, good({ email: "other@school.example" })).ok);
w.advance(3601e3); assert.ok(send(w, good()).ok);

// 5. No outreach email set: still saved, nobody emailed.
w = world({ "Member calendar": SET["Member calendar"] });
assert.ok(send(w, good()).ok); assert.strictEqual(w.rows().length, 2); assert.strictEqual(w.mail.length, 0);

// 6. Accepting creates one event on the PRIVATE calendar, with contact details for members, and only once.
w = world(SET); send(w, good());
const set = (n, v) => { const rr = w.rows(); rr[1][rr[0].indexOf(n)] = v; }, get = n => w.rows()[1][w.rows()[0].indexOf(n)];
w.ctx.processOutreach(); assert.strictEqual(w.events.length, 0, "New requests make no event");
set("Status", "Accepted"); w.ctx.processOutreach();
assert.strictEqual(w.events.length, 1);
let ev = w.events[0];
assert.strictEqual(ev.title, "Outreach star party: Oak Hill Elementary");
assert.strictEqual(ev.start.getHours(), 19); assert.strictEqual(ev.end.getHours(), 21); assert.strictEqual(ev.location, "100 Oak St, Nashville, TN");
for (const shown of ["pat@school.example", "615-555-0100", "Pat Smith", "Science night"]) assert.ok(ev.description.includes(shown), shown);
for (const hidden of ["pat@school.example", "615-555-0100", "Pat Smith"]) assert.ok(!ev.title.includes(hidden), "not in the title");
assert.ok(get("Event ID")); assert.ok(/members-only calendar/.test(get("Calendar note")));
w.ctx.processOutreach(); w.ctx.processOutreach(); assert.strictEqual(w.events.length, 1, "no duplicates");

// 7. Edits after creation update the same event; a hand edit is left alone when nothing in the row changed.
ev.setDescription(ev.description); const handTitle = (ev.title = "Hand-edited title");
w.ctx.processOutreach(); assert.strictEqual(ev.title, "Hand-edited title");
set("Start time", "6:30 PM"); set("Hours", "3"); set("Location", "Gym, 5 Elm St"); w.ctx.processOutreach();
assert.strictEqual(w.events.length, 1); assert.strictEqual(ev.start.getHours(), 18); assert.strictEqual(ev.start.getMinutes(), 30);
assert.strictEqual(ev.end.getHours(), 21); assert.strictEqual(ev.location, "Gym, 5 Elm St"); assert.strictEqual(ev.title, "Outreach star party: Oak Hill Elementary");

// 8. Declined after accepted removes the event; accepting again makes a new one. "Scheduled" counts as accepted.
set("Status", "Declined"); w.ctx.processOutreach();
assert.ok(ev.deleted); assert.strictEqual(get("Event ID"), "");
set("Status", "Scheduled"); w.ctx.processOutreach();
assert.strictEqual(w.events.filter(e => !e.deleted).length, 1);

// 9. Event deleted by hand: not silently recreated.
w.events.filter(e => !e.deleted)[0].deleted = true; w.ctx.processOutreach();
assert.strictEqual(w.events.filter(e => !e.deleted).length, 0); assert.ok(/deleted by hand/.test(get("Calendar note")));
set("Event ID", ""); w.ctx.processOutreach(); assert.strictEqual(w.events.filter(e => !e.deleted).length, 1);

// 10. No usable time -> all-day event with "time to be confirmed"; a bad date -> a note, no event.
w = world(SET); send(w, good({ time: "after school" }));
let rr = w.rows(); rr[1][rr[0].indexOf("Status")] = "Accepted"; w.ctx.processOutreach();
assert.strictEqual(w.events.length, 1); assert.strictEqual(w.events[0].allDay, true); assert.ok(w.events[0].description.includes("Time to be confirmed"));
w = world(SET); send(w, good()); rr = w.rows(); rr[1][rr[0].indexOf("Status")] = "Accepted"; rr[1][rr[0].indexOf("Date")] = "someday";
w.ctx.processOutreach(); assert.strictEqual(w.events.length, 0); assert.ok(/valid Date/.test(rr[1][rr[0].indexOf("Calendar note")]));

// 11. No member calendar set: nothing created, nothing broken.
w = world({ "Outreach email": "o@example.org" }); send(w, good()); rr = w.rows(); rr[1][rr[0].indexOf("Status")] = "Accepted";
assert.deepStrictEqual(Array.from(w.ctx.processOutreach()), []); assert.strictEqual(w.events.length, 0);

// 12. Time parsing, and the Role column knows the outreach job.
const T = s => w.ctxRun("JSON.stringify(outreachTime_(" + JSON.stringify(s) + "))");
assert.strictEqual(T("7pm"), '{"h":19,"min":0}'); assert.strictEqual(T("7:30 PM"), '{"h":19,"min":30}'); assert.strictEqual(T("12:00 AM"), '{"h":0,"min":0}');
assert.strictEqual(T("19:00"), '{"h":19,"min":0}'); assert.strictEqual(T("7:30:00 PM"), '{"h":19,"min":30}'); assert.strictEqual(T("evening"), "null"); assert.strictEqual(T(""), "null");
assert.deepStrictEqual(Array.from(w.ctxRun('jobsFrom_("Outreach, calendar")')), ["outreach", "calendar"]);
console.log("outreach: all checks passed");
