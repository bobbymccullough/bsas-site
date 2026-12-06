// Checks the Links page reads a Google Sheets CSV correctly, and matches the built-in list's markup.
// Run: node tests/links.test.js
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const L = require("../site/assets/js/links.js");

const csv = '﻿Category,Name,Link,Description,Notes\r\n' +
  'Clubs,Memphis Astronomical Society,https://memphisastro.org/,West Tennessee,\r\n' +
  'Clubs,"Smith, Jr. Club",www.example.org,"says ""hi""",x\r\n' +
  ',,,,\r\n' +
  'Members,Member name (AstroBin),,Example row,\r\n' +
  'Members,Bad link,javascript:alert(1),,\r\n' +
  'Images,<b>APOD</b>,https://apod.nasa.gov/apod/,,\r\n' +
  'Clubs,Later club,http://shoalsastro.com/,,';
const c = L.toCategories(L.parseCsv(csv));
assert.deepStrictEqual(c.map(x => x.category), ["Clubs", "Images"], "empty categories and bad links are dropped");
assert.deepStrictEqual(c[0].links.map(l => l.name), ["Memphis Astronomical Society", "Smith, Jr. Club", "Later club"]);
assert.strictEqual(c[0].links[1].url, "https://www.example.org", "www. gets https://");
assert.strictEqual(c[0].links[1].desc, 'says "hi"');
const html = L.render(c);
assert.ok(html.includes('<b>&lt;b&gt;APOD&lt;/b&gt;</b>'), "names are escaped");
assert.ok(!html.includes("javascript:"));
assert.ok(html.includes('<span class="k">memphisastro.org</span>'));
assert.ok(L.renderToc(c).includes('href="#cat-clubs"'));
// Other header words and order still work; missing columns give nothing (built-in list stays).
assert.strictEqual(L.toCategories(L.parseCsv("URL,Section,Title\nhttps://a.org,X,A"))[0].links[0].url, "https://a.org");
assert.deepStrictEqual(L.toCategories(L.parseCsv("Who,What\nAnn,Officers")), []);
assert.deepStrictEqual(L.toCategories([]), []);
assert.strictEqual(L.cleanUrl("ftp://x.org"), "");

// The built-in list on links.html must be exactly what the script would draw from the starter Sheet,
// so the page looks the same before and after the Sheet loads.
const page = fs.readFileSync(path.join(__dirname, "../site/links.html"), "utf8");
const starter = fs.readFileSync(path.join(__dirname, "../tools/links-starter.csv"), "utf8");
const sc = L.toCategories(L.parseCsv(starter));
assert.ok(sc.length >= 5, "starter has categories");
assert.ok(page.includes('<div id="links-list">' + L.render(sc) + "</div>"), "built-in list matches the script's markup");
assert.ok(page.includes('<ul id="links-toc">' + L.renderToc(sc) + "</ul>"), "built-in contents match");
console.log("links: all checks passed (" + sc.reduce((n, x) => n + x.links.length, 0) + " links in " + sc.length + " categories)");
