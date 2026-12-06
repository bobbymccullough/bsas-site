// Checks the leadership message page reads its Google Sheets CSV correctly.
// Run: node tests/leadership-message.test.js
const assert = require("assert");
const L = require("../site/assets/js/leadership-message.js");

const csv = '﻿Date,From,Heading,Message,Show\r\n' +
  '11/1/2026,"Steve Hughes, President",Old news,"Hello.",\r\n' +
  '12/6/2026,"Gene Mathews, Vice President",Winter star parties,"Dear members,\n\nThanks <b>all</b>. See https://example.com/x.\nSecond line.",\r\n' +
  '12/7/2026,Draft person,Draft,Not ready,no\r\n' +
  '12/8/2026,Nobody,Empty,,\r\n';
const m = L.toMessages(L.parseCsv(csv));
assert.deepStrictEqual(m.map(x => x.heading), ["Winter star parties", "Old news"], "newest first; drafts and empty rows skipped");
assert.strictEqual(m[0].paras.length, 2);
const html = L.render(m);
assert.ok(html.includes("From Gene Mathews, Vice President · 12/6/2026"));
assert.ok(html.includes("&lt;b&gt;all&lt;/b&gt;"), "text is escaped");
assert.ok(html.includes('<a href="https://example.com/x" target="_blank" rel="noopener">https://example.com/x</a>.'), "links, without trailing period");
assert.ok(html.includes("Second line.") && html.includes("<br>"));
assert.ok(html.includes("<details") && html.includes("Earlier messages"));
// No dates: later rows count as newer.
assert.strictEqual(L.toMessages(L.parseCsv("Message\nA\nB"))[0].paras[0], "B");
// Missing Message column or empty Sheet: nothing shown, friendly text.
assert.deepStrictEqual(L.toMessages(L.parseCsv("Date,From\n1/1/2026,Ann")), []);
assert.ok(L.render([]).includes("no message"));
console.log("leadership-message: all checks passed");
