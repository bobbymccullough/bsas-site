# The content of the Site Admin guide (site/admin-guide.html), one place to edit.
#
# RULE: any change to a feature, Sheet, setting, script or timer MUST update the matching
# section here in the same pull request (see README.md "Keeping the admin guide current").
#
# NO PRIVATE DATA in this file: the repository is public. No personal emails, phone numbers,
# passwords or secrets. Link to the club's files with F("configKey", "words"): the link comes from
# site/assets/js/config.js (admin: {...}) in the visitor's browser. Use names such as "the Loan contact
# row", never the actual address.
#
# Each section is (id, title, html). Add, remove or reorder sections in SECTIONS at the bottom.
# Plain HTML: <ol> for numbered steps, <ul> for lists, <table class="gtable"> for tables.

def F(key, words):
    """A link to one of the club's Google files, filled in from config.js (admin: {key: ...})."""
    return f'<a data-admin="{key}" href="#">{words}</a>'

def X(url, words):
    return f'<a href="{url}" target="_blank" rel="noopener">{words}</a>'

GCAL = X("https://calendar.google.com/", "Google Calendar")
SCRIPTS = X("https://script.google.com/home", "script.google.com")
ACTIONS = X("https://github.com/bobbymccullough/bsas-site/actions", "GitHub Actions")
MEMBERS = F("membersSheet", "Members Sheet")
LOANERS = F("loanerSheet", "Loaner equipment Sheet")
PERMIT = F("permitFolder", "Natchez Trace permit folder")
LEAD = F("leadershipSheet", "Leadership Sheet")
LINKS = F("linksSheet", "Links Sheet")
FAQ = F("faqSheet", "FAQ Sheet")
OUTREACH = F("outreachSheet", "Outreach requests Sheet")
DRIVE = F("driveFolder", "BSAS Website folder in Google Drive")

SECTIONS = []
def section(id, title, html):
    SECTIONS.append((id, title, html))

# ---------------------------------------------------------------------------
section("start", "Start here", f'''
<p>The website holds <b>nothing that changes</b>. Almost everything is read from a Google file the club already
controls, so for nearly every job you <b>edit a Sheet, a Drive folder or the calendar and the website follows within a few minutes</b>.
This guide says which file to open, what each tab and column means, and what to do when something doesn't look right.</p>
<table class="gtable"><thead><tr><th>What visitors see</th><th>Where it comes from</th><th>Section</th></tr></thead><tbody>
<tr><td>Events, star parties, status badges</td><td>The public events calendar (plus copies from NSN and other groups)</td><td><a href="#calendar">Calendar</a></td></tr>
<tr><td>Member-only events</td><td>The private <b>BSAS Member Events</b> calendar</td><td><a href="#calendar">Calendar</a></td></tr>
<tr><td>Sign-in, jobs, settings</td><td>{MEMBERS}</td><td><a href="#members">Members Sheet</a></td></tr>
<tr><td>Loaner list and reservations</td><td>{LOANERS}</td><td><a href="#loaners">Loaners</a></td></tr>
<tr><td>Natchez Trace permit</td><td>{PERMIT}</td><td><a href="#permit">Permit</a></td></tr>
<tr><td>Gallery and Photo of the month</td><td>Photo gallery folder and <b>Website: Photos</b> Sheet</td><td><a href="#photos">Photos</a></td></tr>
<tr><td>Officers and the leadership message</td><td>{LEAD}</td><td><a href="#leadership">Leadership</a></td></tr>
<tr><td>Links page / FAQ page</td><td>{LINKS} / {FAQ}</td><td><a href="#links-faq">Links and FAQ</a></td></tr>
<tr><td>Event requests, volunteer offers, feedback</td><td>Their own Sheets (or tabs)</td><td><a href="#forms">Forms</a></td></tr>
<tr><td>Star party etiquette page</td><td><b>Website: Star party etiquette</b> Sheet</td><td><a href="#etiquette">Etiquette</a></td></tr>
</tbody></table>
<p>Everything lives in the {DRIVE} (open it from the <a href="admin.html">Site Admin page</a>). Anyone who can edit a file can break it, so
give people only the jobs they need: the Role column does this for you (see <a href="#roles">Jobs and the Role column</a>).</p>
<div class="stub"><b>Golden rules.</b> 1) Edit the <i>live</i> Sheet, never a backup copy. 2) Don't rename tabs or column headings: the site finds things by name.
3) Never put a members-only event in the public calendar. 4) Never type a password, personal email or phone number into a page of the website itself;
those belong only in Google files. 5) If a change doesn't show after 15 minutes, go to <a href="#trouble">When something goes wrong</a>.</div>
''')

