// Checks the About page's leadership list reads a Google Sheets CSV correctly.
// Run: node tests/leadership.test.js
const assert = require("assert");
const L = require("../site/assets/js/leadership.js");

const csv = '﻿Section,Name,Title,Notes\r\nOfficers,Steve Hughes,President,\r\nOfficers,"Smith, Jr., Bob",Vice President,"said ""hi"""\r\n,,,\r\nDirectors at large,Stephanie Brake,,\r\nOfficers,Natalie Preston,Treasurer,\r\nDirectors at large,<b>Tony</b>,,';
const s = L.toSections(L.parseCsv(csv));
assert.deepStrictEqual(s.map(x => x.section), ["Officers", "Directors at large"]);
assert.deepStrictEqual(s[0].people.map(p => p.name), ["Steve Hughes", "Smith, Jr., Bob", "Natalie Preston"]);
assert.strictEqual(s[0].people[1].title, "Vice President");
const html = L.render(s);
assert.ok(html.includes("<li><b>Steve Hughes</b> · President</li>"));
assert.ok(html.includes("<li>Stephanie Brake</li>"));
assert.ok(html.includes("&lt;b&gt;Tony&lt;/b&gt;"), "names are escaped");
// Header in another order and case still works; missing columns give nothing (built-in list stays).
assert.strictEqual(L.toSections(L.parseCsv("name,SECTION\nAnn,Officers"))[0].people[0].name, "Ann");
assert.deepStrictEqual(L.toSections(L.parseCsv("Who,What\nAnn,Officers")), []);
assert.deepStrictEqual(L.toSections([]), []);
console.log("leadership: all checks passed");
