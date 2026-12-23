const reelBtn = document.getElementById("home-reel-btn");
const modal = document.getElementById("video-modal");
const frame = document.getElementById("video-modal-frame");
const closeBtn = document.getElementById("video-modal-close");
const homeVideo = document.getElementById("home-video");

// The autoplay/muted/playsinline HTML attributes (see index.njk) are
// supposed to be enough on their own, but a true first load can still
// occasionally land paused with a native play button on top - same
// symptom as the bfcache case below, just a different trigger (a slow
// connection, the tab loading in the background, etc., rather than a
// bfcache restore). Calling play() ourselves is harmless if the video's
// already playing and fixes it on its own if it wasn't.
if (homeVideo) {
  homeVideo.play().catch(() => {});
}

// iOS Safari often restores this page from its back-forward cache (bfcache)
// rather than truly reloading it when you navigate here via a link (e.g.
// the MP logo) - and it auto-pauses offscreen video to save power, so a
// bfcache restore can come back with the background video frozen on its
// last frame and a native play button sitting on top of it. `pageshow`
// with `event.persisted` is how a bfcache restore (vs. a real load) is
// detected; re-calling play() there is the standard fix.
window.addEventListener("pageshow", (event) => {
  if (event.persisted && homeVideo) {
    homeVideo.play().catch(() => {});
  }
});

// One-time intro: a first-time visitor sees just the background video
// alone for 1s, then the header/logo/nav/Contact and the "View Reel"
// button fade in together over 1.5s. A returning visitor (localStorage
// already set) gets none of this - the inline script at the top of
// base.njk already added chrome-visible before the header even rendered,
// so this block is a no-op for them (the class is already there, nothing
// left to delay).
try {
  if (!localStorage.getItem("introSeen")) {
    setTimeout(() => {
      document.body.classList.add("chrome-visible");
      try {
        localStorage.setItem("introSeen", "true");
      } catch (e) {}
    }, 1000);
  }
} catch (e) {
  // Storage blocked (private browsing, etc) - fail open rather than
  // leaving the header/button invisible forever.
  document.body.classList.add("chrome-visible");
}

// The background video and the hover preview are both just short,
// self-hosted decorative loops, always muted - plain HTML/CSS handles
// showing/hiding the preview (see style.css), nothing for JS to do there.
// "View Reel" is the only thing that reaches out to Vimeo, for the actual
// full-quality reel, opening it in the same kind of modal mv.js already
// uses for YouTube elsewhere on the site.
const VIMEO_ID = "1250115406";

function openReel() {
  frame.innerHTML = `<iframe
    src="https://player.vimeo.com/video/${VIMEO_ID}?autoplay=1&title=0&byline=0&portrait=0"
    title="Reel"
    allow="autoplay; fullscreen; picture-in-picture"
    allowfullscreen
  ></iframe>`;
  modal.hidden = false;
  closeBtn.focus();
}

function closeReel() {
  modal.hidden = true;
  frame.innerHTML = ""; // removes the iframe so playback actually stops
  reelBtn.focus();
}

reelBtn.addEventListener("click", openReel);
closeBtn.addEventListener("click", closeReel);

modal.addEventListener("click", (event) => {
  if (event.target === modal) closeReel();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !modal.hidden) closeReel();
});
