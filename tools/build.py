# Builds the static pages of the BSAS prototype from one shared header/footer.
import pathlib, html, re, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from links_data import LINKS
# Writes the finished pages into the site/ folder next to this tools/ folder.
OUT = pathlib.Path(__file__).resolve().parent.parent / "site"

# While the new site lives on the test address, keep this True: search engines are told
# not to list it and the footer says "Test site". Set to False on launch day, then re-run.
TEST_SITE = True
ROBOTS = "noindex, nofollow" if TEST_SITE else "index, follow"
STAMP = " · Test site" if TEST_SITE else ""

NAV = [("events.html","Events"),"SKY",("gallery.html","Gallery"),("about.html","About"),"RESOURCES","INVOLVED",
       "MEMBERS",("contact.html","Contact")]
# "The Sky" menu item opens a small chooser with these three pages.
SKY_MENU = [("index.html#tonight","Tonight's sky","What's up from Nashville tonight"),
            ("sky.html","Sky this month","Moon phases, planets, meteor showers and more"),
            ("clearsky.html","Clear Sky","Will it be clear enough to observe?")]

RESOURCES_MENU = [("faq.html","FAQ","Answers for new visitors and beginners"),
                  ("links.html","Links","Handy astronomy tools, simulators and sites")]
INVOLVED_MENU = [("volunteer.html","Volunteer","Offer your time and skills to the club"),
                 ("outreach.html","Request an event","Ask BSAS to bring a telescope or a speaker to your group"),
                 ("meet-us.html","Meet us","Meetings, star parties, and a place to send feedback")]

# "Members" is a split item: the word goes to the members page, the arrow opens this list so people can skip it.
# Entries marked "admin" are only shown (by core.js) to signed-in people with a site job; "ext" opens in a new tab.
MEMBERS_MENU = [("Observe and Image",None,None,None),
                ("equipment.html","Loaner equipment","Browse and reserve club gear",""),
                ("etiquette.html","Star party etiquette","Guidelines for star parties",""),
                ("members.html#permit","Natchez Trace permit","Download this year's permit",""),
                ("Community",None,None,None),
                ("profile.html","My profile","Photo, bio and what others see",""),
                ("directory.html","Member directory","Find fellow members",""),
                ("share-photo.html","Share a photo","Add to the members' gallery",""),
                ("https://groups.google.com/g/bsasnashville","BSAS Google Group","Member discussion","ext"),
                ("Admin",None,None,"admin"),
                ("admin.html","Site Admin","Manage the site's pages and content","admin")]

def members_drop(active):
    items = ""
    for h,t,d,f in MEMBERS_MENU:
        if t is None:
            items += f'<div class="drop-head"{" data-admin-only" if f=="admin" else ""}>{h}</div>'
        else:
            ext = ' target="_blank" rel="noopener"' if f=="ext" else ""
            adm = " data-admin-only" if f=="admin" else ""
            cur = ' aria-current="page"' if h==active else ""
            items += f'<a href="{h}"{ext}{adm}{cur}><b>{t}</b><span>{d}</span></a>'
    cur = ' class="current"' if active=="members.html" else ""
    return (f'<details class="nav-drop nav-members"><summary{cur}><a href="members.html"{" aria-current=\"page\"" if active=="members.html" else ""}>Members</a></summary>'
            f'<div class="drop-panel">{items}</div></details>')

def drop_menu(label, menu, active):
    cur = any(h==active for h,_,_ in menu)
    items = "".join(f'<a href="{h}"{" aria-current=\"page\"" if h==active else ""}><b>{t}</b><span>{d}</span></a>' for h,t,d in menu)
    return (f'<details class="nav-drop"><summary{" class=\"current\"" if cur else ""}>{label}</summary>'
            f'<div class="drop-panel">{items}</div></details>')

DROPS = {"SKY":("The Sky",SKY_MENU),"RESOURCES":("Resources",RESOURCES_MENU),"INVOLVED":("Get involved",INVOLVED_MENU)}

LOGO = '<img class="logo-img" src="assets/img/bsas-logo.webp" width="48" height="48" alt="">'

def head(title, active, desc="Barnard-Seyfert Astronomical Society: Nashville's amateur astronomy club since 1928. Free public star parties, monthly meetings, and help with your first telescope."):
    links = "".join(members_drop(active) if n=="MEMBERS" else drop_menu(*DROPS[n][:1],DROPS[n][1],active) if n in DROPS else f'<a href="{n[0]}"{" aria-current=\"page\"" if n[0]==active else ""}>{n[1]}</a>' for n in NAV)
    return f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="{ROBOTS}">
<meta name="description" content="{html.escape(desc)}">
<meta name="theme-color" content="#07080f">
<title>{html.escape(title)}</title>
<link rel="icon" type="image/png" href="assets/img/favicon.png">
<link rel="apple-touch-icon" href="assets/img/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wght@400;600;800&family=Source+Sans+3:wght@400;600;700&family=JetBrains+Mono:wght@500&display=swap">
<link rel="stylesheet" href="assets/css/site.css">
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="site-head"><div class="wrap">
  <a class="logo" href="index.html">{LOGO}<span class="logo-text"><b>Barnard-Seyfert Astronomical Society</b><em>Nashville · since 1928</em></span></a>
  <button type="button" class="search-btn" data-index="assets/data/search-index.js" aria-label="Search the site" title="Search the site (press /)" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 3a7 7 0 0 1 5.6 11.2l5.1 5.1-1.4 1.4-5.1-5.1A7 7 0 1 1 10 3zm0 2a5 5 0 1 0 0 10 5 5 0 0 0 0-10z"/></svg><span>Search</span></button>
  <button class="menu-btn" aria-expanded="false" aria-controls="site-nav">&#9776; Menu</button>
  <nav id="site-nav" aria-label="Main">{links}<a class="join-link" href="join.html"{" aria-current=\"page\"" if active=="join.html" else ""}>Join</a></nav>
</div></header>
<main id="main">
'''

FOOT = f'''</main>
<footer class="site-foot"><div class="wrap">
  <div class="cols">
    <div><span class="k">Proud member of</span>
      <div class="aff"><a href="https://www.astroleague.org/" target="_blank" rel="noopener">Astronomical League</a><a href="https://darksky.org/" target="_blank" rel="noopener">DarkSky International</a><a href="https://nightsky.jpl.nasa.gov/" target="_blank" rel="noopener">NASA Night Sky Network</a></div>
      <span class="k" style="margin-top:18px">Partners</span>
      <div class="aff"><a href="https://dyer.vanderbilt.edu/" target="_blank" rel="noopener">Vanderbilt Dyer Observatory</a><a href="https://www.nashville.gov/departments/parks" target="_blank" rel="noopener">Nashville Parks</a><a href="https://tnstateparks.com/" target="_blank" rel="noopener">Tennessee State Parks</a></div>
    </div>
    <div><span class="k">Follow BSAS</span>
      <div class="soc">
        <a href="https://www.facebook.com/bsasnashville" aria-label="BSAS on Facebook" target="_blank" rel="noopener"><svg viewBox="0 0 24 24"><path d="M14 8h3V4h-3c-2.8 0-4 1.8-4 4.3V10H7v4h3v8h4v-8h3l.6-4H14V8.6c0-.4.3-.6.7-.6z"/></svg></a>
        <a href="https://x.com/BSASNashville" aria-label="BSAS on X" target="_blank" rel="noopener"><svg viewBox="0 0 24 24"><path d="M17.8 3h3.1l-6.8 7.8L22 21h-6.3l-4.9-6.4L5.2 21H2.1l7.3-8.3L1.8 3h6.4l4.4 5.9L17.8 3zm-1.1 16.2h1.7L7.2 4.7H5.4l11.3 14.5z"/></svg></a>
        <a href="https://www.instagram.com/bsasnashville/" aria-label="BSAS on Instagram" target="_blank" rel="noopener"><svg viewBox="0 0 24 24"><path d="M12 7.3a4.7 4.7 0 1 0 0 9.4 4.7 4.7 0 0 0 0-9.4zm0 7.7a3 3 0 1 1 0-6 3 3 0 0 1 0 6zm6-7.9a1.1 1.1 0 1 1-2.2 0 1.1 1.1 0 0 1 2.2 0zM12 4c2.6 0 2.9 0 3.9.1 2.6.1 3.9 1.4 4 4 .1 1 .1 1.3.1 3.9s0 2.9-.1 3.9c-.1 2.6-1.4 3.9-4 4-1 .1-1.3.1-3.9.1s-2.9 0-3.9-.1c-2.6-.1-3.9-1.4-4-4C4 14.9 4 14.6 4 12s0-2.9.1-3.9c.1-2.6 1.4-3.9 4-4C9.1 4 9.4 4 12 4zm0-2C9.3 2 9 2 7.9 2.1 4.3 2.2 2.2 4.3 2.1 7.9 2 9 2 9.3 2 12s0 3 .1 4.1c.1 3.6 2.2 5.7 5.8 5.8 1.1.1 1.4.1 4.1.1s3 0 4.1-.1c3.6-.1 5.7-2.2 5.8-5.8.1-1.1.1-1.4.1-4.1s0-3-.1-4.1c-.1-3.6-2.2-5.7-5.8-5.8C15 2 14.7 2 12 2z"/></svg></a>
        <a href="https://www.youtube.com/@bsasnashville_astro" aria-label="BSAS on YouTube" target="_blank" rel="noopener"><svg viewBox="0 0 24 24"><path d="M23 7.2a3 3 0 0 0-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.9.5A3 3 0 0 0 1 7.2 31 31 0 0 0 .5 12 31 31 0 0 0 1 16.8a3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .5-4.8 31 31 0 0 0-.5-4.8zM9.8 15V9l5.7 3-5.7 3z"/></svg></a>
      </div>
      <a class="btn btn-gold" data-paypal-donate href="donate.html">Donate to BSAS</a>
    </div>
    <div><span class="k">Visit and join</span>
      <ul class="foot-links"><li><a href="about.html">About BSAS</a></li><li><a href="events.html">Events calendar</a></li><li><a href="live.html">Watch meetings live</a></li><li><a href="faq.html">FAQ for newcomers</a></li><li><a href="join.html">Join BSAS</a></li><li><a href="volunteer.html">Volunteer</a></li><li><a href="outreach.html">Request an event</a></li><li><a href="clearsky.html">Clear Sky Chart</a></li><li><a href="links.html">Astronomy links</a></li><li><a href="gallery.html">Members' photo gallery</a></li><li><a href="loaners.html">Loaner equipment</a></li><li><a href="members.html">Members sign-in</a></li><li><a href="hatch.html">90th anniversary poster</a></li><li><a href="contact.html">Contact</a></li></ul>
    </div>
  </div>
  <div class="foot-base"><span>info@bsasnashville.com · P.O. Box 150713, Nashville, TN 37215-0713</span><span>&copy; <span id="year">2026</span> Barnard-Seyfert Astronomical Society{STAMP}</span></div>
