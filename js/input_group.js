/*
 * Input Group (port path A). Upstream's InputGroupAddon onClick: a click on an addon, outside
 * its buttons, focuses the group's input. One delegated listener, nothing to initialise.
 */
(function () {
  "use strict";
  document.addEventListener("click", function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var addon = t.closest('[data-slot="input-group-addon"]');
    if (!addon || t.closest("button")) return;
    var input = addon.parentElement && addon.parentElement.querySelector("input");
    if (input) input.focus();
  });
})();
