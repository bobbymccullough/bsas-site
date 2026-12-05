// Runs the In-The-Sky.org copy job (apps-script/sky-sync.gs) against a fake Google Calendar
// and a pretend download. Usage: node tests/sky-sync.test.js
const fs = require("fs"), vm = require("vm"), path = require("path"), assert = require("assert");
const code = fs.readFileSync(path.join(__dirname, "../apps-script/sky-sync.gs"), "utf8");
const nsnCode = fs.readFileSync(path.join(__dirname, "../apps-script/nsn-sync.gs"), "utf8");
const TZ = "America/Chicago";

function zonedToDate(y, mo, d, h, mi, s, tz) {
  let guess = Date.UTC(y, mo - 1, d, h, mi, s);
  for (let i = 0; i < 2; i++) {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23",
      year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
      .formatToParts(new Date(guess)).map(x => [x.type, +x.value]));
    guess += Date.UTC(y, mo - 1, d, h, mi, s) - Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  }
  return new Date(guess);
}
const Utilities = {
  parseDate(str, tz) { const m = str.match(/(\d+)-(\d+)-(\d+) (\d+):(\d+):(\d+)/).slice(1).map(Number); return zonedToDate(...m, tz); },
  formatDate(d, tz, f) {
    if (f === "yyyy") return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric" }).format(d);
    if (f === "yyyy-MM-dd") return new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(d);
    return new Intl.DateTimeFormat("en-US", { timeZone: tz, dateStyle: "medium", timeStyle: "short" }).format(d);
  }
};

function fakeCalendar(events) {
  const make = (o) => { const e = { ...o, tags: o.tags || {} };
    return Object.assign(e, {
      getTitle: () => e.title, setTitle: v => e.title = v, getStartTime: () => e.start, getEndTime: () => e.end,
      setTime: (s, t) => { e.start = s; e.end = t; }, setAllDayDate: d => { e.start = d; e.end = new Date(d.getTime() + 864e5); },
      getDescription: () => e.description || "", setDescription: v => e.description = v,
      getTag: k => e.tags[k] || null, setTag: (k, v) => e.tags[k] = v,
      deleteEvent: () => { cal.items = cal.items.filter(x => x !== e); } }); };
  const cal = { items: events.map(make),
    getEvents: (a, b) => cal.items.filter(e => e.end > a && e.start < b),
    createEvent: (title, start, end, opt) => { const e = make({ title, start, end, ...opt }); cal.items.push(e); return e; },
    createAllDayEvent: (title, date, opt) => { const e = make({ title, start: date, end: new Date(date.getTime() + 864e5), allDay: true, ...opt }); cal.items.push(e); return e; } };
  return cal;
}

// Pretend In-The-Sky.org: one calendar per year; `byYear` maps year -> ics text (or an HTTP code).
function run(byYear, cal, settings = {}) {
  const logs = [], asked = [];
  const ctx = { Utilities, Logger: { log: s => logs.push(s) },
    CalendarApp: { getCalendarById: () => cal },
    UrlFetchApp: { fetch: (url) => { asked.push(url); const y = url.match(/year=(\d+)/)[1]; const v = byYear[y];
      return { getResponseCode: () => typeof v === "number" ? v : 200, getContentText: () => typeof v === "string" ? v : "" }; } } };
  vm.createContext(ctx); vm.runInContext(code, ctx);
  Object.assign(ctx.SKY_SETTINGS, { CALENDAR_ID: "test", DRY_RUN: false }, settings);
  return { result: ctx.syncSkyEvents(), logs, asked, ctx };
}

const ymd = (n) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date(Date.now() + n * 864e5)).replace(/-/g, "");
const utc = (n, hhmm) => { const d = new Date(Date.now() + n * 864e5); return d.toISOString().slice(0, 10).replace(/-/g, "") + "T" + hhmm + "00Z"; };
const vevent = (uid, sum, start, desc = "", allDay = false) =>
  `BEGIN:VEVENT\r\nUID:${uid}\r\nDTSTART${allDay ? ";VALUE=DATE" : ""}:${start}\r\nSUMMARY:${sum}\r\n` +
  (desc ? `DESCRIPTION:${desc}\r\n` : "") + `URL:https://in-the-sky.org/news.php?id=${uid}\r\nEND:VEVENT\r\n`;
const ics = (...ev) => "BEGIN:VCALENDAR\r\nVERSION:2.0\r\n" + ev.join("") + "END:VCALENDAR\r\n";
const thisYear = new Date().getUTCFullYear();

