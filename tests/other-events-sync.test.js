// Checks the other-groups import against fake Dyer and Astronomy on Tap answers.
// Usage: node tests/other-events-sync.test.js
const fs = require("fs"), vm = require("vm"), path = require("path"), assert = require("assert");
const code = fs.readFileSync(path.join(__dirname, "../apps-script/other-events-sync.gs"), "utf8");
const Utilities = {
  parseDate(str) { return new Date(str.replace(" ", "T") + "-06:00"); },
  formatDate(d) { return d.toISOString().slice(0, 10); }
};
const dyerItem = (d, t, l, ti, b) => `<li class="event-list__item"><h4 class="event-list__date">${d}</h4><span class="event-list__time">${t}</span> <span class="event-list__location">${l}</span><h3>${ti}</h3><div class="event-list__title-dek"><p>${b}</p></div><a href="https://e/x">Get</a></li>`;
const dyerHtml = "<ul>" + dyerItem("December 4, 2026", "7 p.m.", "Vanderbilt Dyer Observatory", "Telescope Night &#8211; Fun &amp; Games", "It&#8217;s ticketed") +
  dyerItem("December 12, 2026", "6:30 p.m.", "Shelby Bottoms Nature Center", "Public Star Party", "with Barnard-Seyfert Astronomical Society") + "</ul>";
const aotJson = JSON.stringify({ events: [
  { id: 7, title: "AoT Nashville &#8211; &amp;#8216;Tis the Season to Stargaze Edition", start_date: "2026-12-08 19:00:00", end_date: "2026-12-08 21:00:00",
    venue: { venue: "Fait La Force", address: "1414 3rd Ave", city: "Nashville", stateprovince: "TN" }, description: "<p>Tom &amp;amp; Jerry&#8217;s</p>", url: "https://astronomyontap.org/event/x/" },
  { id: 8, title: "Astronomy on Tap Boston", start_date: "2026-12-07 18:00:00", venue: { city: "Somerville" } }] });
function run(url2body) {
  const ctx = { Utilities, Logger: { log() {} }, console, UrlFetchApp: { fetch: u => ({ getResponseCode: () => 200, getContentText: () => /dyer/.test(u) ? dyerHtml : aotJson }) } };
  vm.createContext(ctx); vm.runInContext(code, ctx); return ctx;
}
const ctx = run();
const d = ctx.fetchDyerEvents_();
assert.strictEqual(d.length, 1, "own-club event skipped");
assert.strictEqual(d[0].title, "Telescope Night – Fun & Games");
assert.strictEqual(d[0].blurb, "It’s ticketed");
const a = ctx.fetchAotEvents_();
assert.strictEqual(a.length, 1, "Nashville only");
assert.strictEqual(a[0].title, "AoT Nashville – ‘Tis the Season to Stargaze Edition");
assert.ok(a[0].blurb.includes("Tom & Jerry’s"));
assert.ok(!/&#|&amp;/.test(JSON.stringify([d, a])), "no raw entities left");
console.log("other-events-sync: ok");