</div></footer>
<script src="assets/js/config.js"></script>
<script src="assets/js/sample-events.js"></script>
<script src="assets/js/core.js"></script>
<script src="assets/js/search.js"></script>
'''

def page(name, title, active, body, scripts=(), desc=None):
    s = "".join(f'<script src="{x}"></script>\n' for x in scripts)
    txt = (head(title, active, desc) if desc else head(title, active)) + body + FOOT + s + "</body>\n</html>\n"
    (OUT/name).write_text(txt, encoding="utf-8")

def pagehead(eyebrow, h1, lead):
    return f'<div class="page-head"><div class="wrap"><div class="eyebrow">{eyebrow}</div><h1>{h1}</h1><p>{lead}</p></div></div>\n'

SKY_SCRIPTS = ["assets/vendor/astronomy.browser.min.js","assets/vendor/satellite.min.js","assets/data/iss-tle.js","assets/data/deep-sky.js","assets/js/sky.js"]

# ---------------- Home ----------------
home = '''<div id="hero-slot"><section class="hero-show"><div class="wrap"><div class="badge">90 years under Nashville skies</div><h1>The sky has been our meeting place since 1928.</h1><p class="lead">Free public star parties, monthly talks, and a community that will help you find your first galaxy.</p><div class="btns"><a class="btn btn-gold" href="faq.html">Start here: your first night out</a><a class="btn btn-ghost" href="events.html">See upcoming events</a></div></div></section></div>

<section class="band" aria-labelledby="coming-h"><div class="wrap">
  <div class="sec-head"><h2 id="coming-h">Coming events</h2><span class="src" id="coming-src">Club Google Calendar</span></div>
  <div id="coming-list"><noscript><p>Turn on JavaScript to see the live calendar, or <a href="events.html">open the events page</a>.</p></noscript><p class="loading">Loading the calendar…</p></div>
  <p style="margin:14px 0 0"><a href="events.html">All events and the cancellation policy &rarr;</a></p>
</div></section>

<section class="band" aria-label="Join and donate"><div class="wrap">
  <div class="join-banner"><p><b>Like what you see?</b> Join BSAS, from $15 a year.</p><div class="btns"><a class="btn btn-gold" href="join.html">Join BSAS</a><a class="btn btn-ghost" data-paypal-donate href="donate.html">Donate</a></div></div>
  <div class="join-banner loan-banner"><p><b>Try before you buy.</b> Members can borrow telescopes, binoculars and more from the club.</p><div class="btns"><a class="btn btn-ghost" href="loaners.html">See loaner equipment</a></div></div>
</div></section>

<section class="band" id="tonight" aria-labelledby="tonight-h"><div class="wrap">
  <div class="sky-grid">
    <div class="tsky"><h3 id="tonight-h">Tonight's sky <span class="src" id="tonight-when">Nashville</span></h3><div id="tsky-body"><p class="loading">Working out tonight's sky…</p></div></div>
    <div class="skyev"><h3>Coming up in the sky <span class="src" id="skyev-month"></span></h3><ul id="skyev-list"><li class="loading">Working it out…</li></ul><p class="skyev-more"><a href="sky.html">Everything in the sky this month: occultations, comets, asteroids, Jupiter's moons &rarr;</a></p></div>
  </div>
</div></section>

<section class="band" id="photo" aria-labelledby="photo-h"><div class="wrap">
  <div class="potm">
    <figure><a href="gallery.html" aria-label="Open the members' gallery"><img id="potm-img" alt="Photo of the month" width="960" height="568" loading="lazy"></a></figure>
    <div><div class="eyebrow" id="potm-month">Photo of the month</div><h2 id="photo-h">Photo of the month</h2><p class="muted" id="potm-text"></p><p class="btns"><a class="btn btn-gold" href="gallery.html">See the members' gallery</a> <a class="btn btn-ghost" id="potm-full" href="#" target="_blank" rel="noopener" hidden>Full size</a></p><p class="small"><a href="share-photo.html">Members: share your astrophoto &rarr;</a></p></div>
  </div>
</div></section>

<section class="band" id="history" aria-labelledby="hist-h"><div class="wrap">
  <div class="sec-head"><h2 id="hist-h">90 years under Nashville skies</h2><span class="src">Club history</span></div>
  <div class="timeline"><div><b>1928</b>Club founded in Nashville</div><div><b>1950s</b>Milestone <span class="sample">(sample)</span></div><div><b>1983</b>Incorporated as a Tennessee nonprofit</div><div><b>2000s</b>The Eclipse newsletter goes online</div><div><b>2026</b>90 years, and a Hatch Show poster to mark it</div></div>
  <p class="small muted" style="margin-top:12px">Milestones marked sample are for the club historian to fill in.</p>
</div></section>
'''
page("index.html","Barnard-Seyfert Astronomical Society · Nashville amateur astronomy since 1928","index.html",home, SKY_SCRIPTS+["assets/js/occult.js","assets/js/skyfeed.js","assets/js/photos.js","assets/js/home.js"])

# ---------------- Sky this month ----------------
# Filled in by assets/js/sky-page.js (computed events, Jupiter) occult.js (occultations) and skyfeed.js (comets and asteroids from the Sky Events calendar).
sky = pagehead("Night sky","Sky this month","Moon phases, planets, meteor showers, eclipses, occultations, comets, asteroids and Jupiter's moons, worked out for Nashville.") + \
'''<div class="content"><div class="wrap">
  <div class="sky-monthnav"><a id="sky-prev" href="#">&larr;</a><h2 id="sky-month">This month</h2><a id="sky-next" href="#">&rarr;</a></div>
  <div class="filters" id="sky-filters" role="group" aria-label="Filter sky events"></div>
  <div class="skyev sky-full"><ul id="sky-list"><li class="loading">Working it out…</li></ul><p class="src" style="margin:12px 0 0">Worked out for Nashville in your browser</p></div>

  <section class="inview-sec" aria-labelledby="inview-h">
    <h2 id="inview-h">Comets and asteroids in view <span class="src" id="inview-when"></span></h2>
    <div id="inview-body"><p class="loading">Loading the list…</p></div>
    <p class="small muted" style="margin-top:8px">Magnitude is brightness: smaller is brighter. Comets are fuzzy, so they need a darker sky than a star of the same number.</p>
  </section>

  <section class="jup" aria-labelledby="jup-h">
    <h2 id="jup-h">Jupiter's moons and Great Red Spot</h2>
    <p class="muted">Through a small telescope you can watch Jupiter's four big moons (Io, Europa, Ganymede, Callisto) cross in front of the planet, cast black shadows on its clouds, and slip behind it or into its shadow. Times are for Nashville and only shown when Jupiter is well up in a dark sky. The Great Red Spot is easiest to see for about an hour either side of the time it crosses the middle of the disk.</p>
    <div id="jup-body"><p class="loading">Working out Jupiter's moons…</p></div>
    <p class="small muted" style="margin-top:10px">Great Red Spot times assume it sits at longitude <span id="jup-grs">about 100°</span> (System II). It drifts slowly, so times can be 10 to 20 minutes off; the setting is in config.js.</p>
  </section>

  <section class="rare" aria-labelledby="rare-h">
    <h2 id="rare-h">Rare events ahead, seen from Nashville</h2>
    <ul id="rare-list" class="rare-list"><li class="loading">Working it out…</li></ul>
  </section>

  <p class="small muted" style="margin-top:26px">Worked out in your browser with <a href="https://github.com/cosinekitty/astronomy" target="_blank" rel="noopener">Astronomy Engine</a>. Comet list from <a href="https://cobs.si/" target="_blank" rel="noopener">COBS, the Comet Observation Database</a>; asteroid list from <a href="https://ssd.jpl.nasa.gov/" target="_blank" rel="noopener">NASA JPL Solar System Dynamics</a>; both copied nightly. Want the weather too? See the <a href="clearsky.html">Clear Sky Chart</a>.</p>