# ---------------------------------------------------------------------------
section("members", "The Members Sheet (sign-in, jobs, settings)", f'''
<p>Open the {MEMBERS}. It is the heart of the site. Its tabs:</p>
<table class="gtable"><thead><tr><th>Tab</th><th>What it is</th><th>You edit it?</th></tr></thead><tbody>
<tr><td><b>Members</b></td><td>One row per person allowed to sign in. Columns: <b>Email</b>, <b>Name</b>, <b>Role</b> (and any extra columns you like, such as paid-through date; the site ignores them).</td><td>Yes (membership job)</td></tr>
<tr><td><b>Settings</b></td><td>Two columns, <b>Setting</b> and <b>Value</b>. See the table below.</td><td>Yes (admin / membership)</td></tr>
<tr><td><b>Loaner equipment</b></td><td>Only used if the separate Loaner Sheet isn't set.</td><td>Rarely</td></tr>
<tr><td><b>Sharing log</b></td><td>Every share and un-share the hourly sharing job made, newest first.</td><td>Read only</td></tr>
<tr><td><b>Member profiles</b></td><td>Members' own profiles (bio, photo, optional contact details). Made automatically. <b>Members edit these on the site, not here.</b> Treat it as private: phone numbers and addresses are in it.</td><td>No</td></tr>
<tr><td><b>Outreach requests, Volunteer offers, Feedback</b></td><td>Only here if the matching "... sheet" setting is blank; see <a href="#forms">Forms</a>.</td><td>Status column</td></tr>
<tr><td><b>Reservations</b></td><td>Only here if no separate Loaner Sheet is set.</td><td>Status column</td></tr>
</tbody></table>
<h3 id="members-howto">Everyday membership tasks</h3>
<ol>
<li><b>Add a member:</b> open the Members tab, add a row with <b>Email</b> and <b>Name</b>. Leave <b>Role</b> blank. They can sign in at once.</li>
<li><b>Remove a member:</b> delete their row. They are signed out at once and vanish from the member directory.</li>
<li><b>Give someone a job:</b> type the job word(s) in their <b>Role</b> cell (see <a href="#roles">the table</a>). Then click <b>BSAS website &rarr; Update sharing now</b> in the Sheet's menu bar to apply it immediately (otherwise within the hour).</li>
<li><b>Sign everyone out</b> (lost phone, for example): in the Sheet click <b>Extensions &rarr; Apps Script</b>, choose <b>signEveryoneOut</b> in the function drop-down, click <b>Run</b>.</li>
<li><b>Check that the sign-in script is healthy:</b> same place, choose <b>checkSetup</b> and <b>Run</b>; read the log at the bottom. It lists the members it can see and any problem.</li>
</ol>
<h3 id="settings">The Settings tab</h3>
<p>A row is <b>Setting</b> in column A and <b>Value</b> in column B. Names aren't case-sensitive. A missing row means "use the default". Never put these values in the website's own files.</p>
<table class="gtable"><thead><tr><th>Setting (column A)</th><th>Value (column B)</th><th>Used by</th></tr></thead><tbody>
<tr><td>Status hours before start</td><td>Hours before an event's start that its weather status is due (blank = 3). Drives "Status by ..." on events.</td><td>Events pages</td></tr>
<tr><td>Member calendar</td><td>ID of the private <b>BSAS Member Events</b> calendar (Google Calendar &rarr; that calendar's <b>Settings and sharing</b> &rarr; <b>Integrate calendar</b> &rarr; Calendar ID).</td><td>Member-only events, outreach events</td></tr>
<tr><td>Loan contact</td><td>Email that gets loaner reservations (people with the <code>loaners</code> job get them too).</td><td>Equipment page</td></tr>
<tr><td>Loaner sheet</td><td>Link to the separate Loaner equipment Sheet. Blank = use the Loaner equipment tab here.</td><td>Loaners</td></tr>
<tr><td>Loan note</td><td>Words shown above the loaner list.</td><td>Loaners</td></tr>
<tr><td>Permit folder</td><td>Link to the Drive folder holding the permit. The newest file in it is served.</td><td>Permit</td></tr>
<tr><td>Permit file</td><td>Alternative to Permit folder: link to one specific file.</td><td>Permit</td></tr>
<tr><td>Permit note</td><td>Words shown above the permit button.</td><td>Permit</td></tr>
<tr><td>Outreach email / Outreach sheet</td><td>Who is emailed about new "Request an event" forms / optional separate Sheet for them.</td><td>Outreach</td></tr>
<tr><td>Volunteer email / Volunteer sheet</td><td>Same idea for volunteer offers.</td><td>Volunteer form</td></tr>
<tr><td>Feedback email / Feedback sheet</td><td>Same idea for the Meet us feedback form. Add rows such as <b>Feedback email Website</b> to send one category to a different person.</td><td>Feedback</td></tr>
<tr><td>Photo folder / Photo sheet</td><td>Written automatically by <b>setupPhotos</b>: the gallery's Drive folder and Website: Photos Sheet.</td><td>Photos</td></tr>
<tr><td>Photo space (GB)</td><td>Most the gallery may use (starts at 3).</td><td>Photos</td></tr>
<tr><td>New photos</td><td><b>show</b> = members' photos appear straight away; <b>wait</b> = a Photo Admin must show each one.</td><td>Photos</td></tr>
<tr><td>Etiquette sheet</td><td>Link to the Website: Star party etiquette Sheet (written by <b>setupEtiquette</b>).</td><td>Etiquette page</td></tr>
</tbody></table>
<h3 id="roles">Jobs and the Role column</h3>
<p>The <b>Role</b> column decides which cards a person sees on the Site Admin page <i>and</i> which Google files the hourly sharing job gives them (Editor). Clear the cell and the access is removed again. Several jobs go in one cell separated by commas, for example <code>calendar, loaners</code>.
Spell them exactly.</p>
<table class="gtable"><thead><tr><th>Role word</th><th>Job</th><th>Gets Editor access to</th></tr></thead><tbody>
<tr><td><i>(blank)</i></td><td>Ordinary member</td><td>Nothing</td></tr>
<tr><td><code>calendar</code></td><td>Events and cancellations</td><td>Events calendar and Member Events calendar</td></tr>
<tr><td><code>membership</code></td><td>Who can sign in, and jobs</td><td>The Members Sheet</td></tr>
<tr><td><code>loaners</code></td><td>Loaner equipment; also emailed every reservation</td><td>Loaner equipment Sheet</td></tr>
<tr><td><code>permit</code></td><td>Natchez Trace permit</td><td>Permit folder</td></tr>
<tr><td><code>leadership</code></td><td>Officers and leadership message</td><td>Leadership Sheet</td></tr>
<tr><td><code>links</code></td><td>Links page</td><td>Links Sheet</td></tr>
<tr><td><code>faq</code></td><td>FAQ page</td><td>FAQ Sheet</td></tr>
<tr><td><code>photos</code></td><td>Photo Admin: gallery and Photo of the month</td><td>Photo gallery folder and Website: Photos Sheet</td></tr>
<tr><td><code>outreach</code></td><td>Event requests</td><td>Outreach requests Sheet</td></tr>
<tr><td><code>etiquette</code></td><td>Star party etiquette page</td><td>Website: Star party etiquette Sheet</td></tr>
<tr><td><code>admin</code></td><td>Everything, including this guide</td><td>The whole BSAS Website folder</td></tr>
</tbody></table>
<ul>
<li>Anyone with a job needs a <b>Google account</b> for the email in their row (a free one can be made with an existing email at {X("https://accounts.google.com/signup", "accounts.google.com/signup")}, choose <b>Use your existing email</b>). Ordinary members don't.</li>
<li>Whoever can edit the Members Sheet can see every member's email and open its scripts and profile data. Give <code>membership</code> and <code>admin</code> only to people you trust with the member list.</li>
<li>The sharing job only removes access it added itself, and refuses to remove more than 5 people at once (it logs "held"). If that is really what you want, run <b>confirmBigRemoval</b> from Extensions &rarr; Apps Script.</li>
</ul>
''')

