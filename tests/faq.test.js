// Checks the FAQ page reads a Google Sheets CSV correctly, and keeps answers safe.
// Run: node tests/faq.test.js
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const F = require("../site/assets/js/faq.js");

const csv = '﻿Group,Question,Short answer,Full answer,Notes\r\n' +
  'Coming,Is it free?,Yes.,"Always.\n\nNo tickets.",x\r\n' +
  'Coming,"What if it\'s cloudy?",Check at 3 pm.,"{ON} means go, {CANCELLED} means stay home. See the [events page](events.html).",\r\n' +
  ',,,,\r\n' +
  'Coming,No answer yet,,,\r\n' +
  'Telescopes,<b>Bold?</b>,"<script>x</script>","Bad [link](javascript:alert(1)) and https://example.org/a?b=1&c=2. Line one\nline two",\r\n' +
  'Coming,Later one,Short only,,';
const g = F.toGroups(F.parseCsv(csv));
assert.deepStrictEqual(g.map(x => x.group), ["Coming", "Telescopes"]);
assert.deepStrictEqual(g[0].items.map(i => i.q), ["Is it free?", "What if it's cloudy?", "Later one"], "rows with no answer are skipped");
const html = F.render(g);
assert.ok(html.includes("<p>Always.</p><p>No tickets.</p>"), "blank line = new paragraph");
assert.ok(html.includes('<span class="status go">ON</span> means go, <span class="status off">CANCELLED</span>'));
assert.ok(html.includes('<a href="events.html">events page</a>'));
assert.ok(html.includes("&lt;b&gt;Bold?&lt;/b&gt;") && html.includes("&lt;script&gt;"), "HTML is shown as text");
assert.ok(!/href="javascript/i.test(html), "javascript: links are not made");
assert.ok(html.includes('<a href="https://example.org/a?b=1&amp;c=2" target="_blank" rel="noopener">https://example.org/a?b=1&amp;c=2</a>.'), "bare address linked, full stop left out");
assert.ok(html.includes("Line one<br>line two"));
assert.ok(html.includes('<span class="q">Later one</span><span class="a1">Short only</span></summary></details>'));
assert.deepStrictEqual(F.toGroups(F.parseCsv("Who,What\nAnn,x")), [], "wrong columns: built-in list stays");
assert.deepStrictEqual(F.toGroups([]), []);

// The built-in list on faq.html is what the script draws from the starter Sheet.
const page = fs.readFileSync(path.join(__dirname, "../site/faq.html"), "utf8");
const starter = fs.readFileSync(path.join(__dirname, "../tools/faq-starter.csv"), "utf8");
const sg = F.toGroups(F.parseCsv(starter));
assert.ok(page.includes('<div id="faq-list">' + F.render(sg) + "</div>"), "built-in list matches the script's markup");
console.log("faq: all checks passed (" + sg.reduce((n, x) => n + x.items.length, 0) + " questions in " + sg.length + " groups)");
