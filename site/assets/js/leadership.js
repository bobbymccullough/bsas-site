/* About page: officers and directors, read from the club's "Website: Leadership" Google Sheet.
   The page already shows a built-in copy of the list. If config.js has leadership.sheetCsvUrl,
   this swaps in the Sheet's current list. If the Sheet can't be read, the built-in copy stays.

   Sheet columns (first row is the header, any order, extra columns ignored):
     Section  - the heading the person is listed under, e.g. "Officers" or "Directors at large"
     Name     - the person's name
     Title    - optional, e.g. "President". Shown after the name.
   Rows show in the order they appear in the Sheet. Blank rows are skipped. */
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

  // Turns the Sheet's rows into [{section, people:[{name, title}]}], in Sheet order.
  function toSections(rows) {
    if (!rows.length) return [];
    var head = rows[0].map(function (h) { return h.trim().toLowerCase(); });
    var si = head.indexOf("section"), ni = head.indexOf("name"), ti = head.indexOf("title");
    if (si < 0 || ni < 0) return [];
    var out = [], bySection = {};
    rows.slice(1).forEach(function (r) {
      var sec = (r[si] || "").trim(), name = (r[ni] || "").trim();
      if (!sec || !name) return;
      if (!bySection[sec]) { bySection[sec] = { section: sec, people: [] }; out.push(bySection[sec]); }
      bySection[sec].people.push({ name: name, title: ti >= 0 ? (r[ti] || "").trim() : "" });
    });
    return out;
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  // Same markup as the built-in list, so it looks identical.
  function render(sections) {
    return sections.map(function (s) {
      return '<div class="card"><span class="k">' + esc(s.section) + '</span><ul class="plain">' +
        s.people.map(function (p) {
          return p.title ? "<li><b>" + esc(p.name) + "</b> · " + esc(p.title) + "</li>" : "<li>" + esc(p.name) + "</li>";
        }).join("") + "</ul></div>";
    }).join("");
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { parseCsv: parseCsv, toSections: toSections, render: render };
    return;
  }

  var cfg = (window.BSAS_CONFIG || {}).leadership || {};
  var box = document.getElementById("leadership");
  if (!box || !cfg.sheetCsvUrl) return;
  fetch(cfg.sheetCsvUrl, { cache: "no-store" })
    .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.text(); })
    .then(function (t) {
      var sections = toSections(parseCsv(t));
      if (sections.length) box.innerHTML = render(sections);
    })
    .catch(function (e) { if (window.console) console.warn("Leadership sheet not read, showing the built-in list:", e); });
})();