# ---------------------------------------------------------------------------
section("calendar", "Calendar: events, tags and status", f'''
<p>There are two Google calendars the site reads, plus a third for the sky:</p>
<ul>
<li><b>Events calendar</b> (public; currently <i>BSAS Events (test)</i>) in {GCAL}. Shown to everyone.</li>
<li><b>BSAS Member Events</b> (private). Shown only to signed-in members, tagged <b>MEMBER ONLY</b>. Its ID is in the Settings tab ("Member calendar").</li>
<li><b>BSAS Sky Events</b> (public, filled by a nightly script with comets and asteroids). You normally never touch it.</li>
</ul>
<p>A picture-by-picture version for computers and phones: <a href="https://github.com/bobbymccullough/bsas-site/blob/main/docs/calendar-guide/BSAS-Calendar-Admin-Guide.pdf">Calendar guide for officers (PDF)</a>.</p>
<h3 id="cal-add">Post an event</h3>
<ol>
<li>Open {GCAL}, click <b>Create &rarr; Event</b>, then <b>More options</b>.</li>
<li>Fill in title, date, time, <b>Location</b> and description (who may come, cost, how to sign up, what to bring).</li>
<li>Under the time, pick the right calendar in the drop-down: <b>public events calendar</b> for public events, <b>BSAS Member Events</b> for members-only ones. Choosing your personal calendar by mistake means the site never sees it.</li>
<li><b>Save.</b> It shows on the site within a few minutes.</li>
</ol>
<h3 id="cal-tags">What tag will it get?</h3>
<table class="gtable"><thead><tr><th>Tag</th><th>When</th><th>What you do</th></tr></thead><tbody>
<tr><td><b>BSAS</b> (blue)</td><td>Events copied from Night Sky Network (NSN), or an event you add that has <code>BSAS EVENT</code> in the title or description.</td><td>Type <code>BSAS EVENT</code> anywhere in a hand-added event the club hosts. The words are hidden on the site.</td></tr>
<tr><td><b>NON-BSAS</b> (orange)</td><td>Any other event in the public calendar, including copies from other groups.</td><td>Nothing; this is the default for hand-added events. (Typing <code>NON-BSAS</code> also works; the word is hidden.)</td></tr>
<tr><td><b>MEMBER ONLY</b> (red)</td><td>Anything in the private Member Events calendar.</td><td>Add it to that calendar only.</td></tr>
</tbody></table>
<h3 id="cal-status">Status words</h3>
<ol>
<li>In {GCAL} click the event, then the pencil.</li>
<li>Start the title with one of these, with the colon and a space: <code>ON: </code>, <code>WEATHER CHECK: </code> or <code>CANCELLED: </code>. (If you type it at the very start of the description instead, the site accepts that too, but the title is best.)</li>
<li><b>Save.</b> The site shows a coloured badge. Change it as often as needed.</li>
</ol>
<p>Until a status word is in the title, hand-added events show <b>"Status by 3 pm"</b> (start time minus the <i>Status hours before start</i> setting). Add <code>NO STATUS</code> anywhere in the description when nobody can know (another group runs it): the status line and "what to expect / bring" text are left off, and a NON-BSAS event says <i>Hosted by another group, check with the organizer</i>.</p>
<h3 id="cal-more">Description tricks</h3>
<ul>
<li><b>Map:</b> a full street address in Location is enough. To pin an exact spot, type coordinates in Location (<code>36.1661, -86.7249</code>) or add a line <code>Map: 36.1661, -86.7249</code> to the description.</li>
<li><b>Sky that night box:</b> the site guesses how dark the place is. Add a line <code>Bortle 3</code> (1 darkest &ndash; 9 city) to override.</li>
<li>Web addresses in descriptions become links automatically.</li>
<li><b>Star party or "event"?</b> It goes under <i>Star parties</i> when "star party" appears in the title or description, <i>or</i> it shows a weather status, <i>or</i> it is a BSAS/NSN observing event. Everything else (including NO STATUS events) is under <i>Other events</i>. Member-only events have their own section.</li>
<li>A BSAS event inside the next 3 days gets a highlight card on the homepage hero and the Coming up list.</li>
</ul>
<h3 id="cal-nsn">Events that came from NSN or another group</h3>
<p>Events copied by the nightly jobs say "From NSN" (or name the source) in the description. <b>Change their name, time or place at the source</b> (NSN, the park, Dyer), or the next copy will undo your change.
Safe to edit: the description and the status word at the start of the title. For events from <i>other groups</i> (Dyer, Astronomy on Tap, state parks), if you edit title, time, place or description yourself the script notices and <b>leaves that event alone from then on</b>.
To get rid of a copied event for good, ask the webmaster; deleting it by hand may bring it back the next night.
</p>
<h3 id="cal-private">Members-only events</h3>
<ol>
<li>Create the event in <b>BSAS Member Events</b> (in {GCAL}, left side under "My calendars" or "Other calendars"; ask an admin to share it with you if it's missing &mdash; the <code>calendar</code> job does this automatically).</li>
<li>It appears only for signed-in members, tagged MEMBER ONLY. Accepted outreach requests land here too.</li>
</ol>
''')

