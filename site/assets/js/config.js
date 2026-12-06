/* =====================================================================
   BSAS website settings
   This is the only file most people will ever need to change.
   Lines starting with // are notes and are ignored by the browser.
   ===================================================================== */
window.BSAS_CONFIG = {

  // Where the club is. Used for Tonight's Sky and ISS passes.
  site: {
    name: "Nashville",
    latitude: 36.1627,
    longitude: -86.7816,
    elevationMeters: 150,
    timeZone: "America/Chicago"
  },

  /* ---------------- Club events ----------------
     source can be:
       "sample"  - the built-in example events in assets/js/sample-events.js (works offline)
       "google"  - the club's public Google Calendar (needs calendarId and a free Google API key)
       "ics"     - an .ics calendar file published on the same website (e.g. events.ics)
     If the live calendar can't be reached, the site quietly falls back to the samples
     and says so in small print.                                                         */
  events: {
    source: "google",
    google: {
      calendarId: "51bed3853e38a6b5c2a0240b04ed735a3450069217dfe33cad52593610aa6f32@group.calendar.google.com",
      apiKey: "AIzaSyADOldxES0G3r8Z96plB5WcPu0JcznAayw"   // browser key: only works on BSAS sites, read-only Calendar API
    },
    icsUrl: "events.ics",
    daysAhead: 400
  },

  /* ---------------- Sky events (homepage and the Sky this month page) ----------------
     Moon phases, eclipses, planets, meteor showers, transits and Jupiter's moons are worked
     out in the visitor's browser, and so are occultations. Comets and asteroids in view come from
     the separate "BSAS Sky Events" Google Calendar, which a nightly Google script fills from COBS
     and NASA JPL (apps-script/sky-sync.gs, set up as in SETUP.md "Sky events calendar").
     apiKey "" means use the events key above.                                                  */
  skyEvents: {
    google: { calendarId: "c07d3ab410a221b39a09424faf01f34741e7c3900aac261392f95273f1a69bfd@group.calendar.google.com", apiKey: "" },
    // Where Jupiter's Great Red Spot is. It drifts slowly; update these a couple of times a
    // year from Sky & Telescope's "Transit Times of Jupiter's Great Red Spot" page.
    greatRedSpot: { longitude: 91, measured: "2026-06-01", driftPerMonth: 1.75 }
  },

  // Smart switching: the homepage leads with the next-event card when a star party
  // or meeting is this many days away (or closer). Otherwise it shows the showcase.
  smartSwitchDays: 3,

  // ISS orbit data. The site tries these in order, then uses the copy saved in
  // assets/data/iss-tle.js. Passes are only shown if the orbit data is under 14 days old.
  iss: {
    tleUrls: [
      "https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=TLE",
      "https://api.wheretheiss.at/v1/satellites/25544/tles"
    ],
    maxTleAgeDays: 14,
    daysToSearch: 10
  },

  // Payment links. Replace with the treasurer's real PayPal links.
  paypal: {
    donateUrl: "donate.html",   // every Donate button goes to the Donate page
    joinUrl: "join.html"
  },

  /* ---------------- Members' photo gallery (gallery.html, share-photo.html) ----------------
     Members add photos on the Share a photo page; the photo officer picks the Photo of the month on
     the Gallery page. The list comes from the members sign-in script (apps-script/photos.gs, set up as
     in SETUP.md "Photo gallery"), and the pictures are kept in the club's Google Drive.            */
  photos: {
    maxFileMB: 50,        // biggest file a member can pick. It's shrunk in their browser before sending.
    largeSize: 3200,      // longest side of the copy the site keeps, in pixels (homepage banner and big view)
    smallSize: 800,       // longest side of the gallery thumbnails
    bannerMinSize: 2400,  // photos narrower than this get a "may look soft on the banner" note
    // How the site asks Google Drive for a picture. If Google ever changes these, only this list needs fixing.
    imageUrls: ["https://lh3.googleusercontent.com/d/{id}=w{w}", "https://drive.google.com/thumbnail?id={id}&sz=w{w}"]
  },

  // Photo of the month: the photo officer picks it on the Gallery page. The photo below is only
  // used until the gallery is set up, or if it can't be reached.
  photoOfTheMonth: {
    image: "assets/img/photo-of-the-month.jpg?v=2026-12a",   // change the letters after v= whenever you swap the photo
    imageSmall: "assets/img/photo-of-the-month-small.jpg?v=2026-12a",
    title: "Tadpole Nebula (IC 410)",
    member: "Test image (photographer credit to come)",
    details: "Glowing hydrogen and oxygen gas in Auriga, about 12,000 light-years away. The two 'tadpoles' near the top right are streamers of gas shaped by the young star cluster inside.",
    month: "December 2026",
    // true = show the photo mirrored behind the homepage headline, so the main subject sits
    // to the right of the text. The Photo of the month section always shows it the right way round.
    flipOnHomepage: true
  },

  // The Donate page.
  donate: {
    paypalUrl: "stop-scope-creep.html?for=paypal",   // placeholder: replace with the treasurer's PayPal donate link, e.g. "https://www.paypal.com/donate/?hosted_button_id=XXXX"
    offerFormUrl: "",     // optional: a Google Form link. If set, it replaces the built-in "offer" form.
    offerEmail: "info@bsasnashville.com"   // where the built-in form's email goes
  },

  /* ---------------- Officers and directors (About page) ----------------
     The list comes from the club's "Website: Leadership" Google Sheet, so officers can
     update it after each election without touching the website.
     In the Sheet: File > Share > Publish to web > pick the sheet > "Comma-separated values (.csv)"
     > Publish, then paste the link here. Leave it "" to show the built-in list.            */
  leadership: {
    sheetCsvUrl: "https://docs.google.com/spreadsheets/d/e/2PACX-1vQE9YVj1Ne5KqyH6nTLmmAl-O3fh-DMppDafdeGlZrMrn5MLfLqPsdmDj1fuLgOLeiqgmjqPsHWyZrz/pub?gid=1965430682&single=true&output=csv"
  },

  /* ---------------- Message from the leadership (leadership-message.html) ----------------
     Comes from the "Message" tab of the same "Website: Leadership" Google Sheet (columns Date, From,
     Heading, Message, and optional Show). Publish that tab to the web as CSV like the officers
     tab and paste its link here. Leave it "" and the page says there is no message right now.  */
  leadershipMessage: {
    sheetCsvUrl: "https://docs.google.com/spreadsheets/d/e/2PACX-1vQE9YVj1Ne5KqyH6nTLmmAl-O3fh-DMppDafdeGlZrMrn5MLfLqPsdmDj1fuLgOLeiqgmjqPsHWyZrz/pub?gid=692761303&single=true&output=csv"
  },

  /* ---------------- Astronomy links page (links.html) ----------------
     The list comes from the club's "Website: Links" Google Sheet (columns Category, Name, Link,
     Description), so anyone with the "links" job can add or fix links without touching the website.
     In the Sheet: File > Share > Publish to web > pick the sheet > "Comma-separated values (.csv)"
     > Publish, then paste the link here. Leave it "" to show the built-in list.            */
  links: {
    sheetCsvUrl: "https://docs.google.com/spreadsheets/d/e/2PACX-1vSleS1pXxV1EGB-iv2aHDhLM00EuefT2o939v0Ctpjwep2JHeU_x7kT0m2glyu4A8LaI0303XpyQI--/pub?gid=634397563&single=true&output=csv"
  },

  /* ---------------- FAQ page (faq.html) ----------------
     The questions come from the club's "Website: FAQ" Google Sheet (columns Group, Question,
     Short answer, Full answer). Publish it to the web as CSV like the Links Sheet and paste the
     link here. Leave it "" to show the built-in questions.                                 */
  faq: {
    sheetCsvUrl: "https://docs.google.com/spreadsheets/d/e/2PACX-1vSOwqSClTc6vukU15PiTGw0B8RGyDXn1eVf-bRCfJim09piVa9Lgm0LiMQU9bfqLhHdQ0ZdQBEx2Wne/pub?gid=1252248591&single=true&output=csv"
  },

  /* ---------------- Members area (members.html) ----------------
     The sign-in and the members-only content come from the club's Google script
     (apps-script/members-signin.gs, set up as in SETUP.md "Members sign-in").
     Paste its web app URL here (it ends in /exec). Leave "" to show "coming soon".   */
  members: {
    scriptUrl: "https://script.google.com/macros/s/AKfycbyROXPlTJfAMyCdffRmhwBtQZhXsQ0VP8IDQTqB9MqX43BnYqtJsc3YbmQ5oY9olPtR/exec"
  },

  /* ---------------- Site Admin page (admin.html) ----------------
     Links to the club's Google files. Each officer only sees the cards for their jobs
     (Role column of the Members Sheet), and Google decides who can open each file: share
     each file with the people who do that job, as "Editor". Leave a link "" until it exists. */
  admin: {
    driveFolder: "https://drive.google.com/drive/folders/1-2LJgSI7KPD9U_jG96au8BfG5zImFMO5",      // the shared "BSAS Website" folder in Google Drive
    calendar: "https://calendar.google.com/calendar/r",   // opens Google Calendar; the club calendar shows there once it's shared with you
    membersSheet: "https://docs.google.com/spreadsheets/d/1tptPgAoDXInfXuMzR3MvVvbBNhtRuEADzWkqDVTQEz0/edit",     // the "Website: Members" Google Sheet (member list, loaner equipment, permit)
    loanerSheet: "https://docs.google.com/spreadsheets/d/1wFRQ6gj2uBLM2mc_wq7oJDdd_g90o0iLrzYKcU1_n68/edit",      // the Loaner equipment Google Sheet (for the loan coordinator)
    permitFolder: "https://drive.google.com/drive/folders/1TuWAI4PGv6CIke3NvUUxykyqG9iyR5aY",     // the Drive folder holding the Natchez Trace permit
    leadershipSheet: "https://docs.google.com/spreadsheets/d/1cvnfSK3IksApOoFuJvLUzKUoDoWQ_qqNYMm5oevuLZU/edit",  // the "Website: Leadership" Google Sheet (the normal edit link, not the published one)
    linksSheet: "https://docs.google.com/spreadsheets/d/14oCqjqZr3F5k2dtPpG8neqJ4O3dboFkuwD2-xzJ3eOY/edit",       // the "Website: Links" Google Sheet (the normal edit link, not the published one)
    faqSheet: "https://docs.google.com/spreadsheets/d/1nWrR16w4JPU-PeDQ1klXb7j_-5c0lybES4j7ixMW9HY/edit",         // the "Website: FAQ" Google Sheet (the normal edit link, not the published one)
    outreachSheet: "https://docs.google.com/spreadsheets/d/11YedrifsaA_lutmTBl3io7oDP_P6o97S9sUdk-OlgdI/edit",    // the Outreach requests Google Sheet (the normal edit link). Same link as the "Outreach sheet" row in the Members Sheet's Settings tab
    photoFolder: ""       // not needed: photo officers get the gallery's Sheet and folder links on the Gallery page
  },

  /* ---------------- Live meeting stream (live.html) ----------------
     The Watch live page shows whatever the club's YouTube channel is streaming right now,
     so nobody has to paste a new link each month: just go live on YouTube as usual.
     Around each meeting on the calendar, a "Live now" bar appears at the top of every page. */
  liveStream: {
    youtubeChannelId: "UCQ3Qb91ySdQwk7A9kshm9fQ",   // the club channel (youtube.com/@bsasnashville_astro)
    channelUrl: "https://www.youtube.com/@bsasnashville_astro",
    meetingsAreStreamed: true,   // false = don't promise a stream on meeting pages or show the "Live now" bar
    minutesBefore: 15,           // the "Live now" bar shows from this many minutes before a meeting starts...
    minutesAfter: 30             // ...until this many minutes after it is due to end
  },

  social: {
    facebook: "https://www.facebook.com/bsasnashville",
    x: "https://x.com/BSASNashville",
    instagram: "https://www.instagram.com/bsasnashville/",
    youtube: "https://www.youtube.com/@bsasnashville_astro"
  },

  contactEmail: "info@bsasnashville.com",
  mailingAddress: "P.O. Box 150713, Nashville, TN 37215-0713"
};
