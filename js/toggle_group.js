/*
 * Toggle Group (port path C). Behaviour modelled on Radix UI's ToggleGroup and RovingFocusGroup
 * (MIT).
 * Markup (src/toggle_group.rt): [data-slot=toggle-group][data-type=single|multiple] holding
 * [data-slot=toggle-group-item] buttons (single: role=radio + aria-checked; multiple:
 * aria-pressed), data-state="on|off", data-value, an optional hidden form input each.
 * - Click / Enter / Space: single turns the item on and the others off (clicking the "on" item
 *   turns it off); multiple flips the item.
 * - Roving focus: one item is in the tab order (the first "on" item, else the first); ← → ↑ ↓
 *   (data-orientation limits them to one axis) move focus with wrapping, Home / End jump.
 * - The gap: data-spacing is re-applied as --gap through the CSSOM (CSP-safe).
 * Event (bubbling, on the group): castanet:value-change, detail.value (string | array).
 */
(function (C) {
  "use strict";
  var ITEM = '[data-slot="toggle-group-item"]';

  function groupOf(el) {
    return el.closest('[data-slot="toggle-group"]');
  }
  function itemsOf(group) {
    return Array.prototype.filter.call(group.querySelectorAll(ITEM), function (it) {
      return groupOf(it) === group;
    });
  }
  function enabled(group) {
    return itemsOf(group).filter(function (it) { return !C.isDisabled(it); });
  }
  function isOn(it) {
    return it.getAttribute("data-state") === "on";
  }
  function setOn(it, on, single) {
    if (single) {
      it.setAttribute("aria-checked", on ? "true" : "false");
    } else {
      it.setAttribute("aria-pressed", on ? "true" : "false");
    }
    it.setAttribute("data-state", on ? "on" : "off");
    var input = it.querySelector("[data-castanet-toggle-input]");
    if (input) input.disabled = !on;
  }
  function value(group) {
    var on = itemsOf(group).filter(isOn).map(function (it) { return it.getAttribute("data-value") || ""; });
    return group.getAttribute("data-type") === "multiple" ? on : on[0] || "";
  }
  function setTabStop(group, stop) {
    itemsOf(group).forEach(function (it) {
      it.tabIndex = it === stop ? 0 : -1;
    });
  }

  C.register("toggle-group", function (root) {
    C.claim(root, '[data-slot="toggle-group"]', "toggle-group").forEach(function (group) {
      // The gap (ToggleGroup.spacing) through the CSSOM, so a CSP blocking inline styles keeps it.
      var spacing = group.getAttribute("data-spacing");
      if (spacing && /^\d+$/.test(spacing)) group.style.setProperty("--gap", spacing);
      var items = enabled(group);
      setTabStop(group, items.filter(isOn)[0] || items[0] || null);
    });
  });

  document.addEventListener("click", function (e) {
    var it = e.target.closest && e.target.closest(ITEM);
    var group = it && groupOf(it);
    if (!group || C.isDisabled(it)) return;
    var single = group.getAttribute("data-type") !== "multiple";
    var on = !isOn(it);
    if (single && on) {
      itemsOf(group).forEach(function (other) {
        if (other !== it && isOn(other)) setOn(other, false, true);
      });
    }
    setOn(it, on, single);
    setTabStop(group, it);
    C.emit(group, "castanet:value-change", { value: value(group) });
  });

  document.addEventListener("keydown", function (e) {
    var it = e.target.closest && e.target.closest(ITEM);
    var group = it && groupOf(it);
    if (!group || e.altKey || e.ctrlKey || e.metaKey) return;
    var o = group.getAttribute("data-orientation") || "both";
    var target = C.roving(e, enabled(group), it, { orientation: o, loop: true });
    if (target) setTabStop(group, target);
  });

  document.addEventListener("focusin", function (e) {
    var it = e.target.closest && e.target.closest(ITEM);
    var group = it && groupOf(it);
    if (group && !C.isDisabled(it)) setTabStop(group, it);
  });
})(window.Castanet);
