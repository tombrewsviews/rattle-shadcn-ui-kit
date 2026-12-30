/*
 * Progress (port path A, plus this). Behaviour modelled on Radix UI's Progress (MIT).
 *
 * Markup (src/progress.rt): [data-slot=progress][role=progressbar] holding
 * [data-slot=progress-indicator]; both carry data-state, data-value (if any) and data-max.
 *
 * - On init, applies the indicator's transform from data-value / data-max through the CSSOM,
 *   so the bar renders even where a CSP blocks inline style attributes.
 * - Castanet.progress.set(el, value, max?) updates a progress bar in place (value null or out
 *   of range = indeterminate), with Radix's ARIA and data attributes, and emits
 *   `castanet:value-change` { value, max }.
 */
(function (C) {
  "use strict";

  function valid(v, max) {
    return typeof v === "number" && isFinite(v) && v >= 0 && v <= max;
  }
  function round2(x) {
    return Math.round(x * 100) / 100;
  }

  function apply(el, value, max) {
    var ind = el.querySelector('[data-slot="progress-indicator"]');
    var state = value === null ? "indeterminate" : value === max ? "complete" : "loading";
    var pct = value === null ? 0 : round2((value / max) * 100);
    [el, ind].forEach(function (n) {
      if (!n) return;
      n.setAttribute("data-state", state);
      n.setAttribute("data-max", String(max));
      if (value === null) n.removeAttribute("data-value");
      else n.setAttribute("data-value", String(value));
    });
    el.setAttribute("aria-valuemax", String(max));
    el.setAttribute("aria-valuemin", "0");
    if (value === null) {
      el.removeAttribute("aria-valuenow");
      el.removeAttribute("aria-valuetext");
    } else {
      el.setAttribute("aria-valuenow", String(value));
      el.setAttribute("aria-valuetext", Math.round((value / max) * 100) + "%");
    }
    if (ind) ind.style.transform = "translateX(-" + round2(100 - pct) + "%)";
  }

  function read(el) {
    var max = parseFloat(el.getAttribute("data-max"));
    if (!(max > 0) || !isFinite(max)) max = 100;
    var v = el.hasAttribute("data-value") ? parseFloat(el.getAttribute("data-value")) : null;
    return { value: valid(v, max) ? v : null, max: max };
  }

  C.progress = {
    /** Sets the value (and optionally the max) of a [data-slot=progress] element. */
    set: function (el, value, max) {
      if (!el) return;
      var cur = read(el);
      var m = typeof max === "number" && max > 0 && isFinite(max) ? max : cur.max;
      var v = valid(value, m) ? value : null;
      apply(el, v, m);
      C.emit(el, "castanet:value-change", { value: v, max: m });
    },
  };

  C.register("progress", function (root) {
    C.claim(root, '[data-slot="progress"]', "progress").forEach(function (el) {
      var cur = read(el);
      apply(el, cur.value, cur.max);
    });
  });
})(window.Castanet);