</div></div>
'''
page("sky.html","Sky this month · BSAS","sky.html",sky,["assets/vendor/astronomy.browser.min.js","assets/js/sky.js","assets/js/occult.js","assets/js/jupiter.js","assets/js/skyfeed.js","assets/js/sky-page.js"],
     desc="What's in the night sky over Nashville this month: moon phases, planets, meteor showers, eclipses, occultations, comets, asteroids and Jupiter's moons.")

# ---------------- Events list ----------------
events = pagehead("Events","Star parties, meetings and more","BSAS star parties and monthly meetings are free, open to the public and require no registration. Other events on this page that are not hosted by BSAS may require registration or a ticket, so follow their links for specific information. Weather-dependent events get an ON, WEATHER CHECK or CANCELLED word by <span id=\"status-lead\">3 hours</span> before they start.") + '''
<div class="content"><div class="wrap">
  <div class="filters" role="group" aria-label="Filter events">
    <button type="button" data-f="all" aria-pressed="true">All</button>
    <button type="button" data-f="observing">Star parties</button>
    <button type="button" data-f="meeting">Meetings</button>
    <button type="button" data-f="other">Other events</button>
    <button type="button" data-f="members">Member only</button>
  </div>
  <div id="events-all"><p class="loading">Loading the calendar…</p></div>
  <p class="src" id="events-src" style="margin-top:16px"></p>
  <div class="cards" style="margin-top:30px">
    <div class="card"><h3>Cancellation policy</h3><p class="muted" style="margin:0">Clouds happen. For star parties we set the status in the club calendar a few hours before the start (the exact time shows on each event): <span class="status go">ON</span> <span class="status watch">WEATHER CHECK</span> <span class="status off">CANCELLED</span>. Meetings go ahead whatever the weather.</p></div>
    <div class="card"><h3>Put it on your phone</h3><p class="muted">Subscribe to the club calendar and changes, including cancellations, show up on your phone by themselves.</p><p class="btns" style="margin:0"><a class="btn btn-ghost" id="sub-google" href="#" target="_blank" rel="noopener">Google Calendar</a><a class="btn btn-ghost" id="sub-ics" href="#">iPhone / Outlook</a></p></div>
    <div class="card"><h3>Will it be clear?</h3><p class="muted">The Clear Sky Chart forecasts cloud cover, transparency and seeing for Nashville, hour by hour.</p><a class="btn btn-ghost" href="clearsky.html">Nashville Clear Sky Chart</a></div>
    <div class="card"><h3>Where the events come from</h3><p class="muted" style="margin:0"><span class="tag-bsas" style="margin:0">BSAS</span> events are the club's official meetings and star parties (also listed on NASA's Night Sky Network and copied in every night). <span class="tag-nonbsas" style="margin:0">NON-BSAS</span> events are run by another group, such as a state park, with BSAS members taking part. <span class="tag-member" style="margin:0">MEMBER ONLY</span> events are shown only to signed-in members.</p></div>
  </div>
  <h2 style="margin-top:34px">More astronomy around Middle Tennessee</h2>
  <ul class="link-list">
    <li><a href="https://dyer.vanderbilt.edu/" target="_blank" rel="noopener">Vanderbilt Dyer Observatory</a></li>
    <li><a href="https://www.adventuresci.org/events-programs/sudekum-planetarium" target="_blank" rel="noopener">Sudekum Planetarium</a></li>
    <li><a href="https://w1.mtsu.edu/observatory/star_parties.php" target="_blank" rel="noopener">MTSU star parties</a></li>
    <li><a href="http://www.cumberlandastronomicalsociety.org/events.html" target="_blank" rel="noopener">Cumberland Astronomical Society</a></li>
    <li><a href="https://skyandtelescope.org/observing/" target="_blank" rel="noopener">Sky &amp; Telescope: this week's sky</a></li>
    <li><a href="https://www.imo.net/resources/calendar/" target="_blank" rel="noopener">Meteor shower calendar (IMO)</a></li>
  </ul>
</div></div>
<script>
document.addEventListener("DOMContentLoaded",function(){var id=BSAS_CONFIG.events.google.calendarId;if(!id)return;
document.getElementById("sub-google").href="https://calendar.google.com/calendar/render?cid="+encodeURIComponent(id);
document.getElementById("sub-ics").href="webcal://calendar.google.com/calendar/ical/"+encodeURIComponent(id)+"/public/basic.ics";});
</script>
'''
page("events.html","Events · BSAS","events.html",events,["assets/js/events-page.js"])

# ---------------- Event detail ----------------
event = '''<div class="content"><div class="wrap" id="event-root"><p class="loading">Loading event…</p></div></div>
'''
page("event.html","Event · BSAS","events.html",event,SKY_SCRIPTS+["assets/js/event-page.js"])

# ---------------- Watch live (monthly meeting stream) ----------------
# The player and the "on now / next meeting" text are filled in by assets/js/live.js.
live = pagehead("Monthly meetings", "Watch the meeting live",
  "We stream our monthly member meetings on YouTube. Watch here while a meeting is on: no account needed, visitors welcome.") + \
'''<div class="content"><div class="wrap" style="max-width:980px">
  <div id="live-status" class="live-status"><p class="loading">Checking the club calendar…</p></div>
  <div id="live-player" class="live-player" hidden></div>
  <div class="btns" style="margin-top:18px"><a class="btn btn-ghost" id="live-yt" href="https://www.youtube.com/@bsasnashville_astro/live" target="_blank" rel="noopener">Open on YouTube</a><a class="btn btn-ghost" id="live-past" href="https://www.youtube.com/@bsasnashville_astro/streams" target="_blank" rel="noopener">Past meetings</a><a class="btn btn-ghost" href="events.html">Meeting dates</a></div>
  <p class="small muted" style="margin-top:14px">Watching on a phone or TV? Open on YouTube for the best picture, chat, and casting.</p>
</div></div>
'''
page("live.html","Watch the meeting live · BSAS","live.html",live,["assets/js/live.js"],
     desc="Watch the Barnard-Seyfert Astronomical Society's monthly meeting live, streamed on YouTube.")

# ---------------- FAQ ----------------
# Built-in copy of the questions (tools/faq_data.py). The live list comes from the "Website: FAQ"
# Google Sheet (config.js faq.sheetCsvUrl); this copy only shows if the Sheet can't be read.
# The built-in HTML is drawn by the page's own script (assets/js/faq.js, run here with Node) so the
# two can never look different.
from faq_data import FAQ
import json, subprocess
_faq_rows = [["Group","Question","Short answer","Full answer"]] + [list(r) for r in FAQ]
_faq_html = subprocess.run(["node","-e","const F=require(process.argv[1]);let d='';process.stdin.on('data',c=>d+=c).on('end',()=>process.stdout.write(F.render(F.toGroups(JSON.parse(d)))))",
                            str(OUT/"assets/js/faq.js")], input=json.dumps(_faq_rows), capture_output=True, text=True, check=True).stdout
faq = pagehead("FAQ","Questions newcomers ask","Short answers to what people ask most before their first night out. Click a question for more.") + \
  '<div class="content"><div class="wrap"><div class="prose faq"><div id="faq-list">' + _faq_html + '</div>' + \
  '<div class="stub"><b>Draft:</b> answers are drafts for the board to confirm.</div></div></div></div>\n'
page("faq.html","FAQ · BSAS","faq.html",faq,scripts=["assets/js/faq.js"])

# ---------------- Volunteer ----------------
vol = pagehead("Volunteer","Lend a hand","A few hours here and there keeps star parties welcoming and the calendar current. No experience needed.") + '''<div class="content"><div class="wrap">
<div class="cards">
 <div class="card"><h3>Star party greeter</h3><p class="muted">Welcome newcomers at the edge of the field, explain red-light etiquette, and point them to the telescopes.</p></div>
 <div class="card"><h3>Calendar backup</h3><p class="muted">Set the ON / WEATHER CHECK / CANCELLED word in the club calendar when the calendar admin is away. Takes a minute.</p></div>
 <div class="card"><h3>Outreach helper</h3><p class="muted">Bring a telescope (or just yourself) to school, library and scout events around Nashville.</p></div>
</div>
<p><a class="btn btn-primary" href="volunteer-form.html">Tell us you'd like to help</a></p>
<div class="stub"><b>Draft:</b> roles are examples from the proposal.</div>
</div></div>
'''
page("volunteer.html","Volunteer · BSAS","volunteer.html",vol)

# ---------------- Volunteer form (public; the script saves it to a Sheet and emails the Volunteer email address) ----------------
volform = pagehead("Volunteer","Tell us you'd like to help","Star parties, outreach, the calendar, the website: there is room for everyone. Tell us a little about you and how you'd like to help, and a BSAS member will get back to you.") + '''<div class="content"><div class="wrap"><div class="prose">
<div id="volunteer-app">
<form id="volunteer-form" class="offer-form" novalidate>
  <div class="row2">
    <label>Your name<input name="name" autocomplete="name" maxlength="100" required></label>
    <label>Email<input name="email" type="email" autocomplete="email" maxlength="120" required></label>
  </div>
  <div class="row2">
    <label><span>Phone <span class="muted">(optional)</span></span><input name="phone" type="tel" autocomplete="tel" maxlength="40"></label>
    <fieldset><legend>Are you a BSAS member?</legend>
      <label class="check"><input type="radio" name="member" value="yes"> Yes</label>
      <label class="check"><input type="radio" name="member" value="no"> Not yet</label>
    </fieldset>
  </div>
  <fieldset><legend>How would you like to help? <span class="muted">(pick any)</span></legend>
    <label class="check"><input type="checkbox" name="ways" value="greeter"> Star party greeter</label>
    <label class="check"><input type="checkbox" name="ways" value="calendar"> Calendar backup</label>
    <label class="check"><input type="checkbox" name="ways" value="outreach"> Outreach helper (schools, libraries, scouts)</label>
    <label class="check"><input type="checkbox" name="ways" value="setup"> Setup and teardown at events</label>
    <label class="check"><input type="checkbox" name="ways" value="website"> Website or photos</label>
    <label class="check"><input type="checkbox" name="ways" value="meetings"> Meetings (hosting, snacks, video)</label>
    <label class="check"><input type="checkbox" name="ways" value="other"> Something else (tell us below)</label>
  </fieldset>
  <label><span>When are you usually free? <span class="muted">(optional)</span></span><input name="availability" maxlength="300" placeholder="For example, weekend evenings, or one Saturday a month"></label>
  <label><span>Skills or gear you could bring <span class="muted">(optional)</span></span><textarea name="skills" rows="3" maxlength="600" placeholder="A telescope, a truck, photography, teaching, web skills, anything"></textarea></label>
  <label><span>Anything else we should know? <span class="muted">(optional)</span></span><textarea name="notes" rows="4" maxlength="1500"></textarea></label>
  <div class="hp" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden"><label>Leave this empty<input name="website" tabindex="-1" autocomplete="off"></label></div>
  <button class="btn btn-gold" type="submit">Send</button>
  <p class="m-msg" id="volunteer-msg" role="status" aria-live="polite"></p>
  <p class="small muted">No experience is needed, and you don't have to be a member to help. A BSAS member will reply by email. We only use what you send to answer you.</p>
