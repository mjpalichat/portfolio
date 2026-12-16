const toggle = document.getElementById("nav-toggle");
const nav = document.getElementById("site-nav");
const header = document.getElementById("site-header");

toggle.addEventListener("click", () => {
  const isOpen = nav.classList.toggle("is-open");
  toggle.classList.toggle("is-open", isOpen);
  toggle.setAttribute("aria-expanded", String(isOpen));
  document.body.classList.toggle("nav-open", isOpen);
});

// Mobile/tablet-only, nav-wheel links only (not the logo or Contact,
// which just navigate immediately - Matt didn't want the fade there):
// fades the whole screen to black before actually navigating, rather
// than letting the real page load reveal whatever was underneath the
// nav wheel for an instant. The destination page normally fades back in
// on its own via the page-fade-in animation in style.css - except the
// homepage, which deliberately skips that (its video should show
// instantly on a fresh visit, not fade from black). That's fine on a
// fresh visit, but means landing on the homepage via *this* transition
// would otherwise flash to black then snap straight to full brightness -
// so a sessionStorage flag tells the next page load to force a quick
// fade-in this one time, overriding that skip just for this transition.
// Desktop navigates immediately as normal; the brief fade isn't wanted
// there. Same touch-primary-or-narrow test as the circular nav itself
// (style.css) - a tablet in landscape still counts as "mobile" here.
const EXIT_FADE_MS = 300;

function navigateWithFade(event, href) {
  if (!window.matchMedia("(max-width: 1024px), (hover: none) and (pointer: coarse)").matches) return;
  event.preventDefault();
  document.body.classList.add("page-exiting");
  try {
    sessionStorage.setItem("fadeInNext", "1");
  } catch (e) {}
  setTimeout(() => {
    location.href = href;
  }, EXIT_FADE_MS);
}

// Deliberately doesn't close the wheel itself (remove "is-open") here -
// that has its own 0.5s opacity/scale transition, which raced against
// the 0.3s body fade above and read as the wheel abruptly popping shut
// rather than smoothly fading with the rest of the screen. The page is
// navigating away regardless, so there's no need to reset the wheel's
// open state before unload - body.page-exiting alone (still showing the
// open wheel) is the one fade the viewer actually sees.
nav.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", (event) => {
    navigateWithFade(event, link.getAttribute("href"));
  });
});

// The logo always links home, and normally just navigates instantly
// (same as Contact - no fade wanted there either). But clicking it
// while *already* on the homepage is really just reloading the same
// page, and the homepage's video deliberately never fades in on a
// fresh visit - so that reload was a hard, jarring blink (old frame to
// black to new frame snapping in) instead of a graceful transition like
// every other page gets. Routing just this one case through the same
// fade-then-navigate path everything else uses fixes that.
const brand = document.querySelector(".brand");
if (brand) {
  brand.addEventListener("click", (event) => {
    if (location.pathname === "/") {
      navigateWithFade(event, event.currentTarget.getAttribute("href"));
    }
  });
}

function updateScrolledState() {
  header.classList.toggle("is-scrolled", window.scrollY > 40);
}

// main's padding-top has to reserve exactly as much space as the header
// takes up at its tallest (expanded) - only measured while expanded,
// since that's the only state that matters for this.
function syncHeaderHeight() {
  if (!header.classList.contains("is-scrolled")) {
    document.documentElement.style.setProperty(
      "--header-height",
      `${header.offsetHeight}px`
    );
  }
}

updateScrolledState();
syncHeaderHeight();
window.addEventListener("scroll", updateScrolledState, { passive: true });
window.addEventListener("resize", syncHeaderHeight, { passive: true });

// Move to the previous/next page in the nav order, iPhone-style - body
// carries the prev/next URLs for the current page's position (set in
// base.njk; empty string at either end of the sequence, so there's simply
// nowhere to go there). Shared by touch swipe, trackpad swipe, and the
// arrow keys below. Skipped while a lightbox/video overlay is open so
// browsing a gallery doesn't accidentally navigate away.
function isOverlayOpen() {
  const lightbox = document.querySelector(".lightbox");
  const modal = document.querySelector(".video-modal");
  return (lightbox && !lightbox.hidden) || (modal && !modal.hidden);
}

