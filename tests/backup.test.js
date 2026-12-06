// Runs the nightly backup (apps-script/backup.gs) against fake Google services.
// Usage: node tests/backup.test.js
const fs = require("fs"), vm = require("vm"), path = require("path"), assert = require("assert");
const code = fs.readFileSync(path.join(__dirname, "../apps-script/backup.gs"), "utf8");

function world(opts) {
  opts = opts || {};
  const files = [], mails = [], props = {}, fetched = [];
  let nextId = 1;
  const folder = (name) => {
    const f = { id: "f" + nextId++, name, kids: [], trashed: false,
      getId: () => f.id, getName: () => f.name, getUrl: () => "https://drive/" + f.id, isTrashed: () => f.trashed,
      setTrashed: v => { f.trashed = v; },
      createFolder: n => { const k = folder(n); f.kids.push(k); return k; },
      createFile: b => { files.push({ in: f.name, name: b.getName(), data: b.data }); },
      getFolders: () => { let i = 0; const live = f.kids; return { hasNext: () => i < live.length, next: () => live[i++] }; },
      getFoldersByName: n => { const m = f.kids.filter(k => k.name === n); let i = 0; return { hasNext: () => i < m.length, next: () => m[i++] }; }
    };
    return f;
  };
  const root = folder("My Drive");
  const blob = (data, type, name) => { const b = { data, getName: () => name, setName: n => { name = n; return b; } }; return b; };
  const ev = (o) => ({
    getId: () => o.id, getTitle: () => o.title, getDescription: () => o.desc || "", getLocation: () => o.loc || "",
    isAllDayEvent: () => !!o.allDay, getAllDayStartDate: () => o.start, getAllDayEndDate: () => o.end,
    getStartTime: () => o.start, getEndTime: () => o.end
  });
  const cals = {
    "51bed3853e38a6b5c2a0240b04ed735a3450069217dfe33cad52593610aa6f32@group.calendar.google.com": [
      ev({ id: "a1@google.com", title: "Star party, Long Hunter", desc: "NASA Night Sky Network event #121562\nBring red lights; dress warm",
           loc: "Long Hunter State Park, TN", start: new Date(Date.UTC(2026, 11, 13, 0, 30)), end: new Date(Date.UTC(2026, 11, 13, 3, 0)) })],
    "c07d3ab410a221b39a09424faf01f34741e7c3900aac261392f95273f1a69bfd@group.calendar.google.com": [
      ev({ id: "s1", title: "Geminids peak", allDay: true, start: new Date(2026, 11, 14), end: new Date(2026, 11, 15) })]
  };
  const ctx = {
    console, JSON, Date, Math, String,
    Logger: { log() {} },
    Session: { getScriptTimeZone: () => "America/Chicago", getEffectiveUser: () => ({ getEmail: () => "bobby@example.com" }) },
    Utilities: { formatDate: () => opts.stamp || "2026-12-06 0300", sleep() {}, newBlob: blob },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => props[k] = v }) },
    DriveApp: { getRootFolder: () => root, getFolderById: id => { throw new Error("no " + id); } },
    ScriptApp: { getOAuthToken: () => "tok" },
    UrlFetchApp: { fetch: (url) => {
      fetched.push(url);
      const bad = opts.failId && url.indexOf(opts.failId) >= 0;
      return { getResponseCode: () => bad ? 403 : 200, getBlob: () => blob("xlsx:" + url, "x", "export.xlsx") };
    } },
    CalendarApp: { getCalendarById: id => cals[id] ? { getEvents: () => cals[id] } : null },
    MailApp: { sendEmail: (to, subj, body) => mails.push({ to, subj, body }) },
    settings_: () => opts.settings || {},
    SETTING_NAMES: { memberCalendar: "member calendar" },
    things_: () => [
      { kind: "folder", name: "BSAS Website folder", id: "WEB" },
      { kind: "calendar", name: "Events calendar", id: "cal" },
      { kind: "file", name: "Website: Members", id: "MEM" },
      { kind: "file", name: "Website: Loaner equipment", id: "LOAN" },
      { kind: "folder", name: "Natchez Trace permit folder", id: "PERMIT" },
      { kind: "file", name: "Website: Leadership", id: "LEAD" },
      { kind: "file", name: "Website: Links", id: "LINKS" },
      { kind: "file", name: "Website: FAQ", id: "FAQ" },
      { kind: "file", name: "Website: FAQ again", id: "FAQ" },
      { kind: "folder", name: "Photo of the month folder", id: "" }
    ]
  };
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  return { ctx, root, files, mails, props, fetched };
}

