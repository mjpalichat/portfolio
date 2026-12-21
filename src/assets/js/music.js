// /music/ only. Owns the laptop power-on/open sequence, switching between
// the four desktop panels (with location.hash so a panel is a real
// shareable/back-button-able link, not just in-memory JS state), lazily
// creating streaming-platform iframes for Albums/Playlist, and wiring Vault
// tracks to the sitewide window.MusicPlayer (see player.js). Doesn't touch
// .video-modal at all - mv.js, loaded alongside this file, owns that
// entirely and is already fully generic.
const laptop = document.getElementById("music-laptop");
const powerBtn = document.getElementById("laptop-power");
const desktop = document.getElementById("music-desktop");
const panels = document.querySelectorAll(".music-panel");
const closedImg = document.querySelector(".music-laptop-closed");
// Named laptopVideo, not openVideo - mv.js (loaded alongside this file)
// already declares a top-level function openVideo(), and separate
// <script> tags share one global scope (same class of bug as player.js's
// closeBtn/toggle collision - see its own comment).
const laptopVideo = document.getElementById("music-laptop-video");
const openImg = document.querySelector(".music-laptop-open");

// Must match .laptop-power-circle's glow transition duration in style.css -
// this is what makes "the circle lights up, THEN the laptop opens" read as
// two deliberate steps, not one. The open animation itself has no fixed
// duration here - it's driven by the video's own "ended" event, not a
// guessed timeout, so it stays in sync regardless of how long Matt's
// actual exported clip runs.
const POWER_ON_MS = 400;

function showOpenState() {
  closedImg.hidden = true;
  laptopVideo.hidden = true;
  openImg.hidden = false;
  desktop.classList.add("is-visible");
}

function openLaptop(skipAnimation) {
  if (skipAnimation) {
    laptop.classList.add("is-open");
    showOpenState();
    return;
  }
  laptop.classList.add("is-powering-on");
  setTimeout(() => {
    laptop.classList.add("is-open");
    closedImg.hidden = true;
    laptopVideo.hidden = false;
    laptopVideo.currentTime = 0;
    laptopVideo.play();
  }, POWER_ON_MS);
}

laptopVideo.addEventListener("ended", () => {
  showOpenState();
  try {
    localStorage.setItem("musicLaptopOpened", "1");
  } catch (e) {}
});

if (document.body.classList.contains("laptop-opened")) {
  openLaptop(true);
}

powerBtn.addEventListener("click", () => {
  if (laptop.classList.contains("is-open")) return;
  openLaptop(false);
});

// name is a panel key ("albums"/"playlist"/"vault"/"videos") or null for
// "back to the desktop." Only ever shows a panel once the laptop is open -
// a stale #vault in the address bar on a fresh visit shouldn't skip the
// intro.
function showPanel(name, options) {
  options = options || {};
  if (name && !laptop.classList.contains("is-open")) return;

  panels.forEach((panel) => {
    panel.hidden = panel.dataset.panel !== name;
  });
  // No need to separately hide #music-desktop here - .music-laptop (which
  // contains it) already goes display:none via the
  // .music-wrap:has(.music-panel:not([hidden])) rule in style.css whenever
  // any panel is open.

  if (name === "playlist") lazyLoadPlaylistEmbed();

  if (!options.fromPopstate) {
    if (name) {
      history.pushState(null, "", `#${name}`);
    } else if (location.hash) {
      history.pushState(null, "", location.pathname);
    }
  }
}

document.querySelectorAll(".music-app-icon").forEach((btn) => {
  btn.addEventListener("click", () => showPanel(btn.dataset.panel));
});

document.querySelectorAll("[data-back]").forEach((btn) => {
  btn.addEventListener("click", () => showPanel(null));
});

window.addEventListener("popstate", () => {
  const name = location.hash.replace("#", "");
  showPanel(name && document.getElementById(`panel-${name}`) ? name : null, {
    fromPopstate: true,
  });
});

// Deep link on load (e.g. /music/#vault), only once the laptop's actually
// open for this visitor - openLaptop(true) above already ran synchronously
// in that case, so laptop.classList already reflects it here.
if (laptop.classList.contains("is-open") && location.hash) {
  showPanel(location.hash.replace("#", ""), { fromPopstate: true });
}

// Shared by the Playlist panel and every Album's "Live Listen" button -
// Matt's catalog spans multiple platforms, so the embed shape has to be
// looked up per use, not assumed sitewide.
function buildEmbedHTML(platform, id) {
  if (platform === "spotify") {
    return `<iframe src="https://open.spotify.com/embed/${id}" width="100%" height="152" frameborder="0" allow="autoplay; encrypted-media" loading="lazy"></iframe>`;
  }
  if (platform === "apple_music") {
    return `<iframe src="https://embed.music.apple.com/${id}" width="100%" height="175" frameborder="0" allow="autoplay; encrypted-media" loading="lazy"></iframe>`;
  }
  if (platform === "soundcloud") {
    return `<iframe src="https://w.soundcloud.com/player/?url=${encodeURIComponent(id)}" width="100%" height="166" frameborder="0" allow="autoplay" loading="lazy"></iframe>`;
  }
  return "";
}

function lazyLoadPlaylistEmbed() {
  const slot = document.querySelector(".playlist-embed-slot");
  if (!slot || slot.childElementCount) return;
  slot.innerHTML = buildEmbedHTML(slot.dataset.embedPlatform, slot.dataset.embedId);
}

document.querySelectorAll(".album-listen-live").forEach((btn) => {
  btn.addEventListener("click", () => {
    const slot = btn.closest(".album-card").querySelector(".album-embed-slot");
    if (!slot || slot.childElementCount) return;
    slot.innerHTML = buildEmbedHTML(btn.dataset.embedPlatform, btn.dataset.embedId);
  });
});

function syncVaultPlayingState() {
  const current = window.MusicPlayer ? window.MusicPlayer.getCurrent() : null;
  document.querySelectorAll(".vault-track").forEach((btn) => {
    btn.classList.toggle(
      "is-playing",
      !!current && current.id === btn.dataset.id && current.isPlaying
    );
  });
}

document.querySelectorAll(".vault-track").forEach((btn) => {
  btn.addEventListener("click", () => {
    const img = btn.querySelector(".vault-track-artwork img");
    window.MusicPlayer.toggle({
      id: btn.dataset.id,
      title: btn.dataset.title,
      artist: btn.dataset.artist,
      src: btn.dataset.src,
      artwork: img ? img.currentSrc || img.src : "",
    });
  });
});

// play()/pause() on the shared <audio> resolve asynchronously, so row
// highlighting is driven by player.js's own state-change event rather than
// checked right after a click - also covers a Vault track carried over from
// a previous page (player.js's sessionStorage restore) on initial load.
window.addEventListener("musicplayer:change", syncVaultPlayingState);
syncVaultPlayingState();
