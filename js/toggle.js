/*
 * Toggle (port path C, tiny). Behaviour modelled on Radix UI's Toggle (MIT).
 * Markup (src/toggle.rt): <button data-slot="toggle" aria-pressed data-state="on|off">, optionally
 * holding an <input type="hidden" data-castanet-toggle-input> that is enabled only while pressed.
 * Pointer / Enter / Space (native button activation) flip the state.
 * Event (bubbling, on the button): castanet:pressed-change, detail.pressed.
 */
(function (C) {
  "use strict";

  /** Sets a toggle's pressed state (aria-pressed, data-state, its form input). */
  C.setPressed = function (el, on) {
    el.setAttribute("aria-pressed", on ? "true" : "false");
    el.setAttribute("data-state", on ? "on" : "off");
    var input = el.querySelector("[data-castanet-toggle-input]");
    if (input) input.disabled = !on;
  };

  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest('[data-slot="toggle"]');
    if (!t || C.isDisabled(t)) return;
    var on = t.getAttribute("aria-pressed") !== "true";
    C.setPressed(t, on);
    C.emit(t, "castanet:pressed-change", { pressed: on });
  });
})(window.Castanet);
