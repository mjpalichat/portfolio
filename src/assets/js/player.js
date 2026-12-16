// Persistent mini audio player, shared by every page (see base.njk). Owns
// the one real <audio> element and the mini-player bar, and keeps them in
// sync with sessionStorage so a Vault track started on /music/ survives a
// real page navigation - this site has no SPA shell, every link click is a
// full page reload, so "continuing playback" really means "restore the
// same track at the same position on the next page," not literal
// uninterrupted audio. music.js (loaded only on /music/) calls into
// window.MusicPlayer; nothing else needs to know this file exists.
//
// Wrapped in an IIFE (same reasoning as cursor.js's own if-block) - this
// file loads on every page alongside whichever page-specific script is also
// present (mv.js, home.js, ...), and plain top-level const/let in separate
// <script> tags share one global scope, so an unwrapped `const closeBtn`/
// `function toggle` here would collide with mv.js's own `closeBtn` or
// nav.js's own `toggle` and throw a SyntaxError on load.
(function () {
  const STORAGE_KEY = "musicPlayerState";
  const SAVE_INTERVAL_MS = 1000;

  const bar = document.getElementById("mini-player");
  const artworkEl = bar.querySelector(".mini-player-artwork");
  const titleEl = bar.querySelector(".mini-player-title");
  const artistEl = bar.querySelector(".mini-player-artist");
  const playPauseBtn = document.getElementById("mini-player-playpause");
  const closeBtn = document.getElementById("mini-player-close");

  let audio = null;
  let state = null; // { id, title, artist, src, artwork, position, isPlaying }
  let lastSaveAt = 0;

  function loadState() {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function saveState() {
    if (!state) return;
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {}
  }

  function clearState() {
    state = null;
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch (e) {}
  }

  function renderBar() {
    if (!state) {
      bar.hidden = true;
      window.dispatchEvent(new CustomEvent("musicplayer:change"));
      return;
    }
    bar.hidden = false;
    titleEl.textContent = state.title;
    artistEl.textContent = state.artist || "";
    artworkEl.src = state.artwork || "";
    bar.classList.toggle("is-playing", !!state.isPlaying);
    playPauseBtn.setAttribute("aria-label", state.isPlaying ? "Pause" : "Play");
    playPauseBtn.setAttribute("aria-pressed", String(!!state.isPlaying));
    // music.js (if this is /music/) listens for this to keep a Vault track
    // row's highlighted state in sync - play()/pause() on the underlying
    // <audio> fire their events asynchronously, so a click handler can't
    // just check the new state immediately after calling
    // MusicPlayer.toggle().
    window.dispatchEvent(new CustomEvent("musicplayer:change"));
  }

  function ensureAudio() {
    if (audio) return;
    audio = new Audio();

    audio.addEventListener("timeupdate", () => {
      if (!state) return;
      state.position = audio.currentTime;
      const now = Date.now();
      if (now - lastSaveAt > SAVE_INTERVAL_MS) {
        saveState();
        lastSaveAt = now;
      }
    });

    audio.addEventListener("play", () => {
      if (!state) return;
      state.isPlaying = true;
      bar.classList.remove("needs-tap-to-resume");
      saveState();
      renderBar();
    });

    audio.addEventListener("pause", () => {
      if (!state) return;
      state.isPlaying = false;
      saveState();
      renderBar();
    });

    audio.addEventListener("ended", () => {
      clearState();
      renderBar();
    });
  }

  // A navigation-driven resume isn't a user gesture as far as the browser's
  // autoplay policy is concerned, so it isn't guaranteed to succeed on
  // every browser. If it's rejected, don't claim the track is playing -
  // fall back to a visibly-paused state the visitor can tap to actually
  // resume.
  function attemptPlay() {
    audio.play().catch(() => {
      if (state) {
        state.isPlaying = false;
        saveState();
      }
      bar.classList.add("needs-tap-to-resume");
      renderBar();
    });
  }

  function play(track) {
    ensureAudio();
    const resuming = !!(state && state.id === track.id);
    state = resuming ? state : { ...track, position: 0, isPlaying: false };
    if (audio.src !== track.src) audio.src = track.src;
    if (!resuming) audio.currentTime = 0;
    bar.classList.remove("needs-tap-to-resume");
    attemptPlay();
  }

  function pause() {
    if (audio) audio.pause();
  }

  function toggle(track) {
    if (state && state.id === track.id && state.isPlaying) {
      pause();
    } else {
      play(track);
    }
  }

  function getCurrent() {
    return state ? { id: state.id, isPlaying: !!state.isPlaying } : null;
  }

  function restoreOnLoad() {
    state = loadState();
    if (!state) return;
    ensureAudio();
    audio.src = state.src;
    audio.currentTime = state.position || 0;
    renderBar();
    if (state.isPlaying) attemptPlay();
  }

  playPauseBtn.addEventListener("click", () => {
    if (!state) return;
    bar.classList.remove("needs-tap-to-resume");
    if (state.isPlaying) {
      pause();
    } else {
      attemptPlay();
    }
  });

  closeBtn.addEventListener("click", () => {
    if (audio) {
      audio.pause();
      audio.src = "";
    }
    clearState();
    renderBar();
  });

  window.MusicPlayer = { play, pause, toggle, getCurrent };

  restoreOnLoad();
})();
