import Image from "@11ty/eleventy-img";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Empty locally (site serves at the domain root, e.g. localhost:8080/).
// The GitHub Actions workflow sets this to "/portfolio/" at build time,
// since a GitHub Pages project site with no custom domain serves from
// https://mjpalichat.github.io/portfolio/, not the root. Once a custom
// domain is live, just remove it from the workflow - nothing here needs
// to change again.
const PATH_PREFIX = process.env.PATH_PREFIX || "/";

// Joins PATH_PREFIX with a path that starts with "/", without producing
// a double slash when PATH_PREFIX is just "/".
function withPrefix(urlPath) {
  const base = PATH_PREFIX.endsWith("/") ? PATH_PREFIX.slice(0, -1) : PATH_PREFIX;
  return `${base}${urlPath}`;
}

// Matches the .photo-grid grid-template-columns breakpoints in style.css
// exactly (1 col <=760px, 2 cols <=1100px, 3 cols above that) so the
// browser knows the real on-screen width instead of a rough guess.
async function imageShortcode(
  src,
  alt,
  section,
  sizes = "(max-width: 760px) 100vw, (max-width: 1100px) 50vw, 33vw"
) {
  if (!alt) throw new Error(`Missing alt text for image: ${src}`);
  if (!section) throw new Error(`Missing section (e.g. "photography") for image: ${src}`);

  let metadata = await Image(src, {
    widths: [400, 800, 1200, 1600, 2200],
    formats: ["webp", "jpeg"],
    outputDir: `./_site/assets/images/${section}/`,
    urlPath: withPrefix(`/assets/images/${section}/`),
    filenameFormat: function (id, src, width, format) {
      const name = path.basename(src, path.extname(src));
      return `${name}-${width}w.${format}`;
    },
  });

  let imageAttributes = {
    alt,
    sizes,
    loading: "lazy",
    decoding: "async",
  };

  return Image.generateHTML(metadata, imageAttributes);
}

// Warns at build time if a photo sits in originals/ with no content file
// pointing at it, so a photo can never silently fail to appear.
function warnAboutUnusedImages(section, originalsDir, referencedFilenames) {
  const existing = fs
    .readdirSync(originalsDir)
    .filter((f) => /\.(webp|jpe?g|png)$/i.test(f));
  const referenced = new Set(referencedFilenames);
  const unused = existing.filter((f) => !referenced.has(f));

  if (unused.length) {
    console.log(
      `[${section}] ${unused.length} image(s) in originals/ have no matching ` +
        `file in content/${section}/items/ and will NOT appear on the site: ${unused.join(", ")}`
    );
  }
}

// Registers a `content/<section>/items/*.md` folder as an Eleventy
// collection named `section`, sorted by each item's `order` field, and
// wires up the orphan-image safety check for it. This is the one place
// that knows how a "section" (photography, design, ...) is put together —
// adding a new section should only ever mean one more call to this.
function registerContentCollection(eleventyConfig, section) {
  eleventyConfig.addCollection(section, (collectionApi) => {
    const items = [
      ...collectionApi.getFilteredByGlob(`src/content/${section}/items/*.md`),
    ].sort((a, b) => a.data.order - b.data.order);

    warnAboutUnusedImages(
      section,
      path.join(__dirname, `src/content/${section}/originals`),
      items.map((item) => item.data.image)
    );

    return items;
  });
}

export default function (eleventyConfig) {
  // Cache-busting: a fresh value every build, appended as ?v=... to every
  // local CSS/JS <link>/<script> tag (see base.njk and the per-page script
  // tags) - without it, a returning visitor's browser can keep serving a
  // stale cached copy of style.css/cursor.js/etc. indefinitely after a
  // deploy, since none of those URLs otherwise change between builds.
  eleventyConfig.addGlobalData("v", () => Date.now());
  eleventyConfig.addNunjucksAsyncShortcode("responsiveImage", imageShortcode);
  eleventyConfig.addPassthroughCopy({ "src/assets/css": "assets/css" });
  eleventyConfig.addPassthroughCopy({ "src/assets/js": "assets/js" });
  eleventyConfig.addPassthroughCopy({ "src/assets/video": "assets/video" });
  eleventyConfig.addPassthroughCopy({ "src/assets/images": "assets/images" });
  // Safari (and some other tools/crawlers) requests /favicon.ico at the
  // site root directly, ignoring the <link rel="icon"> tags in base.njk
  // entirely in some cases - a copy here is the standard belt-and-
  // suspenders fix, on top of the real multi-size set already linked.
  eleventyConfig.addPassthroughCopy({
    "src/assets/images/favicon/favicon.ico": "favicon.ico",
  });
  // Tells GitHub Pages the custom domain once Matt points mattpalichat.com's
  // DNS here and sets it in repo Settings > Pages - harmless ahead of that,
  // GitHub just ignores an unset/unverified custom domain's CNAME file.
  eleventyConfig.addPassthroughCopy({ "src/CNAME": "CNAME" });

  registerContentCollection(eleventyConfig, "photography");
  registerContentCollection(eleventyConfig, "design");
  registerContentCollection(eleventyConfig, "mv");
  registerContentCollection(eleventyConfig, "narrative");
  registerContentCollection(eleventyConfig, "documentary");
  registerContentCollection(eleventyConfig, "albums");
  registerContentCollection(eleventyConfig, "vault");
  registerContentCollection(eleventyConfig, "performances");

  return {
    pathPrefix: PATH_PREFIX,
    dir: {
      input: "src",
      output: "_site",
      includes: "_includes",
    },
  };
}
