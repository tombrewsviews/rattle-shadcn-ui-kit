/*
 * Radio Group (port path A: native <input type="radio">). Behaviour modelled on Radix UI's
 * RadioGroup (MIT). The browser supplies the keyboard model (one tab stop on the checked item,
 * arrow keys move and check, wrapping) and form submission; this script mirrors the state into
 * Radix's data-state="checked|unchecked" on every item (Castanet.syncChecked).
 *
 * - change: re-syncs the items (checking one unchecks its siblings without a change event on
 *   them) and emits `castanet:value-change` ({ value, name }) on the radio group.
 * - Init and form reset re-sync. Code that sets `.checked` itself should dispatch a "change"
 *   event (or call Castanet.init).
 */
(function (C) {
  "use strict";
  C.register(
    "radio-group",
    C.syncChecked('[data-slot="radio-group-item"]', function (el) {
      var group = el.closest('[data-slot="radio-group"]') || el;
      C.emit(group, "castanet:value-change", { value: el.value, name: el.name });
    })
  );
})(window.Castanet);
