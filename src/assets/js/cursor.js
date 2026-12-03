// Replaces the system arrow with a circle on desktop (anything with a real
// mouse and hover support) that fills white over anything clickable - stays
// the system arrow everywhere else (touch devices never match this media
// query, so the rest of this file never runs for them).
if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
  const cursor = document.getElementById("custom-cursor");
  const HOVER_SELECTOR =
    "a, button, input, textarea, select, [role='button'], .lightbox-trigger, .mv-play";

  // The circle shows everywhere - logo, nav bar, Contact, View Reel, the
  // lightbox's icons, the D-pad arrows, the video modal's close button -
  // with two exceptions: the lightbox photo itself (needs its native
  // zoom-in/zoom-out magnifier cursor), and the video modal's iframe
  // (YouTube/Vimeo) - that's a whole separate page in its own nested
  // browsing context, so it draws its own cursor regardless of anything
  // this page's CSS says, and our circle floating on top of that at the
  // same time just looked like two cursors stacked on each other.
  const NATIVE_CURSOR_SELECTOR = ".lightbox-frame img";

  // The video modal needs a coordinate check, not a NATIVE_CURSOR_SELECTOR
  // entry: mousemove stops reaching this document at all once the pointer
  // is truly over the cross-origin iframe (a hard browser limitation), so
  // by the time .video-modal-frame itself would match as e.target, it's
  // already too late - and .video-modal (which does reliably receive
  // mousemove) covers the *entire* screen while open, so keying off that
  // instead hid the circle anywhere on screen, not just near the video.
  // Checking the frame's actual rect against the pointer's coordinates -
  // regardless of what e.target reports - fixes the "shows everywhere"
  // problem, but introduces a subtler one: the *last* move event to
  // arrive before the dead zone swallows the rest lands only a pixel or
  // two short of the true edge (confirmed by tracing it), and nothing
  // ever updates again after that - so without a margin, the circle
  // freezes hidden a couple of pixels early (fine) but can just as
  // easily freeze *visible* a couple of pixels early depending on
  // exactly where that last event happened to land, and then stays
  // visible, floating over the video, for as long as it's hovered. A
  // buffer well past that margin means the last live event is reliably
  // already inside the padded zone, so it always freezes hidden.
  const VIDEO_FRAME_BUFFER = 20;

  function isOverVideoFrame(x, y) {
    const modal = document.getElementById("video-modal");
    const frame = document.querySelector(".video-modal-frame");
    if (!modal || modal.hidden || !frame) return false;
    const r = frame.getBoundingClientRect();
    return (
      x >= r.left - VIDEO_FRAME_BUFFER &&
      x <= r.right + VIDEO_FRAME_BUFFER &&
      y >= r.top - VIDEO_FRAME_BUFFER &&
      y <= r.bottom + VIDEO_FRAME_BUFFER
    );
  }

  let lastX = -100;
  let lastY = -100;

  function updateCursor(x, y, target) {
    const isNativeZone =
      !!target.closest(NATIVE_CURSOR_SELECTOR) || isOverVideoFrame(x, y);
    cursor.classList.toggle("is-active", !isNativeZone);
    if (isNativeZone) return;
    cursor.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
    cursor.classList.toggle("is-hover", !!target.closest(HOVER_SELECTOR));
  }

  document.documentElement.classList.add("has-custom-cursor");

  document.addEventListener(
    "mousemove",
    (e) => {
      lastX = e.clientX;
      lastY = e.clientY;
      updateCursor(lastX, lastY, e.target);
    },
    { passive: true }
  );

  document.addEventListener("mouseleave", () => {
    cursor.classList.remove("is-active");
  });

  // Opening the video modal (a click, not a move) left the circle sitting
  // wherever it last was until the next real mousemove came in - visible
  // right over the video it should already be hidden for, for however
  // long the mouse happened to stay still. Re-running the same check
  // against the last known pointer position the instant the modal opens
  // fixes that without waiting for movement.
  const videoModal = document.getElementById("video-modal");
  if (videoModal) {
    new MutationObserver(() => {
      if (!videoModal.hidden) {
        updateCursor(lastX, lastY, document.elementFromPoint(lastX, lastY) || document.body);
      }
    }).observe(videoModal, { attributes: true, attributeFilter: ["hidden"] });
  }

  // The browser Fullscreen API only paints the fullscreen element (and
  // its own descendants) - everything else in the document, including
  // this cursor div living at the top of <body>, stops being rendered at
  // all while something else is fullscreen (the lightbox's own
  // fullscreen toggle). That's what made the circle vanish/flicker and
  // let the real system cursor show through in fullscreen - moving the
  // div into whichever element is actually fullscreen keeps it part of
  // what's being painted; moving it back to <body> on exit restores the
  // normal case.
  document.addEventListener("fullscreenchange", () => {
    (document.fullscreenElement || document.body).appendChild(cursor);
  });
}
