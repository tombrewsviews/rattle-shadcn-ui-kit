/*
 * Alert Dialog (port path B). Behaviour modelled on Radix UI's AlertDialog (MIT).
 *
 * The <dialog role="alertdialog" data-castanet-modal> is opened, closed and focus-trapped by the
 * shared modal controller (Castanet.modal in 00-core.js; the backdrop never dismisses it because
 * of data-castanet-outside-close="false"). This file only adds Radix's initial focus: on open,
 * focus moves to the Cancel button ([data-slot=alert-dialog-cancel]) unless an element inside has
 * [autofocus].
 */
(function (C) {
  "use strict";
  document.addEventListener("castanet:open", function (e) {
    var d = e.target;
    if (!d || d.tagName !== "DIALOG" || d.getAttribute("role") !== "alertdialog") return;
    if (d.querySelector("[autofocus]")) return;
    var cancel = d.querySelector('[data-slot="alert-dialog-cancel"]');
    if (cancel && cancel.closest("dialog") === d && !C.isDisabled(cancel)) C.focus(cancel);
  });
})(window.Castanet);