</form>
</div>
</div></div></div>
<noscript><div class="wrap"><p class="stub">The form needs JavaScript. Please <a href="mailto:info@bsasnashville.com">email us</a> instead.</p></div></noscript>
'''
page("volunteer-form.html","Tell us you'd like to help · BSAS","volunteer-form.html",volform,scripts=["assets/js/volunteer-form.js"])


# ---------------- Outreach request (public form; the script saves it to a Sheet and emails the outreach officer) ----------------
outreach = pagehead("Outreach","Request an event","Schools, scouts, libraries, churches, neighborhoods and clubs: tell us what you have in mind and a BSAS member will get back to you. Our outreach is free and run by volunteers.") + '''<div class="content"><div class="wrap"><div class="prose">
<div id="outreach-app">
<form id="outreach-form" class="offer-form" novalidate>
  <div class="row2">
    <label>Group or organization<input name="group" autocomplete="organization" maxlength="120" required></label>
    <label>Your name<input name="contact" autocomplete="name" maxlength="100" required></label>
  </div>
  <div class="row2">
    <label>Email<input name="email" type="email" autocomplete="email" maxlength="120" required></label>
    <label><span>Phone <span class="muted">(optional)</span></span><input name="phone" type="tel" autocomplete="tel" maxlength="40"></label>
  </div>
  <fieldset><legend>What would you like?</legend>
    <label class="check"><input type="radio" name="type" value="star party" checked> A star party (we bring telescopes; you bring the sky and the people)</label>
    <label class="check"><input type="radio" name="type" value="talk"> A speaker (we can present and/or discuss)</label>
    <label class="check"><input type="radio" name="type" value="other"> Something else (tell us below)</label>
  </fieldset>
  <div class="row2">
    <label>Preferred date<input name="date" type="date" required></label>
    <label><span>Preferred time <span class="muted">(optional)</span></span><input name="time" type="time"></label>
  </div>
  <label>Where is it?<input name="location" maxlength="250" placeholder="Address or the name of the place" autocomplete="street-address" required></label>
  <label><span>About how many people? <span class="muted">(optional)</span></span><input name="attendance" maxlength="40" placeholder="For example, 40 kids and parents"></label>
  <label><span>Anything else we should know? <span class="muted">(optional)</span></span><textarea name="notes" rows="5" maxlength="1500" placeholder="Ages, the occasion, other dates that work, whether there is a dark spot or a room for a talk"></textarea></label>
  <div class="hp" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden"><label>Leave this empty<input name="website" tabindex="-1" autocomplete="off"></label></div>
  <button class="btn btn-gold" type="submit">Send request</button>
  <p class="m-msg" id="outreach-msg" role="status" aria-live="polite"></p>
  <p class="small muted">A date is a wish, not a promise: members are volunteers, and a star party needs clear skies. We will reply by email to talk it through. We only use what you send to answer your request.</p>
</form>
</div>
<h2>What to expect</h2>
<ul>
<li><b>Star parties</b> work best after dark, with an open view of the sky. We will often suggest a backup date for clouds.</li>
<li><b>Talks</b> suit classrooms, libraries and meetings, for any age.</li>
<li>There is no charge. Donations are welcome but never expected.</li>
</ul>
</div></div></div>
<noscript><div class="wrap"><p class="stub">The form needs JavaScript. Please <a href="mailto:info@bsasnashville.com">email us</a> instead.</p></div></noscript>
'''
page("outreach.html","Request an event · BSAS","outreach.html",outreach,scripts=["assets/js/outreach.js"])

# ---------------- Loaners (public description; the list and requests are behind members sign-in) ----------------
loan = pagehead("For members","Loaner equipment","Try a telescope at home before you buy one. BSAS members can borrow club telescopes, binoculars and other gear.") + '''<div class="content"><div class="wrap"><div class="prose">
<h2>What you can borrow</h2>
<p>The club keeps a small collection of equipment for members to use at home: telescopes for beginners and for more experienced observers, binoculars, and accessories. It's a good way to find out what suits you before spending money, or to try something new.</p>
<h2>How it works</h2>
<ol><li>Sign in to the members area to see the current list and what's available.</li><li>Request the item you'd like from there.</li><li>Pick it up, enjoy it for the loan period, and bring it back with all its parts.</li></ol>
<p><a class="btn btn-gold" href="equipment.html">Members: sign in to see and reserve equipment</a></p>
<p class="muted">Not a member yet? Membership starts at $15 a year. <a href="join.html">Join BSAS</a></p>
</div></div></div>
'''
page("loaners.html","Loaner equipment · BSAS","members.html",loan)

# ---------------- Members (sign-in and members-only content come from the club's Google script) ----------------
members = pagehead("Members","Members area","Borrow club equipment, get the Natchez Trace permit, and more. Sign in with the email the club has for you.") + '''<div class="content"><div class="wrap">
<div id="members-app"><noscript><p>Turn on JavaScript to sign in.</p></noscript><p class="loading">Loading…</p></div>
</div></div>
'''
page("members.html","Members · BSAS","members.html",members,scripts=["assets/js/members.js"])

# ---------------- Gallery (photos come from the club's Google script; see apps-script/photos.gs) ----------------
gallery = pagehead("Members' gallery","Photo gallery","Photos from BSAS members and the club: astrophotos from backyards, dark-sky sites and star parties, plus pictures of club events. Click a photo to see it big.") + '''<div class="content"><div class="wrap">
<p class="btns"><a class="btn btn-gold" href="share-photo.html">Members: share your photo</a> <a class="btn btn-ghost" href="index.html#photo">This month's Photo of the month</a></p>
<div id="gallery-app"><noscript><p>Turn on JavaScript to see the gallery.</p></noscript><p class="loading">Loading the gallery…</p></div>
<dialog id="gal-box" class="lightbox" aria-label="Photo">
  <form method="dialog"><button class="popup-x" aria-label="Close">&times;</button></form>
  <div class="lb-img"></div>
  <div class="lb-row"><button type="button" class="btn btn-ghost lb-prev" aria-label="Previous photo">&larr;</button><div class="lb-text"></div><button type="button" class="btn btn-ghost lb-next" aria-label="Next photo">&rarr;</button></div>
</dialog>
</div></div>
'''
page("gallery.html","Photo gallery · BSAS","gallery.html",gallery,scripts=["assets/js/members.js","assets/js/photos.js","assets/js/gallery.js"])

share = pagehead("Members' gallery","Share a photo","Add an astrophoto or a photo from a club event to the gallery. The Photo Admin picks each month's Photo of the month from here.") + '''<div class="content"><div class="wrap">
<div id="share-app"><noscript><p>Turn on JavaScript to share a photo.</p></noscript><p class="loading">Loading…</p></div>
</div></div>
'''
page("share-photo.html","Share a photo · BSAS","gallery.html",share,scripts=["assets/js/members.js","assets/js/photos.js","assets/js/share-photo.js"])

# ---------------- Member profiles and directory (members only; see apps-script/profiles.gs) ----------------
prof = pagehead("Members","My profile","Tell other members a little about you. Everything is optional, and you choose what is shown. Your profile is only ever visible to signed-in members.") + '''<div class="content"><div class="wrap">
<div id="profile-app"><noscript><p>Turn on JavaScript to edit your profile.</p></noscript><p class="loading">Loading…</p></div>
</div></div>
'''
page("profile.html","My profile · BSAS","members.html",prof,scripts=["assets/js/members.js","assets/js/profile.js"])

directory = pagehead("Members","Member directory","Meet your fellow BSAS members. Only profiles their owners chose to share are listed, and only signed-in members can see this page.") + '''<div class="content"><div class="wrap">
<div id="directory-app"><noscript><p>Turn on JavaScript to see the directory.</p></noscript><p class="loading">Loading…</p></div>
</div></div>
'''
page("directory.html","Member directory · BSAS","members.html",directory,scripts=["assets/js/members.js","assets/js/directory.js"])

# ---------------- Equipment page and reservations (members only; see apps-script/equipment.gs) ----------------
equip = pagehead("Members","Loaner equipment","Borrow club telescopes, binoculars and other gear. Choose an item to reserve it.") + '''<div class="content"><div class="wrap">
<div id="equipment-app"><noscript><p>Turn on JavaScript to see the equipment.</p></noscript><p class="loading">Loading…</p></div>
</div></div>
'''
page("equipment.html","Loaner equipment · BSAS","members.html",equip,scripts=["assets/js/members.js","assets/js/equipment.js"])

# ---------------- Star party etiquette (members only; words come from a Sheet, see apps-script/etiquette.gs) ----------------
etiq = pagehead("Members","Etiquette and Guidelines for BSAS Star Parties","How we share the field: what to bring, when to arrive, and the things that help every star party go smoothly. Members only.") + '''<div class="content"><div class="wrap">
<div id="etiquette-app"><noscript><p>Turn on JavaScript to read the guidelines.</p></noscript><p class="loading">Loading…</p></div>
</div></div>
'''
page("etiquette.html","Star party etiquette · BSAS","members.html",etiq,scripts=["assets/js/members.js","assets/js/etiquette.js"])

# ---------------- Clear Sky Chart (public) ----------------
clearsky = pagehead("Will it be clear?","Clear Sky Chart","The astronomer's forecast for Nashville: cloud cover, transparency and seeing, hour by hour for the next two days.") + '''<div class="content"><div class="wrap">
<div class="csc"><a href="https://www.cleardarksky.com/c/NashTEkey.html" target="_blank" rel="noopener"><img src="https://www.cleardarksky.com/c/NashTEcsk.gif?c=468038" alt="Clear Sky Chart for Nashville, Tennessee: hour-by-hour forecast of cloud cover, transparency, seeing, darkness, wind, humidity and temperature" width="1284" height="408" loading="lazy"></a></div>
<p class="csc-help"><button class="btn btn-ghost" type="button" data-open="csc-key">How to read the chart</button> <a class="btn btn-ghost" href="events.html?filter=star-parties">Upcoming star parties</a></p>
<dialog id="csc-key" class="popup" aria-labelledby="csc-key-h">
  <form method="dialog"><button class="popup-x" aria-label="Close">&times;</button></form>
  <h2 id="csc-key-h">How to read the Clear Sky Chart</h2>
  <p>Each column is one hour, starting now. In the top rows, <b>darker blue is better</b>:</p>
  <ul><li><b>Cloud cover:</b> dark blue is clear, white is overcast.</li><li><b>Transparency:</b> how clear the air is. It matters most for faint galaxies and nebulae.</li><li><b>Seeing:</b> how steady the air is. It matters most for the moon, planets and double stars.</li><li><b>Darkness:</b> black is a dark sky. Moonlight and twilight show as blue to white.</li></ul>
  <p>Click the chart for the full key and the forecast details. Charts are made by Attilla Danko at <a href="https://www.cleardarksky.com/" target="_blank" rel="noopener">ClearDarkSky.com</a> from Canadian Meteorological Centre forecasts.</p>
