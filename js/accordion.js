/*
 * Accordion (port path B). Behaviour modelled on Radix UI's Accordion (MIT).
 * Markup (src/accordion.rt): [data-slot=accordion][data-type=single|multiple][data-collapsible?]
 * > [data-slot=accordion-item] > h3[data-slot=accordion-header] > button[data-slot=accordion-trigger]
 * + div[role=region][data-slot=accordion-content] (hidden="until-found" while closed, so
 * find-in-page reveals it: beforematch opens the item).
 * - Click / Enter / Space on a trigger: multiple flips the item; single opens it and closes the
 *   others, and closes the open one only with data-collapsible (else its trigger is
 *   aria-disabled, as Radix).
 * - ↓ ↑ (←→ when data-orientation=horizontal) move between triggers with wrapping, Home / End.
 * - --radix-accordion-content-height drives shadcn's animate-accordion-down/up.
 * Event (bubbling, on the root): castanet:value-change, detail.value (string | array).
 */
(function (C) {
  "use strict";
  var TRIGGER = '[data-slot="accordion-trigger"]';

  function rootOf(el) {
    return el.closest('[data-slot="accordion"]');
  }
  function own(root, selector) {
    return Array.prototype.filter.call(root.querySelectorAll(selector), function (el) {
      return rootOf(el) === root;
    });
  }
  function partsOf(item) {
    var trigger = null;
    var content = null;
    var header = null;
    for (var i = 0; i < item.children.length; i++) {
      var c = item.children[i];
      var slot = c.getAttribute("data-slot");
      if (slot === "accordion-header") {
        header = c;
        trigger = c.querySelector(TRIGGER);
      } else if (slot === "accordion-trigger") {
        trigger = c;
      } else if (slot === "accordion-content") {
        content = c;
      }
    }
    return { item: item, header: header, trigger: trigger, content: content };
  }
  function isOpen(item) {
    return item.getAttribute("data-state") === "open";
  }
  function value(root) {
    var open = own(root, '[data-slot="accordion-item"]').filter(isOpen).map(function (it) {
      return it.getAttribute("data-value") || "";
    });
    return root.getAttribute("data-type") === "multiple" ? open : open[0] || "";
  }
  // Radix: in a single, non-collapsible accordion the open item's trigger can't close it.
  function lock(root) {
    var single = root.getAttribute("data-type") !== "multiple";
    var collapsible = root.hasAttribute("data-collapsible");
    own(root, '[data-slot="accordion-item"]').forEach(function (it) {
      var t = partsOf(it).trigger;
      if (!t) return;
      if (single && !collapsible && isOpen(it)) t.setAttribute("aria-disabled", "true");
      else t.removeAttribute("aria-disabled");
    });
  }

  function set(item, open) {
    var p = partsOf(item);
    if (!p.content || !p.trigger || isOpen(item) === open) return;
    var c = p.content;
    // Measure before dropping the mount guard below: once animation-name is back, an open item
    // starts accordion-down from height 0 and the closing height would read as 0.
    var height = c.getBoundingClientRect().height;
    c.style.removeProperty("animation-name");
    var also = [item, p.header, p.trigger];
    p.trigger.setAttribute("aria-expanded", open ? "true" : "false");
    if (open) {
      c.removeAttribute("hidden");
      c.style.setProperty("--radix-accordion-content-height", c.scrollHeight + "px");
      c.style.setProperty("--radix-accordion-content-width", c.getBoundingClientRect().width + "px");
      C.setState(c, "open", also);
    } else {
      c.style.setProperty("--radix-accordion-content-height", height + "px");
      C.setState(c, "closed", also).then(function (still) {
        if (still) c.setAttribute("hidden", "until-found");
      });
    }
  }

  function activate(item, wantOpen) {
    var root = rootOf(item);
    if (!root || item.hasAttribute("data-disabled") || root.hasAttribute("data-disabled")) return;
    var single = root.getAttribute("data-type") !== "multiple";
    var open = typeof wantOpen === "boolean" ? wantOpen : !isOpen(item);
    if (open === isOpen(item)) return;
    if (!open && single && !root.hasAttribute("data-collapsible")) return;
    if (open && single) {
      own(root, '[data-slot="accordion-item"]').forEach(function (other) {
        if (other !== item && isOpen(other)) set(other, false);
      });
    }
    set(item, open);
    lock(root);
    C.emit(root, "castanet:value-change", { value: value(root) });
  }

  /** Castanet.accordion.open(item) / .close(item) / .toggle(item). */
  C.accordion = {
    open: function (item) { activate(item, true); },
    close: function (item) { activate(item, false); },
    toggle: function (item) { activate(item); },
  };

  C.register("accordion", function (root) {
    C.claim(root, '[data-slot="accordion"]', "accordion").forEach(function (acc) {
      var o = acc.getAttribute("data-orientation") || "vertical";
      own(acc, '[data-slot="accordion-item"]').forEach(function (item) {
        var p = partsOf(item);
        if (!p.trigger || !p.content) return;
        [item, p.header, p.trigger, p.content].forEach(function (el) {
          if (el) el.setAttribute("data-orientation", o);
        });
        C.ensureId(p.trigger, "accordion-trigger");
        C.ensureId(p.content, "accordion-content");
        p.trigger.setAttribute("aria-controls", p.content.id);
        p.content.setAttribute("aria-labelledby", p.trigger.id);
        // Radix skips the open animation on mount: server-rendered open items appear at once.
        if (isOpen(item)) p.content.style.setProperty("animation-name", "none");
        p.content.addEventListener("beforematch", function () {
          activate(item, true);
        });
      });
      lock(acc);
    });
  });

  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest(TRIGGER);
    if (!t || t.disabled) return;
    var item = t.closest('[data-slot="accordion-item"]');
    if (item) activate(item);
  });

  document.addEventListener("keydown", function (e) {
    var t = e.target.closest && e.target.closest(TRIGGER);
    var root = t && rootOf(t);
    if (!root || e.altKey || e.ctrlKey || e.metaKey) return;
    var triggers = own(root, TRIGGER).filter(function (x) { return !x.disabled; });
    var o = root.getAttribute("data-orientation") === "horizontal" ? "horizontal" : "vertical";
    C.roving(e, triggers, t, { orientation: o, loop: true });
  });
})(window.Castanet);
