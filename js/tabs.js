/*
 * Tabs (port path C). Behaviour modelled on Radix UI's Tabs (MIT), WAI-ARIA APG tabs pattern.
 *
 * Markup (src/tabs.rt): [data-slot=tabs] root (data-orientation, optional data-default-value,
 * data-activation="manual") holding a [role=tablist] of [role=tab][data-value] triggers and
 * [role=tabpanel][data-value] contents. Triggers and panels pair up by data-value.
 *
 * - Init: wires aria-controls / aria-labelledby ids, copies the orientation to the tablist and
 *   activates the server-rendered active tab, else data-default-value, else the first enabled tab.
 * - Pointer: a click on a tab activates it.
 * - Keyboard: ← → (↑ ↓ when vertical; reversed in RTL) move focus with wrap-around, Home / End go
 *   to the first / last tab, disabled tabs are skipped. Focus activates the tab (automatic mode);
 *   in manual mode Enter / Space activate. Tab moves from the active tab into its panel.
 * - Emits castanet:value-change { value } on the root.
 */
(function (C) {
  "use strict";

  function rootOf(el) {
    return el.closest('[data-slot="tabs"]');
  }
  function own(root, sel) {
    return Array.prototype.filter.call(root.querySelectorAll(sel), function (el) {
      return rootOf(el) === root;
    });
  }
  function triggers(root) {
    return own(root, '[role="tab"]');
  }
  function panels(root) {
    return own(root, '[data-slot="tabs-content"]');
  }

  function activate(root, value, emit) {
    var changed = false;
    triggers(root).forEach(function (t) {
      var on = t.getAttribute("data-value") === value;
      if (on && t.getAttribute("data-state") !== "active") changed = true;
      t.setAttribute("data-state", on ? "active" : "inactive");
      t.setAttribute("aria-selected", on ? "true" : "false");
      t.tabIndex = on ? 0 : -1;
    });
    panels(root).forEach(function (p) {
      var on = p.getAttribute("data-value") === value;
      p.setAttribute("data-state", on ? "active" : "inactive");
      p.hidden = !on;
    });
    if (changed && emit) C.emit(root, "castanet:value-change", { value: value });
  }

  function setup(root) {
    var orientation = root.getAttribute("data-orientation") || "horizontal";
    own(root, '[role="tablist"]').forEach(function (list) {
      list.setAttribute("aria-orientation", orientation);
    });
    var ps = panels(root);
    var ts = triggers(root);
    ts.forEach(function (t) {
      C.ensureId(t, "castanet-tab");
      var value = t.getAttribute("data-value");
      var panel = ps.filter(function (p) { return p.getAttribute("data-value") === value; })[0];
      if (panel) {
        C.ensureId(panel, "castanet-tabpanel");
        t.setAttribute("aria-controls", panel.id);
        panel.setAttribute("aria-labelledby", t.id);
      }
    });
    var enabled = ts.filter(function (t) { return !C.isDisabled(t); });
    var active = ts.filter(function (t) { return t.getAttribute("data-state") === "active"; })[0];
    var def = root.getAttribute("data-default-value");
    var value = active
      ? active.getAttribute("data-value")
      : def !== null
        ? def
        : enabled.length
          ? enabled[0].getAttribute("data-value")
          : null;
    if (value !== null) activate(root, value, false);
  }

  C.register("tabs", function (root) {
    C.claim(root, '[data-slot="tabs"]', "tabs").forEach(setup);
  });

  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest('[role="tab"]');
    if (!t || C.isDisabled(t)) return;
    var root = rootOf(t);
    if (!root) return;
    activate(root, t.getAttribute("data-value"), true);
  });

  document.addEventListener("keydown", function (e) {
    var t = e.target.closest && e.target.closest('[role="tab"]');
    if (!t) return;
    var root = rootOf(t);
    if (!root) return;
    var manual = root.getAttribute("data-activation") === "manual";
    if (e.key === "Enter" || e.key === " ") {
      if (manual && !C.isDisabled(t)) {
        e.preventDefault();
        activate(root, t.getAttribute("data-value"), true);
      }
      return;
    }
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    var vertical = root.getAttribute("data-orientation") === "vertical";
    var items = triggers(root).filter(function (x) { return !C.isDisabled(x); });
    var key = e.key;
    var rtl = !vertical && getComputedStyle(root).direction === "rtl";
    if (rtl && (key === "ArrowLeft" || key === "ArrowRight")) {
      key = key === "ArrowLeft" ? "ArrowRight" : "ArrowLeft";
    }
    // Only the arrows of the tablist's orientation move focus (APG); PageUp/Down are left alone.
    if (key === "PageUp" || key === "PageDown") return;
    var next = C.roving({ key: key, preventDefault: function () { e.preventDefault(); } }, items, t, {
      orientation: vertical ? "vertical" : "horizontal",
      loop: true,
    });
    if (next && !manual) activate(root, next.getAttribute("data-value"), true);
  });
})(window.Castanet);