// 1. Only occultations, comets and asteroids are copied; moon phases etc. are skipped.
const feedA = ics(
  vevent("occ1", "Lunar occultation of Regulus", utc(10, "0412"), "The Moon will pass in front of Regulus\\, as seen from Nashville. Long text\r\n  continues here."),
  vevent("com1", "Comet C/2026 A1 reaches its brightest", ymd(40), "Comet at mag 9.", true),
  vevent("ast1", "Asteroid 7 Iris at opposition", utc(60, "1200"), "Best time to see Iris."),
  vevent("moon1", "Full Moon", utc(12, "0300"), "The Moon is full."),
  vevent("mars1", "Close approach of the Moon and Mars", utc(14, "0100"), "Pair up."));
const cal = fakeCalendar([{ title: "Club note: bring binoculars", start: new Date(Date.now() + 5 * 864e5), end: new Date(Date.now() + 5 * 864e5 + 36e5) }]);
let r = run({ [thisYear]: feedA, [thisYear + 1]: ics() }, cal);
assert.equal(r.result.added.length, 3, r.logs.join("\n"));
assert.equal(cal.items.length, 4);
const occ = cal.items.find(e => e.tags.skyEventId === "occ1");
assert.match(occ.description, /^From In-The-Sky\.org\nThe Moon will pass in front of Regulus, as seen from Nashville\. Long text continues here\.\nMore: https:\/\/in-the-sky\.org\/news\.php\?id=occ1/);
assert.equal(occ.end - occ.start, 30 * 6e4);
assert.ok(cal.items.find(e => e.tags.skyEventId === "com1").allDay);
assert.ok(r.asked.every(u => /town=4644585/.test(u)));

// 2. Same feed again: nothing changes.
r = run({ [thisYear]: feedA, [thisYear + 1]: ics() }, cal);
assert.equal(r.result.unchanged, 3); assert.equal(r.result.added.length + r.result.updated.length + r.result.removed.length, 0);

// 3. Time moves: updated in place. One disappears: removed. Hand-made event untouched.
const feedB = feedA.replace(utc(10, "0412"), utc(10, "0430")).replace(/BEGIN:VEVENT\r\nUID:ast1[\s\S]*?END:VEVENT\r\n/, "");
r = run({ [thisYear]: feedB, [thisYear + 1]: ics() }, cal);
assert.equal(r.result.updated.length, 1); assert.equal(r.result.removed.length, 1);
assert.equal(occ.start.toISOString().slice(11, 16), "04:30");
assert.ok(cal.items.some(e => e.title === "Club note: bring binoculars"));

// 4. Next year's calendar not published yet (HTTP 404): this year's still copied.
r = run({ [thisYear]: feedB, [thisYear + 1]: 404 }, cal);
assert.equal(r.result.unchanged, 2);

// 5. Robot check page instead of a calendar: stops, changes nothing.
const before = JSON.stringify(cal.items.map(e => [e.title, e.start]));
assert.throws(() => run({ [thisYear]: "<html>Please verify you are human</html>", [thisYear + 1]: ics() }, cal), /isn't a calendar file/);
// 6. Empty answer while we hold events: stops.
assert.throws(() => run({ [thisYear]: ics(), [thisYear + 1]: ics() }, cal), /Nothing was changed/);
// 7. Too many removals: stops.
assert.throws(() => run({ [thisYear]: ics(vevent("x", "Full Moon", utc(3, "0100"))), [thisYear + 1]: ics() }, cal, { MAX_DELETES_PER_RUN: 1 }), /would be removed/);
// 8. Dry run changes nothing.
run({ [thisYear]: feedA, [thisYear + 1]: ics() }, cal, { DRY_RUN: true });
assert.equal(JSON.stringify(cal.items.map(e => [e.title, e.start])), before);

// 9. Lives happily in the same Apps Script project as the NSN copy job (no shared names).
const both = { Utilities, Logger: { log() {} } };
vm.createContext(both); vm.runInContext(nsnCode, both); const nsnSettings = JSON.stringify(both.SETTINGS);
vm.runInContext(code, both);
assert.equal(JSON.stringify(both.SETTINGS), nsnSettings);
assert.equal(typeof both.syncNsnEvents, "function"); assert.equal(typeof both.parseIcs_, "function");

console.log("All 9 sky events copy checks passed.");
