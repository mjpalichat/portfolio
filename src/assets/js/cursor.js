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

  // The video modal needs its own check, not just a NATIVE_CURSOR_SELECTOR
  // entry: mousemove stops reaching this document at all once the pointer
  // is truly over the cross-origin iframe (a hard browser limitation, not
  // something a selector can see coming), so by the time .video-modal-frame
  // itself would match, it's already too late - the circle is left frozen
  // in place, visible, with the iframe's own cursor now showing under it.
  // Keying off the whole .video-modal overlay instead means this fires on
  // a real, reliably-delivered mousemove well before the pointer ever
  // reaches the iframe. The close button is carved back out so it keeps
  // the circle, same as every other button on the site.
  function isInVideoModal(target) {
    return !!target.closest(".video-modal") && !target.closest(".video-modal-close");
  }

  document.documentElement.classList.add("has-custom-cursor");

  document.addEventListener(
    "mousemove",
    (e) => {
      const isNativeZone =
        !!e.target.closest(NATIVE_CURSOR_SELECTOR) || isInVideoModal(e.target);
      cursor.classList.toggle("is-active", !isNativeZone);
      if (isNativeZone) return;
      cursor.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0) translate(-50%, -50%)`;
      cursor.classList.toggle("is-hover", !!e.target.closest(HOVER_SELECTOR));
    },
    { passive: true }
  );

  document.addEventListener("mouseleave", () => {
    cursor.classList.remove("is-active");
  });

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
