# Starter list for the FAQ page (faq.html). The live list comes from the club's "Website: FAQ" Google Sheet
# (config.js faq.sheetCsvUrl); this copy is built into the page and only shows if the Sheet can't be read.
# tools/make_sheet_starters.py turns it into the starter file for that Sheet.
# Each row: (Group, Question, Short answer, Full answer). Text is plain; in answers
#   [words](page-or-address) makes a link, {ON} {WEATHER CHECK} {CANCELLED} make the coloured status words,
#   and a blank line starts a new paragraph. (See render rules in site/assets/js/faq.js.)

FAQ = [
 ('Coming to a star party', 'Is it free?', 'Yes, always: no tickets, no registration.',
  'Public star parties and monthly meetings are free and open to everyone. Donations help keep it that way, but nobody is ever asked to pay at the field.'),
 ('Coming to a star party', 'Can I bring my kids?', 'Please do. Star parties are family events.',
  "Children love the moon and Saturn's rings. In the dark, keep little ones close to you and away from tripod legs and cables, and let them look first."),
 ('Coming to a star party', "What if it's cloudy?", "Check the event's status a few hours before it starts.",
  "Each star party gets a word a few hours before it starts (the exact time shows on each event): {ON} means we're set up, {WEATHER CHECK} means we're watching the sky, {CANCELLED} means please stay home. See the [events page](events.html) or the [Clear Sky Chart](clearsky.html)."),
 ('Coming to a star party', 'What should I bring?', 'Warm layers, a chair, and a red light if you have one.',
  "It feels about 20 degrees colder than the forecast once you stand still. A red flashlight (or red cellophane over a white one) keeps everyone's night vision; please don't use white lights or phone screens on full brightness near the telescopes."),
 ('Coming to a star party', 'Where are star parties held?', 'Usually Shelby Bottoms, Warner Park or Bells Bend.',
  "At Shelby Bottoms Nature Center in East Nashville, park in the Nature Center lot; the telescopes are in the field behind the building. Each event's page has the address, a map and directions."),
 ('Telescopes', 'Do I need a telescope?', 'No. Members share the view through theirs.',
  'Just come and look. If you have binoculars, bring them: they show the moon, star clusters and the Milky Way beautifully.'),
 ('Telescopes', 'I just got a telescope. Can you help?', 'Yes. Bring it to a star party 30 minutes early.',
  'A member will help you set it up, line up the finder, and find your first targets. Bring the manual and all the small parts if you can.'),
 ('Telescopes', 'Can I borrow a telescope?', "Members can, from the club's loaner collection.",
  "It's a good way to try one before you buy. See [Loaner equipment](loaners.html)."),
 ('Meetings and membership', 'When and where are the meetings?', 'Third Wednesday of the month, Warner Park Nature Center.',
  "Unless the calendar says otherwise, at Warner Park Nature Center, 7311 Highway 100. Meetings are also streamed on Zoom for members and on YouTube, and you don't have to be a member to come."),
 ('Meetings and membership', 'How do I join?', 'From $15 a year; see the Join page.',
  'Membership is $25 a year for an individual, $35 for a family, $20 for seniors and $15 for students. The [Join page](join.html) explains how to pay.'),
]
