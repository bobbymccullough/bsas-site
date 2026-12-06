/* Gallery page: members' astrophotos, and (for the photo officer) the tools to look after them.
   Visitors see the photos the Google script lists. Clicking one opens it big, with its details and
   the link to the full-size original (AstroBin and so on) if the photographer gave one.
   People with the "photos" job (or admin), signed in through the Members area, also get:
   Photo of the month, Keep, Hide/Show, Mirror on homepage and Remove on each photo, and how full
   the gallery's space is. */
(function () {
  "use strict";
  var PH = window.BSAS_PHOTOS, M = window.BSAS_MEMBERS, root = document.getElementById("gallery-app");
  if (!root || !PH) return;
  var esc = (M && M.esc) || function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); };
  var photos = [], officer = null, info = null, current = -1, lastMsg = null;

  function hostOf(u) { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return ""; } }
  function niceDate(iso) {
    var d = new Date(iso + "T12:00:00");
    return isNaN(d) ? iso : d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  }
  function thisMonth() { return new Date().toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "America/Chicago" }); }

  /* ---------- Loading ---------- */
  function start() {
    if (!PH.ready) { root.innerHTML = '<div class="stub"><b>Coming soon:</b> the members\' photo gallery is being set up.</div>'; return; }
    var pass = M && M.getPass();
    var jobs = (pass && pass.jobs) || [];
    if (pass && (jobs.indexOf("photos") >= 0 || jobs.indexOf("admin") >= 0)) loadOfficer(pass);
    else loadPublic();
  }

  function loadPublic() {
    PH.load().then(function (d) {
      if (!d || !d.ok) throw new Error((d && d.message) || "gallery");
      photos = d.photos || []; officer = null; draw();
    }).catch(function () { root.innerHTML = '<p class="stub">The gallery couldn\'t be loaded just now. Please try again in a minute.</p>'; });
  }

  function loadOfficer(pass) {
    if (!photos.length) root.innerHTML = '<p class="loading">Loading the gallery…</p>';
    M.call({ action: "photoList", token: pass.token }).then(function (d) {
      if (!d.ok) { if (d.error === "signed-out") M.signOut(); return loadPublic(); }
      photos = d.photos || []; officer = pass; info = d; draw();
    }).catch(loadPublic);
  }

  /* ---------- Drawing ---------- */
  function draw() {
    var html = "";
    if (officer) html += officerBar();
    var shown = officer ? photos : photos.filter(function (p) { return p.show !== false; });
    if (!shown.length) {
      html += '<div class="stub"><b>No photos yet.</b> Members can add theirs with <a href="share-photo.html">Share a photo</a>.</div>';
      root.innerHTML = html; wireOfficerBar(); return;
    }
    html += '<div class="gal">' + shown.map(function (p) {
      var i = photos.indexOf(p);
      var badges = (p.potm ? '<span class="status go">Photo of the month · ' + esc(p.potm) + "</span>" : "") +
        (officer && p.keep && !p.potm ? '<span class="status pending">Keep</span>' : "") +
        (officer && p.show === false ? '<span class="status watch">Hidden</span>' : "");
      return '<figure class="gal-item' + (p.show === false ? " is-hidden" : "") + '" data-i="' + i + '">' +
        '<button type="button" class="gal-open" data-open="' + i + '" aria-label="Open ' + esc(p.title) + ' by ' + esc(p.credit) + '"><span class="gal-ph" data-img="' + i + '"></span></button>' +
        "<figcaption><b>" + esc(p.title) + '</b><span class="muted">' + esc(p.credit) + "</span>" + (badges ? '<span class="gal-badges">' + badges + "</span>" : "") + "</figcaption>" +
        (officer ? tools(p, i) : "") + "</figure>";
    }).join("") + "</div>";
    root.innerHTML = html;
    root.querySelectorAll("[data-img]").forEach(function (el) {
      var p = photos[+el.getAttribute("data-img")];
      if (p.width && p.height) el.style.aspectRatio = p.width + " / " + p.height;
      el.appendChild(PH.img(p.small || p.large, 800, ""));
    });
    wireOfficerBar();
    var m = location.hash.match(/^#p=([\w-]+)/);
    if (m) { var k = photos.findIndex(function (p) { return p.id === m[1]; }); if (k >= 0) openBox(k); }
  }

  root.addEventListener("click", function (e) {
    var o = e.target.closest("[data-open]");
    if (o) { openBox(+o.getAttribute("data-open")); return; }
    var b = e.target.closest("[data-op]");
    if (b) doOp(b);
  });

  /* ---------- Big view ---------- */
  var box = document.getElementById("gal-box");
  function openBox(i) {
    if (!box || !photos[i]) return;
    current = i;
    var p = photos[i], host = hostOf(p.link), big = PH.url(p.large, 3200);
    box.querySelector(".lb-img").innerHTML = "";
    var im = PH.img(p.large, PH.widthFor(Math.min(window.innerWidth, 1400)), p.title);
    im.loading = "eager";
    box.querySelector(".lb-img").appendChild(im);
    box.querySelector(".lb-text").innerHTML =
      "<h2>" + esc(p.title) + "</h2>" +
      '<p class="muted" style="margin:0 0 8px">By <b>' + esc(p.credit) + "</b>" + (p.added ? " · added " + esc(niceDate(p.added)) : "") +
      (p.potm ? ' · <span class="status go">Photo of the month · ' + esc(p.potm) + "</span>" : "") + "</p>" +
      (p.description ? "<p>" + esc(p.description) + "</p>" : "") +
      (p.details ? '<p class="small muted">' + esc(p.details) + "</p>" : "") +
      '<p class="btns">' + (p.link ? '<a class="btn btn-gold" href="' + esc(p.link) + '" target="_blank" rel="noopener">Full size' + (host ? " on " + esc(host) : "") + "</a> " : "") +
      '<a class="btn btn-ghost" href="' + esc(big) + '" target="_blank" rel="noopener">Open this picture on its own</a></p>';
    if (!box.open) box.showModal();
    try { history.replaceState(null, "", "#p=" + p.id); } catch (e) {}
  }
  function step(d) {
    var list = officer ? photos : photos.filter(function (p) { return p.show !== false; });
    var k = list.indexOf(photos[current]);
    if (k < 0) return;
    openBox(photos.indexOf(list[(k + d + list.length) % list.length]));
  }
  if (box) {
    box.querySelector(".lb-prev").addEventListener("click", function () { step(-1); });
    box.querySelector(".lb-next").addEventListener("click", function () { step(1); });
    box.addEventListener("keydown", function (e) { if (e.key === "ArrowLeft") step(-1); if (e.key === "ArrowRight") step(1); });
    box.addEventListener("click", function (e) { if (e.target === box) box.close(); });
    box.addEventListener("close", function () { try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {} });
  }

  /* ---------- Photo officer tools ---------- */
  function officerBar() {
    var s = (info && info.space) || {};
    var pct = Math.min(100, s.percent || 0);
    return '<div class="card gal-admin"><span class="k">Photo officer</span>' +
      "<p style=\"margin:4px 0 10px\">You can pick the Photo of the month, mark photos to <b>Keep</b>, hide or remove them. " +
      "When the gallery's space fills up, the oldest photos are removed automatically, except ones marked Keep and past Photos of the month.</p>" +
      '<div class="meter" role="img" aria-label="' + esc(s.text || "") + '"><span style="width:' + pct + '%"' + (pct >= 80 ? ' class="hi"' : "") + "></span></div>" +
      '<p class="small muted" style="margin:6px 0 12px">' + esc(s.text || "") + (s.keptMb ? " " + Math.round(s.keptMb) + " MB of it is marked Keep." : "") + "</p>" +
      '<p class="btns" style="margin:0"><a class="btn btn-gold" href="share-photo.html">Add a photo</a>' +
      (info && info.sheetUrl ? ' <a class="btn btn-ghost" href="' + esc(info.sheetUrl) + '" target="_blank" rel="noopener">Photos Sheet (fix words)</a>' : "") +
      (info && info.folderUrl ? ' <a class="btn btn-ghost" href="' + esc(info.folderUrl) + '" target="_blank" rel="noopener">Photo folder</a>' : "") +
      ' <button class="btn btn-ghost" type="button" id="gal-public">See it as visitors do</button></p>' +
      '<p class="m-msg" id="gal-msg" role="status" aria-live="polite"></p></div>';
  }
  function wireOfficerBar() {
    if (lastMsg && document.getElementById("gal-msg")) say(lastMsg[0], lastMsg[1]);
    var b = document.getElementById("gal-public");
    if (b) b.addEventListener("click", function () { officer = null; draw(); });
  }
  function tools(p, i) {
    function btn(op, label, on, extra) {
      return '<button type="button" class="chip' + (on ? " on" : "") + '" data-op="' + op + '" data-i="' + i + '"' +
        (on !== undefined ? ' aria-pressed="' + !!on + '"' : "") + (extra || "") + ">" + label + "</button>";
    }
    return '<div class="gal-tools">' +
      btn("potm", p.potm ? "Photo of the month ✓" : "Make Photo of the month", undefined, p.potm ? ' title="Already chosen for ' + esc(p.potm) + '"' : "") +
      btn("keep", "Keep", !!p.keep) +
      '<button type="button" class="chip" data-op="show" data-i="' + i + '" data-value="' + (p.show === false) + '">' + (p.show === false ? "Show in gallery" : "Hide") + "</button>" +
      (p.potm ? btn("mirror", "Mirror on homepage", !!p.mirror) : "") +
      btn("remove", "Remove") + "</div>";
  }
  function say(t, bad) { lastMsg = [t, bad]; var el = document.getElementById("gal-msg"); if (el) { el.textContent = t; el.className = "m-msg" + (bad ? " bad" : ""); } }

  function doOp(b) {
    var p = photos[+b.getAttribute("data-i")], op = b.getAttribute("data-op"), req = { action: "photoAdmin", token: officer.token, id: p.id, op: op };
    if (op === "potm") {
      var month = thisMonth();
      if (p.potm === month) return;
      var long = Math.max(p.width || 0, p.height || 0);
      var cur = photos.filter(function (q) { return q.potm === month && q !== p; })[0];
      var ask = (cur ? "\"" + cur.title + "\" is already the Photo of the month for " + month + ". Make \"" + p.title + "\" the Photo of the month instead?" :
                      "Make \"" + p.title + "\" the Photo of the month for " + month + "? It goes on the homepage banner within a few minutes, and is kept for good.") +
        (long && long < 2400 ? "\n\nNote: this photo is only " + long + " pixels across, so it may look a little soft on the banner on big screens." : "");
      if (!confirm(ask)) return;
      req.month = month;
    } else if (op === "remove") {
      if (!confirm("Remove \"" + p.title + "\" by " + p.credit + " from the gallery? Its details go to the Removed tab of the Photos Sheet, and the picture stays in the Google Drive trash for 30 days.")) return;
    } else {
      req.value = b.hasAttribute("data-value") ? b.getAttribute("data-value") === "true" : b.getAttribute("aria-pressed") !== "true";
    }
    b.disabled = true; say("Saving…");
    M.call(req).then(function (r) {
      if (!r.ok) { b.disabled = false; say(r.message || "That didn't work.", true); return; }
      PH.forget();
      say(op === "potm" ? "Done. The homepage shows it within a few minutes." : op === "remove" ? "Removed." : "Saved.");
      loadOfficer(officer);
    }).catch(function () { b.disabled = false; say("Couldn't reach the gallery. Please try again.", true); });
  }

  start();
})();
