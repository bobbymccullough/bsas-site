# Barnard-Seyfert Astronomical Society website

The new website for the Barnard-Seyfert Astronomical Society (BSAS), Nashville's amateur
astronomy club since 1928.

It is a plain static website: HTML, CSS and a little JavaScript, with no server, no
database and no logins. It costs nothing to host and needs almost no upkeep, because
everything that changes lives somewhere officers already work:

| What changes | Where officers change it | How it reaches the site |
| --- | --- | --- |
| Club events, and the ON / WEATHER CHECK / CANCELLED word | The club Google Calendar | Read live by every visitor's browser |
| Events listed on NASA Night Sky Network (NSN) | NSN, as today | A nightly Google Apps Script copies them into the club calendar |
| Tonight's sky, ISS passes, sky events | Nobody | Worked out in the visitor's browser |
| Comets and asteroids in view (Sky this month page) | Nobody | A nightly Google Apps Script asks COBS and NASA JPL and writes the answer into the "BSAS Sky Events" calendar |
| Settings (calendar, PayPal links, photo of the month) | `site/assets/js/config.js` | Published automatically when saved |

## What's in this folder

```
site/                 The website itself. This folder is what gets published.
  assets/js/config.js   All the settings, with plain-English notes. Start here.
apps-script/          Google scripts: the nightly NSN to Google Calendar copy (nsn-sync.gs), the nightly
                      comets and asteroids copy (sky-sync.gs), the other-groups events copy (other-events-sync.gs), and the
                      members sign-in (members-signin.gs), the hourly sharing (sharing-sync.gs), the outreach request form (outreach.gs) and the
                      nightly backup of the Sheets and calendars (backup.gs). All run in the club's Google account
tools/build.py        Re-makes the HTML pages from one shared header and footer
tests/                Automatic checks for the NSN copy job, including a real NSN download
.github/workflows/    Publishes site/ to GitHub Pages whenever main changes
SETUP.md              Step-by-step setup: GitHub, Google Calendar, the test address
HANDBOOK.md           Plain-language guide for the board and officers: everyday tasks and fixes
```

## Calendar conventions for officers

- Put the status at the start of the event title: `ON: `, `WEATHER CHECK: ` or `CANCELLED: `.
  The website turns it into a coloured badge. The nightly NSN copy keeps whatever word you set.
- Events copied from NSN say "From NSN" in the description and show a **BSAS** tag on the site.
  Change their name, time or place on NSN, not in the calendar; the next night's copy would undo it.
  The description and the status word at the start of the title are safe to edit in the calendar.
- Anything you add by hand to the **public** calendar shows a **NON-BSAS** tag (run by another group, such as a
  state park) and is never touched by the copy job. If BSAS hosts it itself, type `BSAS EVENT` in the title or
  description (hidden on the site): it then gets the **BSAS** tag, "Status by" time (hours before start, see Settings) and the BSAS "what to expect / bring" text.
- **Members-only events** go in the separate private calendar "BSAS Member Events" (SETUP.md "Member-only events").
  The website shows them, tagged **MEMBER ONLY**, only to signed-in members: the sign-in script reads that calendar
  and hands the events over after sign-in, so their addresses never sit in a public calendar.
- Hand-added events show "Status by (start time minus the Settings hours)" until an officer puts `ON: ` or `CANCELLED: ` in the title. Write
  `NO STATUS` in the description when BSAS can't know the status: the site then shows no status line and none of the
  BSAS "what to expect / bring" text, hides those words, and for NON-BSAS says "Hosted by another group. Check with
  the organizer for details." Put who may come and how to sign up in the description.
- The map comes from the Location field. To pin the exact spot, put coordinates in the Location
  (`36.1661, -86.7249`) or a line `Map: 36.1661, -86.7249` in the description.
- The "Sky that night" box is worked out for the event's own location, with a guessed sky darkness. To say it
  better, write `Bortle 3` (any 1 to 9) in the description.

## Changing the pages

The header and footer are shared by every page, so pages are made by `tools/build.py`
rather than edited one by one. Edit `tools/build.py`, run `python3 tools/build.py`, and
commit both the script and the changed files in `site/`.

Small text or setting changes in `config.js` need no build step.

## Site search

The magnifying glass in the header (or the `/` key) searches the whole site in the visitor's
browser. `tools/build.py` writes `site/assets/data/search-index.js`, a list of every public
page cut into sections, each time it runs; `site/assets/js/search.js` also reads upcoming events,
the FAQ and Links Sheets and gallery photo titles live, so officers' changes there are found
straight away. Pages left out of the search are listed in `SKIP` in `tools/search_index.py`
(the officers' page, Share a photo, placeholders). Members-only content is never in the list,
because it only ever reaches the browser after sign-in.

## Test site

While the site lives on its test address, `TEST_SITE = True` in `tools/build.py` keeps it out
of search engines (a `noindex` tag on every page plus `robots.txt`). On launch day set it to
`False`, run the build, and commit.

## Checks

`node tests/nsn-sync.test.js` runs the NSN copy job against a pretend calendar. It also runs
automatically before every publish, so a broken change to the copy job never goes live.

## Credits

Astronomy Engine (MIT licence) and satellite.js (MIT licence) power the sky features.
Comets: COBS, the Comet Observation Database. Asteroids: NASA JPL Solar System Dynamics. Jupiter's central meridian: Meeus,
*Astronomical Algorithms*, chapter 43.
Messier data from d3-celestial by Olaf Frohn (BSD-3-Clause licence).

## Keeping the admin guide current (required)

The Site Admin page links to an **Admin guide** (`site/admin-guide.html`, shown only to signed-in admins) that explains how to
manage every Google Sheet, the calendars, the permit folder, photos, forms and the nightly jobs. Its content is one file:
**`tools/admin_guide.py`** (sections of plain HTML). **Any pull request that changes a feature, Sheet, tab or column,
Settings row, Role word, script in `apps-script/`, timer or admin card must also update the matching section of that file**,
then run `python3 tools/build.py`. The repository is public: that file must never contain personal emails, phone numbers,
passwords or keys; link to club files with the `F("configKey", "words")` helper (links come from `config.js`).
