#!/usr/bin/env python3
"""Builds BSAS-Calendar-Admin-Guide.html (and the PDF, if Playwright is installed).

Edit the text in this file, then run:  python3 build.py
Phone screenshots: drop real screenshots into images/ using the file names listed in
the "Phone screenshot list" at the end of the guide (e.g. android-1-plus.png). Any shot that
exists is used; any that is missing shows a clearly marked dashed placeholder box.
"""
import os, html, sys
HERE = os.path.dirname(os.path.abspath(__file__))
IMG = os.path.join(HERE, "images")
MISSING = []

def have(base):
    for ext in ("png", "jpg", "jpeg"):
        if os.path.exists(os.path.join(IMG, f"{base}.{ext}")):
            return f"images/{base}.{ext}"
    return None

def shot(base, caption, want=""):
    p = have(base)
    if p:
        return f'<figure><img src="{p}" alt="{html.escape(caption)}"><figcaption>{caption}</figcaption></figure>'
    MISSING.append((base, want or caption))
    return (f'<figure class="ph"><div class="phbox"><b>PLACEHOLDER: real phone screenshot goes here</b><br>'
            f'File name: <code>images/{base}.png</code><br>Should show: {html.escape(want or caption)}</div>'
            f'<figcaption>{caption}</figcaption></figure>')

def steps(*items):
    return "<ol class='steps'>" + "".join(f"<li>{i}</li>" for i in items) + "</ol>"

CAL = "https://calendar.google.com/"
ADMIN = "https://bobbymccullough.github.io/bsas-site/admin.html"
EVENTS = "https://bobbymccullough.github.io/bsas-site/events.html"

