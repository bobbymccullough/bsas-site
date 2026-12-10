# Setting up the BSAS website

Four parts. Each one can be done on its own day, and the site keeps working after each.
Everything here is free.

| Part | Who | Time | What you get |
| --- | --- | --- | --- |
| 1. GitHub | Bobby | 15 min | The site online at a free test address |
| 2. Events calendar and nightly NSN copy | Bobby (own Google account for now) | 20 min | NSN events flow into the calendar every night |
| 3. Show the real calendar on the site | Bobby | 15 min | The site shows real events instead of samples |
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

For the test stage, Bobby does this with his own Google account. Before launch it moves to
the club's Google account (see "Moving to the club account" at the end), so the job keeps
running whoever is on the board.

### 2a. The calendar

1. In Google Calendar, make a new calendar (**Other calendars → + → Create new calendar**),
   name it "BSAS Events (test)".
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
   Google asks for permission the first time: allow it. If it says "Google hasn't verified this app",
   click **Advanced → Go to BSAS NSN sync**. That warning is normal for a script you wrote yourself.
   The log should list about 20 BSAS events. If it shows an error, send it to Claude.
7. Pick **syncNsnEvents** and **Run**. With DRY_RUN on, the log lists what it *would* add and changes nothing.
8. If that looks right, set `DRY_RUN: false`, **Save**, and **Run** syncNsnEvents again. The events appear in the calendar.
9. Pick **installNightlyTrigger** and **Run**. From now on it runs every night around 2 am.

If a nightly run ever fails, Google emails the account that owns the script. The job has two safety brakes:
it changes nothing if NSN returns no events, and it stops if more than 5 events would be removed at once.

## Part 3. Show the real calendar on the website

The website reads the public calendar with a free Google "API key". It's not a password:
it's visible in the site's code, and it's locked so it only works for the BSAS site and only
for reading calendars.

1. Go to console.cloud.google.com (same Google account as Part 2). Create a project named "BSAS website".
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

---

## Members sign-in (about 15 minutes)

This turns on the Members page: a member types their email, gets a 6-digit code by email, and is
signed in for 30 days. The member list, loaner list and permit all stay in Google; nothing private
goes into the website. The codes are emailed from the Google account that sets this up (up to 100 a day).

You'll need: the file `Website-Members.xlsx` (Claude sent it; it has three tabs: Members,
Loaner equipment, Settings), and a copy of the Natchez Trace permit (a PDF is best).

### A. Make the Members Sheet