</dialog>
<script>
document.addEventListener("click",function(e){var b=e.target.closest("[data-open]");if(!b)return;var d=document.getElementById(b.getAttribute("data-open"));if(d&&d.showModal){d.showModal();}});
document.addEventListener("click",function(e){if(e.target.tagName==="DIALOG")e.target.close();});
</script>
<section class="band-in" aria-labelledby="now-h">
  <div class="sec-head"><h2 id="now-h">Right now: <span id="now-where">Nashville</span></h2>
    <span class="btns"><button class="btn btn-ghost" id="use-loc" type="button">Use my location</button><button class="btn btn-ghost" id="use-home" type="button" hidden>Back to Nashville</button></span></div>
  <p class="small muted" id="loc-note" role="status" aria-live="polite"></p>
  <div class="card" id="now-body"><p class="loading">Checking the sky…</p></div>
</section>
<section class="band-in" aria-labelledby="lp-h">
  <h2 id="lp-h">How dark is the sky there?</h2>
  <p class="muted">Light pollution from the 2025 atlas: black and blue are dark skies (about Bortle 1-3), green and yellow are rural to suburban, orange to white are city skies. Zoom out to find darker places to observe.</p>
  <div id="lp-map" class="lp-map" role="region" aria-label="Light pollution map"></div>
  <p class="small"><a href="https://djlorenz.github.io/astronomy/lp/colors.html" target="_blank" rel="noopener">What the colors mean</a> · <a id="lp-full" href="https://www.lightpollutionmap.info/" target="_blank" rel="noopener">Open a bigger light pollution map</a></p>
</section>
</div></div>
'''
page("clearsky.html","Clear Sky Chart · BSAS","clearsky.html",'<link rel="stylesheet" href="assets/vendor/leaflet/leaflet.css">\n'+clearsky,scripts=["assets/vendor/leaflet/leaflet.js","assets/js/skynow.js"])

# ---------------- Join ----------------
join = pagehead("Join and support","Join BSAS","Members keep star parties free for everyone, and get a lot back.") + '''<div class="content"><div class="wrap"><div class="prose">
<h2>Membership, per year</h2>
<div class="price-grid"><div class="price"><span class="k">Individual</span><b>$25</b>a year</div><div class="price"><span class="k">Family</span><b>$35</b>a year</div><div class="price"><span class="k">Senior</span><b>$20</b>a year, single or family</div><div class="price"><span class="k">Student</span><b>$15</b>a year</div></div>
<h2>How to join or renew</h2>
<ol>
<li><a href="https://nightsky.jpl.nasa.gov/club-apply.cfm?Club_ID=372&amp;ApplicantType=Public" target="_blank" rel="noopener">Create an account on NASA's Night Sky Network</a> and ask to join BSAS. That's where the club keeps its member list.</li>
<li>Pay with PayPal below (renewals too), or with cash or a check at any BSAS event.</li>
<li>Watch for a welcome email with your invitation to the members' Google Group.</li>
</ol>
<form class="paypal-form" action="https://www.paypal.com/cgi-bin/webscr" method="post" target="_top">
<input type="hidden" name="cmd" value="_s-xclick"><input type="hidden" name="hosted_button_id" value="36XW4RJQQDUFQ"><input type="hidden" name="on0" value="BSAS Membership"><input type="hidden" name="currency_code" value="USD">
<label for="os0">Membership</label>
<select id="os0" name="os0"><option value="Individual">Individual $25.00 USD</option><option value="Family">Family $35.00 USD</option><option value="Student">Student $15.00 USD</option><option value="Senior/Senior family">Senior/Senior family $20.00 USD</option></select>
<button class="btn btn-gold" type="submit">Pay with PayPal</button>
</form>
<h2>What members get</h2>
<ul>
<li>The members' Google discussion group</li>
<li>Free telescope help, from first light to advanced</li>
<li>Borrowing scopes and gear from the <a href="loaners.html">loaner program</a></li>
<li><i>The Eclipse</i>, the monthly club newsletter</li>
<li>Discounted <i>Astronomy</i> and <i>Sky &amp; Telescope</i> subscriptions</li>
<li>Membership in the Astronomical League, including its quarterly journal <i>The Reflector</i></li>
<li>A vote in BSAS elections</li>
<li>Private star parties, and reserved access to Dyer Observatory events</li>
</ul>
<h2>Magazine discounts</h2>
<p>To start or renew <i>Astronomy</i> or <i>Sky &amp; Telescope</i> at the club rate, sign in to your <a href="https://nightsky.jpl.nasa.gov/" target="_blank" rel="noopener">Night Sky Network</a> account and use the subscription links there.</p>
<p>Questions about membership? Email <a href="mailto:membership@bsasnashville.com">membership@bsasnashville.com</a>.</p>
</div></div></div>
'''
page("join.html","Join BSAS","join.html",join)


# ---------------- Meet us (ways to meet the club + public feedback form) ----------------
meet = pagehead("Meet us","Ways to meet BSAS","The easiest way to meet us is to show up. Everything below is free, and you don't have to be a member to come.") + '''<div class="content"><div class="wrap"><div class="prose">
<div class="cards" id="meet-next">
 <div class="card"><span class="k">Next meeting</span><p id="next-meeting" class="loading" style="margin:6px 0 0">Loading the calendar…</p></div>
 <div class="card"><span class="k">Next star party</span><p id="next-starparty" class="loading" style="margin:6px 0 0">Loading the calendar…</p></div>
</div>
<h2>Monthly meetings</h2>
<p>Unless the <a href="events.html?filter=meeting">calendar</a> says otherwise, BSAS meets on the <b>third Wednesday of each month</b> at <a href="https://warnerparks.org/" target="_blank" rel="noopener">Warner Park Nature Center</a>, 7311 Highway 100. Members or guest speakers talk about some part of astronomy or observing, and there is time to chat. Meetings are also streamed on Zoom for members and on <a href="live.html">YouTube</a>. <b>You don't have to be a member to come.</b></p>
<h2>Star parties</h2>
<p>BSAS runs free public star parties at parks around Nashville, often timed to a special sky event such as a lunar eclipse or a meteor shower. Members also lead star parties at area state parks, sharing telescopes with campers and visitors under darker skies. Bring your own telescope or just your eyes; red flashlights are best. Star parties depend on the weather, so each one gets an ON, WEATHER CHECK or CANCELLED word shortly before it starts. Check the <a href="events.html?filter=star-parties">upcoming star parties</a> before you go, and see the <a href="clearsky.html">Clear Sky Chart</a> for the forecast.</p>
<p>New to all this? <a href="faq.html">Start with the FAQ</a>. Want a star party or a speaker for your own group? <a href="outreach.html">Request an event</a>.</p>
<h2 id="feedback">Send us feedback</h2>
<p>Met us, or tried to? Tell us how we're doing. Pick what your message is about, and it goes to the right BSAS member.</p>
<div id="feedback-app">
<form id="feedback-form" class="offer-form" novalidate>
  <label>What is it about?
    <select name="category" required>
      <option value="">Choose one…</option>
      <option value="club">Club</option>
      <option value="members">Member(s)</option>
      <option value="website">Website</option>
      <option value="starparty">Star Party</option>
      <option value="event">Other Event</option>
      <option value="other">Something Else</option>
    </select>
  </label>
  <div class="row2">
    <label>Your name<input name="name" autocomplete="name" maxlength="100" required></label>
    <label>Email<input name="email" type="email" autocomplete="email" maxlength="120" required></label>
  </div>
  <label><span>Phone <span class="muted">(optional)</span></span><input name="phone" type="tel" autocomplete="tel" maxlength="40"></label>
  <label>Subject<input name="subject" maxlength="150" required></label>
  <label>Description<textarea name="message" rows="6" maxlength="3000" required></textarea></label>
  <div class="hp" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden"><label>Leave this empty<input name="website" tabindex="-1" autocomplete="off"></label></div>
  <button class="btn btn-gold" type="submit">Send feedback</button>
  <p class="m-msg" id="feedback-msg" role="status" aria-live="polite"></p>
  <p class="small muted">We only use what you send to answer you. If you'd like a reply, make sure your email address is right.</p>
</form>
</div>
</div></div></div>
<noscript><div class="wrap"><p class="stub">The form needs JavaScript. Please <a href="mailto:info@bsasnashville.com">email us</a> instead.</p></div></noscript>
'''
page("meet-us.html","Meet us · BSAS","meet-us.html",meet,scripts=["assets/js/meet-us.js"])

# ---------------- Contact ----------------
contact = pagehead("Contact","Get in touch","Questions about star parties, joining, or bringing BSAS to your school or library.") + '''<div class="content"><div class="wrap"><div class="cards">
 <div class="card"><h3>Email</h3><p><a href="mailto:info@bsasnashville.com">info@bsasnashville.com</a></p><p class="muted" style="margin:0">General questions. We usually reply within a few days.</p></div>
 <div class="card"><h3>Membership</h3><p><a href="mailto:membership@bsasnashville.com">membership@bsasnashville.com</a></p><p class="muted" style="margin:0">Joining, renewing, and member benefits.</p></div>
 <div class="card"><h3>Website</h3><p><a href="mailto:webmaster@bsasnashville.com">webmaster@bsasnashville.com</a></p><p class="muted" style="margin:0">Spotted a problem on this site? Let us know.</p></div>
 <div class="card"><h3>Mail</h3><p style="margin:0">Barnard-Seyfert Astronomical Society<br>P.O. Box 150713<br>Nashville, TN 37215-0713</p></div>
 <div class="card"><h3>Request an event</h3><p class="muted" style="margin:0 0 8px">Schools, scouts, libraries and clubs: ask us to bring telescopes or send a speaker.</p><p style="margin:0"><a href="outreach.html">Request an event</a></p></div>
 <a class="card" href="meet-us.html" style="display:block;color:inherit;text-decoration:none"><h3>Meet us</h3><p class="muted" style="margin:0 0 8px">The easiest way to meet the club is a monthly meeting or public star party. See where and when, and send us feedback.</p><p style="margin:0"><span class="link-like" style="color:var(--gold);text-decoration:underline">Ways to meet us &rarr;</span></p></a>
