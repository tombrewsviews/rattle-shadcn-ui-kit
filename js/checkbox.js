/*
 * Checkbox (port path A: a native <input type="checkbox">). Behaviour modelled on Radix UI's
 * Checkbox (MIT). The browser toggles, submits and validates it; this script only mirrors the
 * state into Radix's data-state="checked|unchecked|indeterminate", which selectors outside the
 * checkbox use (e.g. Field's has-data-[state=checked]).
 *
 * - Init: data-state="indeterminate" from the server sets the `indeterminate` property; then
 *   data-state is synced (also after the browser restores form state on back navigation).
 * - change: syncs data-state and emits `castanet:checked-change` ({ checked }).
 * - form reset: re-syncs the checkboxes.
 * Syncing is Castanet.syncChecked (js/00-core.js). Code that sets `.checked` / `.indeterminate`
 * itself should dispatch a "change" event (or call Castanet.init) so data-state follows.
 */
(function (C) {
  "use strict";
  var SEL = '[data-slot="checkbox"]';

  var syncAll = C.syncChecked(SEL, function (el) {
    C.emit(el, "castanet:checked-change", { checked: el.checked });
  });

  C.register("checkbox", function (root) {
    C.claim(root, SEL, "checkbox").forEach(function (el) {
      if (el.getAttribute("data-state") === "indeterminate" && !el.checked) el.indeterminate = true;
    });
    syncAll(root);
  });
})(window.Castanet);
