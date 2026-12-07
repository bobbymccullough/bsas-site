// Checks mailto: links are read correctly and turned into safe Gmail links.
// Run: node tests/mailtools.test.js
const assert = require("assert");
const M = require("../site/assets/js/mailtools.js");
assert.deepStrictEqual(M.parse("mailto:a@b.org"), { to: "a@b.org", subject: "", body: "" });
const p = M.parse("mailto:info@club.org?subject=Event%20request&body=Hi%20there");
assert.strictEqual(p.subject, "Event request");
assert.strictEqual(M.gmailUrl(p), "https://mail.google.com/mail/?view=cm&fs=1&to=info%40club.org&su=Event%20request&body=Hi%20there");
assert.strictEqual(M.gmailUrl(M.parse("mailto:a@b.org")), "https://mail.google.com/mail/?view=cm&fs=1&to=a%40b.org");
assert.strictEqual(M.parse("mailto:"), null);
assert.strictEqual(M.parse("mailto:not-an-address"), null);
assert.strictEqual(M.parse("https://x.org"), null);
assert.strictEqual(M.parse("mailto:a@b.org,c@d.org"), null, "multiple recipients are left alone");
console.log("mailtools tests passed");
