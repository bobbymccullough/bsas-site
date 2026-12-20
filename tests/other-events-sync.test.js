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
const tnList = '<title>Happenings</title><a href="/events/astronomy-night-under-stars-500-pm-0">x</a><a href="/events/pioneer-run">y</a><a href="/events/old-night">z</a>';
const tnDetail = (title, date, body) => `<h2 class="font-semibold">${title}</h2><p class="event-parks text-sm"> <a href="/parks/cedars" class="underline">Cedars of Lebanon State Park</a> </p>
<div class="event-date text-sm flex gap-[10px]"> <span class="icon"> </span> <span> ${date} </span> </div><a href="https://reserve.tnstateparks.com/register/x">Register for Event</a>
<h2>Event Details</h2>${body}<div class="event-info flex">`;
const tnPages = {
  "/events/astronomy-night-under-stars-500-pm-0": tnDetail("Astronomy night under the Stars [5:00 PM] ", "Sat, Dec 12, 2026 at 5:00 PM to 10:00 PM",
    "<p>Join us with telescopes &amp; fun.</p><h3>Location</h3><p>Nature Center</p><p>856 WPA Rd.</p><p>Lebanon, TN 37087</p><p>Coordinates: 36.085394, -86.324677</p>"),
  "/events/pioneer-run": tnDetail("Pioneer 5 Miles Run", "Sat, Dec 19, 2026 at 11:00 AM to 2:00 PM", "<p>Run!</p>"),
  "/events/old-night": tnDetail("Old Meteor Night", "Sat, Dec 1, 2018 at 9:00 PM to 10:00 PM", "<p>meteor</p>")
};
const kyEvents = [
  { id: "aaaaaaaa-1", title: "Stargazing at Lake Barkley", content: "<p>Telescopes provided. Starts at 8:30 PM.</p>", summary: "", locationName: "Lake Barkley State Resort Park",
    location: { street: "3500 State Park Rd", city: "Cadiz", zip: "42211" }, multiDates: "20261211,20261218", eventStart: "December 11 2026", googleMapsLink: "https://www.google.com/maps/dir/Current+Location/36.8,-87.9", url: "https://parks.ky.gov/events/stargazing-1" },
  { id: "bbbbbbbb-2", title: "Cookies with Santa", content: "<p>Yum</p>", locationName: "X", location: {}, multiDates: "20261218", url: "u" },
  { id: "cccccccc-3", title: "Meteor Shower Night, Far West", content: "<p>far</p>", locationName: "Far", location: { city: "Pikeville" }, multiDates: "20261213", googleMapsLink: "https://www.google.com/maps/dir/Current+Location/37.48,-82.52", url: "u" }
];
const kyHtml2 = "<script>window.h(window.vueComponents['ListEvents'], {\"title\":\"Events\",\"events\":" + JSON.stringify(kyEvents) + ",\"x\":1})</script>";
function run(url2body) {
  const fetch = u => {
    let b = aotJson;
    if (/dyer/.test(u)) b = dyerHtml;
    else if (/tnstateparks\.com\/happenings/.test(u)) b = tnList;
    else if (/tnstateparks\.com/.test(u)) b = tnPages[u.replace("https://tnstateparks.com", "")];
    else if (/parks\.ky\.gov/.test(u)) b = kyHtml2;
    return { getResponseCode: () => 200, getContentText: () => b };
  };
  const ctx = { Utilities, Logger: { log() {} }, console, UrlFetchApp: { fetch } };
  // Freeze "now" at 8 Dec 2026 so the fixtures' dates stay in the future whenever the tests run.
  const RealDate = Date, FIXED = new RealDate("2026-12-08T15:00:00Z").getTime();
  ctx.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(FIXED); } static now() { return FIXED; } };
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
const tn = ctx.fetchTnParkEvents_();
assert.strictEqual(tn.length, 1, "only the future astronomy event: " + tn.map(e => e.title));
assert.strictEqual(tn[0].title, "Astronomy night under the Stars");
assert.strictEqual(tn[0].lat, 36.085394);
assert.ok(/856 WPA Rd\., Lebanon, TN 37087/.test(tn[0].location), tn[0].location);
assert.ok(tn[0].blurb.includes("telescopes & fun"));
assert.strictEqual(tn[0].end.getTime() - tn[0].start.getTime(), 5 * 3600 * 1000, "5 pm to 10 pm");
const ky = ctx.fetchKyParkEvents_();
assert.strictEqual(ky.length, 2, "two dates of the Barkley program; Santa skipped; Pikeville is too far: " + ky.map(e => e.title));
assert.ok(ky.every(e => e.title === "Stargazing at Lake Barkley"));
assert.ok(ky[0].location.includes("Cadiz") && ky[0].lat === 36.8);
assert.strictEqual(ky[0].start.toISOString().slice(11, 16), "02:30", "8:30 pm Central parsed (fake zone -06:00)");
assert.ok(ctx.descriptionOther_(ky[0]).includes("Map: 36.80000, -87.90000"));
assert.ok(/^NON-BSAS NO STATUS/.test(ctx.descriptionOther_(ky[0])));
assert.strictEqual(ctx.OTHER_SOURCES.map(x => x.prefix).join(), "dyer,aot,kysp");
// duplicate check: a hand-added event at the same park that day hides the import
const fakeCal = { getEvents: () => [{ getTag: () => "", getTitle: () => "BSAS star party", getLocation: () => "Cedars of Lebanon", getDescription: () => "", getStartTime: () => tn[0].start }] };
assert.strictEqual(ctx.dropDuplicates_(fakeCal, tn).length, 0, "duplicate skipped");
console.log("other-events-sync: ok");