function goToAdjacentPage(direction) {
  const { prevUrl, nextUrl } = document.body.dataset;
  if (direction < 0 && prevUrl) {
    location.href = prevUrl;
  } else if (direction > 0 && nextUrl) {
    location.href = nextUrl;
  }
}

// Touch swipe page-nav was removed on purpose - on a long portrait page
// (e.g. Photography) a viewer scrolling through work could accidentally
// trigger it and get bounced to the next section, which risked deterring
// them from seeing the rest. Desktop trackpad swipe and arrow keys below
// are unaffected; the 3s press-and-hold gesture further down is a
// different, deliberate gesture, not an accidental one, so it stays.

// Trackpad swipe (two-finger horizontal gesture fires `wheel` events with
// deltaX, not touch events). `overscroll-behavior-x` in style.css is what
// actually stops the browser's own swipe-to-go-back/forward from firing
// alongside this; preventDefault here is belt-and-suspenders for browsers
// that still try. Accumulates deltaX across one gesture (a single swipe
// fires many small wheel events) rather than reacting to the first one,
// and ignores mostly-vertical wheel/scroll motion.
let wheelAccumX = 0;
let wheelCooldown = false;
let wheelResetTimer = null;
const WHEEL_THRESHOLD = 80;

document.addEventListener(
  "wheel",
  (e) => {
    if (isOverlayOpen() || wheelCooldown) return;
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) {
      wheelAccumX = 0;
      return;
    }
    e.preventDefault();
    wheelAccumX += e.deltaX;

    clearTimeout(wheelResetTimer);
    wheelResetTimer = setTimeout(() => {
      wheelAccumX = 0;
    }, 150);

    if (Math.abs(wheelAccumX) > WHEEL_THRESHOLD) {
      goToAdjacentPage(wheelAccumX < 0 ? 1 : -1);
      wheelAccumX = 0;
      wheelCooldown = true;
      setTimeout(() => {
        wheelCooldown = false;
      }, 800);
    }
  },
  { passive: false }
);

// Press and hold anywhere (3s) also opens the nav overlay - a fallback way
// to find it besides the small toggle icon. Cancelled by any real finger
// movement (so it doesn't fire while scrolling) or by releasing early.
const HOLD_DURATION = 3000;
const HOLD_MOVE_THRESHOLD = 10;
let holdTimer = null;
let holdStartX = 0;
let holdStartY = 0;

function cancelHold() {
  if (holdTimer) {
    clearTimeout(holdTimer);
    holdTimer = null;
  }
}

document.addEventListener(
  "touchstart",
  (e) => {
    if (isOverlayOpen() || nav.classList.contains("is-open")) return;
    holdStartX = e.touches[0].clientX;
    holdStartY = e.touches[0].clientY;
    holdTimer = setTimeout(() => {
      nav.classList.add("is-open");
      toggle.classList.add("is-open");
      toggle.setAttribute("aria-expanded", "true");
      document.body.classList.add("nav-open");
      holdTimer = null;
    }, HOLD_DURATION);
  },
  { passive: true }
);

document.addEventListener(
  "touchmove",
  (e) => {
    if (!holdTimer) return;
    const dx = e.touches[0].clientX - holdStartX;
    const dy = e.touches[0].clientY - holdStartY;
    if (Math.hypot(dx, dy) > HOLD_MOVE_THRESHOLD) cancelHold();
  },
  { passive: true }
);

document.addEventListener("touchend", cancelHold, { passive: true });

// Arrow keys - skipped while typing in a form field (e.g. the contact
// form's own inputs/textarea use arrow keys for text editing, not paging).
document.addEventListener("keydown", (e) => {
  if (isOverlayOpen()) return;
  const tag = document.activeElement && document.activeElement.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA") return;
  if (e.key === "ArrowLeft") goToAdjacentPage(-1);
  if (e.key === "ArrowRight") goToAdjacentPage(1);
});