</div></div></div>
'''
page("contact.html","Contact · BSAS","contact.html",contact)

# ---------------- About ----------------
# Built-in copy of the board list. The live list comes from the "Website: Leadership" Google Sheet
# (config.js leadership.sheetCsvUrl); this copy only shows if the Sheet can't be read.
OFFICERS = [("President","Steve Hughes"),("Vice President","Gene Mathews"),("Secretary","Bud Hamblen"),("Treasurer","Natalie Preston"),("Ex-officio","Tom Beckermann")]
DIRECTORS = ["Stephanie Brake","Donna Burgess","Tony Drinkwine","Keith Rainey","Andy Reeves","Theo Wellington"]
about = pagehead("About BSAS","Nashville's astronomy club since 1928","An all-volunteer, nonprofit club for anyone who loves the night sky, from first-time stargazers to seasoned observers.") + '''<div class="content"><div class="wrap"><div class="prose">
<h2>Monthly meetings</h2>
<p>Unless the <a href="events.html">calendar</a> says otherwise, BSAS meets on the <b>third Wednesday of each month</b> at <a href="https://warnerparks.org/" target="_blank" rel="noopener">Warner Park Nature Center</a>, 7311 Highway 100. Meetings are also streamed on Zoom for members and on YouTube.</p>
<p>Members or guest speakers talk about some part of astronomy or observing, from how the universe formed to how to build your own telescope. Meetings are informal, with time to chat. <b>You don't have to be a member to come.</b></p>
<h2>Star parties and outreach</h2>
<p>BSAS runs free public star parties at parks around Nashville, often timed to a special sky event such as a lunar eclipse or a meteor shower. Members also lead star parties at area state parks, sharing their telescopes with campers and visitors under darker skies. Watch the <a href="events.html">events calendar</a> for the next one. We celebrate Astronomy Day, and members visit schools to set up telescopes for children and their parents. Members also meet up for their own observing nights when the weather allows.</p>
<p><b>Want a star party for your own event?</b> Members can lead a small star party for a birthday party, an office function, a school or scout group, a neighborhood gathering and similar events. We can't promise to take every request, since it depends on which members are free and on the weather, but we'd love to hear about yours. <a href="mailto:info@bsasnashville.com?subject=Star%20party%20request&amp;body=Tell%20us%20about%20your%20event%3A%20what%20kind%20of%20event%2C%20the%20date%20and%20time%2C%20where%20it%20is%2C%20and%20about%20how%20many%20people.">Email the club about a star party</a> with the date, place and roughly how many people.</p>
<h2>Leadership</h2>
<div class="cards" id="leadership">
 <div class="card"><span class="k">Officers</span><ul class="plain">''' + "".join(f"<li><b>{n}</b> · {r}</li>" for r,n in OFFICERS) + '''</ul></div>
 <div class="card"><span class="k">Directors at large</span><ul class="plain">''' + "".join(f"<li>{n}</li>" for n in DIRECTORS) + '''</ul></div>
</div>
<p><a href="leadership-message.html">Read the latest message from the leadership &rarr;</a></p>
<p class="small muted">Board elections are held each December at the member meeting.</p>
<h2 id="donate">Support BSAS</h2>
<p>BSAS is a 501(c)(3) charitable organization and entirely volunteer-run, so donations go straight to education and outreach: the telescope loan program, teaching materials, and this website. You can give money, equipment, or even a dark place to observe. <a href="donate.html">See ways to donate</a>.</p>
<h2>How the club is run</h2>
<p>BSAS was incorporated in Tennessee in 1983. Read the <a href="charter.html">charter</a> and the <a href="https://bsasnashville.com/about/bylaws.php" target="_blank" rel="noopener">bylaws</a>.</p>
<p>We're proud members of the <a href="https://www.astroleague.org/" target="_blank" rel="noopener">Astronomical League</a>, <a href="https://darksky.org/" target="_blank" rel="noopener">DarkSky International</a> and <a href="https://nightsky.jpl.nasa.gov/" target="_blank" rel="noopener">NASA's Night Sky Network</a>.</p>
</div></div></div>
'''
page("about.html","About · BSAS","about.html",about,scripts=["assets/js/leadership.js"])

# Message from the leadership: read from the "Message" tab of the Leadership Sheet (config.js leadershipMessage.sheetCsvUrl).
lmsg = pagehead("About BSAS","A message from the leadership","The latest word from the club's officers and board.") + '''<div class="content"><div class="wrap"><div class="prose">
<div id="leadership-message"><p class="muted">Loading the message&hellip;</p></div>
<p><a href="about.html#leadership">&larr; Back to About BSAS</a></p>
</div></div></div>
'''
page("leadership-message.html","Message from the leadership · BSAS","about.html",lmsg,scripts=["assets/js/leadership-message.js"])

# ---------------- Links ----------------
# Built-in copy of the list (tools/links_data.py). The live list comes from the "Website: Links"
# Google Sheet (config.js links.sheetCsvUrl); this copy only shows if the Sheet can't be read.
# The markup must match render() in assets/js/links.js.
def _esc(s): return html.escape(s).replace("&#x27;","&#39;")   # same as esc() in links.js
def _slug(s): return "cat-" + re.sub(r"[^a-z0-9]+","-",s.lower()).strip("-")
def _host(u):
    m = re.match(r"https?://(?:www\.)?([^/?#:]+)", u, re.I); return m.group(1) if m else ""
_cats = {}
for c,n,u,d in LINKS:
    if u: _cats.setdefault(c, []).append((n,u,d))
_toc = "".join(f'<li><a href="#{_slug(c)}">{_esc(c)}</a></li>' for c in _cats)
_list = "".join(f'<section class="link-cat" id="{_slug(c)}"><h2>{_esc(c)}</h2><div class="cards link-cards">' +
    "".join(f'<a class="card link-card" href="{_esc(u)}" target="_blank" rel="noopener"><b>{_esc(n)}</b>' + (f'<span>{_esc(d)}</span>' if d else "") + f'<span class="k">{_esc(_host(u))}</span></a>' for n,u,d in ls) +
    "</div></section>" for c,ls in _cats.items())
links = pagehead("Astronomy links","Astronomy around Middle Tennessee and beyond","Other clubs, places to observe, forums, space images, and the tools local astronomers use to plan a night out. For everyone, member or not.") + f'''<div class="content"><div class="wrap">
<div class="link-tools"><label for="links-search" class="k">Search the links</label><input id="links-search" type="search" placeholder="e.g. Webb, forecast, Alabama" autocomplete="off"></div>
<nav class="toc" aria-label="Link categories"><span class="k">Jump to</span><ul id="links-toc">{_toc}</ul></nav>
<div id="links-list">{_list}</div>
<p id="links-none" class="muted" hidden>No links match that search.</p>
<p class="small muted" style="margin-top:26px">Know a good link, or want your AstroBin or social page listed here? Email <a href="mailto:webmaster@bsasnashville.com">webmaster@bsasnashville.com</a>. Links go to other websites, which BSAS doesn't run.</p>
</div></div>
'''
page("links.html","Astronomy links · BSAS","links.html",links,scripts=["assets/js/links.js"],desc="Astronomy links for Middle Tennessee: nearby clubs, observatories and dark-sky parks, forums, NASA and Webb images, sky planning tools and astronomy weather.")

# ---------------- Donate ----------------
donate = pagehead("Support BSAS","Donate to BSAS","BSAS is an all-volunteer 501(c)(3) nonprofit. Gifts of money, gear, or a dark place to observe all go straight to free public astronomy.") + '''<div class="content"><div class="wrap"><div class="prose">
<h2>Give money</h2>
<p>Donations pay for the telescope loan program, outreach materials, and this website.</p>
<div id="donate-paypal"></div>
<p>To give by check, make it payable to <b>Barnard-Seyfert Astronomical Society</b> and mail it to P.O. Box 150713, Nashville, TN 37215-0713, or hand it to the treasurer at any meeting.</p>

<h2>Offer something else</h2>
<p>Gear, a dark field, or your time can help as much as money. Tell us what you have in mind and a board member will get back to you.</p>
<ul>
<li><b>Telescopes, eyepieces, mounts, books</b> or other gear, for the loaner program or outreach</li>
<li><b>Dark sky:</b> a field or property away from city lights where members could observe now and then</li>
<li><b>Skills or time:</b> help with events, photography, the website, or a talk at a meeting</li>
</ul>
<div id="donate-form-slot"></div>
<form id="offer-form" class="offer-form">
  <div class="row2">
    <label>Your name<input name="name" autocomplete="name" required></label>
    <label>Email<input name="email" type="email" autocomplete="email" required></label>
  </div>
  <div class="row2">
    <label><span>Phone <span class="muted">(optional)</span></span><input name="phone" type="tel" autocomplete="tel"></label>
    <label><span>City or county <span class="muted">(optional)</span></span><input name="where" placeholder="Helps for dark-sky sites"></label>
  </div>
  <fieldset><legend>What would you like to offer?</legend>
    <label class="check"><input type="checkbox" name="kind" value="Equipment"> Telescope or other equipment</label>
    <label class="check"><input type="checkbox" name="kind" value="Dark-sky site"> Dark-sky access on my property</label>
    <label class="check"><input type="checkbox" name="kind" value="Skills or time"> Skills or time</label>
    <label class="check"><input type="checkbox" name="kind" value="Other"> Something else</label>
  </fieldset>
  <label>Tell us about it<textarea name="details" rows="5" required placeholder="For gear: what it is and its condition. For a site: roughly where, how dark, parking and access."></textarea></label>
  <button class="btn btn-gold" type="submit">Send to BSAS</button>
  <p class="small muted" id="offer-note">This opens your email app with your answers filled in, addressed to info@bsasnashville.com. Nothing is sent until you press Send there.</p>
