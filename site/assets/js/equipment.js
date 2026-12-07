/* Loaner equipment (members only): the list in sections by equipment type. Clicking an item opens a
   reservation form with the member's name, email and phone filled in (all editable, so the loaner team
   can reach them another way). The reservation is emailed to everyone with the Loaner role. */
(function () {
  "use strict";
  var M = window.BSAS_MEMBERS, root = document.getElementById("equipment-app");
  if (!root || !M) return;
  var esc = M.esc, data = null, pass = null;

  function start() {
    if (!((window.BSAS_CONFIG || {}).members || {}).scriptUrl) { root.innerHTML = '<div class="stub"><b>Coming soon:</b> the loaner list is being set up.</div>'; return; }
    pass = M.getPass();
    if (!pass) { root.innerHTML = '<div class="stub"><b>Members only.</b> Sign in to see the equipment you can borrow. <a class="btn btn-gold" href="members.html?next=equipment.html" style="margin-left:8px">Sign in</a></div>'; return; }
    root.innerHTML = '<p class="loading">Loading the equipment list…</p>';
    M.call({ action: "equipment", token: pass.token }).then(function (r) {
      if (!r.ok) {
        if (r.error === "signed-out") { M.signOut(); root.innerHTML = '<div class="stub">' + esc(r.message || "Please sign in again.") + ' <a class="btn btn-gold" href="members.html?next=equipment.html">Sign in</a></div>'; }
        else root.innerHTML = '<p class="stub">The equipment list isn\'t switched on yet. Ask an officer, or email the loaner team.</p>';
        return;
      }
      data = r; render();
    }).catch(function () { root.innerHTML = '<p class="stub">Couldn\'t reach the members area. Please try again in a minute.</p>'; });
  }

  function badge(status) {
    if (!status) return "";
    var cls = /avail|in\b|ready|yes/i.test(status) ? "go" : /loan|out|repair|no\b|away/i.test(status) ? "watch" : "pending";
    return '<span class="status ' + cls + '">' + esc(status) + "</span>";
  }

  function render() {
    var groups = [], by = {};
    data.items.forEach(function (it) {
      var t = it.type || "Equipment";
      if (!by[t]) { by[t] = []; groups.push(t); }
      by[t].push(it);
    });
    groups.sort(function (a, b) { return a === "Equipment" ? 1 : b === "Equipment" ? -1 : a.toLowerCase() < b.toLowerCase() ? -1 : 1; });
    var html = (data.note ? '<p class="eq-note">' + esc(data.note) + "</p>" : "") +
      '<p class="muted">Choose an item to reserve it. The loaner team is emailed and will contact you to arrange pickup.</p>';
    if (!data.items.length) html += '<p class="muted">The equipment list hasn\'t been filled in yet.</p>';
    groups.forEach(function (g, gi) {
      html += '<section class="eq-sec"><h2>' + esc(g) + ' <span class="muted small">(' + by[g].length + ")</span></h2><div class=\"cards\">" +
        by[g].map(function (it) {
          var det = it.details.map(function (d) { return '<li><span class="muted">' + esc(d.label) + ":</span> " + esc(d.value) + "</li>"; }).join("");
          return '<button type="button" class="card eq-card" data-id="' + it.id + '"><h3>' + esc(it.name) + "</h3>" +
            (it.status ? '<p style="margin:0 0 8px">' + badge(it.status) + "</p>" : "") +
            (det ? '<ul class="plain small">' + det + "</ul>" : "") + '<span class="eq-go">Reserve &rarr;</span></button>';
        }).join("") + "</div></section>";
    });
    html += '<dialog id="eq-box" class="lightbox pf-dialog" aria-label="Reserve equipment"><form method="dialog"><button class="popup-x" aria-label="Close">&times;</button></form><div id="eq-form"></div></dialog>';
    root.innerHTML = html;
    root.addEventListener("click", function (e) {
      var c = e.target.closest(".eq-card"); if (!c) return;
      var it = data.items.filter(function (x) { return String(x.id) === c.dataset.id; })[0];
      if (it) open(it);
    });
  }

  function open(it) {
    var me = data.me || {}, box = document.getElementById("eq-box"), det = it.details.map(function (d) { return "<li><span class=\"muted\">" + esc(d.label) + ":</span> " + esc(d.value) + "</li>"; }).join("");
    document.getElementById("eq-form").innerHTML =
      '<h2 style="margin:0 0 4px">Reserve: ' + esc(it.name) + "</h2>" +
      '<p style="margin:0 0 8px">' + (it.type ? '<span class="muted">' + esc(it.type) + "</span> " : "") + badge(it.status) + "</p>" +
      (det ? '<ul class="plain small">' + det + "</ul>" : "") +
      (data.note ? '<p class="eq-note">' + esc(data.note) + "</p>" : "") +
      '<form class="offer-form" id="eq-f" novalidate>' +
      '<p class="small muted" style="margin:0">We filled in what the club has for you. Change anything if you\'d rather be contacted another way.</p>' +
      '<label>Name<input name="name" required maxlength="100" autocomplete="name" value="' + esc(me.name || "") + '"></label>' +
      '<label>Email<input name="email" type="email" required maxlength="200" autocomplete="email" value="' + esc(me.email || "") + '"></label>' +
      '<label>Phone <span class="muted small">(optional)</span><input name="phone" type="tel" maxlength="40" autocomplete="tel" value="' + esc(me.phone || "") + '"></label>' +
      '<label>When would you like to pick it up? <span class="muted small">(optional)</span><input name="wanted" maxlength="200" placeholder="For example: after the next meeting"></label>' +
      '<label>Anything else we should know? <span class="muted small">(optional)</span><textarea name="message" rows="3" maxlength="1000"></textarea></label>' +
      '<div class="btns"><button class="btn btn-gold" type="submit">Reserve it</button></div>' +
      '<p class="m-msg" id="eq-msg" role="status" aria-live="polite"></p></form>';
    if (box.showModal) box.showModal(); else box.setAttribute("open", "");
    var f = document.getElementById("eq-f");
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var msg = document.getElementById("eq-msg"), b = f.querySelector("button[type=submit]");
      b.disabled = true; msg.className = "m-msg"; msg.textContent = "Sending…";
      M.call({ action: "reserve", token: pass.token, form: { id: it.id, item: it.name, name: f.name.value, email: f.email.value, phone: f.phone.value, wanted: f.wanted.value, message: f.message.value } })
        .then(function (r) {
          if (r.ok) { document.getElementById("eq-form").innerHTML = '<h2 style="margin:0 0 8px">Reservation sent</h2><p>' + esc(r.message) + '</p><p class="small muted">A copy was emailed to ' + esc(f.email.value) + '.</p><div class="btns"><button class="btn btn-gold" type="button" id="eq-done">Back to the list</button></div>';
            document.getElementById("eq-done").addEventListener("click", function () { box.close ? box.close() : box.removeAttribute("open"); }); return; }
          b.disabled = false; msg.className = "m-msg bad"; msg.textContent = r.message || "That didn't go through. Please try again.";
        }).catch(function () { b.disabled = false; msg.className = "m-msg bad"; msg.textContent = "Couldn't reach the members area. Please try again."; });
    });
  }
  start();
})();
