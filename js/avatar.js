/*
 * Avatar (port path A, plus this). Behaviour modelled on Radix UI's Avatar (MIT): the fallback
 * shows until the image has loaded, and stays if it fails.
 *
 * Markup (src/avatar.rt): [data-slot=avatar] holding img[data-slot=avatar-image] stacked over
 * [data-slot=avatar-fallback]. This script sets `hidden` on an image that failed to load (or
 * has no src), so the fallback underneath shows instead of the broken-image glyph, and clears
 * it again when a new src loads.
 */
(function (C) {
  "use strict";
  var IMG = 'img[data-slot="avatar-image"]';

  function failed(img) {
    return !img.getAttribute("src") || (img.complete && img.naturalWidth === 0);
  }

  // error and load don't bubble: listen in the capture phase, once, for every avatar image.
  document.addEventListener(
    "error",
    function (e) {
      var t = e.target;
      if (t && t.matches && t.matches(IMG)) t.hidden = true;
    },
    true
  );
  document.addEventListener(
    "load",
    function (e) {
      var t = e.target;
      if (t && t.matches && t.matches(IMG)) t.hidden = false;
    },
    true
  );

  // Images that failed before this script ran (or before an HTML swap was initialised).
  C.register("avatar", function (root) {
    C.claim(root, IMG, "avatar").forEach(function (img) {
      if (failed(img)) img.hidden = true;
    });
  });
})(window.Castanet);
