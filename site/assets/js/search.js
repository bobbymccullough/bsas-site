/* Site search: the magnifying-glass button in the header (or press "/").
   It searches three kinds of things, all in the visitor's browser (no search engine involved):
     - every public page, from assets/data/search-index.js (made by tools/build.py each build)
     - upcoming events, read from the club calendar the same way the Events page does
     - the FAQ and Links Sheets and the gallery's photo titles, read live, so a change officers
       make in a Sheet is searchable straight away, without a rebuild
   Members-only things (loaners, the permit, the officers' page) are never in it.
   A result inside a long page opens the page at that spot (#find=words). */
(function () {
  "use strict";
  var B = window.BSAS || {}, C = window.BSAS_CONFIG || {};
  var MAX = 30;

  /* ---------- Reading what there is to search ---------- */
  function parseCsv(text) {   // same rules as faq.js / links.js
    var rows = [], row = [], field = "", i = 0, q = false, c;
    text = String(text).replace(/^﻿/, "");
    while (i < text.length) {
      c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; } else field += c; }
      else if (c === '"') q = true;
      else if (c === ",") { row.push(field); field = ""; }
      else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(field); rows.push(row); row = []; field = ""; }
      else field += c;
      i++;
    }
    if (field !== "" || row.length) { row.push(field); rows.push(row); }
    return rows;
  }
  function sheet(url) {
    return fetch(url, { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.text(); })
      .then(function (t) {
        var rows = parseCsv(t); if (!rows.length) return [];
        var head = rows[0].map(function (h) { return h.trim().toLowerCase(); });
        return rows.slice(1).map(function (r) { var o = {}; head.forEach(function (h, i) { o[h] = (r[i] || "").trim(); }); return o; });
      });
  }
  function pick(o, names) { for (var i = 0; i < names.length; i++) if (o[names[i]]) return o[names[i]]; return ""; }
  // FAQ answers use [words](link) and {ON}; search the plain words.
  function plain(s) { return String(s || "").replace(/\[([^\]\n]+)\]\([^)\s]+\)/g, "$1").replace(/\{(ON|WEATHER CHECK|CANCELLED)\}/g, "$1"); }

  function loadScript(src) {
    return new Promise(function (ok, fail) {
      var s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = fail; document.head.appendChild(s);
    });
  }

  var data = { page: [], faq: [], link: [], event: [], photo: [] }, loading = null, onUpdate = function () {};
  function load(indexSrc) {
    if (loading) return loading;
    var jobs = [];
    // 1. The pages (always there)
    jobs.push(loadScript(indexSrc).then(function () {
      var all = window.BSAS_SEARCH_INDEX || [];
      ["page", "faq", "link"].forEach(function (k) {
        if (k === "page" || !data[k].live) data[k] = all.filter(function (e) { return e.s === k; });
      });
      onUpdate();
    }));
    // 2. Upcoming events
    if (B.loadEvents) jobs.push(B.loadEvents().then(function (res) {
      data.event = (res.events || []).map(function (ev) {
        var when = B.shortDate(ev.start) + (ev.allDay ? "" : " · " + B.time(ev.start));
        return { s: "event", u: B.eventUrl(ev), t: ev.title, p: "Events", w: when, st: ev.status,
          x: [B.placeName ? B.placeName(ev) : ev.location, ev.description].filter(Boolean).join(" · "), d: +ev.start };
      });
      onUpdate();
    }).catch(function () {}));
    // 3. The FAQ and Links Sheets (newer than the copy in the page index, if they can be read)
    var fq = (C.faq || {}).sheetCsvUrl;
    if (fq) jobs.push(sheet(fq).then(function (rows) {
      var list = rows.filter(function (r) { return r.question; }).map(function (r) {
        return { s: "faq", u: "faq.html", p: "FAQ", t: r.question,
          x: plain([pick(r, ["short answer", "short", "summary"]), pick(r, ["full answer", "full", "answer", "more"])].join(" ")),
          g: pick(r, ["group", "section", "category"]) };
      });
      if (list.length) { data.faq = list; data.faq.live = true; onUpdate(); }
    }).catch(function () {}));
    var lk = (C.links || {}).sheetCsvUrl;
    if (lk) jobs.push(sheet(lk).then(function (rows) {
      var list = rows.filter(function (r) { return r.name && /^https?:\/\//i.test(r.link || ""); }).map(function (r) {
        return { s: "link", u: r.link, p: "Astronomy links", t: r.name, x: r.description || "", g: r.category || "" };
      });
      if (list.length) { data.link = list; data.link.live = true; onUpdate(); }
    }).catch(function () {}));
    // 4. Gallery photo titles (the list the Gallery page keeps, or a fresh one)
    var PH = window.BSAS_PHOTOS;
    var gal = PH ? PH.load() : galleryList();
    jobs.push(gal.then(function (d) {
      data.photo = ((d && d.photos) || []).filter(function (p) { return p.show !== false && p.title; }).map(function (p) {
        return { s: "photo", u: "gallery.html#p=" + encodeURIComponent(p.id), t: p.title, p: "Photo gallery",
          x: [p.credit ? "by " + p.credit : "", p.potm ? "Photo of the month " + p.potm : "", p.caption || p.description || ""].filter(Boolean).join(" · ") };
      });
      onUpdate();
    }).catch(function () {}));
    return (loading = Promise.all(jobs));
  }
  function galleryList() {
    try { var c = JSON.parse(localStorage.getItem("bsas.gallery") || "null"); if (c && c.data && c.data.ok) return Promise.resolve(c.data); } catch (e) {}
    var url = (C.members || {}).scriptUrl;
    if (!url) return Promise.resolve(null);
    return fetch(url, { method: "POST", body: JSON.stringify({ action: "gallery" }), redirect: "follow" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { if (d && d.ok) { try { localStorage.setItem("bsas.gallery", JSON.stringify({ at: Date.now(), data: d })); } catch (e) {} } return d; });
  }

  /* ---------- Matching ---------- */
  function norm(s) {
    return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’'`]/g, "").replace(/[^a-z0-9]+/g, " ");
  }
  var STOP = { the: 1, a: 1, an: 1, and: 1, of: 1, to: 1, in: 1, is: 1, for: 1, on: 1, at: 1, i: 1, do: 1, how: 1, what: 1, can: 1, my: 1 };
  // A few words people search for that the site says differently.
  var ALSO = { dues: "membership", fee: "price", fees: "price", cost: "price", costs: "price", scope: "telescope", scopes: "telescope",
    borrow: "loaner", loan: "loaner", rent: "loaner", lend: "loaner", donation: "donate", gift: "donate", meetup: "meeting",
    stargazing: "star party", observing: "star party", weather: "clear sky", cloudy: "clear sky", cloud: "clear sky",
    kids: "children", kid: "children", family: "children", stream: "live", zoom: "live", youtube: "live", email: "contact", photos: "gallery", pictures: "gallery" };
  function terms(q) {
    var w = norm(q).split(" ").filter(Boolean);
    var keep = w.filter(function (x) { return !STOP[x]; });
    return keep.length ? keep : w;
  }
  // "parties" also finds "party", "nebulae" finds "nebula", and so on.
  function stem(w) { return w.length > 4 ? w.replace(/(ies|es|s|ae)$/, "") : w; }
  function one(n, w) {
    var sw = " " + w, s = 0;
    if (n.t.indexOf(sw + " ") >= 0) s = 12; else if (n.t.indexOf(sw) >= 0) s = 9; else if (n.t.indexOf(w) >= 0) s = 5;
    if (n.h.indexOf(sw) >= 0) s = Math.max(s, 4);
    if (n.x.indexOf(sw) >= 0) s = Math.max(s, 3); else if (!s && w.length > 3 && n.x.indexOf(w) >= 0) s = 1;
    return s;
  }
  // Each word in the search must appear somewhere; words in a title count most.
  function score(e, words, phrase) {
    if (!e._n) e._n = { t: " " + norm(e.t) + " ", h: " " + norm([e.p, e.g, e.w, e.k].join(" ")) + " ", x: " " + norm(e.x) + " " };
    var n = e._n, total = 0;
    for (var i = 0; i < words.length; i++) {
      var s = one(n, words[i]);
      if (!s && stem(words[i]) !== words[i]) s = one(n, stem(words[i])) - 1;
      if (!s && /y$/.test(words[i])) s = one(n, words[i].slice(0, -1) + "ie") - 1;   // party -> parties
      if (!s && ALSO[words[i]]) s = one(n, ALSO[words[i]]) - 2;
      if (s <= 0) return 0;
      total += s;
    }
    if (phrase && words.length > 1 && n.t.indexOf(phrase) >= 0) total += 15;
    else if (phrase && words.length > 1 && n.x.indexOf(phrase) >= 0) total += 5;
    if (e.s === "page" && !e.a && e.t === e.p) total += 2;  // a whole page beats one of its sections
    if (e.s === "event") total += 1;
    return total;
  }
  function search(q) {
    var words = terms(q); if (!words.length) return [];
    var phrase = " " + words.join(" "), out = [];
    ["event", "faq", "page", "photo", "link"].forEach(function (k) {
      data[k].forEach(function (e) { var s = score(e, words, phrase); if (s) out.push({ e: e, s: s }); });
    });
    out.sort(function (a, b) { return b.s - a.s || (a.e.d || 0) - (b.e.d || 0); });
    return out.map(function (r) { return r.e; });
  }

  /* ---------- Showing results ---------- */
  var esc = B.esc || function (s) { return String(s).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); };
  function words4mark(q) {
    var out = [];
    terms(q).forEach(function (w) { out.push(w, stem(w)); if (/y$/.test(w)) out.push(w.slice(0, -1) + "ie"); if (ALSO[w]) out = out.concat(ALSO[w].split(" ")); });
    return out.filter(function (w, i) { return w.length > 1 && out.indexOf(w) === i; }).sort(function (a, b) { return b.length - a.length; });
  }
  function mark(text, ws) {
    if (!ws.length) return esc(text);
    var re = new RegExp("(" + ws.map(function (w) { return w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }).join("|") + ")", "ig");
    return String(text).split(re).map(function (part, i) { return i % 2 ? "<mark>" + esc(part) + "</mark>" : esc(part); }).join("");
  }
  function snippet(text, ws) {
    text = String(text || ""); if (!text) return "";
    var low = text.toLowerCase(), at = -1;
    for (var i = 0; i < ws.length && at < 0; i++) at = low.indexOf(ws[i]);
    var from = at > 60 ? text.lastIndexOf(" ", at - 50) + 1 : 0;
    var cut = text.slice(from, from + 170);
    if (from + 170 < text.length) cut = cut.replace(/\s+\S*$/, "") + "…";
    return (from ? "…" : "") + mark(cut, ws);
  }
  var LABEL = { page: "Page", faq: "FAQ", link: "Link", event: "Event", photo: "Photo" };
  function href(e) {
    if (e.s === "faq") return "faq.html#find=" + encodeURIComponent(e.t);
    if (e.s === "page" && e.t !== e.p) return e.u + "#" + (e.a || "find=" + encodeURIComponent(e.t));
    return e.u;
  }
  function row(e, ws) {
    var ext = /^https?:/i.test(e.u);
    var where = e.s === "event" ? e.w : e.s === "link" ? (e.g || "Astronomy links") : e.s === "page" ? (e.t !== e.p ? e.p : "") : e.s === "faq" ? "FAQ" + (e.g ? " · " + e.g : "") : e.p;
    var st = e.st ? ' <span class="status ' + ({ ON: "go", "WEATHER CHECK": "watch", CANCELLED: "off" }[e.st] || "") + '">' + esc(e.st) + "</span>" : "";
    return '<li><a class="sr-hit" href="' + esc(href(e)) + '"' + (ext ? ' target="_blank" rel="noopener"' : "") + ">" +
      '<span class="sr-kind sr-' + e.s + '">' + LABEL[e.s] + "</span>" +
      '<span class="sr-body"><b>' + mark(e.t, ws) + st + (ext ? ' <span class="sr-ext" aria-label="opens another site">↗</span>' : "") + "</b>" +
      (where ? '<span class="sr-where">' + esc(where) + "</span>" : "") +
      (e.x ? '<span class="sr-snip">' + snippet(e.x, ws) + "</span>" : "") + "</span></a></li>";
  }

  /* ---------- The search window ---------- */
  var dlg, input, list, status, opener, indexSrc, lastQ = "";
  var SUGGEST = ["star party", "first telescope", "join", "meeting", "loaner", "dark sky", "Clear Sky", "Jupiter"];

  function build() {
    dlg = document.createElement("dialog");
    dlg.className = "search-dlg"; dlg.setAttribute("aria-label", "Search the site");
    dlg.innerHTML = '<div class="search-box"><form role="search" class="search-form">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 3a7 7 0 0 1 5.6 11.2l5.1 5.1-1.4 1.4-5.1-5.1A7 7 0 1 1 10 3zm0 2a5 5 0 1 0 0 10 5 5 0 0 0 0-10z"/></svg>' +
      '<input type="search" name="q" placeholder="Search events, pages, FAQ, links…" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" aria-label="Search the site" aria-controls="sr-list">' +
      '<button type="button" class="search-close" aria-label="Close search">Close</button></form>' +
      '<p class="sr-status" role="status" aria-live="polite"></p><ul class="sr-list" id="sr-list"></ul></div>';
    document.body.appendChild(dlg);
    input = dlg.querySelector("input"); list = dlg.querySelector(".sr-list"); status = dlg.querySelector(".sr-status");
    var t;
    input.addEventListener("input", function () { clearTimeout(t); t = setTimeout(run, 90); });
    dlg.querySelector("form").addEventListener("submit", function (e) {
      e.preventDefault();
      var first = list.querySelector(".sr-hit"); if (first) first.click();
    });
    dlg.querySelector(".search-close").addEventListener("click", close);
    dlg.addEventListener("click", function (e) {
      if (e.target === dlg) close();                       // tap outside the box
      var a = e.target.closest && e.target.closest(".sr-hit, .sr-try");
      if (a && a.classList.contains("sr-try")) { e.preventDefault(); input.value = a.textContent; run(); input.focus(); return; }
      if (a && !a.target) {                                  // same page, different spot: close and jump
        var u = new URL(a.href, location.href);
        if (u.pathname === location.pathname) { close(); if (u.hash) { e.preventDefault(); history.replaceState(null, "", u.hash); jumpTo(); } }
      }
    });
    dlg.addEventListener("close", function () { document.documentElement.classList.remove("search-open"); if (opener) opener.focus(); });
    // Escape closes at once (a search box would otherwise use the first Escape to clear itself)
    dlg.addEventListener("keydown", function (e) { if (e.key === "Escape") { e.preventDefault(); close(); } });
    // Arrow keys move through the results
    dlg.addEventListener("keydown", function (e) {
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      var hits = Array.prototype.slice.call(list.querySelectorAll(".sr-hit")); if (!hits.length) return;
      var i = hits.indexOf(document.activeElement);
      e.preventDefault();
      if (e.key === "ArrowDown") (hits[i + 1] || hits[0]).focus();
      else if (i <= 0) input.focus(); else hits[i - 1].focus();
    });
    onUpdate = function () { if (dlg.open) run(true); };
  }
  function open(q) {
    if (!dlg) build();
    opener = document.activeElement;
    document.documentElement.classList.add("search-open");
    if (typeof dlg.showModal === "function") dlg.showModal(); else dlg.setAttribute("open", "");
    if (q != null) input.value = q;
    input.focus(); input.select();
    load(indexSrc);
    run();
  }
  function close() { if (dlg.open) { if (dlg.close) dlg.close(); else { dlg.removeAttribute("open"); dlg.dispatchEvent(new Event("close")); } } }

  function run(quiet) {
    var q = input.value.trim();
    if (quiet && q === lastQ && !q) return;
    lastQ = q;
    if (!q) {
      list.innerHTML = "";
      status.innerHTML = "Try: " + SUGGEST.map(function (s) { return '<a href="#" class="sr-try">' + esc(s) + "</a>"; }).join(" ");
      return;
    }
    var hits = search(q), ws = words4mark(q);
    var busy = !data.page.length;
    list.innerHTML = hits.slice(0, MAX).map(function (e) { return row(e, ws); }).join("");
    status.innerHTML = busy ? "Searching…"
      : hits.length ? esc(hits.length > MAX ? "Top " + MAX + " of " + hits.length + " results" : hits.length + (hits.length === 1 ? " result" : " results"))
      : 'Nothing found for “' + esc(q) + '”. Try fewer or different words, or <a href="contact.html">ask us</a>.';
  }

  /* ---------- Arriving from a result: page.html#find=words ---------- */
  // Scrolls to the heading, question or paragraph with those words, opens it if it's folded
  // away, and lights it up for a moment. Keeps trying for a few seconds, because some parts of
  // a page (the FAQ from its Sheet, for example) are filled in after the page loads.
  function jumpTo() {
    var m = location.hash.match(/^#find=(.+)$/); if (!m) return;
    var want = norm(decodeURIComponent(m[1])).trim(); if (!want) return;
    var done = null, tries = 0;
    (function look() {
      if (done && document.contains(done)) return;
      var main = document.getElementById("main"), best = null;
      if (main) {
        // headings and questions first, then any other text; never the "On this page" list
        ["h2, h3, summary .q", "summary, dt, th, b, strong", "p, li"].forEach(function (sel) {
          var els = Array.prototype.filter.call(main.querySelectorAll(sel), function (el) { return !el.closest(".toc, nav, .search-dlg"); });
          for (var i = 0; i < els.length && !best; i++) if (norm(els[i].textContent).trim() === want) best = els[i];
          for (i = 0; i < els.length && !best; i++) if (norm(els[i].textContent).indexOf(want) >= 0) best = els[i];
        });
      }
      if (best) {
        var d = best.closest("details"); if (d) d.open = true;
        var box = best.closest("details") || best;
        var smooth = !(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
        box.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
        box.classList.remove("found-here"); void box.offsetWidth; box.classList.add("found-here");
        done = best;
      }
      if (++tries < 12) setTimeout(look, 400);
    })();
  }

  document.addEventListener("DOMContentLoaded", function () {
    var btn = document.querySelector(".search-btn");
    if (!btn) return;
    indexSrc = btn.getAttribute("data-index");
    btn.hidden = false;
    btn.addEventListener("click", function () { open(); });
    document.addEventListener("keydown", function (e) {
      var tag = (e.target.tagName || "").toLowerCase();
      if (e.target.isContentEditable || tag === "input" || tag === "textarea" || tag === "select") return;
      if ((e.key === "/" && !e.ctrlKey && !e.metaKey) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k")) { e.preventDefault(); open(); }
    });
    // Any page with ?search=words opens the search straight away
    var q = new URLSearchParams(location.search).get("search");
    if (q) open(q);
    jumpTo();
  });
  window.addEventListener("hashchange", jumpTo);
  window.BSAS_SEARCH = { open: function (q) { open(q); }, search: search, _data: data, _load: function () { return load(indexSrc); } };
})();
