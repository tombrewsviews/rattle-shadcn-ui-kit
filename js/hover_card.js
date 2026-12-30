/*
 * Hover Card (port path B). Behaviour modelled on Radix UI's HoverCard (MIT).
 *
 * Markup (src/hover_card.rt): a [data-slot=hover-card] root (data-open-delay, data-close-delay in
 * ms) holding a trigger ([data-castanet-trigger=hover-card] or [data-slot=hover-card-trigger])
 * and a [data-slot=hover-card-content][popover=manual] with the preferred data-side / data-align /
 * data-side-offset / data-align-offset. A trigger elsewhere (e.g. a link inside a <p>, where the
 * root <div> can't go) names its content with data-castanet-hover-card="<content id>"; several
 * triggers may share one card, which then opens next to the one in use.
 *
 * - Pointer enter (mouse or pen, not touch) or focus on a trigger opens after the open delay;
 *   pointer leave (trigger or card) or blur closes after the close delay. Entering the card
 *   keeps it open.
 * - Esc and a pointer press outside close at once.
 * - As in Radix, tabbable elements inside the card get tabindex=-1 (the card is for sighted
 *   pointer users).
 * - Positioning: Castanet.position, kept in place on scroll and resize; data-state open/closed
 *   drives shadcn's animate-in/out classes.
 * Listeners are delegated on the document, so triggers inserted later work without re-init.
 * Events on the content: castanet:open, castanet:close.
 */
(function (C) {
  "use strict";
  var PREFIX = "radix-hover-card-content";
  var TRIGGER = '[data-castanet-trigger="hover-card"], [data-slot="hover-card-trigger"]';
  var CONTENT = '[data-slot="hover-card-content"]';
  var states = new WeakMap(); // content -> state
  var openList = [];
  var touched = null; // the trigger a touch pointer pressed last

  function isOpen(content) {
    return content.getAttribute("data-state") === "open";
  }

  function rootOf(el) {
    return el.closest('[data-slot="hover-card"]');
  }

  function delay(root, name, fallback) {
    var n = root ? parseFloat(root.getAttribute(name)) : NaN;
    return isFinite(n) && n >= 0 ? n : fallback;
  }

  function contentFor(trigger) {
    var id = trigger.getAttribute("data-castanet-hover-card");
    if (id) return document.getElementById(id);
    var root = rootOf(trigger);
    if (!root) return null;
    return (
      Array.prototype.filter.call(root.querySelectorAll(CONTENT), function (c) {
        return rootOf(c) === root;
      })[0] || null
    );
  }

  function stateOf(content) {
    var st = states.get(content);
    if (st) return st;
    var root = rootOf(content);
    content.setAttribute("data-castanet-side", content.getAttribute("data-side") || "bottom");
    content.setAttribute("data-castanet-align", content.getAttribute("data-align") || "center");
    Array.prototype.forEach.call(content.querySelectorAll("a[href], button, input, select, textarea, [tabindex]"), function (el) {
      el.setAttribute("tabindex", "-1");
    });
    st = {
      content: content,
      trigger: null,
      timer: 0,
      openDelay: delay(root, "data-open-delay", 700),
      closeDelay: delay(root, "data-close-delay", 300),
    };
    states.set(content, st);
    return st;
  }

  function place(st) {
    var content = st.content;
    C.position(content, st.trigger, {
      side: content.getAttribute("data-castanet-side") || "bottom",
      align: content.getAttribute("data-castanet-align") || "center",
      sideOffset: parseFloat(content.getAttribute("data-side-offset")) || 0,
      alignOffset: parseFloat(content.getAttribute("data-align-offset")) || 0,
      prefix: PREFIX,
    });
  }

  function show(st) {
    var content = st.content;
    clearTimeout(st.timer);
    if (isOpen(content) || !st.trigger) return;
    openList.push(content);
    C.floating.show(content);
    C.setState(content, "open", [st.trigger]);
    place(st);
    C.emit(content, "castanet:open", { trigger: st.trigger });
  }

  function hide(st) {
    var content = st.content;
    clearTimeout(st.timer);
    if (!isOpen(content)) return;
    openList = openList.filter(function (c) { return c !== content; });
    C.floating.hide(content, [st.trigger]);
    C.emit(content, "castanet:close", { trigger: st.trigger });
  }

  function enterTrigger(trigger) {
    var content = contentFor(trigger);
    if (!content) return;
    var st = stateOf(content);
    clearTimeout(st.timer);
    if (st.trigger !== trigger) {
      if (st.trigger && isOpen(content)) st.trigger.setAttribute("data-state", "closed");
      st.trigger = trigger;
      if (isOpen(content)) {
        trigger.setAttribute("data-state", "open");
        place(st);
      }
    }
    if (isOpen(content)) return;
    st.timer = setTimeout(function () { show(st); }, st.openDelay);
  }

  function leave(content) {
    var st = states.get(content);
    if (!st) return;
    clearTimeout(st.timer);
    if (!isOpen(content)) return;
    st.timer = setTimeout(function () { hide(st); }, st.closeDelay);
  }

  function triggerOf(node) {
    return node && node.nodeType === 1 ? node.closest(TRIGGER) : null;
  }
  function contentOf(node) {
    return node && node.nodeType === 1 ? node.closest(CONTENT) : null;
  }

  // Delegated pointer enter/leave (pointerover/out filtered on relatedTarget).
  document.addEventListener("pointerover", function (e) {
    if (e.pointerType === "touch") return;
    var t = triggerOf(e.target);
    if (t && !t.contains(e.relatedTarget) && !C.isDisabled(t)) enterTrigger(t);
    var c = contentOf(e.target);
    if (c && !c.contains(e.relatedTarget) && states.get(c)) clearTimeout(states.get(c).timer);
  });
  document.addEventListener("pointerout", function (e) {
    if (e.pointerType === "touch") return;
    var t = triggerOf(e.target);
    if (t && !t.contains(e.relatedTarget)) {
      var tc = contentFor(t);
      if (tc && states.get(tc) && states.get(tc).trigger === t) leave(tc);
    }
    var c = contentOf(e.target);
    if (c && !c.contains(e.relatedTarget)) leave(c);
  });

  // Focus opens and blur closes, as Radix; a tap's focus does not (Radix ignores touch).
  document.addEventListener("focusin", function (e) {
    var t = triggerOf(e.target);
    if (!t || t !== e.target) return;
    if (touched === t) {
      touched = null;
      return;
    }
    enterTrigger(t);
  });
  document.addEventListener("focusout", function (e) {
    var t = triggerOf(e.target);
    if (!t || t !== e.target) return;
    var c = contentFor(t);
    if (c && states.get(c) && states.get(c).trigger === t) leave(c);
  });

  document.addEventListener(
    "pointerdown",
    function (e) {
      var t = triggerOf(e.target);
      touched = t && e.pointerType === "touch" ? t : null;
      openList.slice().forEach(function (content) {
        var st = states.get(content);
        if (!content.contains(e.target) && !(st.trigger && st.trigger.contains(e.target))) hide(st);
      });
    },
    true
  );

  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape" || !openList.length) return;
    e.preventDefault();
    openList.slice().forEach(function (c) { hide(states.get(c)); });
  });

  C.floating.follow(
    function () { return openList.length > 0; },
    function () {
      openList.forEach(function (content) {
        if (isOpen(content)) place(states.get(content));
      });
    },
    CONTENT
  );

  // Prepare every card up front (tabindex, preferred placement); idempotent.
  C.register("hover-card", function (root) {
    C.claim(root, CONTENT, "hover-card").forEach(stateOf);
  });
})(window.Castanet);