# ---------------------------------------------------------------------------
section("loaners", "Loaner equipment and reservations", f'''
<p>Members see the equipment page grouped by type. Open the {LOANERS}.</p>
<ul>
<li><b>Tab 1 (the list):</b> first column = item name. Optional columns: <b>Type</b> (also "Equipment type" or "Category": the page groups by it), <b>Status</b> (<b>Available</b> = green badge, <b>On loan</b> = amber), and anything else (Notes, Description...), all shown on the item.</li>
<li><b>Reservations tab:</b> made automatically when the first member reserves. Columns: Received, <b>Status</b>, Item, Type, Name, Email, Phone, Wanted, Message, Signed in as. Change <b>Status</b> through <b>New &rarr; Confirmed &rarr; Picked up &rarr; Returned</b> (or <b>Cancelled</b>) to keep track. Nothing else happens automatically.</li>
</ul>
<ol>
<li>A member opens <b>Loaner equipment</b>, picks an item and sends the reserve form (prefilled from their sign-in).</li>
<li>A row appears in Reservations and an email goes to the <b>Loan contact</b> setting <i>and</i> everyone with the <code>loaners</code> job (admins too).</li>
<li>Contact the member, then update the item's <b>Status</b> on the list tab and the reservation's Status.</li>
</ol>
<p>Add or retire items by adding or deleting rows. If nobody has <code>loaners</code> and Loan contact is blank, reservations are saved but nobody is emailed (the <b>checkEquipmentSetup</b> function says so).</p>
''')

# ---------------------------------------------------------------------------
section("permit", "Natchez Trace permit folder", f'''
<p>Members get the <b>newest file</b> in the {PERMIT} when they press the permit button. Nothing needs to be renamed or linked.</p>
<h3>Upload this year's permit</h3>
<ol>
<li>Open the {PERMIT} (you need the <code>permit</code> or <code>admin</code> job; if it says "You need access", see <a href="#trouble">troubleshooting</a>).</li>
<li>Drag the new file in (a PDF is best). Wait for Drive's "upload complete".</li>
<li>Delete last year's file if you like. Whichever file was <i>added</i> most recently is the one members get.</li>
<li>Sign in as a member on the site, open the Members page and press the permit button to check it's the right one.</li>
</ol>
<ul>
<li>Words above the permit button come from the <b>Permit note</b> row in the Settings tab.</li>
<li>Don't re-upload an old file after the new one: Drive counts that as the newest. If that happens, delete the old copy.</li>
<li>If the permit button says "not available", the <b>Permit folder</b> Settings row is empty or the folder has no files.</li>
</ul>
''')

