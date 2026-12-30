/*
 * Aspect Ratio (port path A, plus this). The ratio is an inline style on the wrapper; this
 * applies the same `aspect-ratio` from data-ratio through the CSSOM, so it also holds where a
 * CSP blocks inline style attributes.
 */
(function (C) {
  "use strict";
  C.register("aspect-ratio", function (root) {
    C.claim(root, "[data-radix-aspect-ratio-wrapper][data-ratio]", "aspect-ratio").forEach(function (el) {
      var r = parseFloat(el.getAttribute("data-ratio"));
      if (r > 0 && isFinite(r)) el.style.aspectRatio = String(r);
    });
  });
})(window.Castanet);