</form>
<p class="small muted">BSAS is a 501(c)(3) charitable organization. Ask the treasurer if you need a receipt for your records.</p>
</div></div></div>
<script>
document.addEventListener("DOMContentLoaded",function(){
  var D=BSAS_CONFIG.donate||{}, pp=document.getElementById("donate-paypal");
  pp.innerHTML = D.paypalUrl
    ? '<p><a class="btn btn-gold" href="'+D.paypalUrl+'" target="_blank" rel="noopener">Donate with PayPal</a></p>'
    : '<p class="stub"><b>Coming soon:</b> giving online with PayPal. For now, please send a check (below) or <a href="mailto:'+BSAS_CONFIG.contactEmail+'?subject=Donation%20to%20BSAS">email us</a>.</p>';
  var f=document.getElementById("offer-form");
  if (D.offerFormUrl) {  // a Google Form, if the club sets one up: answers land in a Google Sheet
    f.style.display="none";
    document.getElementById("donate-form-slot").innerHTML='<p><a class="btn btn-gold" href="'+D.offerFormUrl+'" target="_blank" rel="noopener">Tell us what you&rsquo;d like to offer</a></p>';
    return;
  }
  f.addEventListener("submit",function(e){
    e.preventDefault();
    var d=new FormData(f), kinds=d.getAll("kind").join(", ")||"Not specified";
    var body="Name: "+d.get("name")+"\\nEmail: "+d.get("email")+"\\nPhone: "+(d.get("phone")||"-")+"\\nCity or county: "+(d.get("where")||"-")+
             "\\nOffering: "+kinds+"\\n\\n"+d.get("details")+"\\n\\n(Sent from the Donate page of the BSAS website)";
    location.href="mailto:"+(D.offerEmail||BSAS_CONFIG.contactEmail)+"?subject="+encodeURIComponent("Donation offer: "+kinds)+"&body="+encodeURIComponent(body);
  });
});
</script>
'''
page("donate.html","Donate · BSAS","donate.html",donate)

# ---------------- "Stop Scope Creep!" placeholder (test site) ----------------
# Point any not-yet-built link here. Add ?for=... to say what's coming, e.g.
# stop-scope-creep.html?for=paypal  or  stop-scope-creep.html?for=the%20photo%20gallery
creep = '''<div class="content"><div class="wrap creep">
<img src="assets/img/stop-scope-creep.jpg" width="320" height="320" alt="Cartoon of a laughing, bearded astronomer in a straw hat and sunglasses, beer in hand, typing on a laptop beside a smart telescope at a night-time concert.">
<div>
<div class="eyebrow">Coming soon</div>
<h1>Stop Scope Creep!</h1>
<p class="lead" id="creep-what">This part of the site isn't built yet. It's on the list, right after we finish the parts we promised.</p>
<p><a class="btn btn-ghost" href="javascript:history.back()">&larr; Go back</a> <a class="btn btn-ghost" href="index.html">Home</a></p>
</div>
</div></div>
<script>
(function(){var w=new URLSearchParams(location.search).get("for");if(!w)return;
var el=document.getElementById("creep-what");
el.textContent=(w.toLowerCase()==="paypal"
  ? "The real PayPal donate button goes here once the treasurer sets it up. Until then, put down the credit card and step away from the 16-inch Dobsonian."
  : "\u201c"+w+"\u201d isn't built yet. It's on the list, right after we finish the parts we promised.");})();