# ---------------------------------------------------------------------------
section("photos", "Photos: gallery, approvals and Photo of the month", f'''
<p>Members add photos on <a href="share-photo.html">Share a photo</a>; the gallery shows them. Photo Admins (job <code>photos</code>) and admins manage everything on the <a href="gallery.html">Gallery page</a> while signed in. Photos live in the <b>Photo gallery</b> Drive folder and are listed in the <b>Website: Photos</b> Sheet (buttons for both are on the Gallery page). The gallery isn't only astrophotography: club photos of events and people are welcome too.</p>
<h3>Approve or hide submissions</h3>
<ul>
<li>Setting <b>New photos</b> = <code>show</code>: a new photo appears straight away; a Photo Admin hides it if needed.</li>
<li>Setting <b>New photos</b> = <code>wait</code>: new photos are hidden until a Photo Admin clicks <b>Show in gallery</b> on them.</li>
<li>On any photo you see: <b>Make Photo of the month</b>, <b>Keep</b>, <b>Hide</b> / <b>Show in gallery</b>, <b>Mirror on homepage</b> (only on the current Photo of the month), <b>Remove</b>.</li>
<li>Click <b>See it as visitors do</b> to check what the public sees.</li>
</ul>
<h3>Choose the Photo of the month</h3>
<ol>
<li>Open the <a href="gallery.html">Gallery</a> signed in, and find the photo.</li>
<li>Click <b>Make Photo of the month</b>. The homepage banner and Photo section change within a few minutes.</li>
<li>If the photo is under 2400 px across the site warns it may look soft behind the banner; pick a bigger one if you can.</li>
<li><b>Mirror on homepage</b> flips it behind the headline only (useful when the subject is on the left).</li>
</ol>
<h3>Sizes and space</h3>
<ul>
<li>Members' photos are shrunk in their browser (largest side 3200 px, thumbnails 800 px; up to 50 MB picked, 12 MB accepted, 15 photos per member per day). A "Full size link" can point to the original elsewhere.</li>
<li>The bar on the Gallery page shows space used against <b>Photo space (GB)</b> (Settings tab; 3 GB &asymp; 1,000 photos).</li>
<li>When full, the oldest photos <b>not marked Keep</b> are removed automatically (never past Photos of the month, never more than 25 at once) and Photo Admins get an email listing them. To avoid it: tick <b>Keep</b> on photos you want to protect, <b>Remove</b> some, or raise the GB setting.</li>
<li><b>Remove</b> deletes the files to Drive's Trash (30 days) and moves the row to the <b>Removed</b> tab of the Photos Sheet; recover from either place.</li>
</ul>
<h3>Fix a typo or credit</h3>
<p>Open the Photos Sheet from the Gallery page and edit <b>Title</b>, <b>Credit</b>, <b>Description</b> or <b>Equipment and details</b>. Leave <b>ID</b>, <b>Large file</b>, <b>Small file</b>, <b>Width</b>, <b>Height</b> and <b>MB</b> alone. Other columns: <b>Show</b> and <b>Keep</b> (TRUE/FALSE, same as the buttons), <b>Photo of the month</b> (month text), <b>Mirror on homepage</b>, <b>Uploaded by</b>.</p>
<h3>Add a photo for someone else</h3>
<p>Use <a href="share-photo.html">Share a photo</a> and put their name in <b>Who to credit</b>.</p>
<p class="small muted">If no gallery picture loads for anyone for a day, Google may have changed how Drive pictures are served: tell the webmaster (the <code>imageUrls</code> line in config.js).</p>
''')

# ---------------------------------------------------------------------------
section("leadership", "Leadership: officers and the message", f'''
<p>Open the {LEAD}.</p>
<ul>
<li><b>First tab (officers and directors):</b> columns <b>Section</b>, <b>Name</b>, <b>Title</b>. After each election, change the names. The About page updates in a few minutes.</li>
<li><b>Message tab:</b> columns <b>Date</b> (for example 12/6/2026), <b>From</b>, <b>Heading</b> (optional), <b>Message</b>, <b>Show</b> (type <code>no</code> to keep a draft off the site). To post, add a row at the bottom. Press <b>Alt+Enter</b> (Option+Enter on a Mac) twice inside the Message cell for a new paragraph. The newest date shows on the <a href="leadership-message.html">message page</a>; older ones are listed below. Plain text; web addresses become links.</li>
</ul>
''')

