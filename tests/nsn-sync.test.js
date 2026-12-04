// Runs the Apps Script sync against a fake Google Calendar and a fake NSN download.
// Usage: node tests/nsn-sync.test.js
const fs = require("fs"), vm = require("vm"), path = require("path"), assert = require("assert");
const code = fs.readFileSync(path.join(__dirname, "../apps-script/nsn-sync.gs"), "utf8");

function zonedToDate(y, mo, d, h, mi, s, tz) {           // wall time in tz -> Date
  let guess = Date.UTC(y, mo - 1, d, h, mi, s);
  for (let i = 0; i < 2; i++) {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23",
      year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
      .formatToParts(new Date(guess)).map(x => [x.type, +x.value]));
    const shown = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    guess += Date.UTC(y, mo - 1, d, h, mi, s) - shown;
  }
  return new Date(guess);
}
const Utilities = {
  parseDate(str, tz) { const m = str.match(/(\d+)-(\d+)-(\d+) (\d+):(\d+):(\d+)/).slice(1).map(Number); return zonedToDate(...m, tz); },
  formatDate(d, tz, f) { return f === "yyyy-MM-dd" ? new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(d)
    : new Intl.DateTimeFormat("en-US", { timeZone: tz, dateStyle: "medium", timeStyle: "short" }).format(d); }
};

function fakeCalendar(events) {
  let n = 0;
  const make = (o) => { const e = { _id: ++n, ...o, tags: o.tags || {} };
    return Object.assign(e, {
      getTitle: () => e.title, setTitle: v => e.title = v, getStartTime: () => e.start, getEndTime: () => e.end,
      setTime: (s, t) => { e.start = s; e.end = t; }, getLocation: () => e.location || "", setLocation: v => e.location = v,
      getDescription: () => e.description || "", setDescription: v => e.description = v,
      getTag: k => e.tags[k] || null, setTag: (k, v) => e.tags[k] = v,
      deleteEvent: () => { cal.items = cal.items.filter(x => x !== e); } }); };
  const cal = { items: events.map(make),
    getEvents: (a, b) => cal.items.filter(e => e.end > a && e.start < b),
    createEvent: (title, start, end, opt) => { const e = make({ title, start, end, ...opt }); cal.items.push(e); return e; } };
  return cal;
}

function run(ics, cal, settings = {}) {
  const logs = [];
  const ctx = { Utilities, Logger: { log: s => logs.push(s) }, console,
    CalendarApp: { getCalendarById: () => cal },
    UrlFetchApp: { fetch: () => ({ getResponseCode: () => 200, getContentText: () => ics }) } };
  vm.createContext(ctx); vm.runInContext(code, ctx);
  Object.assign(ctx.SETTINGS, { DRY_RUN: false }, settings);   // tests never depend on the saved DRY_RUN value
  return { result: ctx.syncNsnEvents(), logs };
}

