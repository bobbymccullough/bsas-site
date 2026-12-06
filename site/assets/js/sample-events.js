/* Sample club events (used only when config.js says events.source = "sample").
   They are written in the same shape the Google Calendar API returns, so the
   real calendar can replace them without changing any other code.
   Conventions the officers follow in the real calendar:
     - Status word at the start of the title: "ON: ", "WEATHER CHECK: " or "CANCELLED: "
     - Events copied from NASA Night Sky Network have "From NSN" in the description.
       Everything else is shown as a club event.                                      */
window.BSAS_SAMPLE_EVENTS = [
  {
    id: "public-star-party-2026-12-12",
    summary: "ON: Public Star Party at Shelby Bottoms",
    location: "Shelby Bottoms Nature Center, 1900 Davidson St, Nashville, TN 37206",
    description: "Members set up telescopes on the lawn. Walk up and take a look. Free, all ages, no registration.\nFrom NSN",
    start: { dateTime: "2026-12-12T18:30:00-06:00" },
    end:   { dateTime: "2026-12-12T21:30:00-06:00" }
  },
  {
    id: "member-meeting-2026-12-16",
    summary: "Member meeting and holiday potluck",
    location: "Warner Park Nature Center, 7311 Highway 100, Nashville, TN 37221",
    description: "December meeting with the holiday potluck. Also on Zoom. Public welcome.\nFrom NSN",
    start: { dateTime: "2026-12-16T19:00:00-06:00" },
    end:   { dateTime: "2026-12-16T21:00:00-06:00" }
  },
  {
    id: "sidewalk-astronomy-2027-01-09",
    summary: "CANCELLED: Sidewalk astronomy at Centennial Park",
    location: "Centennial Park, 2500 West End Ave, Nashville, TN 37203",
    description: "Sample cancelled event, to show how a cancellation looks on the site.",
    start: { dateTime: "2027-01-09T17:30:00-06:00" },
    end:   { dateTime: "2027-01-09T20:00:00-06:00" }
  },
  {
    id: "member-meeting-2027-01-20",
    summary: "January member meeting",
    location: "Warner Park Nature Center, 7311 Highway 100, Nashville, TN 37221",
    description: "Third Wednesday meeting. Public welcome. Also on Zoom.\nFrom NSN",
    start: { dateTime: "2027-01-20T19:00:00-06:00" },
    end:   { dateTime: "2027-01-20T21:00:00-06:00" }
  },
  {
    id: "members-dark-sky-night-2027-01-23",
    summary: "WEATHER CHECK: Members' dark-sky night",
    location: "Club dark-sky site (members get directions by email)",
    description: "Members only. Status set in the calendar a few hours before the start.",
    start: { dateTime: "2027-01-23T18:00:00-06:00" },
    end:   { dateTime: "2027-01-23T23:00:00-06:00" }
  },
  {
    id: "public-star-party-2027-02-13",
    summary: "Public Star Party at Shelby Bottoms",
    location: "Shelby Bottoms Nature Center, 1900 Davidson St, Nashville, TN 37206",
    description: "Members set up telescopes on the lawn. Walk up and take a look. Free, all ages, no registration.\nFrom NSN",
    start: { dateTime: "2027-02-13T18:00:00-06:00" },
    end:   { dateTime: "2027-02-13T21:00:00-06:00" }
  },
  {
    id: "member-meeting-2027-02-17",
    summary: "February member meeting",
    location: "Warner Park Nature Center, 7311 Highway 100, Nashville, TN 37221",
    description: "Third Wednesday meeting. Public welcome. Also on Zoom.\nFrom NSN",
    start: { dateTime: "2027-02-17T19:00:00-06:00" },
    end:   { dateTime: "2027-02-17T21:00:00-06:00" }
  }
];