# ---------------------------------------------------------------------------
section("links-faq", "Links and FAQ pages", f'''
<h3>Links page ({LINKS})</h3>
<p>One row per link: <b>Category</b>, <b>Name</b>, <b>Link</b>, <b>Description</b>. A new Category word makes a new section. Leave <b>Link</b> empty to hide a row (handy for drafts).</p>
<h3>FAQ page ({FAQ})</h3>
<p>One row per question: <b>Group</b>, <b>Question</b>, <b>Short answer</b>, <b>Full answer</b>. In answers:</p>
<ul>
<li><code>[events page](events.html)</code> links to a page on the site; <code>[Dyer](https://dyer.vanderbilt.edu/)</code> links anywhere.</li>
<li><code>{{ON}}</code>, <code>{{WEATHER CHECK}}</code>, <code>{{CANCELLED}}</code> show the coloured status words.</li>
<li>New paragraph inside a cell: <b>Ctrl+Enter</b> twice (<b>Cmd+Enter</b> on a Mac).</li>
<li>A row with no answers is hidden.</li>
</ul>
<p>Both pages read the tab named for them (<b>Links</b>, <b>FAQ</b>) through a "published to the web" link; edits show after a few minutes. The site reads that published copy, so don't un-publish the Sheet (File &rarr; Share &rarr; Publish to web).</p>
''')

# ---------------------------------------------------------------------------
section("forms", "Forms: event requests, volunteers, feedback", f'''
<p>Three public forms send a row to a Sheet, email a person, and are followed by changing the row's <b>Status</b>. The addresses come from the Settings tab, never from the website. Each form has spam protection (hidden trap field, minimum fill-in time, hourly limits).</p>
<table class="gtable"><thead><tr><th>Form</th><th>Sheet / tab</th><th>Statuses</th><th>Emails go to (Settings row)</th></tr></thead><tbody>
<tr><td><a href="outreach.html">Request an event</a> (groups asking for a star party or speaker)</td><td>{OUTREACH}, tab <b>Outreach requests</b></td><td>New, <b>Accepted</b>, <b>Declined</b></td><td>Outreach email</td></tr>
<tr><td><a href="volunteer-form.html">Volunteer form</a></td><td>Tab <b>Volunteer offers</b></td><td>New, Contacted, Placed, Not now</td><td>Volunteer email</td></tr>
<tr><td>Feedback on <a href="meet-us.html#feedback">Meet us</a></td><td>Tab <b>Feedback</b></td><td>New, Replied, Done, No action</td><td>Feedback email (or <b>Feedback email &lt;Category&gt;</b>)</td></tr>
</tbody></table>
<p>"Reply" on any of those emails answers the person directly.</p>
<h3>Handling an event request</h3>
<ol>
<li>Reply to the group.</li>
<li>Set <b>Status</b> to <b>Accepted</b>. Within 15 minutes (or click <b>BSAS website &rarr; Create outreach events now</b> in the Members Sheet) an event is created on the private <b>BSAS Member Events</b> calendar with the group, type, place, date, contact and notes.</li>
<li>To change it, edit <b>Date</b>, <b>Start time</b> (like <code>7 pm</code>; blank = all-day "Time to be confirmed"), <b>Hours</b> (blank = 2) or <b>Location</b> in the row; the event follows.</li>
<li><b>Declined</b> removes an event that was already made.</li>
<li>Want the public to see it? Add it to the public calendar by hand.</li>
</ol>
<p>Each form can live in its own Sheet (set <i>Outreach sheet</i> / <i>Volunteer sheet</i> / <i>Feedback sheet</i>) so its officer can't see the member list. If that row is blank the tab is in the Members Sheet.</p>
''')

# ---------------------------------------------------------------------------
section("etiquette", "Star party etiquette page", f'''
<p>The members-only <a href="etiquette.html">Etiquette and Guidelines for BSAS Star Parties</a> page is read from the Google Sheet <b>Website: Star party etiquette</b> (tab <b>Etiquette</b>). People with the <code>etiquette</code> job (and admins) see an edit button on the page that opens it. Changes show within a minute.</p>
<p>One row per line of text, in order. Columns:</p>
<ul>
<li><b>Section</b>: the heading (rows with the same Section are grouped). Use <code>Intro</code> for opening text with no heading.</li>
<li><b>Location</b>: optional; groups rows as bullets under a place name (for example a state park). To add a place, type its name on each of its rows.</li>
<li><b>Indent</b>: <code>0</code> bullet, <code>1</code> bullet under it, <code>2</code> under that; blank = 0; <code>p</code> = plain paragraph.</li>
<li><b>Text</b>: the words. <code>**bold**</code> and <code>[link words](https://example.com)</code> work. Rows with blank Text are skipped.</li>
</ul>
''')