const day = (n) => { const d = new Date(Date.now() + n * 864e5); return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago" }).format(d).replace(/-/g, ""); };
const vevent = (uid, sum, date, t1, t2, loc, extra = "") =>
  `BEGIN:VEVENT\r\nUID:${uid}\r\nDTSTAMP:20261201T000000Z\r\nDTSTART:${date}T${t1}\r\nDTEND:${date}T${t2}\r\nSUMMARY:${sum}\r\nLOCATION:${loc}\r\n${extra}END:VEVENT\r\n`;
const ics = (...ev) => "BEGIN:VCALENDAR\r\nVERSION:2.0\r\n" + ev.join("") + "END:VCALENDAR\r\n";

// 1. First run adds everything, with Nashville times and the From NSN tag.
const cal = fakeCalendar([{ title: "ON: Board meeting", start: new Date(Date.now() + 5 * 864e5), end: new Date(Date.now() + 5 * 864e5 + 36e5) }]);
const feed1 = ics(
  vevent("123456", "Public Star Party at Shelby Bottoms", day(10), "183000", "213000", "Shelby Bottoms Nature Center\\, 1900 Davidson St\\, Nashville\\, TN"),
  vevent("123457", "Monthly meeting", day(20), "190000", "210000", "Warner Park Nature Center"),
  vevent("123458", "Long folded title that goes on and\r\n  on", day(30), "180000", "200000", "Centennial Park"));
let r = run(feed1, cal).result;
assert.equal(r.added.length, 3); assert.equal(cal.items.length, 4);
const sp = cal.items.find(e => e.tags.nsnEventId === "123456");
assert.equal(sp.location, "Shelby Bottoms Nature Center, 1900 Davidson St, Nashville, TN");
assert.match(sp.description, /^From NSN/);
assert.equal(new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", hour: "numeric", minute: "2-digit" }).format(sp.start), "6:30 PM");
assert.equal(cal.items.find(e => e.tags.nsnEventId === "123458").title, "Long folded title that goes on and on");

// 2. Second run with the same feed changes nothing.
r = run(feed1, cal).result; assert.equal(r.unchanged, 3); assert.equal(r.added.length + r.updated.length + r.removed.length, 0);

// 3. Officer marks it ON; NSN moves the time. Status word is kept, time updated.
sp.title = "ON: " + sp.title;
const feed2 = feed1.replace(`${day(10)}T183000`, `${day(10)}T190000`);
r = run(feed2, cal).result;
assert.equal(r.updated.length, 1); assert.equal(sp.title, "ON: Public Star Party at Shelby Bottoms");
assert.equal(new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", hour: "numeric", minute: "2-digit" }).format(sp.start), "7:00 PM");

// 4. NSN cancels one: title gets CANCELLED.
const feed3 = feed2.replace("SUMMARY:Monthly meeting\r\n", "SUMMARY:Monthly meeting\r\nSTATUS:CANCELLED\r\n");
run(feed3, cal); assert.equal(cal.items.find(e => e.tags.nsnEventId === "123457").title, "CANCELLED: Monthly meeting");

// 5. NSN drops one: it's removed. Hand-made club event untouched.
const feed4 = ics(vevent("123456", "Public Star Party at Shelby Bottoms", day(10), "190000", "213000", "Shelby Bottoms Nature Center\\, 1900 Davidson St\\, Nashville\\, TN"),
                  vevent("123457", "Monthly meeting", day(20), "190000", "210000", "Warner Park Nature Center", "STATUS:CANCELLED\r\n"));
r = run(feed4, cal).result; assert.equal(r.removed.length, 1);
assert.ok(cal.items.some(e => e.title === "ON: Board meeting")); assert.equal(cal.items.length, 3);

// 6. Empty NSN answer: stops without deleting.
assert.throws(() => run(ics(), cal), /Nothing was changed/); assert.equal(cal.items.length, 3);

// 7. Too many deletions: stops.
assert.throws(() => run(ics(vevent("999", "Other", day(3), "190000", "200000", "X")), cal, { MAX_DELETES_PER_RUN: 1 }), /would be removed/);
assert.equal(cal.items.length, 3);

// 8. Dry run changes nothing.
const before = JSON.stringify(cal.items.map(e => [e.title, e.start]));
run(feed1, cal, { DRY_RUN: true }); assert.equal(JSON.stringify(cal.items.map(e => [e.title, e.start])), before);

// 9. Bad reply from NSN (HTML error page) is refused.
assert.throws(() => run("<html>error</html>", cal), /isn't a calendar file/);

console.log("All 9 NSN sync checks passed.");

// 10. The real NSN download (saved 2026-12-04): 20 events, Nashville times, NSN numbers as ids.
const real = fs.readFileSync(path.join(__dirname, "fixtures/nsn-real-2026-12-04.ics"), "utf8");
const cal2 = fakeCalendar([]);
const ctx2 = { Utilities, Logger: { log() {} }, CalendarApp: { getCalendarById: () => cal2 },
  UrlFetchApp: { fetch: () => ({ getResponseCode: () => 200, getContentText: () => real }) } };
vm.createContext(ctx2); vm.runInContext(code, ctx2);
const parsed = ctx2.parseIcs_(real);
assert.equal(parsed.length, 20);
assert.equal(parsed[0].id, "121562");
assert.equal(parsed[0].start.toISOString(), "2026-12-13T00:30:00.000Z");   // 6:30 pm CST
assert.equal(parsed[11].start.toISOString(), "2027-07-11T02:00:00.000Z");  // 9:00 pm CDT (summer time)
assert.equal(parsed[0].location, "Shelby Bottoms Nature Center, 1900 Shelby Bottoms Greenway, Nashville, TN 37206");
console.log("Real NSN download parsed: " + parsed.length + " events.");

// 11. Calendar moved by export/import (labels lost): NSN events are adopted, not duplicated.
const moved = fakeCalendar(cal.items.map(e => ({ title: e.title, start: e.start, end: e.end, location: e.location, description: e.description })));
const countBefore = moved.items.length;
r = run(feed4, moved).result;
assert.equal(r.added.length, 0); assert.equal(moved.items.length, countBefore);
assert.equal(moved.items.find(e => /Shelby/.test(e.title)).tags.nsnEventId, "123456");
assert.equal(moved.items.find(e => /Shelby/.test(e.title)).title, "ON: Public Star Party at Shelby Bottoms");
console.log("Moved-calendar check passed.");
