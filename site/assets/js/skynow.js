/* Clear Sky page: conditions right now and a light-pollution map, for Nashville or the visitor's own spot.
   - Weather: Open-Meteo (free, no key; https://open-meteo.com, CC BY 4.0).
   - Light pollution: David Lorenz's Light Pollution Atlas 2025 tiles over OpenStreetMap, drawn with Leaflet.
   The visitor's location is only used in their own browser and is never sent anywhere except
   (rounded to 2 decimals, about 1 km) to Open-Meteo for the forecast. */
(function () {
  "use strict";
  var C = window.BSAS_CONFIG || {}, site = C.site || {};
  var HOME = { lat: site.latitude || 36.1627, lon: site.longitude || -86.7816, name: (site.name || "Nashville") };
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var map, marker;

  function cloudWord(c) { return c <= 10 ? "Clear" : c <= 30 ? "Mostly clear" : c <= 60 ? "Partly cloudy" : c <= 85 ? "Mostly cloudy" : "Overcast"; }
  function hourLabel(iso) { var h = +iso.slice(11, 13); return (h % 12 || 12) + (h < 12 ? "a" : "p"); }

  function weather(p) {
    var box = $("now-body");
    box.innerHTML = '<p class="loading">Checking the sky over ' + esc(p.name) + "…</p>";
    var url = "https://api.open-meteo.com/v1/forecast?latitude=" + p.lat.toFixed(2) + "&longitude=" + p.lon.toFixed(2) +
      "&current=temperature_2m,relative_humidity_2m,dew_point_2m,cloud_cover,wind_speed_10m,wind_gusts_10m,visibility" +
      "&hourly=cloud_cover&forecast_hours=12&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=auto";
    fetch(url).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) {
      var c = d.current, spread = c.temperature_2m - c.dew_point_2m;
      var dew = spread <= 4 ? '<span class="status watch">Dew likely</span>' : spread <= 8 ? '<span class="status pending">Some dew possible</span>' : '<span class="status go">Dew unlikely</span>';
      var vis = c.visibility != null ? Math.round(c.visibility / 1609) : null;
      var strip = d.hourly.time.map(function (t, i) {
        var cc = d.hourly.cloud_cover[i];
        return '<div class="cc-h" title="' + hourLabel(t) + ": " + cc + '% cloud"><span style="--cc:' + cc + '"></span><em>' + hourLabel(t) + "</em></div>";
      }).join("");
      box.innerHTML =
        '<div class="now-grid">' +
        '<div><span class="k">Sky</span><b>' + cloudWord(c.cloud_cover) + '</b><span class="muted">' + c.cloud_cover + "% cloud cover</span></div>" +
        '<div><span class="k">Temperature</span><b>' + Math.round(c.temperature_2m) + '&deg;F</b><span class="muted">Dew point ' + Math.round(c.dew_point_2m) + "&deg;F</span></div>" +
        '<div><span class="k">Dew on optics</span><b>' + dew + '</b><span class="muted">Humidity ' + c.relative_humidity_2m + "%</span></div>" +
        '<div><span class="k">Wind</span><b>' + Math.round(c.wind_speed_10m) + ' mph</b><span class="muted">Gusts ' + Math.round(c.wind_gusts_10m) + " mph</span></div>" +
        (vis != null ? '<div><span class="k">Visibility</span><b>' + vis + ' mi</b><span class="muted">Haze and fog lower it</span></div>' : "") +
        "</div>" +
        '<p class="k" style="margin:18px 0 6px">Cloud cover, next 12 hours <span class="muted" style="text-transform:none;letter-spacing:0">(darker is clearer)</span></p>' +
        '<div class="cc-strip">' + strip + "</div>" +
        '<p class="small muted" style="margin-top:10px">For ' + esc(p.name) + '. Weather data by <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo.com</a>.</p>';
    }).catch(function () {
      box.innerHTML = '<p class="muted">Current conditions aren\'t available right now. The Clear Sky Chart above still has the forecast.</p>';
    });
  }

  function lpMap(p) {
    if (!window.L) return;
    if (!map) {
      map = L.map("lp-map", { scrollWheelZoom: false }).setView([p.lat, p.lon], 8);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 12, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'
      }).addTo(map);
      L.tileLayer("https://djlorenz.github.io/astronomy/image_tiles/tiles2025/tile_{z}_{x}_{y}.png", {
        minZoom: 2, maxNativeZoom: 8, maxZoom: 12, tileSize: 1024, zoomOffset: -2, opacity: 0.55,
        attribution: 'Light pollution: <a href="https://djlorenz.github.io/astronomy/lp/" target="_blank" rel="noopener">David Lorenz atlas 2025</a>'
      }).addTo(map);
      marker = L.circleMarker([p.lat, p.lon], { radius: 8, color: "#fff", weight: 2, fillColor: "#e2c37a", fillOpacity: 1 }).addTo(map);
    } else {
      map.setView([p.lat, p.lon], 8); marker.setLatLng([p.lat, p.lon]);
    }
    marker.bindTooltip(p.name);
    $("lp-full").href = "https://www.lightpollutionmap.info/#zoom=9.00&lat=" + p.lat.toFixed(4) + "&lon=" + p.lon.toFixed(4);
  }

  function show(p) {
    $("now-where").textContent = p.name;
    weather(p);
    lpMap(p);
  }

  function locate() {
    var btn = $("use-loc"), note = $("loc-note");
    if (!navigator.geolocation) { note.textContent = "Your browser can't share a location, so this shows " + HOME.name + "."; return; }
    btn.disabled = true; note.textContent = "Asking your browser for your location…";
    navigator.geolocation.getCurrentPosition(function (pos) {
      btn.disabled = false; note.textContent = "";
      btn.hidden = true; $("use-home").hidden = false;
      show({ lat: pos.coords.latitude, lon: pos.coords.longitude, name: "your location" });
    }, function () {
      btn.disabled = false;
      note.textContent = "Location wasn't shared, so this shows " + HOME.name + ". You can allow it in your browser's settings for this site.";
    }, { enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 });
  }

  document.addEventListener("DOMContentLoaded", function () {
    if (!$("now-body")) return;
    $("use-loc").addEventListener("click", locate);
    $("use-home").addEventListener("click", function () { $("use-home").hidden = true; $("use-loc").hidden = false; show(HOME); });
    show(HOME);
    // If they already allowed location for this site, use it without asking again.
    if (navigator.permissions && navigator.permissions.query) {
      navigator.permissions.query({ name: "geolocation" }).then(function (s) { if (s.state === "granted") locate(); }).catch(function () {});
    }
  });
})();