# ---------------------------------------------------------------------------
section("auto", "What runs on its own (and what to do when one fails)", f'''
<p>These run on timers in the Google account that owns the scripts. Failures are emailed to that account by Google. To see timers open the script and click <b>Triggers</b> (alarm-clock icon). Times are Nashville time. <b>Two Apps Script projects:</b> the Members Sheet's script (open the Members Sheet &rarr; <b>Extensions &rarr; Apps Script</b>) and <b>BSAS NSN sync</b> at {SCRIPTS}.</p>
<table class="gtable"><thead><tr><th>Job</th><th>When</th><th>What it does</th><th>Where / test function</th></tr></thead><tbody>
<tr><td><b>NSN copy</b></td><td>nightly ~2 am</td><td>Copies Night Sky Network events into the public calendar (tagged BSAS).</td><td>BSAS NSN sync &middot; <code>testNsnDownload</code>, <code>syncNsnEvents</code></td></tr>
<tr><td><b>Comets and asteroids</b></td><td>nightly ~3 am</td><td>Fills the Sky Events calendar from COBS and NASA JPL.</td><td>BSAS NSN sync &middot; <code>testSkyDownload</code>, <code>syncSkyEvents</code></td></tr>
<tr><td><b>Other groups' events</b></td><td>nightly ~4 am</td><td>Vanderbilt Dyer Observatory, Astronomy on Tap Nashville, Kentucky State Parks &rarr; public calendar as NON-BSAS, NO STATUS. (Tennessee State Parks is switched off: their site blocks Google's servers.)</td><td>BSAS NSN sync &middot; <code>testOtherEvents</code>, <code>syncOtherEvents</code>, <code>testTnAccess</code></td></tr>
<tr><td><b>Sharing</b></td><td>hourly</td><td>Shares/un-shares files to match the Role column; writes the Sharing log tab.</td><td>Members Sheet script &middot; <code>updateSharing</code>, <code>confirmBigRemoval</code></td></tr>
<tr><td><b>Backups</b></td><td>nightly ~3 am</td><td>Saves .xlsx of every Sheet and .ics of both calendars to a dated folder in <b>BSAS Website backups</b> (owner's My Drive, deliberately not shared). Keeps 30 days, always the newest 10.</td><td>Members Sheet script &middot; <code>backupNow</code></td></tr>
<tr><td><b>Outreach events</b></td><td>every 15 min</td><td>Turns Accepted requests into member-calendar events.</td><td>Members Sheet script &middot; <code>processOutreach</code></td></tr>
<tr><td><b>Photo clean-up</b></td><td>after each new photo</td><td>Removes oldest un-kept photos when space is full and emails Photo Admins.</td><td>Members Sheet script &middot; <code>checkPhotoSpace</code></td></tr>
<tr><td><b>Publishing the site</b></td><td>when GitHub changes</td><td>Tests, then puts new pages online.</td><td>{ACTIONS}</td></tr>
</tbody></table>
<h3>Built-in safety brakes</h3>
<ul>
<li>NSN copy: does nothing if NSN returns no events; stops if more than 5 future events would be deleted.</li>
<li>Other-events copy: per source, stops if it can't read the source or would delete more than 4; hand-edited copies are never overwritten or deleted. It can be tried safely with <code>DRY_RUN</code> (set at the top of the script).</li>
<li>Sharing: won't remove more than 5 people at once.</li>
<li>Backups: never delete old copies if the new backup failed.</li>
</ul>
<h3>When a job fails</h3>
<ol>
<li>A single failed night is usually a hiccup at NSN, COBS, JPL, Dyer or a park site; it fixes itself the next night. Wait a day.</li>
<li>If Google emails "script failed" three nights in a row: open the script project at {SCRIPTS} (or Extensions &rarr; Apps Script), pick the job's test function in the drop-down (table above), click <b>Run</b>, and read the <b>Execution log</b> at the bottom.</li>
<li>Then pick the sync function itself and <b>Run</b> to copy immediately.</li>
<li>If a site changed its page layout (Dyer, Astronomy on Tap, parks), the reader needs updating: send the log to the webmaster. Remove the bad events by hand in the meantime.</li>
<li>If a trigger is missing (Triggers page empty), run its installer once: <code>installNightlyTrigger</code>, <code>installSkyNightlyTrigger</code>, <code>installOtherEventsTrigger</code>, <code>installSharingTrigger</code>, <code>installBackupTrigger</code>, <code>installOutreachTrigger</code>.</li>
<li>If the events calendar is empty for everyone, check it's still public: in {GCAL}, point at the calendar name &rarr; three dots &rarr; <b>Settings and sharing</b> &rarr; <b>Access permissions</b> &rarr; <b>Make available to public</b> with <b>See all event details</b>.</li>
</ol>
''')

