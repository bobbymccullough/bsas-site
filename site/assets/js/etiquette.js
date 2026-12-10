/* Etiquette and Guidelines for BSAS Star Parties (members only). The words come from the "Website: Star party etiquette"
   Google Sheet, through the members script, so officers can edit them. Nothing about the text is kept in the website. */
(function () {
  "use strict";
  var M = window.BSAS_MEMBERS, root = document.getElementById("etiquette-app");
  if (!root || !M) return;
  var esc = M.esc;

  // Plain text -> safe HTML. **bold** and [words](https://link) are allowed.
  function fmt(s) {
    var h = esc(s);
    h = h.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+|[\w.\-\/#?=&]+\.html[^\s)]*)\)/g, function (m, t, u) {
      return '<a href="' + u + '"' + (/^https?:/.test(u) ? ' target="_blank" rel="noopener"' : "") + ">" + t + "</a>";
    });
    return h.replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>");
  }

  // Rows -> nested lists. A Location groups its rows under a bullet with the place's name, one level down.
  function listHtml(rows) {
    var out = "", depth = 0, openLi = [];   // openLi[d]: an <li> at list depth d is still open
    function close(to) { while (depth > to) { if (openLi[depth]) out += "</li>"; out += "</ul>"; openLi[depth] = false; depth--; } }
    function add(d, html) {
      close(d);
      while (depth < d) { out += "<ul>"; depth++; openLi[depth] = false; }
      if (openLi[d]) out += "</li>";
      out += "<li>" + html; openLi[d] = true;
    }
    var lastLoc = "";
    rows.forEach(function (r) {
      var base = 1;
      if (r.location) {
        if (r.location !== lastLoc) add(1, "<b>" + esc(r.location) + ":</b>");
        base = 2;
      }
      lastLoc = r.location || "";
      add(base + (typeof r.indent === "number" ? r.indent : 0), fmt(r.text));
    });
    close(0);
    return out;
  }

  function render(data) {
    var order = [], by = {};
    data.rows.forEach(function (r) {
      var s = r.section || "";
      if (!by[s]) { by[s] = []; order.push(s); }
      by[s].push(r);
    });
    var html = "";
    if (data.editUrl) html += '<p class="eq-note">You look after this page. <a href="' + esc(data.editUrl) + '" target="_blank" rel="noopener">Edit the guidelines in Google Sheets</a>; changes show here within a minute or so.</p>';
    order.forEach(function (s) {
      var intro = /^(intro|introduction)$/i.test(s) || s === "";
      html += intro ? '<section class="eq-sec prose">' : '<section class="eq-sec prose" id="' + esc(s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")) + '"><h2>' + esc(s) + "</h2>";
      var buf = [], secRows = by[s];
      function flush() { if (buf.length) { html += listHtml(buf); buf = []; } }
      secRows.forEach(function (r) {
        if (r.indent === "p") { flush(); html += "<p>" + fmt(r.text) + "</p>"; } else buf.push(r);
      });
      flush();
      html += "</section>";
    });
    if (!order.length) html += '<p class="muted">The guidelines haven\'t been filled in yet.</p>';
    root.innerHTML = html;
  }

  function start() {
    if (!((window.BSAS_CONFIG || {}).members || {}).scriptUrl) { root.innerHTML = '<div class="stub"><b>Coming soon:</b> the guidelines are being set up.</div>'; return; }
    var pass = M.getPass();
    if (!pass) { root.innerHTML = '<div class="stub"><b>Members only.</b> Sign in to read the star party guidelines. <a class="btn btn-gold" href="members.html?next=etiquette.html" style="margin-left:8px">Sign in</a></div>'; return; }
    root.innerHTML = '<p class="loading">Loading the guidelines…</p>';
    M.call({ action: "etiquette", token: pass.token }).then(function (r) {
      if (!r.ok) {
        if (r.error === "signed-out") { M.signOut(); root.innerHTML = '<div class="stub">' + esc(r.message || "Please sign in again.") + ' <a class="btn btn-gold" href="members.html?next=etiquette.html">Sign in</a></div>'; }
        else root.innerHTML = '<p class="stub">The guidelines aren\'t switched on yet. Ask an officer.' + (r.message ? ' <span class="muted small">(' + esc(r.message) + ")</span>" : "") + "</p>";
        return;
      }
      render(r);
    }).catch(function () { root.innerHTML = '<p class="stub">Couldn\'t reach the members area. Please try again in a minute.</p>'; });
  }
  start();
})();
