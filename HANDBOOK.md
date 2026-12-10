# BSAS website handbook

**For:** the BSAS board, the webmaster, and any officer who looks after part of the website.
**Last updated:** December 2026, while the new site is still on its test address.

This handbook explains, in plain words, what the website is made of, where each part lives,
how to do the everyday jobs, and what to do when something goes wrong. You don't need to know
anything about programming. Detailed one-time setup steps are in [SETUP.md](SETUP.md); you only
need those when setting something up from scratch.

> **Important for now:** every Google part of the site (calendars, Sheets, scripts, photos and
> backups) currently lives in **Bobby McCullough's personal Google account**. The board plans to
> move it all to a club Google account before launch. See [Section 7](#7-moving-to-the-club-google-account-placeholder).

**Contents**

1. [The site in one page](#1-the-site-in-one-page)
2. [Where everything lives](#2-where-everything-lives)
3. [Who does what: the Role column](#3-who-does-what-the-role-column)
4. [Everyday tasks, job by job](#4-everyday-tasks-job-by-job)
5. [What runs on its own](#5-what-runs-on-its-own)
6. [When something goes wrong](#6-when-something-goes-wrong)
7. [Moving to the club Google account (placeholder)](#7-moving-to-the-club-google-account-placeholder)
8. [Handing over to a new webmaster](#8-handing-over-to-a-new-webmaster)
9. [Keeping the admin guide current](#9-keeping-the-admin-guide-current-required)

---

## 1. The site in one page

The website is a set of plain web pages kept on **GitHub**, a free service that stores the
pages and puts them online. There is no server to look after and nothing to pay for.

Almost nothing that changes is kept in the pages themselves. Instead, the pages read from
Google files that officers already know how to use:

| What visitors see | Where it really comes from |
|---|---|
| Events, star parties, meetings, and the ON / WEATHER CHECK / CANCELLED badge | The club's Google Calendar |
| Events listed on NASA Night Sky Network (NSN), tagged BSAS | Copied from NSN into the club calendar every night |
| Comets and asteroids in view (Sky this month page) | A second calendar, filled every night from COBS and NASA JPL |
| Tonight's sky, planets, Moon, ISS passes, eclipses, Jupiter's moons | Worked out by the visitor's own browser. Nobody maintains it. |
| Officers and directors (About page) | The **Website: Leadership** Google Sheet |
| Astronomy links page | The **Website: Links** Google Sheet |
| FAQ page | The **Website: FAQ** Google Sheet |
| Who can sign in to the Members area | The **Website: Members** Google Sheet |
| Loaner equipment list (members only) | The **Website: Loaner equipment** Google Sheet |
| Natchez Trace permit (members only) | The newest file in the **Natchez Trace permit** Drive folder |
| Photo gallery and Photo of the month | The **Photo gallery** Drive folder and **Website: Photos** Sheet |
| Live meeting stream | Whatever the club's YouTube channel is streaming at the time |

So for nearly every job, **you edit a Google Sheet, a Drive folder or the calendar, and the
website updates itself within a few minutes.**

**The website addresses**

- Test site (now): [https://bobbymccullough.github.io/bsas-site/](https://bobbymccullough.github.io/bsas-site/)
- Members area and sign-in: [https://bobbymccullough.github.io/bsas-site/members.html](https://bobbymccullough.github.io/bsas-site/members.html)
- Site Admin page (buttons to every file you look after): [https://bobbymccullough.github.io/bsas-site/admin.html](https://bobbymccullough.github.io/bsas-site/admin.html)
- After launch the same pages will be at [https://bsasnashville.com/](https://bsasnashville.com/)

**Your starting point is always the Site Admin page.** Sign in on the Members page, then open
Site Admin. It shows a card for each of your jobs, with a button that opens the right Google file.

---

## 2. Where everything lives

| Part | Where it is | Who owns it now |
|---|---|---|
| The website's pages and settings | GitHub: [github.com/bobbymccullough/bsas-site](https://github.com/bobbymccullough/bsas-site) | Bobby's GitHub account |
| All the Sheets, the permit folder and the photos | Google Drive folder **BSAS Website**: [open it](https://drive.google.com/drive/folders/1-2LJgSI7KPD9U_jG96au8BfG5zImFMO5) | Bobby's Google account |
| Website: Members Sheet (members, Settings tab, Sharing log) | [Open the Members Sheet](https://docs.google.com/spreadsheets/d/1tptPgAoDXInfXuMzR3MvVvbBNhtRuEADzWkqDVTQEz0/edit) | Bobby |
| Website: Loaner equipment Sheet | [Open the Loaner Sheet](https://docs.google.com/spreadsheets/d/1wFRQ6gj2uBLM2mc_wq7oJDdd_g90o0iLrzYKcU1_n68/edit) | Bobby |
| Natchez Trace permit folder | [Open the permit folder](https://drive.google.com/drive/folders/1TuWAI4PGv6CIke3NvUUxykyqG9iyR5aY) | Bobby |
| Website: Leadership Sheet | [Open the Leadership Sheet](https://docs.google.com/spreadsheets/d/1cvnfSK3IksApOoFuJvLUzKUoDoWQ_qqNYMm5oevuLZU/edit) | Bobby |
| Website: Links Sheet | [Open the Links Sheet](https://docs.google.com/spreadsheets/d/14oCqjqZr3F5k2dtPpG8neqJ4O3dboFkuwD2-xzJ3eOY/edit) | Bobby |
| Website: FAQ Sheet | [Open the FAQ Sheet](https://docs.google.com/spreadsheets/d/1nWrR16w4JPU-PeDQ1klXb7j_-5c0lybES4j7ixMW9HY/edit) | Bobby |
| Photo gallery folder and Website: Photos Sheet | Inside the BSAS Website folder (links are on the [Gallery page](https://bobbymccullough.github.io/bsas-site/gallery.html) when you're signed in as photo officer) | Bobby |
| Events calendar ("BSAS Events (test)") | [Google Calendar](https://calendar.google.com/) | Bobby |
| Sky Events calendar ("BSAS Sky Events") | [Google Calendar](https://calendar.google.com/) | Bobby |
| Members' sign-in, sharing, backups and gallery scripts | Inside the Members Sheet: **Extensions → Apps Script** | Bobby |
| NSN copy and comets/asteroids scripts | Project **BSAS NSN sync** at [script.google.com](https://script.google.com/home) | Bobby |
| Nightly backups | Folder **BSAS Website backups** in the owner's own [My Drive](https://drive.google.com/drive/my-drive) (not shared, on purpose) | Bobby |
| Live stream | Club YouTube channel: [youtube.com/@bsasnashville_astro](https://www.youtube.com/@bsasnashville_astro) | The club |
| Calendar "API key" (lets the site read the public calendars) | [Google Cloud console](https://console.cloud.google.com/apis/credentials), project **BSAS website** | Bobby |

The website itself holds **nothing private**. The GitHub copy is public. Member emails, the loaner
list and the permit stay in Google and are only handed out by the sign-in script to people on the list.

---

## 3. Who does what: the Role column

The **Role** column on the **Members** tab of the
[Members Sheet](https://docs.google.com/spreadsheets/d/1tptPgAoDXInfXuMzR3MvVvbBNhtRuEADzWkqDVTQEz0/edit)
decides two things: which cards a person sees on the Site Admin page, and which Google files are
shared with them. Within an hour of typing a job, that person is given Editor access to the job's
file. Clear the job and the access is taken away again.

| Type this in Role | The job | The file they get |
|---|---|---|
| *(leave blank)* | Ordinary member: can sign in, see loaners and the permit, share photos | Nothing |
| `calendar` | Events and cancellations | The events calendar |
| `membership` | Who can sign in, and everyone's jobs | Website: Members Sheet |
| `loaners` | Loaner equipment list | Website: Loaner equipment Sheet |
| `permit` | Natchez Trace permit | Natchez Trace permit folder |
| `leadership` | Officers and directors on the About page | Website: Leadership Sheet |
| `links` | Astronomy links page | Website: Links Sheet |
| `faq` | FAQ page | Website: FAQ Sheet |
| `photos` | Gallery and Photo of the month | Photo gallery folder and Website: Photos Sheet |
| `outreach` | Event requests (star parties, talks) | Website: Outreach requests Sheet |
| `etiquette` | Members-only star party guidelines page | Website: Star party etiquette Sheet |
| `admin` | Everything above | The whole BSAS Website folder |

Several jobs go in one cell with commas, for example `calendar, loaners`.

**Good to know**

- Anyone with a job needs a **Google account** for the email in their row. It doesn't have to be
  Gmail: they can make a free one with their existing email at
  [accounts.google.com/signup](https://accounts.google.com/signup) (choose **Use your existing email**).
  Ordinary members don't need one.
- Anyone who can edit the Members Sheet can see every member's email and open its scripts. Only give
  `membership` or `admin` to people you'd trust with the member list.

---

## 4. Everyday tasks, job by job

For all of these: open the
[Site Admin page](https://bobbymccullough.github.io/bsas-site/admin.html) (sign in first if it asks),
and click the button on your job's card.

### Calendar (job: `calendar`)

> **Step-by-step with pictures** (computer, Android, iPhone/iPad): see the [Calendar guide for officers](docs/calendar-guide/BSAS-Calendar-Admin-Guide.pdf) ([web version](docs/calendar-guide/BSAS-Calendar-Admin-Guide.html)).

**Post a new club event** (anything not on NSN)

1. Open [Google Calendar](https://calendar.google.com/).
2. Click **Create** (top left) → **Event**, then **More options**.
3. Fill in the title, date, time, place and description.
4. In the calendar drop-down (under the time), choose the club's events calendar (called **BSAS Events (test)** for now), not your own.
5. Click **Save**. It appears on the website within a few minutes.

**Set an event's status for the night**

1. In [Google Calendar](https://calendar.google.com/), click the event, then the pencil icon.
2. At the very start of the title, type one of these, with the colon and a space:
   - `ON: ` (it's happening)
   - `WEATHER CHECK: ` (decision later today)
   - `CANCELLED: `
3. Click **Save**. The website shows a coloured badge. Change the word as often as you need.

**Events that came from NSN** say "From NSN" in their description and show a **BSAS** tag. Change their
name, time or place **on Night Sky Network**, not in the calendar, or the next night's copy will undo your
change. You can safely edit the description and the status word at the start of the title; the copy keeps both.

**Two places to add an event yourself:**
- **Public event run by another group** (a state park, for example): add it to the club's public calendar. It
  shows a **NON-BSAS** tag automatically.
- **Public event BSAS hosts itself** (not on NSN): add it to the public calendar and type `BSAS EVENT` in the title
  or description. The website hides those words and gives it the **BSAS** tag, "Status by" time and the BSAS
  "what to expect / bring" text.
- **Members-only event** (a private farm, an address you don't want public): add it to the separate **BSAS Member
  Events** calendar. It shows a **MEMBER ONLY** tag, only to signed-in members. Never put a members-only event
  in the public calendar: anyone can read that one.

**Status:** every event you add shows "Status by 5 pm" (or whatever time applies) until you put `ON: ` or `CANCELLED: ` in the title.
The time is the event's start minus the number of hours in the Members Sheet's **Settings** tab, row **Status hours before start**
(3 if the row is missing or blank). To change it, edit that number; the website picks it up within minutes.
If the club can't know the status (another group runs it and BSAS provides nothing), type `NO STATUS` anywhere in
the description. The website then leaves the status line and the BSAS "what to expect / bring" text off, hides
those words, and for a NON-BSAS event says "Hosted by another group. Check with the organizer for details."
Put who may come, cost and how to sign up in the description of every event you add.

**Star party or event?** The Events page puts an event under "Star parties" when "star party" appears in its title or
description, or it shows a weather status (or it is a club/NSN observing event). Everything else, including `NO STATUS` events, goes under "Other events".
For the map, type the full street address in Location (or coordinates like `36.1661, -86.7249`). For the
"Sky that night" box, you can add a line `Bortle 3` (1 = darkest, 9 = city) to the description if you know
how dark the site is.

### Membership (job: `membership`)

Open the [Members Sheet](https://docs.google.com/spreadsheets/d/1tptPgAoDXInfXuMzR3MvVvbBNhtRuEADzWkqDVTQEz0/edit), **Members** tab.

- **Add a member:** add a row with their **Email** and **Name**. Leave **Role** blank. They can
  sign in straight away.
- **Remove a member:** delete their row. They're signed out at once.
- **Give someone a job:** type it in their **Role** cell (see [Section 3](#3-who-does-what-the-role-column)).
  For it to take effect right away instead of within the hour, click **BSAS website → Update sharing now**
  in the menu at the top of the Sheet.
- **Check that sharing worked:** the **Sharing log** tab lists every share and un-share, newest at the top.
  If Google refused someone's email (usually because it has no Google account), it says so there.
- **Sign everyone out** (for example after a lost phone): in the Sheet click **Extensions → Apps Script**,
  pick **signEveryoneOut** in the function menu at the top, and click **Run**.

### Loaner equipment (job: `loaners`)

Open the [Loaner equipment Sheet](https://docs.google.com/spreadsheets/d/1wFRQ6gj2uBLM2mc_wq7oJDdd_g90o0iLrzYKcU1_n68/edit).

- One row per item. The first column is the item's name.
- Set **Status** to **Available** (green badge) or **On loan** (amber badge) as things go out and come back.
- Add or delete rows for new or retired items. Members see the change on their next visit.

### Natchez Trace permit (job: `permit`)

1. When the new permit arrives, open the [permit folder](https://drive.google.com/drive/folders/1TuWAI4PGv6CIke3NvUUxykyqG9iyR5aY).
2. Drag the new file (a PDF is best) into the folder.
3. That's it: members always get the **newest** file in the folder. You can delete last year's.

### Leadership (job: `leadership`)

After each election, open the
[Leadership Sheet](https://docs.google.com/spreadsheets/d/1cvnfSK3IksApOoFuJvLUzKUoDoWQ_qqNYMm5oevuLZU/edit)
and change the names. Columns are **Section**, **Name**, **Title**. The About page updates within a few minutes.

**Message from the leadership.** The same Sheet has a tab called **Message**. To post a message (or to post one
for an officer), add a new row at the bottom: **Date** (for example 12/6/2026), **From** (for example
"Steve Hughes, President"), **Heading** (optional) and **Message**. In the Message cell, press **Alt+Enter**
(Option+Enter on a Mac) twice to start a new paragraph. The newest date shows on the
[message page](https://bobbymccullough.github.io/bsas-site/leadership-message.html), and older messages are listed
below it. To keep a draft off the site, type **no** in the **Show** column. Plain text only; web addresses become links.

### Links page (job: `links`)

Open the [Links Sheet](https://docs.google.com/spreadsheets/d/14oCqjqZr3F5k2dtPpG8neqJ4O3dboFkuwD2-xzJ3eOY/edit).
One row per link: **Category**, **Name**, **Link**, **Description**. A new Category word makes a new section.
Leave **Link** empty to hide a row (handy for drafts).

### FAQ page (job: `faq`)

Open the [FAQ Sheet](https://docs.google.com/spreadsheets/d/1nWrR16w4JPU-PeDQ1klXb7j_-5c0lybES4j7ixMW9HY/edit).
One row per question: **Group**, **Question**, **Short answer**, **Full answer**. Type plain text. In an answer:

- `[events page](events.html)` makes a link to a page on the site; `[Dyer](https://dyer.vanderbilt.edu/)` links anywhere.
- `{ON}`, `{WEATHER CHECK}` and `{CANCELLED}` show the coloured status words.
- For a new paragraph inside a cell, press **Ctrl+Enter** twice (**Cmd+Enter** on a Mac).
- A row with no answers is hidden.

### Outreach requests (job: `outreach`)

Groups ask for a star party or talk on the [Request an event page](https://bobbymccullough.github.io/bsas-site/outreach.html).

- **New request:** you get an email (its Reply button answers the group directly) and a row appears in the **Outreach requests** Sheet with Status **New**.
- **Say yes:** reply to the group, then set **Status** to **Accepted**. Within 15 minutes the event is on the members-only calendar, with the group, type, place, date, contact name, email, phone and notes, so members can see who it is for.
- **Say no:** set Status to **Declined**. If an event was already made, it is removed.
- **Fix details:** change Date, Start time (like `7 pm`), Hours (blank = 2) or Location in the row, and the event follows. No Start time means an all-day event marked "Time to be confirmed".
- **Where it shows:** on the Events page for signed-in members only, tagged MEMBER ONLY. If you want the public to know about it, add it to the public calendar by hand.
- **Who gets the emails:** the **Outreach email** row on the Members Sheet's Settings tab (the membership officer changes it).

### Volunteer offers

People offer to help on the [volunteer form](https://bobbymccullough.github.io/bsas-site/volunteer-form.html) (the button on the Volunteer page).

- **New offer:** an email goes to the address in the **Volunteer email** row of the Members Sheet's Settings tab (its Reply button answers the person), and a row appears in the **Volunteer offers** tab with Status **New**.
- **Keep track:** change Status to **Contacted**, **Placed** or **Not now**. Nothing else happens automatically.

### Feedback from the Meet us page

Visitors send feedback from the [Meet us page](https://bobbymccullough.github.io/bsas-site/meet-us.html#feedback), choosing Club, Member(s), Website, Star Party, Other Event or Something Else.

- **New message:** an email goes to the **Feedback email** row of the Members Sheet's Settings tab (or to the category's own row, such as **Feedback email Website**). Reply answers the visitor. A row appears in the **Feedback** tab with Status **New**.
- **Keep track:** change Status to **Replied**, **Done** or **No action**.

### Photos (job: `photos`)

Everything is done on the website itself, signed in.

- **Pick the Photo of the month:** open the [Gallery](https://bobbymccullough.github.io/bsas-site/gallery.html),
  and click **Make Photo of the month** on the chosen photo. The homepage banner changes within a few minutes.
  If the photo is under 2400 pixels across, the site warns it may look soft on the banner.
- **Mirror on homepage** flips it behind the headline only, which helps when the subject is on the left.
- **Keep** protects a photo from the automatic clean-up. Past Photos of the month are always kept.
- **Hide** takes a photo off the public gallery without deleting it. **Remove** deletes it (it sits in Drive's
  Trash for 30 days and its details move to the **Removed** tab of the Photos Sheet).
- **Share a photo for someone else:** use [Share a photo](https://bobbymccullough.github.io/bsas-site/share-photo.html)
  and put their name in **Who to credit**.
- **Fix a typo in a title or credit:** click **Photos Sheet** on the Gallery page and change the words. Leave the
  **ID**, **Large file** and **Small file** columns alone.
- **Space:** the bar on the Gallery page shows how full the photo space is (3 GB to start, about 1,000 photos).
  When it's full, the oldest photos that aren't marked Keep are removed automatically, and you get an email listing them.
  The limit is the **Photo space (GB)** row on the Members Sheet's **Settings** tab.

### Live meeting stream (whoever runs the meeting video)

Just go live on the club's YouTube channel as usual. The site's
[Watch live](https://bobbymccullough.github.io/bsas-site/live.html) page shows whatever the channel is streaming,
and a "Live now" bar appears on every page from 15 minutes before a meeting on the calendar until 30 minutes after.
Nobody needs to paste a link.

### Admin (job: `admin`)

Admins can do all of the above. A few things only an admin or the webmaster normally touches:

- **Settings tab of the Members Sheet:** loan contact email, loan and permit notes shown to members, photo space,
  and **New photos** (`show` = members' photos appear straight away; `wait` = the photo officer shows each one first).
- **Jupiter's Great Red Spot** drifts slowly. Twice a year, look up its longitude on Sky & Telescope's
  [Transit Times of Jupiter's Great Red Spot](https://skyandtelescope.org/observing/interactive-sky-watching-tools/transit-times-of-jupiters-great-red-spot/)
  page and ask the webmaster to update it (it's one line in the site's settings file).
- **Changes to page wording, menus or layout** are made in the GitHub copy of the site. See [Section 8](#8-handing-over-to-a-new-webmaster).

---

## 5. What runs on its own

These jobs run in the owner's Google account on a timer. Nobody needs to start them. If one fails,
Google emails the account that owns the script.

| What | When (Nashville time) | What it does | Where to find it |
|---|---|---|---|
| NSN copy | Every night, about 2 am | Copies Night Sky Network events into the events calendar | [script.google.com](https://script.google.com/home) → **BSAS NSN sync** |
| Comets and asteroids | Every night, about 3 am | Writes "Comets and asteroids in view" into the Sky Events calendar | Same project, **sky-sync** file |
| Sharing | Every hour | Shares and un-shares files to match the Role column | Members Sheet → **Extensions → Apps Script** → **sharing-sync** |
| Backups | Every night, about 3 am | Saves a copy of every Sheet and both calendars into a dated folder in **BSAS Website backups**; keeps 30 days | Same project, **backup** file |
| Photo clean-up | After each new photo | Removes the oldest un-kept photos if the space is full, and emails the photo officers | Same project, **photos** file |
| Publishing the site | Whenever a change is saved on GitHub | Checks the scripts still work, then puts the new pages online | [GitHub → Actions](https://github.com/bobbymccullough/bsas-site/actions) |

**Safety brakes built in**

- The NSN copy changes nothing if NSN sends back no events, and stops if more than 5 events would be removed at once.
- The sharing job won't take access away from more than 5 people at once (for example if rows were deleted by mistake).
  It says so in the **Sharing log** tab. If that really is what you want, run **confirmBigRemoval** once
  (in Apps Script, pick it in the function menu and click **Run**).
- Backups never delete old copies if the new one failed.

**To see the timers:** open the script project, then click **Triggers** (the alarm clock icon on the left).

---

## 6. When something goes wrong

Start with the row that matches what you see.

### "A file says You need access" (on the Site Admin page)

1. Check the person's **Role** cell in the
   [Members Sheet](https://docs.google.com/spreadsheets/d/1tptPgAoDXInfXuMzR3MvVvbBNhtRuEADzWkqDVTQEz0/edit) has the right job word, spelled exactly.
2. Click **BSAS website → Update sharing now** in the Sheet's menu, wait a minute, and look at the **Sharing log** tab.
3. If the log says Google refused the email, the person needs a Google account for that email
   ([accounts.google.com/signup](https://accounts.google.com/signup), **Use your existing email**).
4. Make sure they're signed in to Google with **that** email in their browser. Being signed in with a
   different Google account is the most common cause.

### "My sign-in code never arrived"

1. Check the spam or junk folder.
2. Check their email is on the **Members** tab, spelled exactly as they typed it. (The site always says
   "a code is on its way", even for unknown emails, so nobody can use it to find out who's a member.)
3. Codes come from the owner's Gmail, which can send about 100 a day. If the limit is hit, the page says so; try again tomorrow.
4. Still nothing: open the Members Sheet → **Extensions → Apps Script**, pick **checkSetup**, click **Run**,
   and read the log at the bottom. It lists the members it can see and any problem.

### "Events are missing or wrong on the website"

1. Look in [Google Calendar](https://calendar.google.com/): if the event isn't in the **BSAS Events** calendar,
   the website can't show it.
2. An NSN event that's wrong on the site is wrong on NSN. Fix it there; the next night's copy will pick it up.
3. If no events show at all: open [script.google.com](https://script.google.com/home) → **BSAS NSN sync**,
   pick **testNsnDownload**, click **Run**, and read the log. If NSN can't be reached, wait a day; it usually comes back.
   Then pick **syncNsnEvents** and **Run** to copy straight away.
4. Check the calendar is still public: in Google Calendar, point at the calendar's name on the left →
   the three dots → **Settings and sharing** → **Access permissions**: **Make available to public** must be ticked,
   with **See all event details**.

### "I changed a Sheet but the site hasn't changed"

Wait 5 minutes and reload the page. Google's published copy of a Sheet can take a few minutes to update, and your
browser may hold the old page for a bit. If it's still old after 15 minutes, check you edited the right tab: the
site reads only the tab named after the page (for example **Links** in the Links Sheet, **FAQ** in the FAQ Sheet).

### "Someone deleted rows by mistake"

1. **Recent mistake:** in the Sheet, click **File → Version history → See version history**, click a time from
   before the mistake, then **Restore this version**.
2. **Older mistake, or a whole Sheet gone:** open [My Drive](https://drive.google.com/drive/my-drive) (as the owner)
   → **BSAS Website backups** → the date you want → double-click the Sheet's file → **Open with Google Sheets**.
   Copy the rows you need and paste them back into the **live** Sheet. Don't swap in the backup file itself:
   the website is wired to the live Sheet.
3. **A calendar:** see "Getting something back from a backup" in [SETUP.md](SETUP.md#getting-something-back-from-a-backup).

### "The whole website is down or a change hasn't appeared after 15 minutes"

1. Open [GitHub → Actions](https://github.com/bobbymccullough/bsas-site/actions).
2. The top line is the latest publish. A green tick means it worked; wait a few more minutes and reload.
3. A red cross that says **"Deployment failed, try again later"** is a hiccup on GitHub's side. Wait an hour, then click
   **Publish site** on the left → **Run workflow** → the green **Run workflow** button.
4. A red cross on the step **"Check the calendar sync still works"** means a change broke something. The old site
   stays online. Ask the webmaster to look.

### "Photos in the gallery don't load"

The gallery shows pictures straight from Google Drive. Reload after a minute. If no photo loads for anyone for more than a day,
Google may have changed how it serves Drive pictures; the webmaster can change the `imageUrls` line in the settings file.

### "I got an email from Google saying a script failed"

One failed night is usually a hiccup at NSN, COBS or JPL and fixes itself the next night. If the email repeats
three nights in a row, open the script it names and run its test (**testNsnDownload** or **testSkyDownload**),
then send the log to the webmaster.

### If you're stuck

Write down what you clicked and what you saw (a screenshot is best) and send it to the webmaster at
[webmaster@bsasnashville.com](mailto:webmaster@bsasnashville.com).

---

## 7. Moving to the club Google account (placeholder)

> **Not done yet. Waiting on the board.** Until this is done, if Bobby's Google account is closed or he
> steps away, the calendars, Sheets, sign-in, sharing, photos and backups would stop working.

What the board needs to decide first:

- [ ] Which Google account the club will use (an existing club Gmail or Google Workspace account, or a new one).
- [ ] Who on the board holds its password and recovery phone/email (at least two people).
- [ ] When to do the move (about an hour; best before launch, and not on a meeting night).
- [ ] Whether the GitHub copy of the site also moves to a club-owned GitHub organization (one step: GitHub
      **Settings → Transfer**).

What gets moved (step-by-step instructions are in [SETUP.md → Moving to the club account](SETUP.md#moving-to-the-club-account-before-launch)):

1. The events calendar and Sky Events calendar (copied, since Google can't change a calendar's owner).
2. The **BSAS Website** folder and everything in it (ownership transferred), which brings the Members Sheet and its scripts.
3. The members sign-in web app (redeployed from the club account, so codes come from the club's address).
4. The NSN copy and comets/asteroids scripts, and the four timers (sharing, backups, NSN, sky).
5. A new **BSAS Website backups** folder in the club's Drive.
6. The calendar API key (optional; Bobby's keeps working).
7. Updating the website's settings with any links that changed.

*This section will be replaced with the finished steps and the club account's details once the move is done.*

---

## 8. Handing over to a new webmaster

**What the new webmaster needs**

1. `admin` in their Role cell in the Members Sheet (gives them every Google file).
2. Access to the GitHub copy of the site: the owner opens
   [Settings → Collaborators](https://github.com/bobbymccullough/bsas-site/settings/access), clicks **Add people**,
   and types their GitHub name. (They make a free account at [github.com/signup](https://github.com/signup) first.)
3. Once the move in Section 7 is done: the club Google account's sign-in, held by the board.

**Changing page wording or the site's settings**

- Settings with plain-English notes (calendar, photo sizes, live stream, donate links and so on) are all in one file:
  [site/assets/js/config.js](https://github.com/bobbymccullough/bsas-site/blob/main/site/assets/js/config.js).
  On that page, click the pencil icon, make the change, and click **Commit changes**. The site updates in a few minutes.
- The header, menu and footer are shared by every page and are made by a small program
  ([tools/build.py](https://github.com/bobbymccullough/bsas-site/blob/main/tools/build.py)), so changes there
  need someone comfortable running it, or an AI assistant such as Claude.
- If a script in `apps-script/` changes, the new code has to be pasted into the matching Google Apps Script file.
  Paste it in the same way as the first setup in [SETUP.md](SETUP.md) (open the file on GitHub, **Copy raw file**,
  select all in Apps Script, paste, **Save**). For the sign-in script, also click **Deploy → Manage deployments** →
  the pencil icon → **Version: New version** → **Deploy**, so the live web app uses the new code.

**Launch day (going from the test address to bsasnashville.com)**

1. Do Section 7 first.
2. Whoever manages the bsasnashville.com domain points it at GitHub (see [SETUP.md Part 4](SETUP.md#part-4-betabsasnashvillecom-optional-any-time)).
3. The webmaster switches off "test site" mode so search engines can list the site, and updates any links in this handbook.
4. Remove test rows from the Sheets (for example the "WebMonster" row on the Leadership Sheet and test members).

---

## 9. Keeping the admin guide current (required)

The Site Admin page links to an **Admin guide** (`site/admin-guide.html`, shown only to signed-in admins) that explains how to
manage every Google Sheet, the calendars, the permit folder, photos, forms and the nightly jobs. Its content is one file:
**`tools/admin_guide.py`** (sections of plain HTML). **Any pull request that changes a feature, Sheet, tab or column,
Settings row, Role word, script in `apps-script/`, timer or admin card must also update the matching section of that file**,
then run `python3 tools/build.py`. The repository is public: that file must never contain personal emails, phone numbers,
passwords or keys; link to club files with the `F("configKey", "words")` helper (links come from `config.js`).
