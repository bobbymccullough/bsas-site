/* Watch live page: plays whatever the club's YouTube channel is streaming right now.
   Nothing to update each month: the player always points at the channel's current live stream. */
(function () {
  "use strict";
  var B = window.BSAS, CFG = window.BSAS_CONFIG, esc = B.esc;
  var L = CFG.liveStream || {};
  var $ = function (id) { return document.getElementById(id); };

  function showPlayer() {
    var box = $("live-player");
    if (box.querySelector("iframe")) return;
    box.innerHTML = '<iframe title="BSAS live stream on YouTube" src="https://www.youtube.com/embed/live_stream?channel=' +
      encodeURIComponent(L.youtubeChannelId) + '" referrerpolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>';
    box.hidden = false;
  }

  document.addEventListener("DOMContentLoaded", function () {
    var ch = L.channelUrl || "https://www.youtube.com/channel/" + L.youtubeChannelId;
    $("live-yt").href = ch + "/live";
    $("live-past").href = ch + "/streams";
    if (!L.youtubeChannelId) { $("live-status").innerHTML = "<p>The live stream isn't set up yet.</p>"; return; }

    B.loadEvents().then(function (res) {
      var now = B.now(), on = B.liveMeeting(res.events, now), next = B.nextMeeting(res.events, now);
      var st = $("live-status");
      if (on) {
        st.className = "live-status is-live";
        st.innerHTML = '<p><span class="live-dot" aria-hidden="true"></span><b>' + (now >= on.start ? "On now: " : "Starting soon: ") + esc(on.title) + "</b> · " +
          esc(B.timeRange(on)) + "</p><p class=\"small\">If the player says the video is unavailable or offline, the stream hasn't started yet. Give it a minute, then reload this page.</p>";
        showPlayer();
      } else {
        st.className = "live-status";
        st.innerHTML = "<p><b>Nothing is streaming right now.</b> " +
          (next ? 'The next meeting is <a href="' + esc(B.eventUrl(next)) + '">' + esc(B.longDate(next.start)) + " at " + esc(B.time(next.start)) + "</a>. " +
            "Come back to this page then: the stream appears here by itself." : "Meetings are streamed here while they're on.") + "</p>" +
          '<p><button class="btn btn-ghost" type="button" id="live-try">Check for a stream anyway</button></p>';
        $("live-try").addEventListener("click", function () { this.parentNode.remove(); showPlayer(); });
      }
    });
  });
})();