1. Open the BSAS Website folder:
   [https://drive.google.com/drive/folders/1-2LJgSI7KPD9U_jG96au8BfG5zImFMO5](https://drive.google.com/drive/folders/1-2LJgSI7KPD9U_jG96au8BfG5zImFMO5)
2. Drag `Website-Members.xlsx` into the folder.
3. Double-click it, then at the top click **Open with Google Sheets**.
4. Click **File → Save as Google Sheets**. A new tab opens with the Google Sheets copy.
5. Click its name at the top left and rename it **Website: Members**.
6. Go back to the folder and delete the `.xlsx` file, so nobody edits the wrong copy.
7. Drag the permit PDF into the folder too. It can stay private: the website gets it through the script.

### B. Fill in the tabs

1. **Members** tab: one row per person. Email, Name, and Role (blank for members; officers get their jobs,
   see "Officer jobs" below, or `admin` for everything). Replace the two example rows with your test emails.
2. **Loaner equipment** tab: one row per item. The first column is the item's name; any other columns
   are shown as they are. A **Status** column gets a coloured badge ("Available" green, "On loan" amber).
3. **Settings** tab:
   - **Permit file:** in Drive, right-click the permit → **Share → Copy link**, and paste it here.
   - **Loan contact:** the email address for loan requests.
   - **Permit note** and **Loan note:** optional words shown on the Members page.

### C. Add the script

1. In the Members Sheet, click **Extensions → Apps Script**. A new browser tab opens.
2. Click **Untitled project** at the top and rename it **BSAS members sign-in**.
3. Open the script file on GitHub:
   [https://github.com/bobbymccullough/bsas-site/blob/main/apps-script/members-signin.gs](https://github.com/bobbymccullough/bsas-site/blob/main/apps-script/members-signin.gs)
   and click the **Copy raw file** button (two overlapping squares, top right of the code).
4. Back in Apps Script, select everything in the editor (Ctrl+A), delete it, and paste (Ctrl+V).
   Click **Save** (the disk icon).
5. In the function menu at the top (next to **Debug**), pick **checkSetup** and click **Run**.
   Google asks for permission: click **Review permissions**, choose your account, then
   **Advanced → Go to BSAS members sign-in (unsafe) → Allow**. That warning is normal for a script you added yourself.
6. The log at the bottom should list your members, admins, loaner items and the permit file's name.
   If it shows an error, send it to Claude.

### D. Put it online

1. Click the blue **Deploy** button (top right) → **New deployment**.
2. Click the gear next to **Select type** → **Web app**.
3. Fill in: Description **Members sign-in**; Execute as **Me**; Who has access **Anyone**.
   ("Anyone" only lets the website talk to the script. The script itself checks every email against your list.)
4. Click **Deploy**, then copy the **Web app URL** (it ends in `/exec`).
5. Send Claude two links: that Web app URL, and the Members Sheet's own link (copy it from the browser's
   address bar while the Sheet is open). Claude puts them in `site/assets/js/config.js`: the URL turns on
   sign-in, and the Sheet link becomes the **Members Sheet** button on the Site Admin page.

### E. Try it

1. Open the Members page: [https://bobbymccullough.github.io/bsas-site/members.html](https://bobbymccullough.github.io/bsas-site/members.html)
2. Type one of the emails on the Members tab and click **Email me a code**. The code arrives within a minute
   (check spam the first time).
3. Type the code. Members see Loaner equipment and the permit; admins also see **Site Admin**.
4. Try an email that isn't on the list: it says a code is on its way, but none arrives. That's on purpose,
   so nobody can use the page to find out who is a member.

### Day to day

- **Add or remove a member:** add or delete their row on the Members tab. Removed people are signed out at once.
- **Make someone an officer:** put their jobs in the Role column (see "Officer jobs" below).
- **Sign everyone out** (for example if a phone is lost): in Apps Script pick **signEveryoneOut** and click **Run**.
- **If Claude changes the script later:** paste the new code as in C3-C4, then **Deploy → Manage deployments →**
  the pencil icon → Version **New version** → **Deploy**. The URL stays the same.

## Member-only events (about 10 minutes)

Events that only signed-in members should see (a private farm, an address you don't want public) live in a
second Google calendar that is **never public**. The sign-in script reads it and gives those events to signed-in
members only. They show up on the Events page, the homepage and search with a **MEMBER ONLY** tag.

### A. Make the private calendar

1. Open [Google Calendar](https://calendar.google.com/).
2. On the left, next to **Other calendars**, click **+ → Create new calendar**.
3. Name: **BSAS Member Events**. Time zone: **Central Time - Chicago**. Click **Create calendar**.
4. Leave every sharing box **unticked** (no "Make available to public"). That is what keeps it private.
5. Click the calendar's name on the left → **Settings and sharing**, scroll to **Integrate calendar**,
   and copy the **Calendar ID** (it ends in `@group.calendar.google.com`).

### B. Tell the script about it

1. Open the Members Sheet ([Website: Members](https://docs.google.com/spreadsheets/d/1tptPgAoDXInfXuMzR3MvVvbBNhtRuEADzWkqDVTQEz0/edit)) and click the **Settings** tab.
2. On a new row, type **Member calendar** in column A and paste the Calendar ID in column B.

### C. Update the script

1. In the Members Sheet click **Extensions → Apps Script**.
2. Open **members-signin.gs**, select all (Ctrl+A) and delete. Open
   [members-signin.gs on GitHub](https://github.com/bobbymccullough/bsas-site/blob/main/apps-script/members-signin.gs),
   click **Copy raw file**, and paste it into Apps Script. Click **Save**.
3. Do the same for **sharing-sync.gs** ([on GitHub](https://github.com/bobbymccullough/bsas-site/blob/main/apps-script/sharing-sync.gs)).
4. Pick **checkSetup** in the function menu and click **Run**. The log should say `Member calendar: BSAS Member Events`.
   If Google asks for permission, click **Review permissions → Allow**.
5. Click **Deploy → Manage deployments →** the pencil icon → Version **New version** → **Deploy**. The URL stays the same.
6. Back in the Sheet, click **BSAS website → Update sharing now** so officers with the `calendar` job can edit the new calendar.

### D. Try it

1. Add a test event to **BSAS Member Events** (with an address).
2. Signed out, open [the Events page](https://bobbymccullough.github.io/bsas-site/events.html): the event must not appear.
3. Sign in on [the Members page](https://bobbymccullough.github.io/bsas-site/members.html), then open the Events page again:
   the event appears with a **MEMBER ONLY** tag.

### Day to day

- **Public events from other groups:** add them to the club's public calendar. They show a **NON-BSAS** tag automatically.
- **A public event BSAS hosts itself** (not copied from NSN): add it to the public calendar and type `BSAS EVENT` in the
  title or description. It gets the **BSAS** tag, "Status by" time (see below) and the BSAS "what to expect / bring" text; the words are hidden.
- **Status deadline:** the "Status by" time is each event's start minus the hours in the Members Sheet's **Settings** tab.
  Add a row with **Status hours before start** in column A and a number (for example `3`) in column B. Blank or missing means 3.
  This needs the latest `members-signin.gs` pasted into Apps Script and a new deployment version (Deploy > Manage deployments > New version).
- **Members-only events:** add them to **BSAS Member Events**. Never put them in the public calendar.
- Events already in the public calendar stay public. To make one members-only, copy it into **BSAS Member Events** and delete the public one.
- **Moving to the club account:** make the same calendar there, and paste its ID into the **Member calendar** row.

## Outreach requests: "Request an event" (about 15 minutes)

Schools, scouts, libraries and other groups fill in a public form
([the Request an event page](https://bobbymccullough.github.io/bsas-site/outreach.html)). Each request becomes a row in a Google
Sheet and an email goes to the outreach officer. When an officer sets a row's **Status** to **Accepted**, the event is put on the
private **BSAS Member Events** calendar by itself (members only, with the group's contact details and notes so members know who it is for).

Do the steps in order. Set the email address and links **in the Sheet, never in the website or on GitHub**: the repository is public.

### A. Make the Outreach Sheet

1. Open [Google Sheets](https://sheets.google.com/) and click **Blank spreadsheet**.
2. Name it **Website: Outreach requests** (click "Untitled spreadsheet" at the top left).
3. Click **Share**, then **Copy link**, and keep that link for step B. (You don't need to share it with anyone: officers with the `outreach` job are
   shared in automatically.)
   *Prefer to keep it simple?* Skip A and leave the "Outreach sheet" row out of step B: the requests then go into a tab of the Members Sheet.
   A separate Sheet is better, because the outreach officer then can't see the member list.

### B. Tell the script (the Settings tab)

1. Open the Members Sheet ([Website: Members](https://docs.google.com/spreadsheets/d/1tptPgAoDXInfXuMzR3MvVvbBNhtRuEADzWkqDVTQEz0/edit)) and click the **Settings** tab.
2. On a new row, type **Outreach email** in column A and **the address that should receive requests** in column B. Type it yourself;
   it lives only in this Sheet. To change who gets the emails later, change this one cell.
3. On another new row, type **Outreach sheet** in column A and paste the link from step A in column B.
4. Make sure the **Member calendar** row is filled in (see "Member-only events" above). Accepted requests are put on that calendar.

### C. Add the script

1. In the Members Sheet click **Extensions → Apps Script**.
2. Open **members-signin.gs**, select all (Ctrl+A) and delete. Open
   [members-signin.gs on GitHub](https://github.com/bobbymccullough/bsas-site/blob/main/apps-script/members-signin.gs),
   click **Copy raw file**, and paste it in. Click **Save**.
3. Do the same for **sharing-sync.gs** ([on GitHub](https://github.com/bobbymccullough/bsas-site/blob/main/apps-script/sharing-sync.gs)).
4. Click **+** next to **Files → Script**, name it **outreach**, then paste in
   [outreach.gs on GitHub](https://github.com/bobbymccullough/bsas-site/blob/main/apps-script/outreach.gs) the same way. Click **Save**.
5. Pick **checkOutreachSetup** in the function menu and click **Run**. If Google asks for permission, click **Review permissions → Allow**
   (it needs to send email and use your Sheets and calendar). The log must say the outreach email is set, the number of requests, and `Member calendar: BSAS Member Events`.
6. Pick **installOutreachTrigger** and click **Run**. This checks for accepted requests every 15 minutes.
7. Click **Deploy → Manage deployments →** the pencil icon → Version **New version** → **Deploy**. The URL stays the same.

### D. Show the Sheet on the Site Admin page

1. Open [config.js on GitHub](https://github.com/bobbymccullough/bsas-site/blob/main/site/assets/js/config.js), click the pencil (edit), and find `outreachSheet: ""`.
2. Paste the Sheet's normal edit link between the quotes, then **Commit changes**. (This is only a link; nobody can open the Sheet with it unless it is shared with them.)

### E. Try it

1. Open [the form](https://bobbymccullough.github.io/bsas-site/outreach.html) and send a test request (use a date in the future).
2. Within a minute an email arrives at the outreach address, and a row appears in the Sheet's **Outreach requests** tab with Status **New**.
3. Set Status to **Accepted**. Within 15 minutes the **Calendar note** column says "On the members-only calendar", and
   [the Events page](https://bobbymccullough.github.io/bsas-site/events.html) shows the event (with a **MEMBER ONLY** tag) once you are signed in. Signed out, it is not there.
   (To skip the wait: in the Members Sheet click **BSAS website → Create outreach events now**.)
4. Set Status to **Declined** to see the event disappear again. Then delete the test row.

### Day to day

- **Who looks after it:** give them `outreach` in the Role column of the Members tab. They are shared the Outreach Sheet within the hour.
- **Status:** `New` (just arrived), `Accepted` (or `Scheduled`) makes the event, `Declined` removes it. Anything else is left alone.
- **No start time given:** if "Start time" is blank or isn't a time (like "after school"), an **all-day** event is made, marked "Time to be confirmed". Type a time like `7 pm` or `19:00` in **Start time** and it is fixed on the next check. **Hours** is how long it lasts (blank = 2).
- **Changes after accepting:** change the Date, Start time, Hours, Location or Group in the row and the calendar event follows. Changes made by hand in the calendar are kept until the row changes again.
- **Deleted the event by hand?** It isn't remade by itself. Clear the row's **Event ID** cell to make it again.
- **Spam:** robots are stopped by a hidden field and a minimum fill-in time; one email can send 3 requests an hour and the form 30 an hour. Delete any junk rows.
- Nothing is ever emailed to the group by the script: reply from your own email (the notification's Reply goes straight to them).

---

## Volunteer offers: "Tell us you'd like to help" (about 10 minutes)

The [Volunteer page](https://bobbymccullough.github.io/bsas-site/volunteer.html) has a button that opens
[the volunteer form](https://bobbymccullough.github.io/bsas-site/volunteer-form.html). Each offer becomes a row in a Google Sheet
and an email goes to the address you choose. Do these steps only after the change is merged (the links below point to the merged files).

### A. Tell the script (the Settings tab)

1. Open the Members Sheet ([Website: Members](https://docs.google.com/spreadsheets/d/1tptPgAoDXInfXuMzR3MvVvbBNhtRuEADzWkqDVTQEz0/edit)) and click the **Settings** tab.
2. On a new row, type **Volunteer email** in column A and **the address that should receive offers** in column B. Type it yourself;
   it lives only in this Sheet.
3. Optional: on another new row, type **Volunteer sheet** in column A and paste the link to a separate Google Sheet in column B.
   Leave this row out and the offers go into a **Volunteer offers** tab of the Members Sheet.

### B. Add the scripts

1. In the Members Sheet click **Extensions → Apps Script**.
2. Open **members-signin.gs**, select all (Ctrl+A) and delete. Open
   [members-signin.gs on GitHub](https://github.com/bobbymccullough/bsas-site/blob/main/apps-script/members-signin.gs),
   click **Copy raw file**, and paste it in. Click **Save**.
3. Click **+** next to **Files → Script**, name it **volunteer**, then paste in
   [volunteer.gs on GitHub](https://github.com/bobbymccullough/bsas-site/blob/main/apps-script/volunteer.gs) the same way. Click **Save**.
4. Pick **checkVolunteerSetup** in the function menu and click **Run**. If Google asks for permission, click **Review permissions → Allow**.
   The log must say the volunteer email is set.
5. Click **Deploy → Manage deployments →** the pencil icon → Version **New version** → **Deploy**. The URL stays the same.

### C. Try it

1. Open [the form](https://bobbymccullough.github.io/bsas-site/volunteer-form.html) and send a test offer.
2. Within a minute an email arrives at the volunteer address, and a row appears in the **Volunteer offers** tab with Status **New**. Delete the test row.

### Day to day

- **Status:** `New`, `Contacted`, `Placed`, `Not now`. It is only for keeping track; nothing else is automatic.
- **Who gets the emails:** the **Volunteer email** row on the Settings tab. Replying to the email answers the person directly.
- **Spam:** robots are stopped by a hidden field and a minimum fill-in time; one email can send 3 offers an hour and the form 30 an hour.

## Feedback from the Meet us page (about 10 minutes)

The [Contact page](https://bobbymccullough.github.io/bsas-site/contact.html) has a **Meet us** card that opens
[the Meet us page](https://bobbymccullough.github.io/bsas-site/meet-us.html): where and when to meet the club, and a feedback form
(Club, Member(s), Website, Star Party, Other Event, Something Else). Each message becomes a row in a Google Sheet and an email goes to
the address you choose. Do these steps only after the change is merged (the links below point to the merged files).

### A. Tell the script (the Settings tab)

1. Open the Members Sheet ([Website: Members](https://docs.google.com/spreadsheets/d/1tptPgAoDXInfXuMzR3MvVvbBNhtRuEADzWkqDVTQEz0/edit)) and click the **Settings** tab.
2. On a new row, type **Feedback email** in column A and **the address that should receive feedback** in column B. Type it yourself;
   it lives only in this Sheet. Several addresses can be separated by commas.
3. Optional, to send one category somewhere else: add rows named **Feedback email Club**, **Feedback email Members**,
   **Feedback email Website**, **Feedback email Star Party**, **Feedback email Other Event** or **Feedback email Something Else**
   with that category's address in column B. Any category without its own row uses **Feedback email**.
4. Optional: **Feedback sheet** with a link to a separate Google Sheet. Leave it out and messages go into a **Feedback** tab of the Members Sheet.

### B. Add the scripts

1. In the Members Sheet click **Extensions → Apps Script**.
2. Open **members-signin.gs**, select all (Ctrl+A) and delete. Open
   [members-signin.gs on GitHub](https://github.com/bobbymccullough/bsas-site/blob/main/apps-script/members-signin.gs),
   click **Copy raw file**, and paste it in. Click **Save**.
3. Click **+** next to **Files → Script**, name it **feedback**, then paste in
   [feedback.gs on GitHub](https://github.com/bobbymccullough/bsas-site/blob/main/apps-script/feedback.gs) the same way. Click **Save**.
4. Pick **checkFeedbackSetup** in the function menu and click **Run**. If Google asks for permission, click **Review permissions → Allow**.
   The log must say the feedback email is set.
5. Click **Deploy → Manage deployments →** the pencil icon → Version **New version** → **Deploy**. The URL stays the same.

### C. Try it

1. Open [the form](https://bobbymccullough.github.io/bsas-site/meet-us.html#feedback) and send a test message.
2. Within a minute an email arrives, and a row appears in the **Feedback** tab with Status **New**. Delete the test row.

### Day to day

- **Status:** `New`, `Replied`, `Done`, `No action`. Only for keeping track.
- **Replying:** reply to the email; it goes straight to the visitor.
- **Spam:** a hidden field and a minimum fill-in time stop robots; one email can send 3 messages an hour and the form 30 an hour.

## Member profiles and the member directory (about 10 minutes)

Signed-in members can make their own [profile](https://bobbymccullough.github.io/bsas-site/profile.html) (photo, short bio,
observer or astrophotographer, links like Instagram and AstroBin, and optional phone and address) and browse the
[member directory](https://bobbymccullough.github.io/bsas-site/directory.html). Do these steps only after the change is merged
(the links below point to the merged files).

### A. Add the scripts

1. Open the Members Sheet ([Website: Members](https://docs.google.com/spreadsheets/d/1tptPgAoDXInfXuMzR3MvVvbBNhtRuEADzWkqDVTQEz0/edit)) and click **Extensions → Apps Script**.
2. Open **members-signin.gs**, select all (Ctrl+A) and delete. Open
   [members-signin.gs on GitHub](https://github.com/bobbymccullough/bsas-site/blob/main/apps-script/members-signin.gs),
   click **Copy raw file**, and paste it in. Click **Save**.
3. Click **+** next to **Files → Script**, name it **profiles**, then paste in
   [profiles.gs on GitHub](https://github.com/bobbymccullough/bsas-site/blob/main/apps-script/profiles.gs) the same way. Click **Save**.
4. Pick **checkProfilesSetup** in the function menu and click **Run**. If Google asks for permission, click **Review permissions → Allow**.
   A **Member profiles** tab appears in the Sheet.
5. Click **Deploy → Manage deployments →** the pencil icon → Version **New version** → **Deploy**. The URL stays the same.

### B. Try it

1. Open [the members page](https://bobbymccullough.github.io/bsas-site/members.html), sign in, and open **My profile**. Name and email are filled in from the Members tab.
2. Save a profile, then open the **Member directory** and click your card. Sign in as a second member to check what they see.

### How privacy works

- **Keep my profile private** hides the whole profile from the directory. A profile is only listed after its owner saves it.
- Email, phone and address each have their own "show" box, off until ticked. Hidden details are never sent to other members' browsers.
- Members can only change their own profile. Name and email always come from the Members tab; remove someone from it and they leave the directory at once.
- The **Member profiles** tab holds phone numbers and addresses, so it is seen by anyone the Members Sheet is shared with (the `membership` job and admins).
- Photos are shrunk to 240 pixels in the member's browser and kept inside the Sheet row, never as a public link.

## Star party etiquette page (about 10 minutes)

Members-only page "Etiquette and Guidelines for BSAS Star Parties" ([etiquette.html](https://bobbymccullough.github.io/bsas-site/etiquette.html)), found in the Members area under **Observe and Image**. Its words live in a Google Sheet ("Website: Star party etiquette"), not in the website, so people with the `etiquette` job (or admins) can edit them. Do these steps only after the change is merged.

1. In the Members Sheet click **Extensions → Apps Script**.
2. Open **members-signin.gs**, select all, delete, and paste in [members-signin.gs on GitHub](https://github.com/bobbymccullough/bsas-site/blob/main/apps-script/members-signin.gs) (**Copy raw file**). Do the same for **sharing-sync.gs** with [sharing-sync.gs on GitHub](https://github.com/bobbymccullough/bsas-site/blob/main/apps-script/sharing-sync.gs). Save.
3. Click **+** next to **Files → Script**, name it **etiquette**, paste in [etiquette.gs on GitHub](https://github.com/bobbymccullough/bsas-site/blob/main/apps-script/etiquette.gs). Save.
4. Pick **setupEtiquette** and click **Run** (allow permissions if asked). It creates the Sheet with today's guidelines in the BSAS Website folder and writes its link in the Settings tab (row "Etiquette sheet").
5. Click **Deploy → Manage deployments →** pencil → Version **New version** → **Deploy**.
6. Sign in at [the Members area](https://bobbymccullough.github.io/bsas-site/members.html) and open **Star party etiquette**.
7. To let an officer edit it, type `etiquette` in their **Role** cell in the [Members Sheet](https://docs.google.com/spreadsheets/d/1tptPgAoDXInfXuMzR3MvVvbBNhtRuEADzWkqDVTQEz0/edit); the hourly sharing sync gives them access.

Editing: one row per line. Columns **Section** (Public Parties, Member Parties; "Intro" is the opening text), **Location** (a park name groups its rows), **Indent** (0, 1, 2, or `p` for a paragraph), **Text** (`**bold**` and `[words](https://link)` work). The Sheet's "How to edit" tab says the same.

## Officer jobs: who can update what (about 20 minutes)

Each officer job gets its own Google file, so each person can only open the files for their job.
The website shows each officer only the cards for their jobs on the Site Admin page.

| Job (word for the Role column) | What it covers | Google file to share |
|---|---|---|
| `calendar` | Events and cancellations | The events calendar |
| `membership` | Who can sign in, and everyone's jobs | Website: Members (Sheet) |
| `loaners` | The loaner equipment list | Website: Loaner equipment (Sheet) |
| `permit` | The Natchez Trace permit | Natchez Trace permit (folder) |
| `leadership` | Officers and directors on the About page | Website: Leadership (Sheet) |
| `links` | The public Astronomy links page | Website: Links (Sheet) |
| `faq` | The FAQ page | Website: FAQ (Sheet) |
| `etiquette` | The members-only star party guidelines page | Website: Star party etiquette (Sheet) |
| `photos` | Photo of the month (coming later) | Photo folder |
| `admin` | Everything above | The whole BSAS Website folder |

### A. Give people their jobs

1. Open the Members Sheet:
   [https://docs.google.com/spreadsheets/d/1tptPgAoDXInfXuMzR3MvVvbBNhtRuEADzWkqDVTQEz0/edit](https://docs.google.com/spreadsheets/d/1tptPgAoDXInfXuMzR3MvVvbBNhtRuEADzWkqDVTQEz0/edit)
2. In the **Role** column, type each officer's jobs separated by commas, for example `calendar, loaners`.
   Leave it blank for ordinary members. `admin` still means every job, so your current test rows keep working.

### B. Give the loaner list its own Sheet

1. In the Members Sheet, right-click the **Loaner equipment** tab at the bottom → **Copy to → New spreadsheet**,
   then click **Open spreadsheet**.
2. In the new Sheet, click its name at the top left and rename it **Website: Loaner equipment**.
   Rename its tab from "Copy of Loaner equipment" to **Loaner equipment** (double-click the tab).
3. Click the folder icon next to its name → choose the **BSAS Website** folder → **Move**.
4. Copy its link from the browser's address bar.
5. Back in the Members Sheet, **Settings** tab: add a row with **Loaner sheet** in column A and the link in column B.
   (Loan contact and Loan note can stay where they are.)

### C. Give the permit its own folder

1. Open the BSAS Website folder:
   [https://drive.google.com/drive/folders/1-2LJgSI7KPD9U_jG96au8BfG5zImFMO5](https://drive.google.com/drive/folders/1-2LJgSI7KPD9U_jG96au8BfG5zImFMO5)
2. Click **+ New → New folder**, name it **Natchez Trace permit**, and drag the permit file into it.
3. Right-click the new folder → **Share → Copy link**.
4. In the Members Sheet, **Settings** tab: add a row with **Permit folder** in column A and the link in column B.
   You can delete the old **Permit file** row. From now on, members always get the newest file in that folder.

### D. Update the script

1. In the Members Sheet, click **Extensions → Apps Script**.
2. Open the new code: [https://github.com/bobbymccullough/bsas-site/blob/main/apps-script/members-signin.gs](https://github.com/bobbymccullough/bsas-site/blob/main/apps-script/members-signin.gs)
   and click **Copy raw file** (two overlapping squares, top right of the code).
3. In Apps Script, select everything (Ctrl+A), delete it, paste (Ctrl+V), and click **Save**.
4. Pick **checkSetup** in the function menu and click **Run**. Google asks for permission again, because the script now
   reads the separate loaner Sheet and permit folder: allow it as before. The log should show the officer jobs,
   "Loaner list (Sheet Website: Loaner equipment)" and the permit's name.
5. Click **Deploy → Manage deployments**, click the pencil icon, set **Version** to **New version**, and click **Deploy**.
   The web address stays the same, so the website doesn't change.

### E. Share each file with the right people

The easy way: set up **Automatic sharing** (next section) and the Role column does this for you.
To do it by hand instead: for each file, open it and click **Share** (top right), add the person's email, choose **Editor**, and click **Send**.

- **Members Sheet** → the membership officer. Anyone who can edit this Sheet can also open its script, so only share it
  with people you trust with the member list.
- **Website: Loaner equipment** → the loan coordinator.
- **Natchez Trace permit** folder → whoever renews the permit.
- **Website: Leadership** → whoever updates the officers list.
- **Website: Links** → whoever looks after the Links page.
- **Website: FAQ** → whoever looks after the FAQ.
- **Events calendar** → in Google Calendar, open the calendar's **Settings and sharing → Share with specific people →
  Add people**, and choose **Make changes to events**.
- **BSAS Website** folder → only people with the `admin` job, since sharing the folder opens every file in it.
  If you shared it with test emails earlier, open the folder's **Share** menu and remove anyone who shouldn't see everything.

### F. Send Claude two links

The **Website: Loaner equipment** Sheet's link and the **Natchez Trace permit** folder's link. They become the buttons
on the Site Admin page.

## Automatic sharing: the Role column shares the files (about 10 minutes)

Once this is set up, typing a job in someone's Role cell shares that job's Google file with them (as Editor)
within the hour, and clearing it takes the sharing away again. `admin` gets every file plus the whole
BSAS Website folder. The table in "Officer jobs" above shows which file goes with which job.

Good to know:
- Each person needs a Google account for the email in their row. It doesn't have to be Gmail: anyone can make a free
  Google account with the email they already have at [accounts.google.com/signup](https://accounts.google.com/signup)
  (choose **Use your existing email**). Ordinary members don't need one; this is only for people with jobs.
  If Google refuses an email, the **Sharing log** tab says so once.
- It only takes away sharing it added itself. Anyone you shared a file with by hand keeps their access,
  and you (the owner) are never touched.
- If one run would take sharing away more than 5 times at once (for example, rows deleted by mistake),
  it takes nothing away and says so in the **Sharing log** tab. If that's really what you want, run
  **confirmBigRemoval** once (step C1, picking that name instead).

### A. Add the script

1. Open the Members Sheet:
   [https://docs.google.com/spreadsheets/d/1tptPgAoDXInfXuMzR3MvVvbBNhtRuEADzWkqDVTQEz0/edit](https://docs.google.com/spreadsheets/d/1tptPgAoDXInfXuMzR3MvVvbBNhtRuEADzWkqDVTQEz0/edit)
   and click **Extensions → Apps Script**.
2. On the left, next to **Files**, click the **+** and choose **Script**. Type the name **sharing-sync** and press Enter.
3. Open the new code: [https://github.com/bobbymccullough/bsas-site/blob/main/apps-script/sharing-sync.gs](https://github.com/bobbymccullough/bsas-site/blob/main/apps-script/sharing-sync.gs)
   and click **Copy raw file** (two overlapping squares, top right of the code).
4. Back in Apps Script, in the new **sharing-sync.gs** file, select everything (Ctrl+A), delete it, paste (Ctrl+V),
   and click **Save** (the disk icon). Leave the other file (the sign-in code) as it is.

### B. Turn on the Calendar service

This lets the script share the events calendar.

1. On the left, next to **Services**, click the **+**.
2. Pick **Google Calendar API**, leave the Identifier as **Calendar**, and click **Add**.

### C. Run it once

1. In the function menu at the top (next to **Debug**), pick **updateSharing** and click **Run**.
2. Google asks for permission again (this time to manage calendars and run on a schedule): click
   **Review permissions**, choose your account, then **Advanced → Go to BSAS members sign-in (unsafe) → Allow**.
3. Go back to the Members Sheet. A new tab, **Sharing log**, lists everything that was shared, newest at the top.
   People get Google's usual "shared with you" email.

### D. Make it run every hour

1. In Apps Script, pick **installSharingTrigger** and click **Run**.
2. Reload the Members Sheet. A **BSAS website** menu appears at the top, with **Update sharing now**
   for when you don't want to wait for the hour.

The sign-in web app doesn't need a new deployment for this.

### Day to day

- **Give someone a job:** type it in their Role cell. They're shared within the hour (or use **BSAS website → Update sharing now**).
- **Take a job away, or delete their row:** the sharing the script added is removed the same way.
- **People you shared by hand before** keep that access. To let the script look after them, remove them from
  the file's **Share** menu once, then click **Update sharing now**: it shares again only what their Role says.

## Nightly backups of the Sheets and calendars (about 5 minutes)

Once this is set up, every night around 3 am a copy of every Google Sheet the site uses (Members,
Loaner equipment, Leadership, Links, FAQ, every tab) and of both calendars is saved in a new dated
folder in **BSAS Website backups** in your own My Drive. Backups older than 30 days go to Drive's Trash
on their own (the newest 10 are always kept). If something can't be saved you get an email, and old
backups are left alone.

Good to know:
- The backups folder is **not** inside the BSAS Website folder, so it isn't shared with the admins and
  nobody else can delete it. It holds member emails, so don't share it.
- For a quick undo of a recent mistake in one Sheet, Google's own history is faster: in the Sheet, click
  **File → Version history → See version history**, pick a time from before the mistake, and click
  **Restore this version**. The nightly backups are for when that isn't enough (a Sheet deleted, or the
  mistake noticed weeks later).

### A. Add the script

1. Open the Members Sheet:
   [https://docs.google.com/spreadsheets/d/1tptPgAoDXInfXuMzR3MvVvbBNhtRuEADzWkqDVTQEz0/edit](https://docs.google.com/spreadsheets/d/1tptPgAoDXInfXuMzR3MvVvbBNhtRuEADzWkqDVTQEz0/edit)
   and click **Extensions → Apps Script**.
2. On the left, next to **Files**, click the **+** and choose **Script**. Type the name **backup** and press Enter.
3. Open the new code: [https://github.com/bobbymccullough/bsas-site/blob/main/apps-script/backup.gs](https://github.com/bobbymccullough/bsas-site/blob/main/apps-script/backup.gs)
   and click **Copy raw file** (two overlapping squares, top right of the code).
4. Back in Apps Script, in the new **backup.gs** file, select everything (Ctrl+A), delete it, paste (Ctrl+V),
   and click **Save** (the disk icon). Leave the other two files as they are.

### B. Take the first backup now

1. In the function menu at the top (next to **Debug**), pick **backupNow** and click **Run**.
2. If Google asks for permission again (to save files in your Drive): click **Review permissions**, choose
   your account, then **Advanced → Go to BSAS members sign-in (unsafe) → Allow**.
3. It takes about half a minute. Then open [https://drive.google.com/drive/my-drive](https://drive.google.com/drive/my-drive):
   there's a new **BSAS Website backups** folder with today's date folder inside, holding five Excel files,
   two calendar files and **About this backup.txt** (which lists what was saved).

### C. Make it run every night

1. In Apps Script, pick **installBackupTrigger** and click **Run**. That's it.

The sign-in web app doesn't need a new deployment for this. You can run **backupNow** by hand any time,
for example just before a big change.

### Getting something back from a backup

Don't replace the live Sheet with the backup: the website is wired to the live Sheet, so copy the data back instead.

1. Open [https://drive.google.com/drive/my-drive](https://drive.google.com/drive/my-drive) → **BSAS Website backups** →
   the date you want, and double-click the Sheet's Excel file. At the top, click **Open with Google Sheets**.
2. Select the rows (or the whole tab) you need, copy (Ctrl+C), and paste them into the same place in the live Sheet.
3. **A calendar:** in [Google Calendar settings → Import](https://calendar.google.com/calendar/r/settings/export),
   choose the calendar's **.ics** file from the backup (download it from Drive first), pick the calendar to add it to,
   and click **Import**. Only import into an empty or damaged calendar, or you'll get doubles. Imported NSN events are
   matched up again by the nightly NSN copy.

## Photo gallery and Photo of the month (about 15 minutes)

members share their photos on the website; the Photo Admin (anyone with `photos` in their Role,
or `admin`) picks the Photo of the month, which then fills the homepage banner. Everything runs in the
Members Sheet's script, so there's no new web app and the website address of the script stays the same.

How it works, in short:
- **Share a photo** ([share-photo.html](https://bobbymccullough.github.io/bsas-site/share-photo.html)) is for signed-in
  members. They pick a file up to 50 MB, and give a title, who to credit, a description, equipment, and a link to the
  full-size version (AstroBin and so on). The website shrinks the photo **in their own browser** before sending it:
  a large copy 3200 pixels across (sharp on the homepage banner, even on big screens) and a small one for the grid.
  So a 50 MB file is saved as about 2-4 MB. Hidden camera details such as GPS location are dropped.
- **Gallery** ([gallery.html](https://bobbymccullough.github.io/bsas-site/gallery.html)) is public. Clicking a photo
  shows it big, with its details and a **Full size** button to the photographer's link.
- **Photo Admin tools:** signed in, the Gallery page shows buttons on every photo: **Make Photo of the month**,
  **Keep**, **Hide**, **Mirror on homepage** and **Remove**, plus a bar showing how full the space is. To share a photo
  for someone else, use Share a photo and put their name in **Who to credit**. Words can also be fixed in the Photos Sheet.
- **Space:** the gallery may use 3 GB to start (about 1,000 photos). When it's over, the oldest photos are removed
  automatically, **never** ones marked **Keep** and never a past Photo of the month (choosing one ticks Keep for good).
  Removed photos go to the Google Drive trash for 30 days, their details move to the **Removed** tab, and the photo
  officers get an email listing them. Change the limit in the Members Sheet's **Settings** tab, **Photo space (GB)**.
  Your whole Google account has 15 GB free, shared with Gmail and Google Photos.
- **New photos** in the Settings tab is **show** (members' photos appear straight away; the Photo Admin can hide one).
  Change it to **wait** if you'd rather the Photo Admin shows each one first.

### A. Update the script (3 files)

1. Open the Members Sheet:
   [https://docs.google.com/spreadsheets/d/1tptPgAoDXInfXuMzR3MvVvbBNhtRuEADzWkqDVTQEz0/edit](https://docs.google.com/spreadsheets/d/1tptPgAoDXInfXuMzR3MvVvbBNhtRuEADzWkqDVTQEz0/edit)
   and click **Extensions → Apps Script**.
2. **The sign-in code.** Open [https://github.com/bobbymccullough/bsas-site/blob/main/apps-script/members-signin.gs](https://github.com/bobbymccullough/bsas-site/blob/main/apps-script/members-signin.gs)
   and click **Copy raw file** (two overlapping squares, top right of the code). In Apps Script, click the first file
   on the left (the sign-in code, usually **Code.gs**), select everything (Ctrl+A), delete it, paste (Ctrl+V), and click **Save** (the disk icon).
3. **The sharing code.** Open [https://github.com/bobbymccullough/bsas-site/blob/main/apps-script/sharing-sync.gs](https://github.com/bobbymccullough/bsas-site/blob/main/apps-script/sharing-sync.gs),
   click **Copy raw file**, then in Apps Script click **sharing-sync.gs**, select everything, delete, paste and **Save**.
   (This lets the hourly sharing give Photo Admins the Photos Sheet and folder.)
4. **The new gallery code.** On the left, next to **Files**, click the **+** and choose **Script**. Type the name
   **photos** and press Enter. Open [https://github.com/bobbymccullough/bsas-site/blob/main/apps-script/photos.gs](https://github.com/bobbymccullough/bsas-site/blob/main/apps-script/photos.gs),
   click **Copy raw file**, and in the new **photos.gs** select everything, delete, paste and **Save**.
   Leave the backup file (if you have it) as it is.

### B. Make the gallery's folder and Sheet

1. In the function menu at the top (next to **Debug**), pick **setupPhotos** and click **Run**.
2. If Google asks for permission, click **Review permissions**, choose your account, then
   **Advanced → Go to BSAS members sign-in (unsafe) → Allow**.
3. The log at the bottom shows two links: a **Photo gallery** folder and a **Website: Photos** Sheet, both made inside
   your BSAS Website folder. They're also written into the Members Sheet's **Settings** tab
   (**Photo folder**, **Photo sheet**), with **Photo space (GB)** = 3 and **New photos** = show.
   You don't need to send Claude anything.

### C. Put the new version online

1. Click the blue **Deploy** button → **Manage deployments**.
2. Click the pencil icon, set **Version** to **New version**, and click **Deploy**.
   The web address stays the same, so the website doesn't change.

### D. Try it

1. Open [https://bobbymccullough.github.io/bsas-site/share-photo.html](https://bobbymccullough.github.io/bsas-site/share-photo.html)
   (sign in first if it asks), pick a photo, fill in the form, tick the box, and click **Share the photo**.
2. Click **See it in the gallery**. As the Photo Admin (your Role is admin) you see the tools on each photo.
   Click **Make Photo of the month** on it.
3. Open the homepage: [https://bobbymccullough.github.io/bsas-site/?layout=showcase](https://bobbymccullough.github.io/bsas-site/?layout=showcase).
   Within a few minutes the banner and the Photo of the month section show it. (Your own browser may hold on to the
   old one for up to 10 minutes.)
4. Optional: in the Members Sheet, pick **BSAS website → Update sharing now**, so Photo Admins get the Photos Sheet
   and folder straight away instead of within the hour.

### Day to day (Photo Admin)

- **Each month:** sign in, open the [Gallery](https://bobbymccullough.github.io/bsas-site/gallery.html), click
  **Make Photo of the month** on the chosen photo. If it's under 2400 pixels across, the site warns it may look soft
  on the banner. **Mirror on homepage** flips it behind the headline only (handy when the subject is on the left).
- **Sharing a photo for someone:** [Share a photo](https://bobbymccullough.github.io/bsas-site/share-photo.html), with
  their name in **Who to credit**.
- **Keep** protects a photo from the automatic clean-up. **Hide** takes it off the public gallery without deleting it.
  **Remove** deletes it (Drive trash for 30 days, details kept on the **Removed** tab).
- **Fix a typo:** the **Photos Sheet** button on the Gallery page opens the Sheet. Change the words in the row; leave the
  **ID**, **Large file** and **Small file** columns alone.
- **Getting full:** the bar on the Gallery page turns yellow at 80%. You'll get an email whenever photos are removed,
  or if everything is marked Keep and nothing could be removed.

## Links page Sheet (about 10 minutes)

The Links page (links.html) lists other clubs, observing places, forums, space images and planning tools.
It shows a built-in starter list until the club's own Sheet is connected; after that, editing the Sheet
changes the page within a few minutes.

1. Download the starter file `Website - Links (starter).xlsx` (Claude attached it in the project; the same
   list is in `tools/links-starter.csv`).
2. Open the BSAS Website folder:
   [https://drive.google.com/drive/folders/1-2LJgSI7KPD9U_jG96au8BfG5zImFMO5](https://drive.google.com/drive/folders/1-2LJgSI7KPD9U_jG96au8BfG5zImFMO5)
   and click **+ New → File upload**, then pick the starter file.
3. Double-click the uploaded file to open it, then click **File → Save as Google Sheets**. A new tab opens with
   the Google Sheet. Click its name at the top left and rename it **Website: Links**.
   (You can then delete the uploaded .xlsx from the folder: right-click it → **Move to trash**.)
4. In the Google Sheet: **File → Share → Publish to web**. Under "Link", change **Entire document** to
   **Links**, and **Web page** to **Comma-separated values (.csv)**. Click **Publish**, then **OK**, and copy
   the link it shows.
5. Copy the Sheet's normal link from the browser's address bar too.
6. Send Claude both links. The published (.csv) one goes in `config.js` as `links.sheetCsvUrl`; the normal one
   becomes the "Links Sheet" button on the Site Admin page.

**Day to day:** one row per link, with columns **Category**, **Name**, **Link**, **Description**. Rows show
in Sheet order; a new Category word makes a new section. A row with an empty Link is hidden, which is handy for
drafts and the two example member rows. To give someone this job, type `links` in their Role column of the
Members Sheet and share the Links Sheet with them as Editor (officers other than `admin` also need the
script update in "Officer jobs" step D, so the script knows the new job).

## FAQ page Sheet (about 10 minutes)

The FAQ page (faq.html) reads its questions from the club's "Website: FAQ" Sheet, the same way the Links page does.
Until the Sheet is connected, it shows the built-in questions.

1. Download the starter file `Website - FAQ (starter).xlsx` (Claude attached it in the project; the same
   rows are in `tools/faq-starter.csv`).
2. Open the BSAS Website folder:
   [https://drive.google.com/drive/folders/1-2LJgSI7KPD9U_jG96au8BfG5zImFMO5](https://drive.google.com/drive/folders/1-2LJgSI7KPD9U_jG96au8BfG5zImFMO5)
   and click **+ New → File upload**, then pick the starter file.
3. Double-click the uploaded file, then click **File → Save as Google Sheets**. Rename the new Sheet **Website: FAQ**.
4. In the Google Sheet: **File → Share → Publish to web**. Change **Entire document** to **FAQ** and **Web page** to
   **Comma-separated values (.csv)**. Click **Publish**, then **OK**, and copy the link.
5. Send Claude that link and the Sheet's normal link from the address bar.

**Day to day:** one row per question, with columns **Group**, **Question**, **Short answer**, **Full answer**.
Rows show in Sheet order; a new Group word makes a new heading. Type plain text (no HTML). In an answer:

- `[events page](events.html)` makes a link to one of the site's pages; `[Dyer](https://dyer.vanderbilt.edu/)` links
  anywhere, and a bare `https://...` address becomes a link by itself.
- `{ON}`, `{WEATHER CHECK}` and `{CANCELLED}` show the coloured status words.
- To start a new paragraph inside a cell, press **Ctrl+Enter** twice (Cmd+Enter on a Mac).

A row with no Short answer and no Full answer is hidden, which is handy for drafts. To give someone this job, type `faq`
in their Role column and share the Sheet with them as Editor (non-`admin` officers also need "Officer jobs" step D).

## Sky events calendar: comets and asteroids (about 10 minutes)

The Sky this month page works out moon phases, planets, meteor showers, eclipses, transits,
occultations and Jupiter's moons by itself. Which comets and asteroids are in view comes from two
free services, asked every night by a script that sits next to the NSN copy:
[COBS](https://cobs.si/) (the Comet Observation Database) for comets and
[NASA JPL](https://ssd-api.jpl.nasa.gov/doc/sbwobs.html) for asteroids. The script writes what they
say into a second Google Calendar, which the website reads.

### A. Make the Sky Events calendar (done Dec 5)

1. Open [Google Calendar](https://calendar.google.com/). On the left, next to **Other calendars**, click **+**
   then **Create new calendar**. Name it **BSAS Sky Events** and click **Create calendar**.
2. Click the calendar's name under **Settings for my calendars** on the left. Under
   **Access permissions for events**, tick **Make available to public** and choose **See all event details**.
3. Its Calendar ID (under **Integrate calendar**) is already in the script and the website.

### B. Add the script

1. Open [script.google.com](https://script.google.com/) and click your **BSAS NSN sync** project.
2. If there is already a `sky-sync` file on the left, click it. If not: next to **Files**, click **+**,
   choose **Script**, and name it `sky-sync`.
3. Delete everything in that file and paste in all of
   [apps-script/sky-sync.gs](https://github.com/bobbymccullough/bsas-site/blob/main/apps-script/sky-sync.gs)
   (on that page, click the **Copy raw file** button at the top right of the code). Click **Save** (the disk icon).

### C. Try it, then switch it on

1. In the function menu at the top, pick **testSkyDownload** and click **Run**. If Google asks for
   permission, allow it. The log lists tonight's comets and asteroids. If it says "Could not reach",
   send the log to Claude.
2. Pick **syncSkyEvents** and click **Run**. Five all-day events called "Comets and asteroids in view"
   appear in the BSAS Sky Events calendar (tonight and the same night for the next four weeks).
3. Pick **installSkyNightlyTrigger** and click **Run**. From now on it runs every night around 3 am.

That's all: the website already knows the calendar. Safety: if one service is down, the script keeps the
old list rather than half a list; if both are down it changes nothing. It never touches events you add to
the Sky Events calendar by hand, and those show on the Sky this month page as club notes.

### Great Red Spot

Jupiter's Great Red Spot slowly drifts, so the page needs its position now and then. A couple of times a year, open
Sky &amp; Telescope's [Transit Times of Jupiter's Great Red Spot](https://skyandtelescope.org/observing/interactive-sky-watching-tools/transit-times-of-jupiters-great-red-spot/)
page, and put the longitude and date it gives into `skyEvents.greatRedSpot` in `site/assets/js/config.js`
(or send them to Claude).

## Events from other groups: Dyer, Astronomy on Tap and state parks (about 10 minutes)

A second script next to the NSN copy adds events run by other groups to the club calendar, so the site is a
one-stop shop. They show with the orange NON-BSAS tag as plain "events" (no weather status). Sources:
[Vanderbilt Dyer Observatory](https://dyer.vanderbilt.edu/event-calendar-ticketing/) (anything mentioning
Barnard-Seyfert is skipped, because those are ours) and the Nashville chapter of
[Astronomy on Tap](https://astronomyontap.org/locations/nashville-tn/) (Nashville only). Each event's description
links back to its source. It's polite to send both groups a short note that the club lists their events.

It also copies astronomy programs (words like astronomy, stargazing, star party, night sky, telescope, planetarium,
meteor, eclipse) from the [Kentucky State Parks events](https://parks.ky.gov/events) page (the Tennessee State Parks reader is built but switched off:
their site answers Google's servers with "403 Forbidden"; see `OTHER_SOURCES` in the script to turn it on if they allow it), but only parks within about 200 miles of Nashville
(`MAX_MILES` near the top of the file). The park's address puts the event on the site's map and sky box. If the same
day already has an event at that park on the calendar, the copy is skipped. Other states can be added later with one
reader function plus one line in `OTHER_SOURCES`. **If you already set this script up, just paste the new file over the
old one (steps 1-3), run testOtherEvents, and you're done; the existing nightly trigger keeps working.**

1. Open [script.google.com](https://script.google.com/) and click your **BSAS NSN sync** project.
2. Next to **Files** click **+**, choose **Script**, and name it `other-events-sync`.
3. Open [apps-script/other-events-sync.gs](https://github.com/bobbymccullough/bsas-site/blob/main/apps-script/other-events-sync.gs),
   click **Copy raw file** (top right of the code), paste it over everything in the new file, and click **Save**.
4. In the function menu pick **testOtherEvents** and click **Run**. Allow permission if asked. The log should list
   the Dyer events, the Astronomy on Tap Nashville events and any state park astronomy events (the state park lists are often empty; that's fine). If it shows an error, send the log to Claude.
5. Near the top of the file change `DRY_RUN: false` to `DRY_RUN: true`, **Save**, pick **syncOtherEvents** and **Run**.
   The log lists what it *would* add. Nothing changes.
6. Set `DRY_RUN` back to `false`, **Save**, and **Run** syncOtherEvents again. The events appear in the calendar.
7. Pick **installOtherEventsTrigger** and **Run**. It now runs every night around 4 am.

**Editing copied events:** officers can edit any copied event in Google Calendar (add a status, fix the title or time,
add notes, mark it as a club-attended event). The script notices the edit and then leaves that event completely alone:
no updates, no removal if the source drops it, and no duplicate if the source changes its link. To protect an event with
no other change, add a harmless word to its description. (If the source moves an edited event to a new date, it appears
as a new event; delete the old one by hand.) Events you haven't touched keep following the source. The log says how
many were left alone.

Safety: if a source can't be read or looks different, nothing from it is changed and Google emails you the error;
if more than 4 events would disappear from one source in one night, it stops. It never touches events added by
hand or copied from NSN.

## Moving to the club account (before launch)

Google doesn't let a personal calendar change owner, so the club account makes its own copy.
About 20 minutes, signed in to the club's Google account:

1. **Bobby:** in Google Calendar, **Settings → Import & export → Export**. That downloads a zip with
   one .ics file per calendar; keep the "BSAS Events (test)" one.
2. **Club account:** create a calendar named "BSAS Events" and set it up as in Part 2a.
3. **Club account:** **Settings → Import & export → Import** the .ics file into "BSAS Events".
   NSN events are recognised by their "NSN event #" line, so the nightly job won't duplicate them.
4. **Club account:** set up the nightly job as in Part 2b, with the new Calendar ID. Add the sky events copy too ("Sky events calendar" above): export and import the
   BSAS Sky Events calendar, or simply make a new one and let the first run fill it.
5. **Club account:** make an API key as in Part 3 (or keep Bobby's; it only reads public calendars).
6. Put the new Calendar ID (and key, if new) in `site/assets/js/config.js`.
7. **Bobby:** in his script.google.com project, open **Triggers** (the clock) and delete the nightly
   trigger, so two jobs aren't running. His test calendar can then be deleted.
8. **Bobby:** the "BSAS Website" Drive folder (Leadership Sheet and other files the site reads) is in
   his Drive for now. Open the folder's **Share** menu, add the club account as **Editor**, then next to
   it choose **Transfer ownership** and accept from the club account. Check the links on the
   "Site Admin" page (admin.html) and the Sheet's "Publish to web" link still work; if any changed,
   put the new ones in `site/assets/js/config.js` (`admin` and `leadership`).
9. **Members sign-in:** the script belongs to the Members Sheet, so it moves with the folder. Signed in as the
   club account, open the Sheet → **Extensions → Apps Script**, then do steps C5 and D1-D4 of "Members sign-in"
   (codes will then come from the club's address). Put the new Web app URL in `config.js`, and in Bobby's old
   deployment click **Deploy → Manage deployments → Archive**.
10. **Automatic sharing:** still signed in as the club account, in that Apps Script project run **installSharingTrigger**
    once, and in Bobby's account delete his hourly **updateSharing** trigger (Triggers, the clock icon). If any file's
    link changed in the move, put the new ID at the top of `apps-script/sharing-sync.gs` (or send it to Claude).
11. **Nightly backups:** same again: as the club account run **installBackupTrigger** once (a new **BSAS Website backups**
    folder appears in the club's My Drive), and in Bobby's account delete his nightly **backupNow** trigger. Bobby can
    keep or delete his old backups folder.
12. **Photo gallery:** the Photo gallery folder and Website: Photos Sheet move with the BSAS Website folder. If the club
    account's copy of the script can't open them, check the **Photo folder** and **Photo sheet** links in the Settings tab.
    The photos stay viewable by link after the transfer.
