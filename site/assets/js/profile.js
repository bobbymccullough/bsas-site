/* My profile: a signed-in member edits THEIR OWN profile.
   Name and email come from the Members Sheet and can't be changed here.
   Everything else is optional, and each private detail has its own "show" box (off until ticked).
   The photo is cropped square and shrunk to 240 pixels in the browser, which also drops hidden camera details. */
(function () {
  "use strict";
  var M = window.BSAS_MEMBERS, root = document.getElementById("profile-app");
  if (!root || !M) return;
  var esc = M.esc, photo = "", MAX_LINKS = 6, MAX_CHARS = 44000;
  var SITES = ["Instagram", "AstroBin", "Facebook", "YouTube", "X", "Website"];

  function start() {
    if (!((window.BSAS_CONFIG || {}).members || {}).scriptUrl) { root.innerHTML = '<div class="stub"><b>Coming soon:</b> member profiles are being set up.</div>'; return; }
    var pass = M.getPass();
    if (!pass) {
      root.innerHTML = '<div class="stub"><b>Members only.</b> Sign in to make your profile. <a class="btn btn-gold" href="members.html?next=profile.html" style="margin-left:8px">Sign in</a></div>';
      return;
    }
    root.innerHTML = '<p class="loading">Loading your profile…</p>';
    M.call({ action: "profileGet", token: pass.token }).then(function (r) {
      if (!r.ok) { M.signOut(); root.innerHTML = '<div class="stub">' + esc(r.message || "Please sign in again.") + ' <a class="btn btn-gold" href="members.html?next=profile.html">Sign in</a></div>'; return; }
      form(r, pass);
    }).catch(function () { root.innerHTML = '<p class="stub">Couldn\'t reach the members area. Please try again in a minute.</p>'; });
  }

  function chk(name, on, label) { return '<label class="check"><input type="checkbox" name="' + name + '"' + (on ? " checked" : "") + "> " + label + "</label>"; }

  function linkRow(l) {
    l = l || {};
    var other = l.label && SITES.indexOf(l.label) < 0, shown = other ? "Other" : l.label;
    return '<div class="pf-link"><select name="lsite" aria-label="Which site">' +
      SITES.concat(["Other"]).map(function (s) { return "<option" + (shown === s ? " selected" : "") + ">" + s + "</option>"; }).join("") +
      '</select><input name="lurl" type="text" inputmode="url" aria-label="Link" placeholder="https://…" value="' + esc(l.url || "") + '">' +
      '<button type="button" class="btn btn-ghost pf-x" aria-label="Remove this link">&times;</button>' +
      '<input name="llabel" type="text" maxlength="40" class="pf-label" aria-label="Name for this link" placeholder="What is this link? (for example: my blog)"' + (other ? ' value="' + esc(l.label) + '"' : " hidden") + "></div>";
  }

  function form(r, pass) {
    var p = r.profile || {};
    photo = p.photo || "";
    var interest = p.interest || "";
    root.innerHTML =
      '<form class="offer-form pf-form" id="pf" novalidate>' +
      '<p class="muted" style="margin:0">' + (r.exists ? "Your profile is saved. Change anything below and save again." : "You don\'t have a profile yet. Everything below is optional, and nothing is shown to other members until you save.") + '</p>' +
      '<div class="pf-fixed"><div><span class="k">Name</span><b>' + esc(r.name || "(not on file)") + '</b></div><div><span class="k">Email</span><b>' + esc(r.email) + '</b></div>' +
      '<p class="small muted" style="margin:0;grid-column:1/-1">These come from the club\'s member list. To change them, ask <a href="mailto:membership@bsasnashville.com">membership@bsasnashville.com</a>.</p></div>' +
      chk("isPrivate", !!p.isPrivate, "<b>Keep my profile private.</b> Other members won't see it in the directory.") +
      '<div class="pf-photo"><div id="pf-pic">' + picHtml() + '</div><div><label>Photo <span class="muted small">(optional)</span><input type="file" name="file" accept="image/jpeg,image/png,image/webp,image/heic,.jpg,.jpeg,.png,.webp,.heic"></label>' +
      '<button type="button" class="btn btn-ghost" id="pf-nopic"' + (photo ? "" : " hidden") + '>Remove photo</button></div></div>' +
      '<fieldset class="pf-set"><legend>I am an…</legend>' +
      [["", "Prefer not to say"], ["observer", "Observer"], ["astrophotographer", "Astrophotographer"], ["both", "Both"]].map(function (o) {
        return '<label class="check"><input type="radio" name="interest" value="' + o[0] + '"' + (interest === o[0] ? " checked" : "") + "> " + o[1] + "</label>";
      }).join("") + "</fieldset>" +
      '<label>About me <span class="muted small">(optional, up to 600 characters)</span><textarea name="bio" rows="4" maxlength="600" placeholder="What you like to observe or photograph, your gear, how long you\'ve been at it">' + esc(p.bio || "") + "</textarea></label>" +
      '<fieldset class="pf-set"><legend>Links <span class="muted small">(optional: Instagram, AstroBin, your website…)</span></legend><div id="pf-links">' +
      (p.links && p.links.length ? p.links.map(linkRow).join("") : "") + '</div><button type="button" class="btn btn-ghost" id="pf-addlink">Add a link</button></fieldset>' +
      '<fieldset class="pf-set"><legend>Contact details <span class="muted small">(hidden unless you tick the box)</span></legend>' +
      chk("showEmail", !!p.showEmail, "Show my email (<b>" + esc(r.email) + "</b>) to other members") +
      '<label>Phone <span class="muted small">(optional)</span><input name="phone" type="tel" maxlength="40" value="' + esc(p.phone || "") + '"></label>' +
      chk("showPhone", !!p.showPhone, "Show my phone number to other members") +
      '<label>Address or town <span class="muted small">(optional)</span><input name="address" maxlength="200" value="' + esc(p.address || "") + '" placeholder="A town or neighborhood is plenty"></label>' +
      chk("showAddress", !!p.showAddress, "Show my address to other members") +
      "</fieldset>" +
      '<p class="small muted" style="margin:0">Only signed-in club members can see the directory. Hidden details are never sent to other members\' browsers.</p>' +
      '<div class="btns"><button class="btn btn-gold" type="submit">Save my profile</button> <a class="btn btn-ghost" href="directory.html">See the member directory</a></div>' +
      '<p class="m-msg" id="m-msg" role="status" aria-live="polite"></p></form>';
    var f = document.getElementById("pf");
    f.file.addEventListener("change", function () { pick(f); });
    document.getElementById("pf-nopic").addEventListener("click", function () { photo = ""; f.file.value = ""; refreshPic(); });
    document.getElementById("pf-addlink").addEventListener("click", function () { addLink(); });
    document.getElementById("pf-links").addEventListener("change", function (e) {
      if (e.target.name !== "lsite") return;
      var lab = e.target.parentNode.querySelector("[name=llabel]"); lab.hidden = e.target.value !== "Other";
      if (!lab.hidden) lab.focus();
    });
    document.getElementById("pf-links").addEventListener("click", function (e) { var x = e.target.closest(".pf-x"); if (x) { x.parentNode.remove(); links(); } });
    if (!(p.links && p.links.length)) addLink();
    links();
    f.addEventListener("submit", function (e) { e.preventDefault(); save(f, pass); });
  }

  function picHtml() { return photo ? '<img src="' + photo + '" alt="Your photo" class="pf-img">' : '<div class="pf-img pf-none" aria-hidden="true">No photo</div>'; }
  function refreshPic() { document.getElementById("pf-pic").innerHTML = picHtml(); document.getElementById("pf-nopic").hidden = !photo; }
  function addLink() {
    var box = document.getElementById("pf-links");
    if (box.children.length >= MAX_LINKS) return;
    box.insertAdjacentHTML("beforeend", linkRow()); links();
  }
  function links() { document.getElementById("pf-addlink").hidden = document.getElementById("pf-links").children.length >= MAX_LINKS; }
  function msg(t, bad) { var el = document.getElementById("m-msg"); if (el) { el.textContent = t || ""; el.className = "m-msg" + (bad ? " bad" : ""); } }

  function decode(file) {
    if (window.createImageBitmap) return createImageBitmap(file, { imageOrientation: "from-image" }).catch(function () { return viaImg(file); });
    return viaImg(file);
  }
  function viaImg(file) {
    return new Promise(function (ok, fail) {
      var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () { ok(im); }; im.onerror = function () { fail(new Error("decode")); }; im.src = u;
    });
  }
  // Square crop from the middle, shrunk to size px, saved as JPEG small enough for a Sheet cell.
  function square(src, size) {
    var w = src.naturalWidth || src.width, h = src.naturalHeight || src.height, s = Math.min(w, h);
    var c = document.createElement("canvas"); c.width = c.height = size;
    var g = c.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, size, size);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
    g.drawImage(src, (w - s) / 2, (h - s) / 2, s, s, 0, 0, size, size);
    for (var q = 0.85; q >= 0.4; q -= 0.1) { var d = c.toDataURL("image/jpeg", q); if (d.length <= MAX_CHARS) return d; }
    return null;
  }
  function pick(f) {
    var file = f.file.files[0]; if (!file) return;
    msg("Reading the photo…");
    decode(file).then(function (src) {
      var d = square(src, 240) || square(src, 160);
      if (src.close) src.close();
      if (!d) { msg("Couldn't shrink that photo. Please try another.", true); return; }
      photo = d; refreshPic(); msg("Photo ready. Don't forget to save.");
    }).catch(function () { msg("Couldn't read that photo. A JPEG or PNG works best.", true); });
  }

  function save(f, pass) {
    var ls = [];
    document.querySelectorAll("#pf-links .pf-link").forEach(function (row) {
      var url = row.querySelector("[name=lurl]").value.trim();
      var site = row.querySelector("[name=lsite]").value;
      if (site === "Other") site = row.querySelector("[name=llabel]").value.trim() || "Other";
      if (url) ls.push({ label: site, url: url });
    });
    var checked = f.querySelector("[name=interest]:checked");
    var profile = {
      isPrivate: f.isPrivate.checked, interest: checked ? checked.value : "", bio: f.bio.value.trim(),
      phone: f.phone.value.trim(), showPhone: f.showPhone.checked, address: f.address.value.trim(), showAddress: f.showAddress.checked,
      showEmail: f.showEmail.checked, links: ls, photo: photo
    };
    var b = f.querySelector("button[type=submit]"); b.disabled = true; msg("Saving…");
    M.call({ action: "profileSave", token: pass.token, profile: profile }).then(function (r) {
      b.disabled = false; msg(r.message || (r.ok ? "Saved." : "That didn't save. Please try again."), !r.ok);
    }).catch(function () { b.disabled = false; msg("Couldn't reach the members area. Please try again.", true); });
  }

  start();
})();
