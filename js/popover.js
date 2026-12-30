/*
 * Popover (port path B). Behaviour modelled on Radix UI's Popover (MIT), non-modal.
 *
 * Markup (src/popover.rt): a [data-slot=popover] root holding a trigger
 * ([data-castanet-trigger=popover] or [data-slot=popover-trigger]), an optional
 * [data-slot=popover-anchor] and a [data-slot=popover-content][popover=manual][role=dialog] whose
 * data-side / data-align / data-side-offset / data-align-offset give the preferred placement.
 *
 * - Trigger: a click toggles. On open, focus moves to the first tabbable element in the content
 *   (else the content itself).
 * - Esc closes and refocuses the trigger. A pointer press outside the content and trigger, or
 *   focus moving outside both, closes without moving focus.
 * - Positioning: Castanet.position against the anchor (else the trigger), kept in place on
 *   scroll and resize; data-state open/closed drives shadcn's animate-in/out classes.
 * Events on the content: castanet:open, castanet:close.
 * API: Castanet.popover.open(el), .close(el, focusTrigger), .isOpen(el); `el` is the content or
 * an element inside it. open/close return false if `el` is not in a Castanet popover.
 */
(function (C) {
  "use strict";
  var PREFIX = "radix-popover-content";
  var states = new WeakMap(); // content -> state
  var openList = [];

  function isOpen(content) {
    return content.getAttribute("data-state") === "open";
  }

  function own(root, selector) {
    return Array.prototype.filter.call(root.querySelectorAll(selector), function (el) {
      return el.closest('[data-slot="popover"]') === root;
    });
  }

  function place(content) {
    var st = states.get(content);
    C.position(content, st.anchor, {
      side: content.getAttribute("data-castanet-side") || "bottom",
      align: content.getAttribute("data-castanet-align") || "center",
      sideOffset: parseFloat(content.getAttribute("data-side-offset")) || 0,
      alignOffset: parseFloat(content.getAttribute("data-align-offset")) || 0,
      prefix: PREFIX,
    });
  }

  function open(content) {
    var st = states.get(content);
    if (!st || isOpen(content)) return;
    openList.push(content);
    C.floating.show(content);
    st.trigger.setAttribute("aria-expanded", "true");
    C.setState(content, "open", [st.trigger]);
    place(content);
    C.focus(C.focusable(content)[0] || content);
    C.emit(content, "castanet:open", { trigger: st.trigger });
  }

  function close(content, focusTrigger) {
    var st = states.get(content);
    if (!st || !isOpen(content)) return;
    openList = openList.filter(function (c) { return c !== content; });
    st.trigger.setAttribute("aria-expanded", "false");
    C.floating.hide(content, [st.trigger]);
    if (focusTrigger) C.focus(st.trigger);
    C.emit(content, "castanet:close", { trigger: st.trigger });
  }

  function inside(st, node) {
    return !!node && (st.content.contains(node) || st.trigger.contains(node));
  }

  function setup(root) {
    var content = own(root, '[data-slot="popover-content"]')[0];
    if (!content) return;
    var trigger = own(root, '[data-castanet-trigger="popover"], [data-slot="popover-trigger"]').filter(function (t) {
      return !content.contains(t);
    })[0];
    if (!trigger) return;
    var anchor = own(root, '[data-slot="popover-anchor"]')[0] || trigger;
    // The preferred placement; data-side / data-align then report the placement in use.
    content.setAttribute("data-castanet-side", content.getAttribute("data-side") || "bottom");
    content.setAttribute("data-castanet-align", content.getAttribute("data-align") || "center");
    C.ensureId(content, "castanet-popover");
    trigger.setAttribute("aria-controls", content.id);
    if (!content.hasAttribute("aria-labelledby")) {
      var title = content.querySelector('[data-slot="popover-title"]');
      content.setAttribute("aria-labelledby", title ? C.ensureId(title, "castanet-popover-title") : C.ensureId(trigger, "castanet-popover-trigger"));
    }
    if (!content.hasAttribute("aria-describedby")) {
      var desc = content.querySelector('[data-slot="popover-description"]');
      if (desc) content.setAttribute("aria-describedby", C.ensureId(desc, "castanet-popover-description"));
    }
    var st = { content: content, trigger: trigger, anchor: anchor };
    states.set(content, st);

    trigger.addEventListener("click", function (e) {
      if (C.isDisabled(trigger)) return;
      e.preventDefault();
      if (isOpen(content)) close(content, false);
      else open(content);
    });

    function onKey(e) {
      if (e.key !== "Escape" || !isOpen(content)) return;
      // A nested popover (or menu) inside handles its own Esc first.
      var nested = openList.filter(function (c) { return c !== content && content.contains(c); });
      if (nested.length) return;
      e.preventDefault();
      e.stopPropagation();
      close(content, true);
    }
    content.addEventListener("keydown", onKey);
    trigger.addEventListener("keydown", onKey);

    function onFocusOut(e) {
      var to = e.relatedTarget;
      if (!to || !isOpen(content) || inside(st, to)) return;
      close(content, false);
    }
    content.addEventListener("focusout", onFocusOut);
    trigger.addEventListener("focusout", onFocusOut);
  }

  function contentOf(el) {
    var c = el && el.nodeType === 1 ? el.closest('[data-slot="popover-content"]') : null;
    return c && states.has(c) ? c : null;
  }

  C.popover = {
    open: function (el) {
      var c = contentOf(el);
      if (c) open(c);
      return !!c;
    },
    close: function (el, focusTrigger) {
      var c = contentOf(el);
      if (c) close(c, !!focusTrigger);
      return !!c;
    },
    isOpen: function (el) {
      var c = contentOf(el);
      return !!c && isOpen(c);
    },
  };

  C.register("popover", function (root) {
    C.claim(root, '[data-slot="popover"]', "popover").forEach(setup);
  });

  // Dismiss on a pointerdown outside the content and its trigger.
  document.addEventListener(
    "pointerdown",
    function (e) {
      openList.slice().forEach(function (content) {
        var st = states.get(content);
        if (!inside(st, e.target)) close(content, false);
      });
    },
    true
  );

  // Follow the anchor while open.
  C.floating.follow(
    function () { return openList.length > 0; },
    function () {
      openList.forEach(function (content) {
        if (isOpen(content)) place(content);
      });
    },
    '[data-slot="popover-content"]'
  );
})(window.Castanet);
