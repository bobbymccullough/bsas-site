/* For officers page: fills in the links to the club's Google files from config.js (admin: {...}).
   A link that isn't set up yet is greyed out and says so. */
(function () {
  "use strict";
  var a = (window.BSAS_CONFIG || {}).admin || {};
  document.querySelectorAll("[data-admin]").forEach(function (el) {
    var url = a[el.getAttribute("data-admin")];
    if (url) { el.href = url; el.target = "_blank"; el.rel = "noopener"; }
    else {
      el.removeAttribute("href"); el.setAttribute("aria-disabled", "true");
      el.style.opacity = ".55"; el.title = "Not set up yet";
      el.textContent += " (not set up yet)";
    }
  });
})();
