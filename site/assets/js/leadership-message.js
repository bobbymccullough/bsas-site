/* Message from the leadership: read from the "Message" tab of the club's "Website: Leadership" Google Sheet.
   If config.js has leadershipMessage.sheetCsvUrl, the newest message is shown, with older ones below.
   If it isn't set or can't be read, the page says there is no message right now.

   Sheet columns (first row is the header, any order, extra columns ignored):
     Date     - when it was posted, e.g. 12/6/2026 or December 6, 2026. The newest date is shown first.
     From     - who it is from, e.g. "Steve Hughes, President" (shown as the credit)
     Heading  - optional title for the message
     Message  - the text. A blank line (Alt+Enter twice in the cell) starts a new paragraph.
     Show     - optional. Put "no" to keep a row as a draft that isn't shown on the website. */
(function () {
  "use strict";

  function parseCsv(text) {
    var rows = [], row = [], field = "", i = 0, q = false, c;
    text = String(text).replace(/^﻿/, "");
    while (i < text.length) {
      c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else { q = false; } }
        else { field += c; }
      } else if (c === '"') { q = true; }
      else if (c === ",") { row.push(field); field = ""; }
      else if (c === "\n" || c === "\r") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(field); rows.push(row); row = []; field = "";
      } else { field += c; }
      i++;
    }
    if (field !== "" || row.length) { row.push(field); rows.push(row); }
    return rows;
  }

  // Rows -> [{date, when, from, heading, paras:[...]}], newest first. Rows with no message, or Show = no, are skipped.
  function toMessages(rows) {
    if (!rows.length) return [];
    var head = rows[0].map(function (h) { return h.trim().toLowerCase(); });
    var di = head.indexOf("date"), fi = head.indexOf("from"), hi = head.indexOf("heading"),
        mi = head.indexOf("message"), si = head.indexOf("show");
    if (mi < 0) return [];
    var out = [];
    rows.slice(1).forEach(function (r, n) {
      var body = (r[mi] || "").replace(/\r\n?/g, "\n").trim();
      if (!body) return;
      if (si >= 0 && /^(no|n|false|hide|draft)$/i.test((r[si] || "").trim())) return;
      var d = di >= 0 ? (r[di] || "").trim() : "";
      var t = d ? Date.parse(d) : NaN;
      out.push({
        date: d, when: isNaN(t) ? null : t, n: n,
        from: fi >= 0 ? (r[fi] || "").trim() : "",
        heading: hi >= 0 ? (r[hi] || "").trim() : "",
        paras: body.split(/\n\s*\n/).map(function (p) { return p.trim(); }).filter(Boolean)
      });
    });
    // Newest date first; rows without a readable date go by their place in the Sheet (later = newer).
    out.sort(function (a, b) {
      if (a.when !== null && b.when !== null && a.when !== b.when) return b.when - a.when;
      return b.n - a.n;
    });
    return out;
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  // Plain text only. Web addresses become links, line breaks inside a paragraph are kept.
  function para(p) {
    return "<p>" + esc(p).replace(/\n/g, "<br>").replace(/(https?:\/\/[^\s<]+[^\s<.,;:!?)'"])/g,
      '<a href="$1" target="_blank" rel="noopener">$1</a>') + "</p>";
  }

  function credit(m) {
    var bits = [];
    if (m.from) bits.push("From " + esc(m.from));
    if (m.date) bits.push(esc(m.date));
    return bits.length ? '<p class="small muted">' + bits.join(" · ") + "</p>" : "";
  }

  function render(msgs) {
    if (!msgs.length) return '<p class="muted">There is no message from the leadership right now. Check back soon.</p>';
    var first = msgs[0];
    var html = '<article class="lead-msg">' + (first.heading ? "<h2>" + esc(first.heading) + "</h2>" : "") +
      credit(first) + first.paras.map(para).join("") + "</article>";
    if (msgs.length > 1) {
      html += "<h2>Earlier messages</h2>" + msgs.slice(1).map(function (m) {
        return '<details class="lead-old"><summary>' + esc(m.heading || ("Message from " + (m.from || "the leadership"))) +
          (m.date ? " · " + esc(m.date) : "") + "</summary>" + credit(m) + m.paras.map(para).join("") + "</details>";
      }).join("");
    }
    return html;
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { parseCsv: parseCsv, toMessages: toMessages, render: render };
    return;
  }

  var cfg = (window.BSAS_CONFIG || {}).leadershipMessage || {};
  var box = document.getElementById("leadership-message");
  if (!box) return;
  if (!cfg.sheetCsvUrl) { box.innerHTML = render([]); return; }
  fetch(cfg.sheetCsvUrl, { cache: "no-store" })
    .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.text(); })
    .then(function (t) { box.innerHTML = render(toMessages(parseCsv(t))); })
    .catch(function (e) {
      box.innerHTML = render([]);
      if (window.console) console.warn("Leadership message not read:", e);
    });
})();
