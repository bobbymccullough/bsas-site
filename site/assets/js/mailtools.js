// Adds "Copy address" and "Open in Gmail" next to every mailto: link, so people whose
// computer opens the wrong mail program (e.g. Outlook) can still reach us.
// Loaded by core.js on every page. Only uses addresses already shown on the page.
(function (root) {
  // Pure helper (tested): pull address + subject/body out of a mailto: href.
  function parse(href) {
    var m = /^mailto:([^?]*)(?:\?(.*))?$/i.exec(String(href || "").trim());
    if (!m) return null;
    var to;
    try { to = decodeURIComponent(m[1]).trim(); } catch (e) { return null; }
    if (!/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(to)) return null;
    var out = { to: to, subject: "", body: "" };
    (m[2] || "").split("&").forEach(function (kv) {
      var i = kv.indexOf("="); if (i < 0) return;
      var k = kv.slice(0, i).toLowerCase(), v = kv.slice(i + 1);
      try { v = decodeURIComponent(v.replace(/\+/g, " ")); } catch (e) { return; }
      if (k === "subject") out.subject = v; else if (k === "body") out.body = v;
    });
    return out;
  }
  function gmailUrl(p) {
    var u = "https://mail.google.com/mail/?view=cm&fs=1&to=" + encodeURIComponent(p.to);
    if (p.subject) u += "&su=" + encodeURIComponent(p.subject);
    if (p.body) u += "&body=" + encodeURIComponent(p.body);
    return u;
  }
  var api = { parse: parse, gmailUrl: gmailUrl };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof document === "undefined") return;

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (ok, fail) {
      var t = document.createElement("textarea");
      t.value = text; t.setAttribute("readonly", ""); t.style.cssText = "position:fixed;top:0;left:0;opacity:0";
      document.body.appendChild(t); t.select(); t.setSelectionRange(0, text.length);
      var done = false; try { done = document.execCommand("copy"); } catch (e) {}
      document.body.removeChild(t); done ? ok() : fail();
    });
  }
  function enhance(a) {
    if (a.getAttribute("data-mt")) return;
    var p = parse(a.getAttribute("href")); if (!p) return;
    a.setAttribute("data-mt", "1");
    var box = document.createElement("span"); box.className = "mt-tools";
    var live = document.createElement("span"); live.className = "mt-live"; live.setAttribute("role", "status");
    var c = document.createElement("button"); c.type = "button"; c.className = "mt-btn"; c.textContent = "Copy address";
    c.setAttribute("aria-label", "Copy email address " + p.to);
    c.addEventListener("click", function () {
      copyText(p.to).then(function () { c.textContent = "Copied"; live.textContent = "Copied " + p.to; },
        function () { c.textContent = "Select and copy: " + p.to; live.textContent = "Copy failed. Address is " + p.to; });
      setTimeout(function () { c.textContent = "Copy address"; live.textContent = ""; }, 3000);
    });
    var g = document.createElement("a"); g.className = "mt-btn"; g.href = gmailUrl(p); g.target = "_blank"; g.rel = "noopener noreferrer";
    g.textContent = "Open in Gmail"; g.setAttribute("aria-label", "Open in Gmail, a new email to " + p.to + " (opens in a new tab)");
    box.appendChild(c); box.appendChild(g); box.appendChild(live);
    a.parentNode.insertBefore(box, a.nextSibling);
  }
  function scan(root_) {
    var list = (root_ || document).querySelectorAll('a[href^="mailto:" i]');
    for (var i = 0; i < list.length; i++) enhance(list[i]);
  }
  function start() {
    scan();
    if (window.MutationObserver) {
      var t = null;
      new MutationObserver(function () { clearTimeout(t); t = setTimeout(scan, 50); })
        .observe(document.body, { childList: true, subtree: true });
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})(this);
