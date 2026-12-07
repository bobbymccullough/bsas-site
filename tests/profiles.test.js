// Runs the member profiles script (apps-script/profiles.gs with members-signin.gs) against fake Google services.
// Usage: node tests/profiles.test.js
const fs = require("fs"), vm = require("vm"), path = require("path"), assert = require("assert"), crypto = require("crypto");
const read = f => fs.readFileSync(path.join(__dirname, "../apps-script", f), "utf8");

const tabs = { Members: [["Email", "Name", "Role"], ["ann@example.com", "Ann Lee", ""], ["bob@example.com", "Bob Ray", "admin"], ["cy@example.com", "Cy Poe", ""]], Settings: [["Setting", "Value"]] };
const props = {};
const mkSheet = name => ({
  getDataRange: () => ({ getDisplayValues: () => tabs[name].map(r => r.map(String)), getValues: () => tabs[name].map(r => r.slice()) }),
  getRange: (r, c, nr, nc) => ({ setValues: v => { tabs[name][r - 1] = v[0].slice(); } }),
  appendRow: r => tabs[name].push(r.slice()), setFrozenRows() {}
});
const book = { getSheetByName: n => tabs[n] ? mkSheet(n) : null, insertSheet: n => { tabs[n] = []; return mkSheet(n); } };
const ctx = {
  console, Logger: { log() {} },
  Utilities: {
    getUuid: () => crypto.randomUUID(),
    computeHmacSha256Signature: (v, k) => Array.from(crypto.createHmac("sha256", k).update(v).digest()).map(x => (x > 127 ? x - 256 : x)),
    base64EncodeWebSafe: t => Buffer.from(t).toString("base64url"), base64DecodeWebSafe: s => Array.from(Buffer.from(s, "base64url")),
    newBlob: b => ({ getDataAsString: () => Buffer.from(b).toString() })
  },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => props[k] = v }) },
  CacheService: { getScriptCache: () => ({ get: () => null, put() {}, remove() {} }) },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  SpreadsheetApp: { getActive: () => book },
  ContentService: { MimeType: { JSON: "json" }, createTextOutput: s => ({ setMimeType: () => JSON.parse(s) }) }
};
vm.createContext(ctx);
vm.runInContext(read("members-signin.gs"), ctx); vm.runInContext(read("profiles.gs"), ctx);
const call = b => ctx.doPost({ postData: { contents: JSON.stringify(b) } });
const tok = email => vm.runInContext(`makePass_(${JSON.stringify(email)}, Date.now() + 1e9)`, ctx);
const T = { ann: tok("ann@example.com"), bob: tok("bob@example.com"), cy: tok("cy@example.com") };
const JPG = "data:image/jpeg;base64,/9j/4AAQ";

// signed out
assert.strictEqual(call({ action: "profiles", token: "x" }).error, "signed-out");
assert.strictEqual(call({ action: "profileSave", token: "x", profile: {} }).error, "signed-out");

// empty to start; name and email come from the Members tab
let r = call({ action: "profileGet", token: T.ann });
assert.ok(r.ok && !r.exists && r.name === "Ann Lee" && r.email === "ann@example.com");

// Ann saves: shows phone only
r = call({ action: "profileSave", token: T.ann, profile: { interest: "both", bio: "Loves Jupiter", phone: "615-555-0100", showPhone: true, address: "12 Elm St", showAddress: false, showEmail: false,
  photo: JPG, links: [{ label: "AstroBin", url: "astrobin.com/users/ann" }, { label: "bad", url: "javascript:alert(1)" }, { label: "x", url: "" }] } });
assert.ok(r.ok);
// Bob keeps his private; Cy saves nothing
call({ action: "profileSave", token: T.bob, profile: { isPrivate: true, bio: "secret", showEmail: true } });
// a bad photo is refused
assert.strictEqual(call({ action: "profileSave", token: T.cy, profile: { photo: "data:text/html;base64,AAAA" } }).error, "bad-photo");
// saving again updates the same row, not a new one
call({ action: "profileSave", token: T.ann, profile: { interest: "both", bio: "Loves Jupiter!", phone: "615-555-0100", showPhone: true, address: "12 Elm St", photo: JPG, links: [{ label: "AstroBin", url: "astrobin.com/users/ann" }] } });
assert.strictEqual(tabs["Member profiles"].length, 3);

// directory: Cy sees Ann only (Bob private), with hidden fields not sent at all
r = call({ action: "profiles", token: T.cy });
assert.strictEqual(r.profiles.length, 1);
const a = r.profiles[0];
assert.strictEqual(a.name, "Ann Lee"); assert.strictEqual(a.phone, "615-555-0100"); assert.strictEqual(a.address, ""); assert.strictEqual(a.email, "");
assert.strictEqual(a.links.length, 1); assert.strictEqual(a.links[0].url, "https://astrobin.com/users/ann");
assert.ok(!JSON.stringify(r).includes("12 Elm") && !JSON.stringify(r).includes("secret"));
// Ann sees herself marked
assert.strictEqual(call({ action: "profiles", token: T.ann }).profiles[0].me, true);

// own get returns everything incl. hidden fields; can't touch others (always the token's own email)
r = call({ action: "profileGet", token: T.ann });
assert.ok(r.exists && r.profile.address === "12 Elm St" && r.profile.showAddress === false);
call({ action: "profileSave", token: T.cy, email: "ann@example.com", profile: { bio: "hijack" } });
assert.strictEqual(call({ action: "profileGet", token: T.ann }).profile.bio, "Loves Jupiter!");

// removed from Members -> gone from directory; pass dead
tabs.Members.splice(1, 1);
assert.deepStrictEqual(call({ action: "profiles", token: T.cy }).profiles.map(p => p.name), ["Cy Poe"]); // only Cy (whose own row got the "hijack" text)
assert.strictEqual(call({ action: "profiles", token: T.ann }).error, "signed-out");
console.log("profiles tests passed");
