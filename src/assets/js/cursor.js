// Replaces the system arrow with a circle on desktop (anything with a real
// mouse and hover support) that fills white over anything clickable - stays
// the system arrow everywhere else (touch devices never match this media
// query, so the rest of this file never runs for them).
if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
  const cursor = document.getElementById("custom-cursor");
  const HOVER_SELECTOR =
    "a, button, input, textarea, select, [role='button'], .lightbox-trigger, .mv-play";

  // Zones where the system cursor reads better than our circle: the View
  // Reel button already has its own hover-fill animation, the nav bar
  // already has its own hover feedback (and tapping the toggle/logo
  // shouldn't be obscured), the contact form's Send button is a normal
  // form control, the lightbox's zoom/fullscreen/close icons and the
  // photo itself (which needs its native zoom-in/zoom-out cursor to show)
  // are a deliberate exception, and a YouTube/Vimeo iframe has its own
  // player chrome our circle shouldn't float over - plus practically,
  // mousemove stops reaching this document once the pointer is over an
  // iframe's content, so the circle would otherwise get stuck mid-video.
  const NATIVE_CURSOR_SELECTOR =
    ".home-reel-btn, .site-header, .contact-form button, .lightbox-controls, .lightbox-frame img, .video-modal-frame";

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
}
