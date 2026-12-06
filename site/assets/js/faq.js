/* FAQ page: questions and answers, read from the club's "Website: FAQ" Google Sheet.
   The page already shows a built-in copy. If config.js has faq.sheetCsvUrl, this swaps in the
   Sheet's current list. If the Sheet can't be read, the built-in copy stays.

   Sheet columns (first row is the header, any order, extra columns ignored):
     Group        - the heading the question is listed under, e.g. "Telescopes"
     Question     - the question
     Short answer - one line, shown straight away under the question
     Full answer  - shown when someone clicks the question (optional)
   Rows show in Sheet order; a new Group word makes a new heading. Rows without a Question are skipped.

   Plain text only (no HTML). In any answer:
     [the words](events.html) or [the words](https://...)  makes a link
     a bare https://... address becomes a link by itself
     {ON}  {WEATHER CHECK}  {CANCELLED}                   show the coloured status words
     a blank line inside the cell (Ctrl+Enter twice in Sheets) starts a new paragraph
   tools/build.py has the same rules in Python for the built-in copy; tests/faq.test.js checks they match. */
(function () {
  "use strict";

  // Reads CSV text (as Google Sheets publishes it) into an array of rows.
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

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  // A link may go to a web address, an email, or one of the site's own pages (e.g. events.html#x).
  function okHref(u) {
    return /^(https?:\/\/[^\s"<>]+|mailto:[^\s"<>]+|[a-z0-9][a-z0-9_-]*\.html(#[a-z0-9_-]*)?|#[a-z0-9_-]+)$/i.test(u);
  }
  function link(href, text) {
    var ext = /^https?:/i.test(href);
    return '<a href="' + esc(href) + '"' + (ext ? ' target="_blank" rel="noopener"' : "") + ">" + text + "</a>";
  }
  var STATUS = { "ON": "go", "WEATHER CHECK": "watch", "CANCELLED": "off" };

  // One line of text -> safe HTML with links and status words.
  function inline(t) {
    var parts = [], s = String(t), re = /\[([^\]\n]+)\]\(([^)\s]+)\)|(https?:\/\/[^\s<>"]*[^\s<>".,;:!?)])|\{(ON|WEATHER CHECK|CANCELLED)\}/g, m, last = 0;
    while ((m = re.exec(s))) {
      parts.push(esc(s.slice(last, m.index)));
      if (m[1] !== undefined) parts.push(okHref(m[2]) ? link(m[2], esc(m[1])) : esc(m[0]));
      else if (m[3] !== undefined) parts.push(link(m[3], esc(m[3])));
      else parts.push('<span class="status ' + STATUS[m[4]] + '">' + m[4] + "</span>");
      last = re.lastIndex;
    }
    parts.push(esc(s.slice(last)));
    return parts.join("");
  }
  // A full answer -> paragraphs.
  function paragraphs(t) {
    return String(t).replace(/\r\n?/g, "\n").split(/\n[ \t]*\n/).map(function (p) { return p.trim(); }).filter(Boolean)
      .map(function (p) { return "<p>" + p.split("\n").map(function (l) { return inline(l.trim()); }).join("<br>") + "</p>"; }).join("");
  }

  // Turns the Sheet's rows into [{group, items:[{q, short, full}]}], in Sheet order.
  function toGroups(rows) {
    if (!rows.length) return [];
    var head = rows[0].map(function (h) { return h.trim().toLowerCase(); });
    function col(names) { for (var k = 0; k < names.length; k++) { var i = head.indexOf(names[k]); if (i >= 0) return i; } return -1; }
    var gi = col(["group", "section", "category"]), qi = col(["question"]),
        si = col(["short answer", "short", "summary"]), fi = col(["full answer", "full", "answer", "more"]);
    if (qi < 0 || (si < 0 && fi < 0)) return [];
    var out = [], byGroup = {};
    rows.slice(1).forEach(function (r) {
      var g = gi >= 0 ? (r[gi] || "").trim() : "", q = (r[qi] || "").trim();
      var sh = si >= 0 ? (r[si] || "").trim() : "", full = fi >= 0 ? (r[fi] || "").trim() : "";
      if (!q || (!sh && !full)) return;
      if (!byGroup.hasOwnProperty(g)) { byGroup[g] = { group: g, items: [] }; out.push(byGroup[g]); }
      byGroup[g].items.push({ q: q, short: sh, full: full });
    });
    return out;
  }

  // Same markup as the built-in list (tools/build.py), so it looks identical.
  function render(groups) {
    return groups.map(function (g) {
      return (g.group ? '<h2 class="faq-h">' + inline(g.group) + "</h2>" : "") + g.items.map(function (it) {
        return '<details><summary><span class="q">' + inline(it.q) + "</span>" +
          (it.short ? '<span class="a1">' + inline(it.short) + "</span>" : "") + "</summary>" +
          (it.full ? paragraphs(it.full) : "") + "</details>";
      }).join("");
    }).join("");
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { parseCsv: parseCsv, toGroups: toGroups, render: render, inline: inline, paragraphs: paragraphs };
    return;
  }

  var cfg = (window.BSAS_CONFIG || {}).faq || {};
  var box = document.getElementById("faq-list");
  if (!box || !cfg.sheetCsvUrl) return;
  fetch(cfg.sheetCsvUrl, { cache: "no-store" })
    .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.text(); })
    .then(function (t) {
      var groups = toGroups(parseCsv(t));
      if (groups.length) box.innerHTML = render(groups);
    })
    .catch(function (e) { if (window.console) console.warn("FAQ sheet not read, showing the built-in list:", e); });
})();
