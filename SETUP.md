# Setting up the BSAS website

Four parts. Each one can be done on its own day, and the site keeps working after each.
Everything here is free.

| Part | Who | Time | What you get |
| --- | --- | --- | --- |
| 1. GitHub | Bobby | 15 min | The site online at a free test address |
| 2. Club calendar and nightly NSN copy | Whoever can sign in to the club Google account | 20 min | NSN events flow into the club calendar every night |
| 3. Show the real calendar on the site | Same person | 15 min | The site shows real events instead of samples |
| 4. beta.bsasnashville.com | Whoever manages the bsasnashville.com domain | 10 min | The test site at a nicer address |

---

## Part 1. GitHub (the site's home and free hosting)

1. Make a free account at github.com if you don't have one.
2. Create a new **public** repository named `bsas-site` (GitHub Pages is free for public repositories).
   Leave "Add a README" unticked.
3. Upload the contents of this folder to it (Claude can do this once GitHub is connected to Claude).
4. In the repository: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
5. Open the **Actions** tab. After a minute or two, "Publish site" turns green and the site is at
   `https://<your-github-name>.github.io/bsas-site/`.

The site is not linked from anywhere and tells search engines not to list it, so only people
you send the link to will see it.

Later, the repository can be moved to a club-owned GitHub organization in one step
(Settings → Transfer), so the club isn't tied to one person's account.

## Part 2. Club calendar and the nightly NSN copy

Do this signed in to the **club's** Google account, so the job keeps running whoever is on the board.

### 2a. The calendar

1. In Google Calendar, use the club's existing events calendar, or make a new one
   (**Other calendars → + → Create new calendar**, name it "BSAS Events").
2. Open its **Settings and sharing**:
   - Under **Access permissions**, tick **Make available to public** and choose **See all event details**.
     (The website needs this to show the events.)
   - Under **Share with specific people**, add the officers who set ON / WEATHER CHECK / CANCELLED,
     with **Make changes to events**.
   - Under **Integrate calendar**, copy the **Calendar ID** (it ends in `@group.calendar.google.com`).

### 2b. The nightly NSN copy

1. Go to script.google.com and click **New project**. Name it "BSAS NSN sync".
2. Delete what's in the editor and paste in all of `apps-script/nsn-sync.gs`.
3. On the line `CALENDAR_ID: "PASTE-CALENDAR-ID-HERE..."`, paste the Calendar ID from 2a between the quotes.
4. Change `DRY_RUN: false` to `DRY_RUN: true` for the first test. Click **Save**.
5. Click **Project Settings** (the gear) and set the time zone to **(GMT-06:00) Central Time - Chicago**.
6. Back in the editor, pick **testNsnDownload** in the function menu and click **Run**.
   Google asks for permission the first time: allow it (it's the club's own script).
   The log should list about 20 BSAS events. If it shows an error, send it to Claude.
7. Pick **syncNsnEvents** and **Run**. With DRY_RUN on, the log lists what it *would* add and changes nothing.
8. If that looks right, set `DRY_RUN: false`, **Save**, and **Run** syncNsnEvents again. The events appear in the calendar.
9. Pick **installNightlyTrigger** and **Run**. From now on it runs every night around 2 am.

If a nightly run ever fails, Google emails the club account. The job has two safety brakes:
it changes nothing if NSN returns no events, and it stops if more than 5 events would be removed at once.

## Part 3. Show the real calendar on the website

The website reads the public calendar with a free Google "API key". It's not a password:
it's visible in the site's code, and it's locked so it only works for the BSAS site and only
for reading calendars.

1. Go to console.cloud.google.com (club account). Create a project named "BSAS website".
2. **APIs & Services → Library**: search for **Google Calendar API** and click **Enable**.
3. **APIs & Services → Credentials → Create credentials → API key**. Then edit the key:
   - **Application restrictions: Websites**, and add `https://<your-github-name>.github.io/*`,
     `https://beta.bsasnashville.com/*` and `https://bsasnashville.com/*` (and `https://www.bsasnashville.com/*`).
   - **API restrictions: Restrict key → Google Calendar API**.
4. Send Claude the Calendar ID and the API key (or put them in `site/assets/js/config.js`:
   `source: "google"`, then `calendarId` and `apiKey`).

No billing account or card is needed for the Calendar API.

## Part 4. beta.bsasnashville.com (optional, any time)

Whoever manages the bsasnashville.com domain adds one DNS record at the domain company:

| Type | Name | Value |
| --- | --- | --- |
| CNAME | beta | `<your-github-name>.github.io` |

Then in the repository: **Settings → Pages → Custom domain**: `beta.bsasnashville.com`, Save,
and tick **Enforce HTTPS** once it's offered (can take up to an hour).

The current bsasnashville.com site is not affected. Switching the main address to the new
site is a separate step on launch day.
