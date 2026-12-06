// Runs the photo gallery Apps Script (photos.gs + members-signin.gs) against fake Google services.
// Usage: node tests/photos.test.js
const fs = require("fs"), vm = require("vm"), path = require("path"), assert = require("assert"), crypto = require("crypto");
const read = f => fs.readFileSync(path.join(__dirname, "../apps-script/" + f), "utf8");
const code = read("members-signin.gs") + "\n" + read("photos.gs");

// ---- a tiny fake spreadsheet ----
function fakeSheet(name, rows) {
  const sh = {
    rows: rows || [], name,
    getName: () => name,
    getLastRow: () => sh.rows.length,
    getLastColumn: () => sh.rows.reduce((m, r) => Math.max(m, r.length), 0),
    pad() { const w = sh.getLastColumn(); sh.rows.forEach(r => { while (r.length < w) r.push(""); }); },
    getDataRange: () => { sh.pad(); return { getValues: () => sh.rows.map(r => r.slice()), getDisplayValues: () => sh.rows.map(r => r.map(c => String(c))) }; },
    getRange: (r, c, nr = 1, nc = 1) => ({
      getValues: () => { sh.pad(); return sh.rows.slice(r - 1, r - 1 + nr).map(x => x.slice(c - 1, c - 1 + nc)); },
      setValues: v => v.forEach((line, i) => line.forEach((val, j) => { while (sh.rows.length < r + i) sh.rows.push([]); sh.rows[r - 1 + i][c - 1 + j] = val; })),
      setValue: val => { sh.rows[r - 1][c - 1] = val; },
      setFontWeight: () => {}
    }),
    appendRow: r => sh.rows.push(r.slice()),
    deleteRow: n => sh.rows.splice(n - 1, 1),
    setFrozenRows: () => {}
  };
  return sh;
}
function fakeBook(id, name, tabs) {
  const b = {
    tabs, getId: () => id, getName: () => name, getUrl: () => "https://docs.google.com/spreadsheets/d/" + id + "/edit",
    getSheetByName: n => tabs.find(t => t.name === n) || null,
    getSheets: () => tabs,
    insertSheet: n => { const s = fakeSheet(n, []); tabs.push(s); return s; },
    deleteSheet: s => tabs.splice(tabs.indexOf(s), 1)
  };
  return b;
}

