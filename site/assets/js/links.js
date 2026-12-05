/* Links page: astronomy links for everyone in the area, read from the club's "Website: Links" Google Sheet.
   The page already shows a built-in copy of the list. If config.js has links.sheetCsvUrl,
   this swaps in the Sheet's current list. If the Sheet can't be read, the built-in copy stays.

   Sheet columns (first row is the header, any order, extra columns ignored):
     Category    - the heading the link is listed under, e.g. "Astronomy clubs in the region"
     Name        - what the link is called on the page
     Link        - the web address. Rows with no link are skipped (handy for example or draft rows).
     Description - optional, one short line under the name
   Categories and links show in the order they appear in the Sheet. Blank rows are skipped.
   The search box filters by name, description, category and web address. */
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

  // Only real web addresses become links. "www.example.org" gets https:// added;
  // anything else (javascript:, mailto:, typos) is skipped.
  function cleanUrl(u) {
    u = String(u || "").trim();
    if (/^www\./i.test(u)) u = "https://" + u;
    return /^https?:\/\/[^\s/$.?#][^\s]*$/i.test(u) ? u : "";
  }

  function slug(s) {
    return "cat-" + String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  }

  // Turns the Sheet's rows into [{category, links:[{name, url, desc}]}], in Sheet order.
  function toCategories(rows) {
    if (!rows.length) return [];
    var head = rows[0].map(function (h) { return h.trim().toLowerCase(); });
    function col(names) { for (var k = 0; k < names.length; k++) { var i = head.indexOf(names[k]); if (i >= 0) return i; } return -1; }
    var ci = col(["category", "section"]), ni = col(["name", "title"]), li = col(["link", "url", "website", "web address"]),
        di = col(["description", "about", "note", "notes"]);
    if (ci < 0 || ni < 0 || li < 0) return [];
    var out = [], byCat = {};
    rows.slice(1).forEach(function (r) {
      var cat = (r[ci] || "").trim(), name = (r[ni] || "").trim(), url = cleanUrl(r[li]);
      if (!cat || !name || !url) return;
      if (!byCat[cat]) { byCat[cat] = { category: cat, links: [] }; out.push(byCat[cat]); }
      byCat[cat].links.push({ name: name, url: url, desc: di >= 0 ? (r[di] || "").trim() : "" });
    });
    return out;
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function host(u) { var m = /^https?:\/\/(?:www\.)?([^\/?#:]+)/i.exec(u); return m ? m[1] : ""; }

  // Same markup as the built-in list (tools/build.py), so it looks identical.
  function renderToc(cats) {
    return cats.map(function (c) { return '<li><a href="#' + slug(c.category) + '">' + esc(c.category) + "</a></li>"; }).join("");
  }
  function render(cats) {
    return cats.map(function (c) {
      return '<section class="link-cat" id="' + slug(c.category) + '"><h2>' + esc(c.category) + '</h2><div class="cards link-cards">' +
        c.links.map(function (l) {
          return '<a class="card link-card" href="' + esc(l.url) + '" target="_blank" rel="noopener"><b>' + esc(l.name) + "</b>" +
            (l.desc ? "<span>" + esc(l.desc) + "</span>" : "") + '<span class="k">' + esc(host(l.url)) + "</span></a>";
        }).join("") + "</div></section>";
    }).join("");
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { parseCsv: parseCsv, toCategories: toCategories, render: render, renderToc: renderToc, cleanUrl: cleanUrl, slug: slug };
    return;
  }

  var box = document.getElementById("links-list"), toc = document.getElementById("links-toc"),
      search = document.getElementById("links-search"), none = document.getElementById("links-none");

  // Search: hide cards (and whole categories) that don't match.
  function filter() {
    if (!box || !search) return;
    var words = search.value.toLowerCase().split(/\s+/).filter(Boolean), shown = 0;
    box.querySelectorAll(".link-cat").forEach(function (sec) {
      var cat = sec.querySelector("h2").textContent.toLowerCase(), any = false;
      sec.querySelectorAll(".link-card").forEach(function (a) {
        var text = cat + " " + a.textContent.toLowerCase() + " " + a.href.toLowerCase();
        var ok = words.every(function (w) { return text.indexOf(w) >= 0; });
        a.hidden = !ok; if (ok) { any = true; shown++; }
      });
      sec.hidden = !any;
    });
    if (none) none.hidden = shown > 0;
  }
  if (search) search.addEventListener("input", filter);

  var cfg = (window.BSAS_CONFIG || {}).links || {};
  if (!box || !cfg.sheetCsvUrl) return;
  fetch(cfg.sheetCsvUrl, { cache: "no-store" })
    .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.text(); })
    .then(function (t) {
      var cats = toCategories(parseCsv(t));
      if (!cats.length) return;
      box.innerHTML = render(cats);
      if (toc) toc.innerHTML = renderToc(cats);
      filter();
    })
    .catch(function (e) { if (window.console) console.warn("Links sheet not read, showing the built-in list:", e); });
})();