body = f"""
<section class="cover">
<h1>BSAS Calendar Guide for Officers</h1>
<p class="sub">How to add, change and delete events on the club calendars.<br>
From a computer, an Android phone or tablet, or an iPhone or iPad.</p>
<div class="box"><b>The three things to remember</b>
<ol>
<li><b>Always pick the right calendar</b> when you make an event. There are two (Section 2). Picking the wrong one is the most common mistake.</li>
<li><b>Start the title with a status word</b> when you know it: <code>ON:</code>, <code>WEATHER CHECK:</code> or <code>CANCELLED:</code>.</li>
<li><b>Events from Night Sky Network (NSN)</b> are copied in automatically every night. Do not change their name, time or place here. Change those on NSN.</li>
</ol></div>
<p class="small">Links in this guide are clickable in the PDF and on the web.<br>
Google Calendar: <a href="{CAL}">{CAL}</a><br>
Site Admin page: <a href="{ADMIN}">{ADMIN}</a></p>
<p class="small"><b>About the pictures.</b> The computer pictures are real screenshots of Google Calendar on the web, with personal calendar names hidden. The phone pictures are marked <b>PLACEHOLDER</b> until real phone screenshots are added. The phone steps follow the Google Calendar app and may look slightly different on your phone.</p>
</section>

<h2>1. Getting permission to change the calendar</h2>
<p>Only officers with the <b>calendar</b> job can change the club calendars. The job is set by whoever looks after the Members Sheet (the <code>Role</code> column). Once your row says <code>calendar</code>, Google shares both club calendars with you automatically within about an hour.</p>
{steps(
 "You need a <b>Google account</b>. It must be the same email address that is in the Members Sheet. If you do not have one, make a free one at <a href='https://accounts.google.com/signup'>accounts.google.com/signup</a> and choose <b>Use your existing email</b>.",
 f"Wait about an hour after your job is added. Then open <a href='{CAL}'>Google Calendar</a> and sign in with that Google account.",
 "On the left, under <b>My calendars</b> or <b>Other calendars</b>, you should see <b>BSAS Events</b> and <b>BSAS Member Events</b>. (For now the public one is named <b>BSAS Events (test)</b>.) If you do not see them, check your email for a Google sharing message and click <b>Add</b> or <b>Accept</b>, or ask the person who looks after the Members Sheet.",
 "Make sure both have a tick in the little box next to the name. A calendar with no tick is hidden."
)}
<p class="tip"><b>Tip:</b> the <a href="{ADMIN}">Site Admin page</a> has a Calendar card with a button that opens the right calendar for you.</p>

<h2>2. Which calendar? (Please read this part twice)</h2>
<table class="t">
<tr><th>Calendar</th><th>Who can see it</th><th>Use it for</th></tr>
<tr><td><b>BSAS Events</b><br>(the public calendar)</td><td><b>Everyone.</b> It shows on the public website.</td>
<td>Public events: star parties, talks and outings, including ones run by other groups.</td></tr>
<tr><td><b>BSAS Member Events</b><br>(the private calendar)</td><td><b>Signed-in members only.</b> Never public.</td>
<td>Members-only events, or anything with an address you do not want the public to have (for example a private farm). Accepted outreach requests land here by themselves.</td></tr>
</table>
<div class="warn"><b>Warning:</b> if you put a members-only event on the public calendar, anyone on the internet can read it. If you made that mistake, open the event, change the calendar to <b>BSAS Member Events</b> (see Section 3C) and Save.</div>

<h3>What the website does with a public event</h3>
<ul>
<li>Events copied from NSN get a blue <b>BSAS</b> tag. Do not edit their name, time or place here.</li>
<li>Events you add by hand to the public calendar get an orange <b>NON-BSAS</b> tag. That means &ldquo;run by another group&rdquo;.</li>
<li>If BSAS itself hosts the event (and it is not on NSN), type <code>BSAS EVENT</code> in the title or description. The website hides those words and gives the event the BSAS tag.</li>
<li>Everything on the private calendar gets a red <b>MEMBER ONLY</b> tag. You do not type anything special.</li>
</ul>

<h2 class='pb'>3. On a computer (Windows, Mac, Chromebook)</h2>
<p>Use any web browser. Open <a href="{CAL}">calendar.google.com</a> and sign in.</p>

<h3>3A. See your calendars</h3>
{shot("pc-1-home","The Google Calendar home page. 1 = the Create button. 2 = the two BSAS calendars; both must have a tick.")}

<h3>3B. Add a new event</h3>
{steps(
 "Click <b>Create</b> (top left), then click <b>Event</b>.",
 "Click <b>Add title</b> and type the name. If you know the status, begin with it, for example <code>ON: Public star party</code>.",
 "Click the date and time and set them. For a whole-day event, tick <b>All day</b>.",
 "Click <b>Add location</b> and type the full street address. The website uses it for the map.",
 "Click <b>Add description</b> and type who may come, the cost and how to sign up.",
 "<b>Pick the calendar (the step people miss).</b> Near the bottom you will see a calendar name with a coloured dot. Click it and choose <b>BSAS Events</b> (public) or <b>BSAS Member Events</b> (members only).",
 "Click <b>Save</b>. It appears on the website within a few minutes."
)}
{shot("pc-2-create-menu","Click Create, then Event.")}
{shot("pc-3-new-event","The new event box. 1 = title. 2 = date and time. 3 = the calendar name (click it to change). 4 = Save. More options opens a bigger page.")}
{shot("pc-4-chooser","Step 6: click the calendar name and pick the right calendar. 1 = public. 2 = members only. Other names in the list are hidden here; yours may differ. Never choose your own personal calendar.")}

<h3>3C. Change an event</h3>
{steps(
 "Find the event and click it once. A small box opens.",
 "Click the <b>pencil</b> (Edit) at the top of the box.",
 "Change what you need: title, time, place or description.",
 "Check the calendar name near the middle of the page is still the right one.",
 "Click <b>Save</b> (top). If Google asks <i>This event</i> or <i>All events</i>, choose <b>This event</b> unless you really mean every date."
)}
{shot("pc-5-event-popup","Click an event once. 1 = pencil (change it). 2 = trash can (delete it). This one came from NSN: change its name, time and place on NSN, not here.")}
{shot("pc-6-edit-page","The full edit page. 1 = Save. 2 = the calendar (you can move an event to the other calendar here). Closing with the X at top left throws away changes.")}

<h3>3D. Delete an event</h3>
{steps(
 "Click the event once.",
 "Click the <b>trash can</b>.",
 "If asked, choose <b>This event</b>. Click <b>Delete</b>.",
 "Do not delete events copied from NSN. They would come back the next night. To drop one, cancel it on NSN, or put <code>CANCELLED:</code> at the start of its title here."
)}
<p class="tip">Deleted by mistake? Google keeps deleted events for 30 days. Open the menu <b>Trash</b> (left side, or <b>Settings, Trash</b>) and click <b>Restore</b>. The club also keeps nightly backups of both calendars.</p>

<h2 class='pb'>4. On an Android phone or tablet</h2>
<p class="note">Use the <b>Google Calendar</b> app (blue and white calendar icon). If it is not installed, get it from the <a href="https://play.google.com/store/apps/details?id=com.google.android.calendar">Play Store</a>. Sign in with the Google account that has the calendar job.</p>
<h3>4A. Make sure the BSAS calendars are showing</h3>
{steps(
 "Open the app. Tap the <b>three lines</b> (top left).",
 "Scroll down. Find <b>BSAS Events</b> and <b>BSAS Member Events</b>. Tap each so it has a tick."
)}
{shot("android-1-menu","The side menu with the two BSAS calendars ticked.","The Google Calendar app side menu (three lines, top left) with BSAS Events and BSAS Member Events visible and ticked. Hide or crop out any personal calendar names.")}
<h3>4B. Add a new event</h3>
{steps(
 "Tap the round <b>+</b> button (bottom right), then tap <b>Event</b>.",
 "Type the <b>title</b>. Start with <code>ON:</code> or <code>WEATHER CHECK:</code> if you know.",
 "Set the date and time. Tap <b>Add location</b> and type the full address. Tap <b>Add description</b> and type who may come, cost and sign-up.",
 "<b>Pick the calendar (the step people miss).</b> Scroll down to the row with a coloured dot and a name (often your email address). Tap it and choose <b>BSAS Events</b> (public) or <b>BSAS Member Events</b> (members only).",
 "Tap <b>Save</b> (top right)."
)}
{shot("android-2-new","The new event page, with the title filled in.","The Android new-event page with a title typed in, showing the date, location and description rows.")}
{shot("android-3-chooser","The calendar chooser.","The Android new-event page scrolled to the calendar row, with the list of calendars open and BSAS Events and BSAS Member Events visible. Circle or arrow is not needed; Bobby can add one.")}
<h3>4C. Change an event</h3>
{steps(
 "Tap the event. Tap the <b>pencil</b> at the top.",
 "Change what you need. Check the calendar row is still correct.",
 "Tap <b>Save</b>. If asked, choose <b>This event</b>."
)}
{shot("android-4-edit","An event open with the pencil showing.","An existing BSAS event opened in the Android app, with the pencil (edit) and three-dot menu visible at the top.")}
<h3>4D. Delete an event</h3>
{steps("Tap the event.","Tap the <b>three dots</b> (top right), then <b>Delete</b>.","Tap <b>Delete</b> again to confirm. (Not for NSN events; see 3D.)")}
{shot("android-5-delete","The three-dot menu with Delete.","The three-dot menu open on an event in the Android app, showing Delete.")}

<h2 class='pb'>5. On an iPhone or iPad</h2>
<p class="note">Use the <b>Google Calendar</b> app, not the built-in Apple Calendar app. Get it from the <a href="https://apps.apple.com/app/google-calendar-get-organized/id909319292">App Store</a> and sign in with the Google account that has the calendar job.</p>
<h3>5A. Make sure the BSAS calendars are showing</h3>
{steps(
 "Open the app. Tap the <b>three lines</b> (top left).",
 "Scroll down. Tap <b>BSAS Events</b> and <b>BSAS Member Events</b> so each has a tick."
)}
{shot("ios-1-menu","The side menu with the two BSAS calendars ticked.","The Google Calendar app on iPhone, side menu open (three lines, top left), with BSAS Events and BSAS Member Events visible and ticked. Hide personal calendar names.")}
<h3>5B. Add a new event</h3>
{steps(
 "Tap the <b>+</b> button (bottom right), then tap <b>Event</b>.",
 "Type the <b>title</b>. Start with <code>ON:</code> or <code>WEATHER CHECK:</code> if you know.",
 "Set the date and time. Add the location (full address) and a description.",
 "<b>Pick the calendar (the step people miss).</b> Find the row with a coloured dot and a name. Tap it and choose <b>BSAS Events</b> (public) or <b>BSAS Member Events</b> (members only).",
 "Tap <b>Save</b> (top right)."
)}
{shot("ios-2-new","The new event page.","The iPhone new-event page with a title typed in.")}
{shot("ios-3-chooser","The calendar chooser.","The iPhone calendar chooser list open, with BSAS Events and BSAS Member Events visible.")}
<h3>5C. Change an event</h3>
{steps("Tap the event. Tap the <b>pencil</b> at the top.","Change what you need. Check the calendar row.","Tap <b>Save</b>. If asked, choose <b>This event</b>.")}
{shot("ios-4-edit","An event open with the pencil showing.","An existing BSAS event opened on iPhone with the pencil (edit) visible.")}
<h3>5D. Delete an event</h3>
{steps("Tap the event, then the <b>three dots</b> (top right), then <b>Delete</b>.","Tap <b>Delete</b> again to confirm. (Not for NSN events; see 3D.)")}
{shot("ios-5-delete","The three-dot menu with Delete.","The iPhone three-dot menu open on an event, showing Delete.")}

<h2>6. Words you can type in the title or description</h2>
<table class="t">
<tr><th>Type this</th><th>Where</th><th>What the website does</th></tr>
<tr><td><code>ON:</code></td><td>Start of title</td><td>Green &ldquo;ON&rdquo; badge. The event is happening.</td></tr>
<tr><td><code>WEATHER CHECK:</code></td><td>Start of title</td><td>Yellow badge. A decision is coming.</td></tr>
<tr><td><code>CANCELLED:</code></td><td>Start of title</td><td>Red badge. Change it back to <code>ON:</code> if plans change.</td></tr>
<tr><td><code>BSAS EVENT</code></td><td>Title or description</td><td>Gives a hand-added public event the blue BSAS tag. The words are hidden.</td></tr>
<tr><td><code>NO STATUS</code></td><td>Description</td><td>Turns off the &ldquo;Status by&hellip;&rdquo; line (use when another group runs it and BSAS cannot know).</td></tr>
<tr><td><code>Map: 36.1661, -86.7249</code></td><td>Description</td><td>Forces the map pin to exact coordinates.</td></tr>
<tr><td><code>Bortle 3</code></td><td>Description</td><td>Tells the &ldquo;Sky that night&rdquo; box how dark the site is (1 = darkest, 9 = city).</td></tr>
</table>
<p>Hand-added public events show <b>&ldquo;Status by&hellip;&rdquo;</b> a few hours before the start (set in the Members Sheet, Settings tab, row <b>Status hours before start</b>, normally 3). Put <code>ON:</code> or <code>CANCELLED:</code> in the title before then.</p>
<p>Web addresses you type in a description turn into clickable links on the website.</p>

<h2>7. Check your work and fix problems</h2>
{steps(
 f"Wait a few minutes, then open <a href='{EVENTS}'>the Events page</a> (members: sign in first to see MEMBER ONLY events). Your event should be there.",
 "Event is missing: check it was saved on the right calendar and that both calendars are ticked in your Google Calendar.",
 "Event shows the wrong tag: you put it on the wrong calendar, or forgot <code>BSAS EVENT</code>.",
 "Your change to an NSN event vanished: the nightly copy puts NSN's name, time and place back. Change them on NSN.",
 "Still stuck: see Section 6 of the board handbook, or ask Bobby."
)}
<p class="small">The full handbook is in the repo as <a href="https://github.com/bobbymccullough/bsas-site/blob/main/HANDBOOK.md">HANDBOOK.md</a>.</p>

<h2>Phone screenshot list (for whoever adds the real pictures)</h2>
<p>Take these on a real phone with the BSAS calendars set up. Crop out anything personal, save each as a PNG with exactly the file name shown into <code>docs/calendar-guide/images/</code>, then run <code>python3 build.py</code> to rebuild the PDF. Optionally add red circles (any phone photo editor).</p>
<table class="t small"><tr><th>File name</th><th>Should show</th></tr>
@@LIST@@
</table>
"""

