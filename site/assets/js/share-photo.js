/* Share a photo: the members' upload form for the gallery.
   The photo is shrunk here, in the member's own browser, before it's sent:
     - a large copy, longest side 3200 pixels (sharp enough for the homepage banner on big screens)
     - a small copy, longest side 800 pixels, for the gallery grid
   Both are saved as JPEG, which also drops the camera's hidden details (such as GPS location).
   The original stays with the photographer; the form asks for a link to the full-size version. */
(function () {
  "use strict";
  var C = window.BSAS_CONFIG || {}, P = C.photos || {}, M = window.BSAS_MEMBERS, PH = window.BSAS_PHOTOS;
  var root = document.getElementById("share-app");
  if (!root || !M) return;
  var MAX_MB = P.maxFileMB || 50, LARGE = P.largeSize || 3200, SMALL = P.smallSize || 800, BANNER = P.bannerMinSize || 2400;
  var esc = M.esc, chosen = null;

  function mb(bytes) { return (bytes / 1048576).toFixed(bytes < 10485760 ? 1 : 0) + " MB"; }

  function start() {
    if (!(C.members || {}).scriptUrl) { root.innerHTML = '<div class="stub"><b>Coming soon:</b> sharing photos is being set up.</div>'; return; }
    var pass = M.getPass();
    if (!pass) {
      root.innerHTML = '<div class="stub"><b>Members only.</b> Sign in with your club email to share a photo. ' +
        '<a class="btn btn-gold" href="members.html?next=share-photo.html" style="margin-left:8px">Sign in</a></div>' +
        '<p>Not a member? You can still enjoy the <a href="gallery.html">gallery</a>.</p>';
      return;
    }
    form(pass);
  }

  function form(pass) {
    root.innerHTML =
      '<form class="offer-form share-form" id="sp" novalidate>' +
      '<label>Your photo <span class="muted small">JPEG, PNG or WebP, up to ' + MAX_MB + ' MB</span>' +
      '<input type="file" name="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic" required></label>' +
      '<div id="sp-preview" class="sp-preview" hidden></div>' +
      '<label>Title<input name="title" maxlength="120" required placeholder="For example: Orion Nebula (M42)"></label>' +
      '<label>Who to credit<input name="credit" maxlength="120" required value="' + esc(pass.name || "") + '">' +
      '<span class="muted small">The photographer. Change it if you\'re sharing a photo for someone else.</span></label>' +
      '<label>Description <span class="muted small">(optional)</span><textarea name="description" rows="3" maxlength="2000" placeholder="What it is, where and when you took it"></textarea></label>' +
      '<label>Equipment and details <span class="muted small">(optional)</span><textarea name="details" rows="2" maxlength="1000" placeholder="Telescope, camera, filters, exposure, processing"></textarea></label>' +
      '<label>Link to the full-size version <span class="muted small">(optional: AstroBin, Flickr, your own site)</span><input name="link" type="url" inputmode="url" placeholder="https://www.astrobin.com/…"></label>' +
      '<label class="check"><input type="checkbox" name="permission" required> I took this photo, or the photographer said yes, and BSAS may show it on its website and social media with the credit above.</label>' +
      '<button class="btn btn-gold" type="submit">Share the photo</button>' +
      '<p class="m-msg" id="m-msg" role="status" aria-live="polite"></p>' +
      "</form>" +
      '<p class="small muted">The website keeps a copy up to ' + LARGE + ' pixels across (plenty for screens and the homepage banner), so your full-size original stays with you. Location details hidden in the file are removed.</p>';
    var f = document.getElementById("sp");
    f.file.addEventListener("change", function () { pick(f); });
    f.addEventListener("submit", function (e) { e.preventDefault(); send(f, pass); });
  }

  function msg(t, bad) { var el = document.getElementById("m-msg"); if (el) { el.textContent = t || ""; el.className = "m-msg" + (bad ? " bad" : ""); } }

  /* ---------- Choosing and shrinking ---------- */
  function decode(file) {
    if (window.createImageBitmap) {
      return createImageBitmap(file, { imageOrientation: "from-image" }).catch(function () { return viaImg(file); });
    }
    return viaImg(file);
  }
  function viaImg(file) {
    return new Promise(function (ok, fail) {
      var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () { ok(im); };
      im.onerror = function () { URL.revokeObjectURL(u); fail(new Error("decode")); };
      im.src = u;
    });
  }
  function sizeOf(src) { return { w: src.naturalWidth || src.width, h: src.naturalHeight || src.height }; }

  // Draws src at w x h, halving in steps so big reductions stay sharp. Black behind see-through parts.
  function scaled(src, w, h) {
    var s = sizeOf(src), cur = src, cw = s.w, ch = s.h;
    while (cw / 2 >= w && ch / 2 >= h) {
      cw = Math.round(cw / 2); ch = Math.round(ch / 2);
      cur = paint(cur, cw, ch);
    }
    return paint(cur, w, h);
  }
  function paint(src, w, h) {
    var c = document.createElement("canvas"); c.width = w; c.height = h;
    var g = c.getContext("2d");
    g.fillStyle = "#000"; g.fillRect(0, 0, w, h);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
    g.drawImage(src, 0, 0, w, h);
    return c;
  }
  function fit(s, max) { var k = Math.min(1, max / Math.max(s.w, s.h)); return { w: Math.max(1, Math.round(s.w * k)), h: Math.max(1, Math.round(s.h * k)) }; }
  function jpeg(canvas, q) { return new Promise(function (ok, fail) { canvas.toBlob(function (b) { b ? ok(b) : fail(new Error("encode")); }, "image/jpeg", q); }); }
  function b64(blob) {
    return new Promise(function (ok, fail) {
      var r = new FileReader();
      r.onload = function () { ok(String(r.result).split(",")[1]); };
      r.onerror = fail; r.readAsDataURL(blob);
    });
  }

  function pick(f) {
    var file = f.file.files[0], box = document.getElementById("sp-preview");
    chosen = null; box.hidden = true; msg("");
    if (!file) return;
    if (file.size > MAX_MB * 1048576) { msg("That file is " + mb(file.size) + ". The limit is " + MAX_MB + " MB: please save a smaller copy (a JPEG is fine).", true); f.file.value = ""; return; }
    msg("Reading the photo…");
    decode(file).then(function (src) {
      var s = sizeOf(src), big = fit(s, LARGE), small = fit(s, SMALL), long = Math.max(s.w, s.h);
      var lc = scaled(src, big.w, big.h), sc = scaled(lc, small.w, small.h);
      return Promise.all([jpeg(lc, 0.9), jpeg(sc, 0.85)]).then(function (b) {
        if (b[0].size > 9 * 1048576) return Promise.all([jpeg(lc, 0.8), b[1]]);
        return b;
      }).then(function (b) {
        chosen = { large: b[0], small: b[1], width: big.w, height: big.h };
        if (src.close) src.close();
        var note = long < 1600 ? '<p class="small" style="color:var(--watch)">This photo is ' + long + " pixels across: fine for the gallery, but too small to look good as the homepage banner.</p>"
                 : long < BANNER ? '<p class="small muted">Fine for the gallery. For the homepage banner, ' + BANNER + " pixels or more across looks best.</p>" : "";
        box.innerHTML = '<img alt="Preview of your photo" src="' + URL.createObjectURL(b[1]) + '">' +
          '<div><p class="small" style="margin:0 0 6px"><b>' + esc(file.name) + "</b><br>" + s.w + " × " + s.h + " pixels, " + mb(file.size) + "</p>" +
          '<p class="small muted" style="margin:0 0 6px">Will be shared at ' + big.w + " × " + big.h + ", about " + mb(b[0].size + b[1].size) + ".</p>" + note + "</div>";
        box.hidden = false; msg("");
        if (!f.title.value) f.title.value = file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").slice(0, 120);
      });
    }).catch(function () {
      msg("This browser couldn't open that file. Please save it as a JPEG or PNG and try again.", true);
      f.file.value = "";
    });
  }

  /* ---------- Sending ---------- */
  function send(f, pass) {
    if (!chosen) { msg(f.file.files[0] ? "One moment: still reading the photo." : "Please choose a photo.", true); return; }
    var title = f.title.value.trim(), credit = f.credit.value.trim(), link = f.link.value.trim();
    if (!title) { msg("Please give the photo a title.", true); f.title.focus(); return; }
    if (!credit) { msg("Please say who to credit.", true); f.credit.focus(); return; }
    if (link && !/^https?:\/\//i.test(link)) link = "https://" + link;
    if (link && !/^https?:\/\/[^\s<>"]+\.[^\s<>"]+$/i.test(link)) { msg("The full-size link doesn't look like a web address.", true); f.link.focus(); return; }
    if (!f.permission.checked) { msg("Please tick the box to say the club may show this photo.", true); return; }
    var btn = f.querySelector("button[type=submit]");
    btn.disabled = true; msg("Sending… this can take up to a minute on a slow connection.");
    Promise.all([b64(chosen.large), b64(chosen.small)]).then(function (d) {
      return M.call({ action: "photoUpload", token: pass.token, photo: {
        title: title, credit: credit, description: f.description.value.trim(), details: f.details.value.trim(), link: link,
        permission: true, width: chosen.width, height: chosen.height, large: d[0], small: d[1] } });
    }).then(function (r) {
      btn.disabled = false;
      if (!r.ok) {
        if (r.error === "signed-out") { M.signOut(); start(); return; }
        msg(r.message || "That didn't work. Please try again.", true); return;
      }
      if (PH) PH.forget();
      root.innerHTML = '<div class="card"><h2 style="margin-top:0">' + esc(r.message || "Thanks!") + "</h2>" +
        '<p class="btns">' + (r.shown ? '<a class="btn btn-gold" href="gallery.html#p=' + esc(r.id) + '">See it in the gallery</a> ' : "") +
        '<button class="btn btn-ghost" type="button" id="sp-again">Share another photo</button></p></div>';
      document.getElementById("sp-again").addEventListener("click", function () { chosen = null; form(pass); });
    }).catch(function () { btn.disabled = false; msg("Couldn't reach the gallery. Please try again in a minute.", true); });
  }

  start();
})();
