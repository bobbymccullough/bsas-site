/* Member directory: signed-in members search and open the shared profiles (read-only).
   The Google script sends only what each member chose to share. */
(function () {
  "use strict";
  var M = window.BSAS_MEMBERS, root = document.getElementById("directory-app");
  if (!root || !M) return;
  var esc = M.esc, all = [], LABEL = { observer: "Observer", astrophotographer: "Astrophotographer", both: "Observer and astrophotographer" };

  function start() {
    if (!((window.BSAS_CONFIG || {}).members || {}).scriptUrl) { root.innerHTML = '<div class="stub"><b>Coming soon:</b> the member directory is being set up.</div>'; return; }
    var pass = M.getPass();
    if (!pass) {
      root.innerHTML = '<div class="stub"><b>Members only.</b> Sign in to see the directory. <a class="btn btn-gold" href="members.html?next=directory.html" style="margin-left:8px">Sign in</a></div>';
      return;
    }
    root.innerHTML = '<p class="loading">Loading the directory…</p>';
    M.call({ action: "profiles", token: pass.token }).then(function (r) {
      if (!r.ok) { M.signOut(); root.innerHTML = '<div class="stub">' + esc(r.message || "Please sign in again.") + ' <a class="btn btn-gold" href="members.html?next=directory.html">Sign in</a></div>'; return; }
      all = r.profiles || [];
      list();
    }).catch(function () { root.innerHTML = '<p class="stub">Couldn\'t reach the members area. Please try again in a minute.</p>'; });
  }

  function pic(p, cls) {
    return p.photo ? '<img class="' + cls + '" src="' + esc(p.photo) + '" alt="">' : '<div class="' + cls + ' pf-none" aria-hidden="true">' + esc((p.name || "?").charAt(0).toUpperCase()) + "</div>";
  }
  function text(p) { return [p.name, p.interest, LABEL[p.interest], p.bio, p.address, (p.links || []).map(function (l) { return l.label; }).join(" ")].join(" ").toLowerCase(); }

  function list() {
    root.innerHTML =
      '<div class="pf-bar"><label class="pf-search">Search members<input type="search" id="dir-q" placeholder="Name, interest, town, anything in a bio" autocomplete="off"></label>' +
      '<div class="pf-filter" role="group" aria-label="Show"><button type="button" class="btn btn-ghost on" data-f="">Everyone</button><button type="button" class="btn btn-ghost" data-f="observer">Observers</button><button type="button" class="btn btn-ghost" data-f="astrophotographer">Astrophotographers</button></div>' +
      '<a class="btn btn-gold" href="profile.html">My profile</a></div>' +
      '<p class="small muted" id="dir-count" role="status" aria-live="polite"></p><div class="cards" id="dir-cards"></div>' +
      '<dialog id="dir-box" class="lightbox pf-dialog" aria-label="Member profile"><form method="dialog"><button class="popup-x" aria-label="Close">&times;</button></form><div id="dir-detail"></div></dialog>';
    var q = document.getElementById("dir-q"), filter = "";
    function draw() {
      var t = q.value.trim().toLowerCase(), words = t.split(/\s+/).filter(String);
      var shown = all.filter(function (p) {
        if (filter && p.interest !== filter && p.interest !== "both") return false;
        var hay = text(p); return words.every(function (w) { return hay.indexOf(w) >= 0; });
      });
      document.getElementById("dir-count").textContent = shown.length + " of " + all.length + " shared profile" + (all.length === 1 ? "" : "s");
      document.getElementById("dir-cards").innerHTML = shown.length ? shown.map(function (p) {
        return '<button type="button" class="card pf-card" data-i="' + all.indexOf(p) + '">' + pic(p, "pf-thumb") + "<span><b>" + esc(p.name) + (p.me ? ' <span class="status go">You</span>' : "") + "</b>" +
          (p.interest ? '<span class="small muted">' + esc(LABEL[p.interest]) + "</span>" : "") +
          (p.bio ? '<span class="small">' + esc(p.bio.length > 90 ? p.bio.slice(0, 90) + "…" : p.bio) + "</span>" : "") + "</span></button>";
      }).join("") : '<p class="muted">' + (all.length ? "No one matches that search." : 'No one has shared a profile yet. Be the first: <a href="profile.html">make your profile</a>.') + "</p>";
    }
    q.addEventListener("input", draw);
    root.querySelector(".pf-filter").addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      filter = b.dataset.f; root.querySelectorAll(".pf-filter button").forEach(function (x) { x.classList.toggle("on", x === b); }); draw();
    });
    document.getElementById("dir-cards").addEventListener("click", function (e) {
      var c = e.target.closest(".pf-card"); if (c) detail(all[+c.dataset.i]);
    });
    draw();
  }

  function detail(p) {
    var rows = "";
    if (p.email) rows += '<li><span class="muted">Email:</span> <a href="mailto:' + esc(p.email) + '">' + esc(p.email) + "</a></li>";
    if (p.phone) rows += '<li><span class="muted">Phone:</span> <a href="tel:' + esc(p.phone.replace(/[^\d+]/g, "")) + '">' + esc(p.phone) + "</a></li>";
    if (p.address) rows += '<li><span class="muted">Address:</span> ' + esc(p.address) + "</li>";
    (p.links || []).forEach(function (l) {
      var safe = /^https?:\/\//i.test(l.url);
      rows += "<li>" + (safe ? '<a href="' + esc(l.url) + '" target="_blank" rel="noopener nofollow">' + esc(l.label || l.url) + "</a>" : esc(l.url)) + "</li>";
    });
    document.getElementById("dir-detail").innerHTML =
      '<div class="pf-head">' + pic(p, "pf-big") + "<div><h2 style=\"margin:0\">" + esc(p.name) + "</h2>" + (p.interest ? '<p class="muted" style="margin:4px 0 0">' + esc(LABEL[p.interest]) + "</p>" : "") + "</div></div>" +
      (p.bio ? '<p class="pf-bio">' + esc(p.bio) + "</p>" : '<p class="muted">No bio shared.</p>') +
      (rows ? '<ul class="plain">' + rows + "</ul>" : "") +
      (p.me ? '<p><a class="btn btn-ghost" href="profile.html">Edit my profile</a></p>' : "");
    var d = document.getElementById("dir-box");
    if (d.showModal) d.showModal(); else d.setAttribute("open", "");
  }

  start();
})();