def listrows():
    return "".join(f"<tr><td><code>{b}.png</code></td><td>{html.escape(w)}</td></tr>" for b, w in MISSING_ALL)

CSS = """
@page { size: Letter; margin: 0.7in; }
body { font-family: Arial, Helvetica, sans-serif; font-size: 16pt; line-height: 1.45; color: #111; }
h1 { font-size: 30pt; margin: 0 0 6px; color: #12315a; }
h2 { font-size: 22pt; color: #12315a; border-bottom: 3px solid #12315a; padding-bottom: 4px; margin-top: 34px; }
h2.pb { page-break-before: always; }
h3 { font-size: 18pt; margin: 22px 0 6px; }
.cover { page-break-after: always; }
.sub { font-size: 18pt; }
.box { border: 3px solid #12315a; border-radius: 10px; padding: 8px 18px; background: #eef3fa; }
.warn { border: 3px solid #b00020; background: #fdecee; border-radius: 10px; padding: 8px 16px; margin: 14px 0; }
.tip, .note { border-left: 8px solid #2e7d32; background: #eef7ee; padding: 8px 14px; margin: 14px 0; }
.small { font-size: 12.5pt; }
ol.steps { padding-left: 34px; } ol.steps li { margin-bottom: 9px; }
code { background: #eee; padding: 1px 5px; border-radius: 4px; font-size: 90%; }
figure { margin: 14px 0 18px; page-break-inside: avoid; text-align: center; }
figure img { width: 100%; border: 1px solid #888; }
figcaption { font-size: 13pt; text-align: left; margin-top: 4px; }
.phbox { border: 4px dashed #b00020; background: #fff8e1; padding: 26px 18px; font-size: 14pt; text-align: left; }
table.t { border-collapse: collapse; width: 100%; font-size: 14pt; }
table.t th, table.t td { border: 2px solid #666; padding: 6px 10px; vertical-align: top; text-align: left; }
table.t th { background: #dfe8f5; }
table.small { font-size: 12pt; }
a { color: #0b4fb3; }
"""