// --- hand-edit protection ---
{
  const tags = {};
  const mk = (id, over) => { const o = { t: "T", s: new Date("2026-12-12T23:00:00Z"), e: new Date("2026-12-13T04:00:00Z"), l: "L", d: "D", tags: { otherEventId: id }, removed: false, ...over };
    return { getTag: k => o.tags[k] || "", setTag: (k, v) => { o.tags[k] = v; }, getTitle: () => o.t, getStartTime: () => o.s, getEndTime: () => o.e, getLocation: () => o.l, getDescription: () => o.d,
      setTitle: v => o.t = v, setTime: (a, b) => { o.s = a; o.e = b; }, setLocation: v => o.l = v, setDescription: v => o.d = v, deleteEvent: () => o.removed = true, o }; };
  const mkctx = () => ctx;
  const ev1 = mk("tnsp:a:2026-12-12", {}); ev1.o.tags.otherEventSum = ctx.fingerprintOther_("T", ev1.o.s, ev1.o.e, "L", "D"); ev1.o.t = "T (Status: GO)";   // officer edit
  const ev2 = mk("tnsp:b:2026-12-12", {}); ev2.o.tags.otherEventSum = ctx.fingerprintOther_("T", ev2.o.s, ev2.o.e, "L", "D");                             // untouched, vanished from source
  const created = [];
  const cal = { getEvents: () => [ev1, ev2], createEvent: (...a) => { created.push(a[0]); return mk("x", {}); } };
  const src = [{ id: "tnsp:a:2026-12-12", title: "New title", start: ev1.o.s, end: ev1.o.e, location: "L2", blurb: "", link: "", source: "S", sourcePage: "p" }];
  ctx.reconcileSource_(cal, "tnsp", src, true);
  assert.strictEqual(ev1.o.t, "T (Status: GO)", "hand-edited event not overwritten");
  assert.strictEqual(ev1.o.removed, false);
  assert.strictEqual(ev2.o.removed, true, "untouched vanished event is removed");
  // edited event vanishing from the source is kept
  const ev3 = mk("tnsp:c:2026-12-12", {}); ev3.o.tags.otherEventSum = "123";
  ctx.reconcileSource_({ getEvents: () => [ev3], createEvent: () => { throw new Error("no"); } }, "tnsp", [], true);
  assert.strictEqual(ev3.o.removed, false, "edited event kept when source drops it");
  // same link + day under a new id: not duplicated
  const ev4 = mk("tnsp:d:2026-12-12", { d: "NON-BSAS\nDetails and tickets: http://x/y" }); ev4.o.tags.otherEventSum = "999";
  ctx.reconcileSource_({ getEvents: () => [ev4], createEvent: () => { throw new Error("duplicate created"); } }, "tnsp",
    [{ id: "tnsp:d2:2026-12-12", title: "Moved", start: ev4.o.s, end: ev4.o.e, location: "", blurb: "", link: "http://x/y", source: "S", sourcePage: "p" }], true);
  console.log("other-events protection: ok");
}