// 1. A normal run saves every Sheet once, both calendars, and a note, in a dated folder outside the website folder.
{
  const w = world();
  const r = w.ctx.backupNow();
  assert.strictEqual(r.problems.length, 0);
  assert.strictEqual(w.root.kids.length, 1);
  assert.strictEqual(w.root.kids[0].name, "BSAS Website backups");
  assert.strictEqual(w.root.kids[0].kids[0].name, "2026-12-06 0300");
  const names = w.files.map(f => f.name);
  assert.deepStrictEqual(names, [
    "Website: Members 2026-12-06.xlsx", "Website: Loaner equipment 2026-12-06.xlsx", "Website: Leadership 2026-12-06.xlsx",
    "Website: Links 2026-12-06.xlsx", "Website: FAQ 2026-12-06.xlsx",
    "BSAS events calendar 2026-12-06.ics", "BSAS Sky Events calendar 2026-12-06.ics", "About this backup.txt"]);
  assert.ok(w.fetched.every(u => /^https:\/\/docs\.google\.com\/spreadsheets\/d\/[A-Z]+\/export\?format=xlsx$/.test(u)));
  assert.strictEqual(w.mails.length, 0);

  const ics = w.files[5].data;
  assert.ok(ics.startsWith("BEGIN:VCALENDAR\r\n") && ics.endsWith("END:VCALENDAR\r\n"));
  assert.ok(ics.includes("DTSTART:20261213T003000Z\r\n"));
  assert.ok(ics.includes("SUMMARY:Star party\\, Long Hunter\r\n"));
  ics.split("\r\n").forEach(l => assert.ok(l.length <= 75, "line too long: " + l));
  const unfolded = ics.replace(/\r\n /g, "");
  assert.ok(unfolded.includes("DESCRIPTION:NASA Night Sky Network event #121562\\nBring red lights\\; dress warm"));
  const sky = w.files[6].data;
  assert.ok(sky.includes("DTSTART;VALUE=DATE:20261214\r\nDTEND;VALUE=DATE:20261215\r\n"));

  // A second run reuses the same backups folder (remembered in a script property).
  assert.ok(w.props.BACKUP_FOLDER);
}

// 2. If a Sheet can't be saved: the rest are still saved, Bobby gets an email, and nothing old is trashed.
{
  const w = world({ failId: "LOAN" });
  const home = w.ctx.backupFolder_();
  for (let d = 1; d <= 20; d++) home.createFolder("2026-09-" + String(d).padStart(2, "0") + " 0300");
  const r = w.ctx.backupNow();
  assert.strictEqual(r.problems.length, 1);
  assert.ok(/Loaner equipment: Google said 403/.test(r.problems[0]));
  assert.strictEqual(w.files.filter(f => f.name.endsWith(".xlsx")).length, 4);
  assert.strictEqual(w.mails.length, 1);
  assert.ok(w.mails[0].body.includes("COULDN'T SAVE"));
  assert.strictEqual(r.trashed, 0);
  assert.ok(home.kids.every(k => !k.trashed));
}

// 3. Pruning: older than 30 days goes to the Trash, but the newest 10 always stay, and odd folders are left alone.
{
  const w = world();
  const home = w.ctx.backupFolder_();
  const mk = n => home.createFolder(n);
  mk("keep me");                                                  // not a backup folder name
  for (let d = 1; d <= 30; d++) mk("2026-10-" + String(d).padStart(2, "0") + " 0300");
  for (let d = 1; d <= 5; d++) mk("2026-12-0" + d + " 0300");
  const n = w.ctx.pruneOld_(home, new Date(2026, 11, 6));
  const gone = home.kids.filter(k => k.trashed).map(k => k.name);
  assert.ok(!gone.includes("keep me"));
  assert.ok(gone.every(x => x < "2026-11-06"));
  // The 10 newest (Dec 1-5 and Oct 26-30) stay even though those October ones are old; Oct 1-25 go.
  assert.strictEqual(n, 25);
  assert.strictEqual(gone.length, 25);
  assert.ok(!gone.includes("2026-10-26 0300") && gone.includes("2026-10-25 0300"));
}
// 3b. With only old backups, the newest 10 are still kept.
{
  const w = world();
  const home = w.ctx.backupFolder_();
  for (let d = 1; d <= 15; d++) home.createFolder("2026-01-" + String(d).padStart(2, "0") + " 0300");
  const n = w.ctx.pruneOld_(home, new Date(2026, 11, 6));
  assert.strictEqual(n, 5);
  assert.deepStrictEqual(home.kids.filter(k => !k.trashed).map(k => k.name)[0], "2026-01-06 0300");
}

// The private member-events calendar (Settings "Member calendar") is backed up too, when it's set.
{
  const w = world({ settings: { "member calendar": "private@group.calendar.google.com" } });
  const r = w.ctx.backupNow();
  assert.ok(r.problems.some(p => /BSAS Member Events calendar/.test(p)) || w.files.some(f => /Member Events calendar/.test(f.name)),
    "member calendar is tried: " + JSON.stringify(r.problems));
}

console.log("backup tests passed");
