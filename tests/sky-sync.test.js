// Runs the comets and asteroids copy job (apps-script/sky-sync.gs) against a fake Google Calendar
// and pretend COBS / NASA JPL answers. Usage: node tests/sky-sync.test.js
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

// Pretend COBS and NASA JPL. `cobs` / `jpl` are functions of the date giving the reply (object, or a number = HTTP error).
function run(cobs, jpl, cal, settings = {}) {
  const logs = [], asked = [];
  const reply = (v) => ({ getResponseCode: () => typeof v === "number" ? v : 200, getContentText: () => typeof v === "number" ? "error" : JSON.stringify(v) });
  const ctx = { Utilities, Logger: { log: s => logs.push(s) },
    CalendarApp: { getCalendarById: () => cal },
    UrlFetchApp: { fetch: (url) => { asked.push(url);
      if (/cobs\.si/.test(url)) return reply(cobs(url.match(/date=([\d-]+)/)[1]));
      return reply(jpl(url.match(/obs-time=([\d-]+)/)[1])); } } };
  vm.createContext(ctx); vm.runInContext(code, ctx);
  Object.assign(ctx.SKY_SETTINGS, { DRY_RUN: false }, settings);
  return { result: ctx.syncSkyEvents(), logs, asked, ctx };
}

const cobsOk = () => ({ comet_list: [
  { comet_fullname: "24P/Schaumasse", magnitude: 9.1, best_ra: "02:10:30.00", best_dec: "-05:12:30.4", trend: "fade" },
  { comet_fullname: "C/2026 A1 (Test)", magnitude: 7.4, best_ra: "18:00:00", best_dec: "40:00:00", trend: "bright" }],
  signature: { version: "1.3" } });
const jplOk = () => ({ fields: ["Designation", "Full name", "Rise time", "Transit time", "Set time", "Max. time observ.", "R.A.", "Dec.", "Vmag"],
  data: [["4", "     4 Vesta (A807 FA)", "18:00", "00:30", "07:00", "08:00", "05:40:12", "+21 30 00", "6.9"],
         ["1", "     1 Ceres (A899 OF)", "20:00", "02:30", "09:00", "07:00", "08:00:00", "+18 00 00", "8.3"]] });
const zero = () => ({ message: "No comets found" });

// 1. First run: one all-day event per date (tonight + 4 weeks), with machine-readable lines.
const cal = fakeCalendar([{ title: "Club note: bring binoculars", start: new Date(Date.now() + 5 * 864e5), end: new Date(Date.now() + 5 * 864e5 + 36e5) }]);
let r = run(cobsOk, jplOk, cal);
assert.equal(r.result.added.length, 5, r.logs.join("\n"));
assert.equal(cal.items.length, 6);
const ev = cal.items.find(e => e.title === "Comets and asteroids in view");
assert.ok(ev.allDay);
const lines = ev.description.split("\n");
assert.equal(lines[0], "From COBS (comets) and NASA JPL (asteroids)");
assert.equal(lines[1], "COMET | C/2026 A1 (Test) | 7.4 | 18.0000 | 40.000 | bright");          // brightest first
assert.equal(lines[2], "COMET | 24P/Schaumasse | 9.1 | 2.1750 | -5.208 | fade");
assert.equal(lines[3], "ASTEROID | 4 Vesta (A807 FA) | 6.9 | 5.6700 | 21.500 | ");
assert.ok(r.asked.some(u => /cobs\.si\/api\/planner\.api\?date=\d{4}-\d\d-\d\d&lat=36\.1627&long=-86\.7816/.test(u)));
assert.ok(r.asked.some(u => /sbwobs\.api\?lat=36\.1627&lon=-86\.7816&alt=0\.15&obs-time=/.test(u)));

// 2. Same answers again: nothing changes.
r = run(cobsOk, jplOk, cal);
assert.equal(r.result.unchanged, 5); assert.equal(r.result.added.length + r.result.updated.length, 0);

// 3. A comet fades out of the list: descriptions updated in place, no new events.
r = run(() => ({ comet_list: [cobsOk().comet_list[0]] }), jplOk, cal);
assert.equal(r.result.updated.length, 5); assert.equal(cal.items.length, 6);
assert.ok(!/Test/.test(ev.description));

// 4. COBS down: lists are kept as they were (not replaced with asteroids only).
const keep = ev.description;
r = run(() => 500, jplOk, cal);
assert.equal(ev.description, keep); assert.equal(r.result.failed.length, 5);

// 5. Nothing in view at all: says so.
r = run(zero, () => ({ count: "0" }), cal);
assert.match(ev.description, /Nothing bright enough tonight/);

// 6. Both services down everywhere: stops, changes nothing.
const before = JSON.stringify(cal.items.map(e => [e.title, e.start, e.description]));
assert.throws(() => run(() => 503, () => 503, cal), /Nothing was changed/);
assert.equal(JSON.stringify(cal.items.map(e => [e.title, e.start, e.description])), before);

// 7. Dry run changes nothing.
run(cobsOk, jplOk, cal, { DRY_RUN: true });
assert.equal(JSON.stringify(cal.items.map(e => [e.title, e.start, e.description])), before);
assert.ok(cal.items.some(e => e.title === "Club note: bring binoculars"));

// 8. Position formats.
const p = run(cobsOk, jplOk, fakeCalendar([])).ctx;
assert.equal(p.skySexa_("-00:30:00"), -0.5); assert.equal(p.skySexa_("+21 30 00"), 21.5); assert.equal(p.skySexa_(12.25), 12.25);

// 9. Lives happily in the same Apps Script project as the NSN copy job (no shared names).
const both = { Utilities, Logger: { log() {} } };
vm.createContext(both); vm.runInContext(nsnCode, both); const nsnSettings = JSON.stringify(both.SETTINGS);
vm.runInContext(code, both);
assert.equal(JSON.stringify(both.SETTINGS), nsnSettings);
assert.equal(typeof both.syncNsnEvents, "function"); assert.equal(typeof both.parseIcs_, "function");

console.log("All 9 comets and asteroids copy checks passed.");
