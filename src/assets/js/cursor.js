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
  // with exactly one deliberate exception: the lightbox photo itself,
  // which needs its native zoom-in/zoom-out magnifier cursor to show.
  const NATIVE_CURSOR_SELECTOR = ".lightbox-frame img";

  document.documentElement.classList.add("has-custom-cursor");

  document.addEventListener(
    "mousemove",
    (e) => {
      const isNativeZone = !!e.target.closest(NATIVE_CURSOR_SELECTOR);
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