# ---------------------------------------------------------------------------
section("trouble", "When something goes wrong", f'''
<table class="gtable"><thead><tr><th>You see</th><th>Do this</th></tr></thead><tbody>
<tr><td>A file says <b>You need access</b></td><td><ol>
<li>In the {MEMBERS}, check the person's <b>Role</b> cell spelling.</li>
<li>Click <b>BSAS website &rarr; Update sharing now</b>, wait a minute, read the <b>Sharing log</b> tab.</li>
<li>If Google refused the email, they need a Google account for it.</li>
<li>Make sure they are signed in to Google with <b>that</b> email in the browser (most common cause).</li></ol></td></tr>
<tr><td>Sign-in code never arrived</td><td><ol>
<li>Check spam/junk.</li>
<li>Check the email on the Members tab matches exactly (the site always says "a code is on its way", on purpose).</li>
<li>Codes come from the script owner's Gmail (about 100 a day); if the limit is hit, try tomorrow.</li>
<li>Run <b>checkSetup</b> in the Members Sheet script and read the log.</li></ol></td></tr>
<tr><td>Events missing or wrong</td><td><ol>
<li>Is it in the right calendar in {GCAL}? If not, the site can't show it.</li>
<li>NSN events are fixed at NSN; the next night copies the fix.</li>
<li>Run <b>testNsnDownload</b> then <b>syncNsnEvents</b> (see <a href="#auto">What runs on its own</a>).</li></ol></td></tr>
<tr><td>I changed a Sheet but the site is the same</td><td>Wait 5 minutes and reload. Published-Sheet copies lag. After 15 minutes, check you edited the right tab (Links, FAQ, Message, etc.) and didn't rename a column.</td></tr>
<tr><td>Rows deleted by mistake</td><td><ol>
<li>Recent: <b>File &rarr; Version history &rarr; See version history</b>, choose a time, <b>Restore this version</b>.</li>
<li>Older: owner opens My Drive &rarr; <b>BSAS Website backups</b> &rarr; the date &rarr; the Sheet's file &rarr; Open with Google Sheets, copy the rows back into the <i>live</i> Sheet. Don't swap files: the site is wired to the live one.</li>
<li>Calendar: import the dated .ics (Google Calendar &rarr; Settings &rarr; Import &amp; export).</li></ol></td></tr>
<tr><td>Site change not online after 15 minutes</td><td><ol>
<li>Open {ACTIONS}. A green tick = published; wait and reload.</li>
<li>Red cross <b>"Deployment failed, try again later"</b>: click <b>Publish site</b> (left) &rarr; <b>Run workflow</b> &rarr; green <b>Run workflow</b>. Start a <i>new</i> run; re-running the failed job gives a "Multiple artifacts" error.</li>
<li>Red cross on <b>Check the calendar sync still works</b>: a change broke a test; the old site stays online. Ask the webmaster.</li></ol></td></tr>
<tr><td>Photos won't load</td><td>Reload after a minute; if nobody sees any for a day, tell the webmaster (Drive's picture address may have changed).</td></tr>
</tbody></table>
<p>Still stuck? Write down what you clicked and what you saw (a screenshot is best) and email the webmaster (address in the footer of the public Contact page).</p>
''')

# ---------------------------------------------------------------------------
section("webmaster", "Changing the site itself (webmaster)", f'''
<ul>
<li><b>Settings in plain English</b> (calendar IDs, photo sizes, live-stream times, links, Great Red Spot longitude) are in <a href="https://github.com/bobbymccullough/bsas-site/blob/main/site/assets/js/config.js">site/assets/js/config.js</a>. Click the pencil, edit, <b>Commit changes</b>; the site updates in a few minutes.</li>
<li><b>Jupiter's Great Red Spot</b> drifts: twice a year update <code>skyEvents.greatRedSpot</code> from Sky &amp; Telescope's Transit Times page.</li>
<li><b>The top-menu <i>Members</i> dropdown</b> lists the pages on the Members page so people can skip it. Its entries are <code>MEMBERS_MENU</code> in <code>tools/build.py</code>: when you add a card to the Members page, add it there too. Entries marked <code>admin</code> show only to signed-in people with a site job.</li>
<li><b>Page wording, menus and the footer</b> are made by <code>tools/build.py</code>. Run it after any change to pages, scripts or styles (it also updates the file fingerprints so browsers don't keep old scripts).</li>
<li><b>Script changes:</b> when a file in <code>apps-script/</code> changes, paste it into the matching Apps Script file (open it on GitHub, <b>Copy raw file</b>, select all in Apps Script, paste, Save). For the Members Sheet script also <b>Deploy &rarr; Manage deployments</b> &rarr; pencil &rarr; <b>Version: New version</b> &rarr; <b>Deploy</b>.</li>
<li><b>Test-site mode:</b> while the site is on its test address, pages say "noindex" and a "Test site" footer. The "Demo date" footer link is a demo tool to <b>remove before launch</b>.</li>
<li><b>Launch and the club-account move:</b> see HANDBOOK.md Sections 7 and 8 and SETUP.md in the repository.</li>
</ul>
''')

section("upkeep", "Keeping this guide up to date", f'''
<p>This page is built from one file, <code>tools/admin_guide.py</code>, in the website's repository. <b>Every change to a feature, Sheet, tab, column, setting, script, timer or Role word must update the matching section here in the same pull request.</b>
It is a public repository, so this file must never contain personal emails, phone numbers, passwords or keys: link to the club's files through the <code>F("configKey", "words")</code> helper (links come from <code>config.js</code>).</p>
''')