function setup(opts = {}) {
  const mail = [], props = {}, cache = {}, files = {}, books = {};
  let now = Date.UTC(2026, 11, 6, 18), n = 0;
  const toBytes = b => Array.from(b).map(x => (x > 127 ? x - 256 : x));
  const folder = (id, name) => ({ id, getId: () => id, getName: () => name, getUrl: () => "https://drive.google.com/drive/folders/" + id,
    createFile: blob => { const fid = "F" + (++n).toString().padStart(24, "0"); files[fid] = { blob, trashed: false, sharing: null,
      getId: () => fid, setSharing: (a, p) => files[fid].sharing = a + "/" + p, setTrashed: t => files[fid].trashed = t, moveTo() {} }; return files[fid]; },
    createFolder: nm => folder("D" + (++n).toString().padStart(24, "0"), nm) });
  const folders = {};
  const members = fakeSheet("Members", [["Email", "Name", "Role"], ["ann@example.com", "Ann", "photos"], ["bob@example.com", "Bob", ""], ["cy@example.com", "Cy", "admin"]]);
  const settings = fakeSheet("Settings", [["Setting", "Value"]].concat(opts.settings || []));
  const mainBook = fakeBook("MEMBERS", "Website: Members", [members, settings]);
  const ctx = {
    console: { error() {}, log() {} }, Logger: { log: m => (ctx.logged = (ctx.logged || []).concat(m)) },
    Date: class extends Date { constructor(...a) { a.length ? super(...a) : super(now); } static now() { return now; } },
    Utilities: {
      getUuid: () => crypto.randomUUID(),
      computeHmacSha256Signature: (v, k) => toBytes(crypto.createHmac("sha256", k).update(v).digest()),
      base64EncodeWebSafe: s => Buffer.from(typeof s === "string" ? s : s.map(x => x & 255)).toString("base64").replace(/\+/g, "-").replace(/\//g, "_"),
      base64DecodeWebSafe: s => toBytes(Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/"), "base64")),
      base64Decode: s => toBytes(Buffer.from(s, "base64")),
      base64Encode: b => Buffer.from(b.map(x => x & 255)).toString("base64"),
      newBlob: (bytes, type, name) => ({ bytes, type, name, getDataAsString: () => Buffer.from(bytes.map(x => x & 255)).toString("utf8") }),
      formatDate: (d, tz, f) => f === "yyyy-MM-dd" ? new Date(d).toISOString().slice(0, 10) : "December 2026"
    },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => props[k] = v, deleteProperty: k => delete props[k] }) },
    CacheService: { getScriptCache: () => ({ get: k => (cache[k] && cache[k].until > now ? cache[k].v : null),
      put: (k, v, s) => cache[k] = { v, until: now + s * 1000 }, remove: k => delete cache[k] }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    MailApp: { getRemainingDailyQuota: () => 100, sendEmail: m => mail.push(m) },
    SpreadsheetApp: {
      getActive: () => mainBook,
      openById: id => { assert.ok(books[id], "unknown sheet " + id); return books[id]; },
      create: name => { const id = "S" + (++n).toString().padStart(24, "0"); books[id] = fakeBook(id, name, [fakeSheet("Sheet1", [])]); return books[id]; }
    },
    DriveApp: {
      Access: { ANYONE_WITH_LINK: "anyone" }, Permission: { VIEW: "view" },
      getFolderById: id => folders[id] || (folders[id] = folder(id, "BSAS Website")),
      getFileById: id => files[id] || { moveTo() {}, setTrashed() {} },
      createFolder: nm => folder("D" + (++n).toString().padStart(24, "0"), nm),
      getStorageUsed: () => 5e9, getStorageLimit: () => 15e9
    },
    ContentService: { MimeType: { JSON: "json" }, createTextOutput: s => ({ setMimeType: () => JSON.parse(s) }) },
    SHARING: { websiteFolder: "1-2LJgSI7KPD9U_jG96au8BfG5zImFMO5" }
  };
  vm.createContext(ctx); vm.runInContext(code, ctx);
  const call = body => ctx.doPost({ postData: { contents: JSON.stringify(body) } });
  const signIn = email => {
    call({ action: "requestCode", email });
    const code = mail.pop().subject.match(/(\d{6})$/)[1];
    return call({ action: "verifyCode", email, code }).token;
  };
  return { ctx, call, mail, files, books, settings, signIn, advance: ms => now += ms, photosTab: () => Object.values(books)[0].getSheetByName("Photos") };
}

const jpeg = kb => Buffer.concat([Buffer.from([0xFF, 0xD8, 0xFF]), Buffer.alloc(kb * 1024 - 3, 7)]).toString("base64");
const photo = (extra = {}) => Object.assign({ title: "Orion Nebula", credit: "Ann A.", description: "M42 from Percy Priest", details: "80mm refractor",
  link: "https://www.astrobin.com/abc/", permission: true, width: 3200, height: 2133, large: jpeg(300), small: jpeg(40) }, extra);

// ---- Before setup: friendly answers ----
let t = setup();
assert.strictEqual(t.call({ action: "gallery" }).error, "not-set-up");
assert.strictEqual(t.call({ action: "nonsense" }).error, "bad-request");

// ---- setupPhotos makes the folder and Sheet and writes Settings ----
t.ctx.setupPhotos();
const sv = Object.fromEntries(t.settings.rows.slice(1).map(r => [String(r[0]).toLowerCase(), r[1]]));
assert.ok(/\/folders\/D/.test(sv["photo folder"]), "photo folder setting");
assert.ok(/\/spreadsheets\/d\/S/.test(sv["photo sheet"]), "photo sheet setting");
assert.strictEqual(sv["photo space (gb)"], 3);
const book = Object.values(t.books)[0];
assert.deepStrictEqual(book.tabs.map(x => x.name), ["Photos", "Removed"], "Sheet1 removed, two tabs");
assert.strictEqual(book.getSheetByName("Photos").rows[0][0], "ID");
t.ctx.setupPhotos();  // safe to run again
assert.strictEqual(Object.keys(t.books).length, 1);
assert.deepStrictEqual(t.call({ action: "gallery" }), { ok: true, photos: [], potm: null });

// ---- Uploads need sign-in, a title, a credit and permission ----
const bob = t.signIn("bob@example.com"), ann = t.signIn("ann@example.com");
assert.strictEqual(t.call({ action: "photoUpload", token: "x.y", photo: photo() }).error, "signed-out");
assert.strictEqual(t.call({ action: "photoUpload", token: bob, photo: photo({ title: " " }) }).error, "missing");
assert.strictEqual(t.call({ action: "photoUpload", token: bob, photo: photo({ permission: false }) }).error, "permission");
assert.strictEqual(t.call({ action: "photoUpload", token: bob, photo: photo({ link: "javascript:alert(1)" }) }).error, "bad-link");
assert.strictEqual(t.call({ action: "photoUpload", token: bob, photo: photo({ large: Buffer.from("<html>").toString("base64") }) }).error, "bad-photo");

let r = t.call({ action: "photoUpload", token: bob, photo: photo() });
assert.ok(r.ok && r.shown, JSON.stringify(r));
assert.ok(/^p[0-9a-f]{9}$/.test(r.id));
const made = Object.values(t.files);
assert.strictEqual(made.length, 2);
assert.ok(made.every(f => f.sharing === "anyone/view"), "files viewable by link");
assert.ok(made[0].blob.name.includes("Orion Nebula") && made[0].blob.name.endsWith("large.jpg"));
let g = t.call({ action: "gallery" });
assert.strictEqual(g.photos.length, 1);
assert.strictEqual(g.photos[0].credit, "Ann A.");
assert.strictEqual(g.photos[0].uploadedBy, undefined, "uploader's email is never public");
assert.ok(!JSON.stringify(g).includes("bob@example.com"));

// ---- Members can't use the photo officer tools ----
assert.strictEqual(t.call({ action: "photoList", token: bob }).error, "not-allowed");
assert.strictEqual(t.call({ action: "photoAdmin", token: bob, id: r.id, op: "potm" }).error, "not-allowed");

// ---- Photo officer: list, Photo of the month, hide, keep ----
let L = t.call({ action: "photoList", token: ann });
assert.ok(L.ok && L.photos.length === 1 && L.sheetUrl && L.folderUrl);
assert.strictEqual(L.photos[0].uploadedBy, "bob@example.com");
assert.ok(t.call({ action: "photoAdmin", token: ann, id: r.id, op: "potm" }).ok);
g = t.call({ action: "gallery" });
assert.strictEqual(g.potm.id, r.id); assert.strictEqual(g.potm.potm, "December 2026");
L = t.call({ action: "photoList", token: ann });
assert.strictEqual(L.photos[0].keep, true, "Photo of the month is kept automatically");

const second = t.call({ action: "photoUpload", token: ann, photo: photo({ title: "Moon" }) });
assert.ok(t.call({ action: "photoAdmin", token: ann, id: second.id, op: "show", value: false }).ok);
g = t.call({ action: "gallery" });
assert.deepStrictEqual(g.photos.map(p => p.title), ["Orion Nebula"], "hidden photo left out");
assert.strictEqual(t.call({ action: "photoList", token: ann }).photos.length, 2, "officer still sees it");
assert.ok(t.call({ action: "photoAdmin", token: ann, id: second.id, op: "show", value: true }).ok);
assert.ok(t.call({ action: "photoAdmin", token: ann, id: second.id, op: "mirror", value: true }).ok);
assert.strictEqual(t.call({ action: "gallery" }).photos.find(p => p.id === second.id).mirror, true);
assert.strictEqual(t.call({ action: "photoAdmin", token: ann, id: "pnope", op: "keep" }).error, "not-found");

// ---- Remove by hand: files trashed, details to the Removed tab ----
assert.ok(t.call({ action: "photoAdmin", token: ann, id: second.id, op: "remove" }).ok);
assert.strictEqual(book.getSheetByName("Photos").rows.length, 2);
const gone = book.getSheetByName("Removed").rows;
assert.strictEqual(gone.length, 2); assert.ok(gone[1].includes("Moon"));
assert.ok(String(gone[1][gone[0].indexOf("Removed")]).includes("Removed by Ann"));
assert.strictEqual(Object.values(t.files).filter(f => f.trashed).length, 2);

// ---- "New photos: wait" hides members' uploads until the officer shows them ----
t.settings.rows.forEach(row => { if (String(row[0]).toLowerCase() === "new photos") row[1] = "wait"; });
r = t.call({ action: "photoUpload", token: bob, photo: photo({ title: "Waiting" }) });
assert.ok(r.ok && !r.shown);
assert.ok(!t.call({ action: "gallery" }).photos.some(p => p.title === "Waiting"));
r = t.call({ action: "photoUpload", token: ann, photo: photo({ title: "Officer's own" }) });
assert.ok(r.shown, "the photo officer's uploads show right away");

// ---- Space: oldest unprotected removed first, Keep and Photo of the month never ----
t = setup({ settings: [["Photo space (GB)", "0.004"]] });   // about 4 MB
t.ctx.setupPhotos();
const a2 = t.signIn("ann@example.com");
const ids = [];
for (let i = 0; i < 5; i++) {
  t.advance(864e5);   // one a day
  const res = t.call({ action: "photoUpload", token: a2, photo: photo({ title: "Photo " + i, large: jpeg(700), small: jpeg(60) }) });
  assert.ok(res.ok, JSON.stringify(res));
  ids.push(res.id);
  if (i === 0) assert.ok(t.call({ action: "photoAdmin", token: a2, id: res.id, op: "keep", value: true }).ok);
}
// 5 x ~0.74 MB = 3.7 MB: still under 4 MB, nothing removed.
assert.strictEqual(t.call({ action: "gallery" }).photos.length, 5);
t.advance(864e5);
r = t.call({ action: "photoUpload", token: a2, photo: photo({ title: "Photo 5", large: jpeg(700), small: jpeg(60) }) });
// Now 4.45 MB > 4 MB: remove oldest unkept (Photo 1, then Photo 2) until under 3.6 MB.
const left = t.call({ action: "gallery" }).photos.map(p => p.title);
assert.ok(left.includes("Photo 0"), "kept photo stays");
assert.ok(!left.includes("Photo 1") && !left.includes("Photo 2"), "oldest unkept removed: " + left);
assert.ok(left.includes("Photo 5") && left.includes("Photo 4"));
assert.ok(t.mail.some(m => /oldest photos removed/.test(m.subject) && /Photo 1/.test(m.body) && m.to.includes("ann@example.com") && m.to.includes("cy@example.com")));
assert.ok(r.space && r.space.percent < 100);

// Everything kept and over the limit: nothing removed, officers told.
t.ctx.photoRows_(Object.values(t.books)[0]).forEach(p => t.call({ action: "photoAdmin", token: a2, id: p.id, op: "keep", value: true }));
t.mail.length = 0;
t.advance(864e5);
t.call({ action: "photoUpload", token: a2, photo: photo({ title: "Big one", large: jpeg(1500), small: jpeg(60) }) });
assert.ok(t.mail.some(m => /gallery is full/.test(m.subject)), "full warning");
assert.ok(t.call({ action: "gallery" }).photos.some(p => p.title === "Photo 0"));
assert.ok(t.call({ action: "gallery" }).photos.some(p => p.title === "Big one"), "a new upload is never removed straight away");

// Per-day limit for members (not the photo officer).
t = setup(); t.ctx.setupPhotos();
const b3 = t.signIn("bob@example.com");
for (let i = 0; i < 15; i++) assert.ok(t.call({ action: "photoUpload", token: b3, photo: photo({ large: jpeg(5), small: jpeg(2) }) }).ok);
assert.strictEqual(t.call({ action: "photoUpload", token: b3, photo: photo({ large: jpeg(5), small: jpeg(2) }) }).error, "limit");

// Photo of the month picks the latest month, not the latest row.
const rows = [{ potm: "November 2026", row: 5 }, { potm: "December 2026", row: 2 }, { potm: "", row: 9 }];
assert.strictEqual(t.ctx.currentPotm_(rows).potm, "December 2026");

console.log("photo gallery: all checks passed");