# first pass to collect missing list
globals()["MISSING_ALL"] = []
doc = body
MISSING_ALL = list(MISSING)
doc = doc.replace("@@LIST@@", listrows())
page = f"<!doctype html><html lang='en'><head><meta charset='utf-8'><title>BSAS Calendar Guide for Officers</title><style>{CSS}</style></head><body>{doc}</body></html>"
out = os.path.join(HERE, "BSAS-Calendar-Admin-Guide.html")
open(out, "w", encoding="utf-8").write(page)
print("wrote", out, "- phone placeholders still missing:", len(MISSING))
if "--no-pdf" not in sys.argv:
    import subprocess
    js = ("const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage();"
          "await p.goto('file://'+process.argv[1]);await p.pdf({path:process.argv[2],format:'Letter',printBackground:true,"
          "margin:{top:'0.7in',bottom:'0.7in',left:'0.7in',right:'0.7in'},displayHeaderFooter:true,headerTemplate:'<span></span>',"
          "footerTemplate:\"<div style='font-size:10px;width:100%;text-align:center'>BSAS Calendar Guide - page <span class='pageNumber'></span> of <span class='totalPages'></span></div>\"});"
          "await b.close();})()")
    r = subprocess.run(["node", "-e", js, out, os.path.join(HERE, "BSAS-Calendar-Admin-Guide.pdf")], capture_output=True, text=True)
    print("PDF:", "ok" if r.returncode == 0 else "skipped: " + r.stderr[-300:] + " (needs Node + Playwright)")