</script>
'''
page("stop-scope-creep.html","Stop Scope Creep! · BSAS","",creep)

# ---------------- Charter ----------------
CHARTER = [
 "Be it known that A. M. Heiser, Alexander Komives, Troy Bentley, Terry Saltsman, Hubert H. Crowder, and Edmund W. Benz, M.D., hereby constitute a body politic and corporate, pursuant to the provisions of the Tennessee General Corporation Act, by the name and style of the Barnard-Seyfert Astronomical Society.",
 "The duration of the corporation is perpetual.",
 "The address of the principal office for the Barnard-Seyfert Astronomical Society shall be c/o Dyer Observatory, 1000 Oman Drive, Brentwood, Tennessee, 37027, Davidson County.",
 "The purposes for which the Barnard-Astronomical Society is incorporated are: the advancement of the science of astronomy; the support and encouragement of the exploration and utilization of space for the advancement of civilization.",
 "To promote the purposes for which it is hereby incorporated the Barnard-Seyfert Astronomical Society may engage in, acquire or operate the following : publishing of books, pamphlets, magazines, journals, calendars, other periodicals, including electronic data communications; sponsor educational or informal seminars, lectures, fellowships, conventions and meetings; facilities such as observatories, planetariums, exhibit halls, lecture halls and libraries; and other activities such as demonstrations, field trips, star-parties, expeditions, studies, prizes, awards and competitions.",
 "Said Barnard-Seyfert Astronomical Society is organized exclusively for educational and scientific purposes, including, for such purposes, the making of distributions to organizations that qualify as exempt organizations under sections 501(c)(3) of the Internal Revenue Code of 1954 (or the corresponding provision of any future United States Internal Revenue Law).",
 "No part of the net earnings of the Barnard-Seyfert Astronomical Society shall inure to the benefit of, or be distributable to its members, directors, officers, or other private persons, except that the Barnard-Seyfert Astronomical Society shall be authorized and empowered to pay reasonable compensation for services rendered and to make payments and distributions in furtherance of the purposes set forth in this Charter hereof. No substantial part of the activities of the Barnard-Seyfert Astronomical Society shall be in the carrying on of propaganda, or otherwise attempting to influence legislation, and the Barnard-Seyfert Astronomical Society shall not participate in, or intervene in (including the publishing or distribution of statements) any political campaign on behalf of any candidate for public office. Notwithstanding any other provision of these articles, the Barnard-Seyfert Astronomical Society shall not carry on any other activities not permitted to be carried on (a) by a corporation exempt from federal income tax under section 501(c)(3) of the Internal Revenue Code of 1954 (or the corresponding provision of any future United States Internal Law).",
 "Upon dissolution of the Barnard-Seyfert Astronomical Society, the Board of Directors shall, after paying and making provision for the payment of all liabilities of the Barnard-Seyfert Astronomical Society, dispose of all the assets of the Barnard-Seyfert Astronomical Society exclusively for the purpose of the Barnard-Seyfert Astronomical Society in such manner, or to such organization or organizations organized and operated exclusively for educational, or scientific purposes as shall at the time qualify as an exempt organization or organizations under the section 501(c)(3) of the Internal Revenue Code of 1954 (or the corresponding provision of any future United States Internal Law), as the Board of Directors may determine. Any such assets not so disposed of shall be disposed of by the Court of Common Pleas of the county in which the principal office of the Barnard-Seyfert Astronomical Society is located, exclusively for such purposes or to such organization or organizations as said Court shall determine, which are organized and operated exclusively for such purposes.",
]
charter = pagehead("About BSAS","Charter of incorporation","Filed with the Tennessee Secretary of State, July 23, 1983.") + '<div class="content"><div class="wrap"><div class="prose">' + "".join(f"<p>{html.escape(p)}</p>" for p in CHARTER) + '<p><a href="about.html">&larr; Back to About BSAS</a></p></div></div></div>\n'
page("charter.html","Charter · BSAS","about.html",charter)

# ---------------- Hatch Show Print poster ----------------
hatch = pagehead("90th anniversary","Our Hatch Show Print poster","A one-time run of 100 prints, made with Nashville's legendary letterpress shop to mark 90 years of BSAS.") + '''<div class="content"><div class="wrap"><div class="prose">
<figure class="poster"><img src="assets/img/hatch-poster.jpg" width="664" height="979" alt="The BSAS 90th anniversary poster: a pale yellow moon with gold craters and the words 90th Anniversary on a night-blue sky, silhouettes of stargazers at a telescope along the bottom, and Nashville TN across the foot." loading="lazy"></figure>
<p>Hatch Show Print has been making posters for concerts and events for 140 years, and BSAS is the first astronomy club they've printed for.</p>
<p>The moon at the center comes from a wood-grain block the shop has used for more than 50 years. The telescope beside it is a brand-new block cut just for this poster. It's printed in three colors: pale yellow for the moon, metallic gold for the small stars, circles and figures, then night-sky blue. Where the blue crosses the gold it deepens, leaving the stargazers along the bottom as silhouettes.</p>
<p>Each print is about 13&frac34; by 22&frac14; inches, frame not included. This was a single printing, so these 100 are all there will ever be.</p>
<h2>Get one</h2>
<p><b>$20</b> at any member meeting, or <b>$25</b> with shipping. When ordering for shipping, please include your mailing address in PayPal.</p>
<form class="paypal-form" action="https://www.paypal.com/cgi-bin/webscr" method="post" target="_top">
<input type="hidden" name="cmd" value="_s-xclick"><input type="hidden" name="hosted_button_id" value="4ESP23GYT22BL"><input type="hidden" name="on0" value="Hatch Show Print"><input type="hidden" name="currency_code" value="USD">
<label for="hatch-opt">Option</label>
<select id="hatch-opt" name="os0"><option value="Pickup only">Pickup only $20.00 USD</option><option value="With Shipping">With Shipping $25.00 USD</option></select>
<button class="btn btn-gold" type="submit">Order with PayPal</button>
</form>
</div></div></div>
'''
page("hatch.html","Hatch Show Print poster · BSAS","hatch.html",hatch)

# The site search's list of what's on every public page (see tools/search_index.py).
import search_index
print("search index:", search_index.build(OUT), "entries")

# Cache-busting: add ?v=<fingerprint> to every CSS/JS/image link, so visitors get the new
# file as soon as it changes instead of a copy their browser saved up to 10 minutes earlier.
import hashlib, re
def _fp(rel):
    f = OUT / rel
    return hashlib.sha1(f.read_bytes()).hexdigest()[:8] if f.exists() else None
for page_file in OUT.glob("*.html"):
    t = page_file.read_text(encoding="utf-8")
    t = re.sub(r"""(assets/[\w./-]+\.(?:css|js|jpg|webp|png))(\?v=\w+)?(?=["')])""",
               lambda m: m.group(1) + (f"?v={_fp(m.group(1))}" if _fp(m.group(1)) else ""), t)
    page_file.write_text(t, encoding="utf-8")

# Files that tell search engines to stay away while this is a test site.
# ---------------- Site Admin (for members with jobs on the site; not in the menu, never listed by search engines) ----------------
# Nothing private is on this page. It only links to the club's Google files, and Google lets in
# only the people each file is shared with. To make someone an admin, share the files with them.
# The links themselves are set in config.js (admin: {...}).
admin = pagehead("Site Admin","Manage the website","Where you manage certain website pages and content: the events calendar, members and sign-in, loaner equipment, the Natchez Trace permit, leadership, links, the FAQ, outreach requests and the photo of the month. Each card below opens the Google file behind that part of the site: edit it there and the site follows within a few minutes.") + '''<div class="content"><div class="wrap">
<div id="admin-gate"></div><div id="admin-body">
<div class="join-banner guide-banner" data-job="admin" style="margin-bottom:22px"><p><b>Admin guide:</b> step-by-step instructions for every Sheet, the calendar, photos, the permit and the nightly jobs, kept up to date with the site.</p><div class="btns"><a class="btn btn-gold" href="admin-guide.html">Open the admin guide</a></div></div>
<div class="join-banner" data-job="admin" style="margin-bottom:22px"><p><b>Everything in one place:</b> the "BSAS Website" folder in Google Drive holds everything these pages read.</p><div class="btns"><a class="btn btn-gold" data-admin="driveFolder" href="#">Open the website folder</a></div></div>
<p class="muted" id="admin-jobs"></p>
<div class="cards">
 <div class="card" data-job="calendar" title="Add events, set status words, tags, NO STATUS, Map and Bortle lines, member-only events."><span class="k">Calendar</span><h3>Events and cancellations</h3><p>NASA Night Sky Network events copy into the club calendar every night. Add club-only events there, and start an event's title with <b>CANCELLED:</b> or <b>WEATHER CHECK:</b> to show its status.</p><p><a data-admin="calendar" href="#">Events calendar</a></p><p class="howto"><a href="admin-guide.html#calendar" title="Add events, set status words, tags, NO STATUS, Map and Bortle lines, member-only events.">How to manage this &rarr;</a></p></div>
 <div class="card" data-job="membership" title="Add or remove members, give jobs in the Role column, the Settings tab."><span class="k">Membership</span><h3>Members and sign-in</h3><p>Who can sign in to the Members area, and each person's jobs in the Role column (blank for members). Remove someone's row and they're signed out at once.</p><p><a data-admin="membersSheet" href="#">Members Sheet</a></p><p class="howto"><a href="admin-guide.html#members" title="Add or remove members, give jobs in the Role column, the Settings tab.">How to manage this &rarr;</a></p></div>
 <div class="card" data-job="loaners" title="Edit the loaner list, Status column, and handle reservations."><span class="k">Loaners</span><h3>Loaner equipment</h3><p>The list members see, one row per item. Set the Status column to <b>Available</b> or <b>On loan</b> as things go out and come back.</p><p><a data-admin="loanerSheet" href="#">Loaner equipment Sheet</a></p><p class="howto"><a href="admin-guide.html#loaners" title="Edit the loaner list, Status column, and handle reservations.">How to manage this &rarr;</a></p></div>
 <div class="card" data-job="permit" title="Drop this year's permit into the folder: the newest file is served."><span class="k">Permit</span><h3>Natchez Trace permit</h3><p>Members download the newest file in this folder. When the new permit arrives each year, drop it in; you can delete the old one.</p><p><a data-admin="permitFolder" href="#">Permit folder</a></p><p class="howto"><a href="admin-guide.html#permit" title="Drop this year's permit into the folder: the newest file is served.">How to manage this &rarr;</a></p></div>
 <div class="card" data-job="leadership" title="Edit officers and post a message from the leadership."><span class="k">Leadership</span><h3>Officers and directors</h3><p>The list on the About page. After each election, change the names in the Sheet. Columns: Section, Name, Title. The "Message" tab holds the message from the leadership (page linked from About): add a row with Date, From, Heading and Message, and the newest one shows first.</p><p><a data-admin="leadershipSheet" href="#">Leadership Sheet</a></p><p class="howto"><a href="admin-guide.html#leadership" title="Edit officers and post a message from the leadership.">How to manage this &rarr;</a></p></div>
 <div class="card" data-job="links" title="Add links, categories and hidden rows."><span class="k">Links</span><h3>Astronomy links page</h3><p>The public Links page. One row per link: Category, Name, Link, Description. New categories appear on their own; leave Link blank to hide a row.</p><p><a data-admin="linksSheet" href="#">Links Sheet</a></p><p class="howto"><a href="admin-guide.html#links-faq" title="Add links, categories and hidden rows.">How to manage this &rarr;</a></p></div>
 <div class="card" data-job="faq" title="Add questions and answers, links and status words."><span class="k">FAQ</span><h3>Questions newcomers ask</h3><p>The FAQ page. One row per question: Group, Question, Short answer, Full answer. Plain text; <b>[words](events.html)</b> makes a link.</p><p><a data-admin="faqSheet" href="#">FAQ Sheet</a></p><p class="howto"><a href="admin-guide.html#links-faq" title="Add questions and answers, links and status words.">How to manage this &rarr;</a></p></div>
 <div class="card" data-job="outreach" title="Accept or decline requests; accepted ones go on the member calendar."><span class="k">Outreach</span><h3>Event requests</h3><p>Requests from the public form land here, one row each, with Status <b>New</b>. Set Status to <b>Accepted</b> to put the event on the members-only calendar (within 15 minutes; its description carries the group's contact details and notes for members), or <b>Declined</b>. You also get an email for each new request.</p><p><a data-admin="outreachSheet" href="#">Outreach requests</a></p><p class="howto"><a href="admin-guide.html#forms" title="Accept or decline requests; accepted ones go on the member calendar.">How to manage this &rarr;</a></p></div>
 <div class="card" data-job="etiquette" title="Edit the etiquette page's Sheet: sections, locations, indents."><span class="k">Star parties</span><h3>Star party etiquette</h3><p>The members-only "Etiquette and Guidelines for BSAS Star Parties" page. Edit its Google Sheet (one row per line: Section, Location, Indent, Text) and the page follows within a minute.</p><p><a href="etiquette.html">Open the page</a> (it has an edit button for you)</p><p class="howto"><a href="admin-guide.html#etiquette" title="Edit the etiquette page's Sheet: sections, locations, indents.">How to manage this &rarr;</a></p></div>
 <div class="card" data-job="photos" title="Approve, hide, Photo of the month, sizes and space clean-up."><span class="k">Photos</span><h3>Gallery and Photo of the month</h3><p>On the Gallery page (signed in) you get buttons on each photo: <b>Make Photo of the month</b>, <b>Keep</b>, <b>Hide</b> and <b>Remove</b>. Add photos for anyone, with their credit, on Share a photo.</p><p><a href="gallery.html">Manage the gallery</a> · <a href="share-photo.html">Share a photo</a></p><p class="howto"><a href="admin-guide.html#photos" title="Approve, hide, Photo of the month, sizes and space clean-up.">How to manage this &rarr;</a></p></div>
</div>
<h2>If a link says "You need access"</h2>
<p>That file hasn't been shared with the Google account you're signed in to. Files are shared automatically, within the hour, with the email in your row of the member list, so check you're signed in to Google with that email (your picture at the top right in Google). If it's still locked, ask the membership officer to check your Role.</p>
<p class="small muted">You reach this page from the Members area after signing in. Search engines are told to skip it. The files themselves stay locked by Google: only people they're shared with can open them.</p>
</div>
</div></div>
'''
page("admin.html","Site Admin · BSAS","",admin,scripts=["assets/js/members.js","assets/js/admin.js"])
(OUT/"admin.html").write_text((OUT/"admin.html").read_text(encoding="utf-8").replace(f'content="{ROBOTS}"','content="noindex, nofollow"',1), encoding="utf-8")

# ---------------- Admin guide (admins only; content is in tools/admin_guide.py) ----------------
# Shown only to signed-in admins (a convenience: the repository is public, so tools/admin_guide.py must
# hold NO private data). Not in the menu, not in the search index, noindex.
import admin_guide
_toc = "".join(f'<li><a href="#{i}">{t}</a></li>' for i,t,_ in admin_guide.SECTIONS)
_secs = "".join(f'<section class="gsec" id="{i}"><h2>{t}</h2>{h}</section>\n' for i,t,h in admin_guide.SECTIONS)
guide_html = pagehead("Site Admin","Admin guide","How to manage each Google Sheet, the calendars, the photo gallery, the permit and the nightly jobs. Kept up to date whenever the site changes.") + f'''<div class="content"><div class="wrap">
<div id="guide-gate"></div><div id="guide-body" hidden>
<p><a href="admin.html">&larr; Back to Site Admin</a></p>
<nav class="toc" aria-label="Guide sections"><b>Sections</b><ol>{_toc}</ol></nav>
{_secs}
<p class="small muted">This page is for admins. It contains no passwords or personal details; the files themselves stay locked by Google sharing.</p>
</div></div></div>'''
page("admin-guide.html","Admin guide · BSAS","",guide_html,scripts=["assets/js/members.js","assets/js/admin.js","assets/js/admin-guide.js"])
(OUT/"admin-guide.html").write_text((OUT/"admin-guide.html").read_text(encoding="utf-8").replace(f'content="{ROBOTS}"','content="noindex, nofollow"',1), encoding="utf-8")

(OUT/"robots.txt").write_text("User-agent: *\nDisallow: /\n" if TEST_SITE else "User-agent: *\nAllow: /\n", encoding="utf-8")
(OUT/"_headers").write_text(("/*\n  X-Robots-Tag: noindex, nofollow\n" if TEST_SITE else "") +
    "/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n", encoding="utf-8")
print("built into", OUT)
