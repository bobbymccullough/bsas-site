/* Photo gallery: shared helpers for the homepage, the Gallery page and the Share a photo page.
   The list of photos comes from the club's Google script (the same one as the members sign-in),
   which reads the "Website: Photos" Sheet. The pictures themselves are in the club's Google Drive.
   The last list seen is kept in the browser, so the homepage can show the Photo of the month
   straight away and then check for a newer one. */
(function () {
  "use strict";
  var C = window.BSAS_CONFIG || {}, P = C.photos || {}, scriptUrl = (C.members || {}).scriptUrl;
  var KEY = "bsas.gallery", MAX_AGE = 10 * 60 * 1000;
  var urls = P.imageUrls || ["https://lh3.googleusercontent.com/d/{id}=w{w}", "https://drive.google.com/thumbnail?id={id}&sz=w{w}"];

  function url(id, w, n) { return urls[n || 0].replace("{id}", encodeURIComponent(id)).replace("{w}", w || 1600); }

  // An <img> that tries the second Google address if the first one doesn't load.
  function img(id, w, alt, cls) {
    var el = document.createElement("img");
    el.alt = alt || ""; if (cls) el.className = cls;
    el.loading = "lazy"; el.decoding = "async";
    var n = 0;
    el.onerror = function () { if (++n < urls.length) el.src = url(id, w, n); else el.classList.add("img-failed"); };
    el.src = url(id, w, 0);
    return el;
  }

  // Loads a picture in the background; resolves with the address that worked.
  function preload(id, w) {
    return new Promise(function (ok, fail) {
      var n = 0, im = new Image();
      im.onload = function () { ok(im.src); };
      im.onerror = function () { if (++n < urls.length) im.src = url(id, w, n); else fail(new Error("image")); };
      im.src = url(id, w, 0);
    });
  }

  function cached() {
    try { var c = JSON.parse(localStorage.getItem(KEY) || "null"); return c && c.data && c.data.ok ? c : null; } catch (e) { return null; }
  }

  // The gallery list. fresh=true always asks the script.
  function load(fresh) {
    var c = cached();
    if (!fresh && c && Date.now() - c.at < MAX_AGE) return Promise.resolve(c.data);
    if (!scriptUrl) return Promise.reject(new Error("not-set-up"));
    return fetch(scriptUrl, { method: "POST", body: JSON.stringify({ action: "gallery" }), redirect: "follow" })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (d) {
        if (d && d.ok) { try { localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), data: d })); } catch (e) {} }
        return d;
      });
  }
  function forget() { try { localStorage.removeItem(KEY); } catch (e) {} }

  // Size to ask Google for, for a picture this many CSS pixels wide on this screen.
  function widthFor(cssPx) {
    var want = cssPx * Math.min(window.devicePixelRatio || 1, 2);
    return [800, 1600, 2400, 3200].find(function (w) { return w >= want; }) || 3200;
  }

  window.BSAS_PHOTOS = { url: url, img: img, preload: preload, load: load, cached: cached, forget: forget, widthFor: widthFor, ready: !!scriptUrl };
})();
