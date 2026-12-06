// Runs the sharing sync (apps-script/sharing-sync.gs, with members-signin.gs helpers) against fake Google services.
// Usage: node tests/sharing-sync.test.js
const fs = require("fs"), vm = require("vm"), path = require("path"), assert = require("assert");
const read = f => fs.readFileSync(path.join(__dirname, "../apps-script/" + f), "utf8");
const code = read("members-signin.gs") + "\n" + read("sharing-sync.gs");

const OWNER = "bobby@example.com";
const LOANERS = "1wFRQ6gj2uBLM2mc_wq7oJDdd_g90o0iLrzYKcU1_n68", PERMIT = "1TuWAI4PGv6CIke3NvUUxykyqG9iyR5aY", MEMBERS = "1tptPgAoDXInfXuMzR3MvVvbBNhtRuEADzWkqDVTQEz0";

function world() {
  const tabs = {
    Members: [["Email", "Name", "Role"]],
    Settings: [["Setting", "Value"], ["Loaner sheet", "https://docs.google.com/spreadsheets/d/" + LOANERS + "/edit"],
               ["Permit folder", "https://drive.google.com/drive/folders/" + PERMIT]]
  };
  const drive = {}, cal = { rules: [{ role: "owner", scope: { type: "user", value: OWNER } }] }, props = {}, log = [];
  const bad = new Set();   // emails Google refuses
  const item = id => (drive[id] = drive[id] || { editors: new Set() });
  const fake = id => {
    const it = item(id);
    return {
      getEditors: () => [...it.editors].map(e => ({ getEmail: () => e })),
      getOwner: () => ({ getEmail: () => OWNER }),
      addEditor: e => { if (bad.has(e)) throw new Error("Access denied: DriveApp."); it.editors.add(e); },
      removeEditor: e => { it.editors.delete(e); }
    };
  };
  const logSheet = {
    appendRow: () => {}, setFrozenRows: () => {}, insertRowsAfter: () => {},
    getRange: () => ({ setValues: v => v.forEach(r => log.push(r.slice(1))) }),
    getLastRow: () => 1 + log.length, deleteRows: () => {}
  };
  let hasLog = false;
  const sheetOf = rows => rows ? { getDataRange: () => ({ getDisplayValues: () => rows }) } : null;
  const ctx = {
    console, Logger: { log() {} }, JSON, Date,
    Session: { getEffectiveUser: () => ({ getEmail: () => OWNER }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => props[k] = v }) },
    SpreadsheetApp: { getActive: () => ({
      getId: () => MEMBERS, toast: () => {},
      getSheetByName: n => n === "Sharing log" ? (hasLog ? logSheet : null) : sheetOf(tabs[n]),
      insertSheet: () => { hasLog = true; return logSheet; } }) },
    DriveApp: { getFileById: fake, getFolderById: fake },
    Calendar: { Acl: {
      list: () => ({ items: cal.rules.slice() }),
      insert: (r) => cal.rules.push(r),
      remove: (id, ruleId) => { cal.rules = cal.rules.filter(r => "user:" + r.scope.value !== ruleId); } } }
  };
  vm.createContext(ctx); vm.runInContext(code, ctx);
  const has = (id, e) => item(id).editors.has(e);
  const onCal = e => cal.rules.some(r => r.scope.value === e && r.role === "writer");
  return { ctx, tabs, drive, has, onCal, log, bad, item, setRoles: rows => { tabs.Members = [["Email", "Name", "Role"]].concat(rows); } };
}

const LINKS = "14oCqjqZr3F5k2dtPpG8neqJ4O3dboFkuwD2-xzJ3eOY", FAQ = "1nWrR16w4JPU-PeDQ1klXb7j_-5c0lybES4j7ixMW9HY", SITE = "1-2LJgSI7KPD9U_jG96au8BfG5zImFMO5";

// 1. Jobs share the right things; the owner is never added; plain members get nothing.
let w = world();
w.setRoles([["Amy@Example.com", "Amy", "admin"], ["ben@example.com", "Ben", "links, loaners"], ["cal@example.com", "Cal", ""], [OWNER, "Bobby", "admin"]]);
w.ctx.updateSharing();
assert.ok(w.has(SITE, "amy@example.com"), "admin gets the website folder");
assert.ok(w.has(LINKS, "amy@example.com") && w.has(PERMIT, "amy@example.com") && w.onCal("amy@example.com"), "admin gets every job");
assert.ok(w.has(LINKS, "ben@example.com") && w.has(LOANERS, "ben@example.com"), "ben gets his two jobs");
assert.ok(!w.has(FAQ, "ben@example.com") && !w.has(SITE, "ben@example.com") && !w.onCal("ben@example.com"), "ben gets nothing else");
assert.ok(!Object.values(w.drive).some(d => d.editors.has("cal@example.com")), "plain members get nothing");
assert.ok(!Object.values(w.drive).some(d => d.editors.has(OWNER)), "owner never added");
assert.ok(w.log.some(r => r[0] === "shared" && r[1] === "ben@example.com" && r[2] === "Website: Links"), "logged");

// 2. Clearing a job removes only that sharing. Hand-shared people stay.
w.item(FAQ).editors.add("helper@example.com");
w.setRoles([["amy@example.com", "Amy", "admin"], ["ben@example.com", "Ben", "links"], [OWNER, "Bobby", "admin"]]);
w.ctx.updateSharing();
assert.ok(!w.has(LOANERS, "ben@example.com") && w.has(LINKS, "ben@example.com"), "loaners removed, links kept");
assert.ok(w.has(FAQ, "helper@example.com"), "hand-shared person untouched");

// 3. Deleting the row removes everything the script added. Nothing changes on a quiet run.
w.setRoles([["amy@example.com", "Amy", "admin"], [OWNER, "Bobby", "admin"]]);
w.ctx.updateSharing();
assert.ok(!w.has(LINKS, "ben@example.com"), "row deleted -> unshared");
const n = w.log.length; w.ctx.updateSharing(); assert.strictEqual(w.log.length, n, "no log rows when nothing changes");

// 4. Brake: more than 5 removals at once are held until confirmBigRemoval.
w.setRoles([[OWNER, "Bobby", "admin"]]);
w.ctx.updateSharing();
assert.ok(w.has(SITE, "amy@example.com") && w.onCal("amy@example.com"), "big removal held");
assert.ok(w.log.some(r => r[0] === "held"), "hold is logged");
w.ctx.confirmBigRemoval();
assert.ok(!w.has(SITE, "amy@example.com") && !w.onCal("amy@example.com") && !w.has(LINKS, "amy@example.com"), "removed after confirm");

// 5. An empty Members tab changes nothing.
w = world();
w.setRoles([["amy@example.com", "Amy", "admin"]]); w.ctx.updateSharing();
w.setRoles([]); w.ctx.updateSharing();
assert.ok(w.has(SITE, "amy@example.com"), "empty list -> nothing removed");

// 6. An email Google refuses is logged once, not every run, and others still work.
w = world(); w.bad.add("nogoogle@example.org");
w.setRoles([["nogoogle@example.org", "Dee", "faq"], ["ed@example.com", "Ed", "faq"]]);
w.ctx.updateSharing(); w.ctx.updateSharing();
assert.ok(w.has(FAQ, "ed@example.com"), "other people still shared");
assert.strictEqual(w.log.filter(r => r[0] === "problem").length, 1, "problem logged once");
assert.ok(/Google account/.test(w.log.find(r => r[0] === "problem")[3]), "friendly message");

console.log("sharing-sync tests passed");
