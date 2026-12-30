/*
 * Switch (port path A: a native <input type="checkbox" role="switch">). Behaviour modelled on
 * Radix UI's Switch (MIT). The browser toggles (click, Space), submits and validates it; this
 * script adds what Radix's <button> has and a checkbox lacks, and mirrors the state:
 *
 * - Enter toggles, as on Radix's button (Space is native).
 * - change: syncs data-state="checked|unchecked" and emits `castanet:checked-change`
 *   ({ checked }).
 * - Init and form reset re-sync data-state (Castanet.syncChecked). Code that sets `.checked`
 *   itself should dispatch a "change" event (or call Castanet.init).
 */
(function (C) {
  "use strict";
  var SEL = '[data-slot="switch"]';

  C.register(
    "switch",
    C.syncChecked(SEL, function (el) {
      C.emit(el, "castanet:checked-change", { checked: el.checked });
    })
  );

  document.addEventListener("keydown", function (e) {
    var el = e.target;
    if (e.key !== "Enter" || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (!el || !el.matches || !el.matches(SEL) || el.disabled) return;
    e.preventDefault(); // no implicit form submission: Enter toggles, as on Radix's button
    el.click();
  });
})(window.Castanet);
