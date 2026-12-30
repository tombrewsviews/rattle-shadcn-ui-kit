/*
 * Tooltip (port path B). Behaviour modelled on Radix UI's Tooltip (MIT).
 *
 * Markup (src/tooltip.rt): an optional [data-slot=tooltip-provider] (data-delay-duration,
 * data-skip-delay-duration in ms) around [data-slot=tooltip] roots (optional data-delay-duration,
 * data-disable-hoverable-content), each holding a trigger ([data-castanet-trigger=tooltip] or
 * [data-slot=tooltip-trigger]) and a [data-slot=tooltip-content][popover=manual][role=tooltip]
 * with the preferred data-side / data-align / data-side-offset / data-align-offset and an arrow
 * (.cn-tooltip-arrow-wrapper).
 *
 * - The trigger gets aria-describedby → the content.
 * - Pointer (not touch) over the trigger opens after the delay (data-state="delayed-open"); while
 *   the provider's skip delay runs after another tooltip closed, it opens at once
 *   ("instant-open"). Keyboard focus opens at once; focus from a pointer press does not.
 * - The pointer may travel from the trigger onto the content (Radix's grace area) unless
 *   data-disable-hoverable-content. Leaving, blur, a click or press on the trigger, Esc and
 *   scrolling an ancestor of the trigger close it. One tooltip is open at a time.
 * - Content with the `hidden` attribute never opens.
 * Events on the content: castanet:open, castanet:close.
 */
(function (C) {
  "use strict";
  var PREFIX = "radix-tooltip-content";
  var ARROW = 10; // the arrow's size (size-2.5); Radix adds its height to sideOffset
  var states = new WeakMap(); // content -> state
  var providers = new WeakMap(); // provider element (or document) -> shared delay state
  var current = null; // the open content
  var grace = null; // { polygon, st } while the pointer travels between trigger and content

  function isOpen(content) {
    var s = content.getAttribute("data-state");
    return s === "delayed-open" || s === "instant-open";
  }

  function num(el, name, fallback) {
    var n = el ? parseFloat(el.getAttribute(name)) : NaN;
    return isFinite(n) && n >= 0 ? n : fallback;
  }

  function providerOf(root) {
    var el = root.closest('[data-slot="tooltip-provider"]');
    var key = el || document;
    var p = providers.get(key);
    if (!p) {
      p = {
        delay: num(el, "data-delay-duration", 0),
        skip: num(el, "data-skip-delay-duration", 300),
        openDelayed: true,
        timer: 0,
      };
      providers.set(key, p);
    }
    return p;
  }

  function own(root, selector) {
    return Array.prototype.filter.call(root.querySelectorAll(selector), function (el) {
      return el.closest('[data-slot="tooltip"]') === root;
    });
  }

  function place(st) {
    var c = st.content;
    var p = C.position(c, st.trigger, {
      side: st.side,
      align: st.align,
      sideOffset: st.sideOffset + ARROW,
      alignOffset: st.alignOffset,
      prefix: PREFIX,
    });
    // The arrow points at the trigger's centre, kept inside the content.
    var arrow = c.querySelector(".cn-tooltip-arrow-wrapper");
    if (!arrow) return;
    // Layout box, not getBoundingClientRect: the zoom-in animation scales the content.
    var a = st.trigger.getBoundingClientRect();
    var left = parseFloat(c.style.left) || 0;
    var top = parseFloat(c.style.top) || 0;
    if (p.side === "top" || p.side === "bottom") {
      var x = a.left + a.width / 2 - left - ARROW / 2;
      arrow.style.left = Math.round(Math.min(Math.max(x, 0), Math.max(0, c.offsetWidth - ARROW))) + "px";
      arrow.style.top = "";
    } else {
      var y = a.top + a.height / 2 - top - ARROW / 2;
      arrow.style.top = Math.round(Math.min(Math.max(y, 0), Math.max(0, c.offsetHeight - ARROW))) + "px";
      arrow.style.left = "";
    }
  }

  function show(st, state) {
    var c = st.content;
    clearTimeout(st.timer);
    // `hidden` from the page means "never open" (without the popover API, C.floating.hide sets
    // it itself, so it can't be told apart there).
    if (c.hidden && typeof c.showPopover === "function") return;
    if (current && current !== c) hide(states.get(current));
    clearTimeout(st.provider.timer);
    if (isOpen(c)) {
      return;
    }
    current = c;
    C.floating.show(c);
    C.setState(c, state, stateTargets(st));
    place(st);
    C.emit(c, "castanet:open", { trigger: st.trigger });
  }

  // The trigger mirrors the tooltip's data-state, except when it has a state of its own: it
  // opens a menu or popover (aria-haspopup), or it is a stateful control such as a checkbox,
  // switch, toggle or radio item (it was rendered with another data-state, e.g. "checked" or
  // "on"). Then that widget keeps its data-state, as with Radix's asChild prop merging.
  var TOOLTIP_STATES = { closed: 1, "delayed-open": 1, "instant-open": 1 };
  function ownsState(trigger) {
    if (trigger.hasAttribute("aria-haspopup")) return true;
    var s = trigger.getAttribute("data-state");
    return s !== null && !TOOLTIP_STATES[s];
  }
  function stateTargets(st) {
    return st.ownState ? [] : [st.trigger];
  }

  function hide(st) {
    if (!st) return;
    var c = st.content;
    clearTimeout(st.timer);
    if (grace && grace.st === st) grace = null;
    if (!isOpen(c)) return;
    if (current === c) current = null;
    // Within the skip delay the next tooltip opens without waiting.
    var p = st.provider;
    p.openDelayed = false;
    clearTimeout(p.timer);
    p.timer = setTimeout(function () { p.openDelayed = true; }, p.skip);
    C.floating.hide(c, stateTargets(st));
    C.emit(c, "castanet:close", { trigger: st.trigger });
  }

  function triggerEnter(st) {
    if (isOpen(st.content)) {
      clearTimeout(st.timer);
      return;
    }
    if (st.provider.openDelayed) {
      clearTimeout(st.timer);
      st.timer = setTimeout(function () { show(st, "delayed-open"); }, st.delay);
    } else {
      show(st, "instant-open");
    }
  }

  // ---------------------------------------------------------------- grace area (Radix)

  function exitSide(pt, r) {
    var top = Math.abs(r.top - pt.y);
    var bottom = Math.abs(r.bottom - pt.y);
    var right = Math.abs(r.right - pt.x);
    var left = Math.abs(r.left - pt.x);
    var m = Math.min(top, bottom, right, left);
    return m === left ? "left" : m === right ? "right" : m === top ? "top" : "bottom";
  }

  function paddedExit(pt, side) {
    var p = 5;
    if (side === "top") return [{ x: pt.x - p, y: pt.y + p }, { x: pt.x + p, y: pt.y + p }];
    if (side === "bottom") return [{ x: pt.x - p, y: pt.y - p }, { x: pt.x + p, y: pt.y - p }];
    if (side === "left") return [{ x: pt.x + p, y: pt.y - p }, { x: pt.x + p, y: pt.y + p }];
    return [{ x: pt.x - p, y: pt.y - p }, { x: pt.x - p, y: pt.y + p }];
  }

  function corners(r) {
    return [{ x: r.left, y: r.top }, { x: r.right, y: r.top }, { x: r.right, y: r.bottom }, { x: r.left, y: r.bottom }];
  }

  // Andrew's monotone chain convex hull.
  function hull(points) {
    var pts = points.slice().sort(function (a, b) { return a.x - b.x || a.y - b.y; });
    if (pts.length <= 1) return pts;
    function cross(o, a, b) { return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x); }
    var lower = [];
    var upper = [];
    var i;
    for (i = 0; i < pts.length; i++) {
      while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], pts[i]) <= 0) lower.pop();
      lower.push(pts[i]);
    }
    for (i = pts.length - 1; i >= 0; i--) {
      while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], pts[i]) <= 0) upper.pop();
      upper.push(pts[i]);
    }
    lower.pop();
    upper.pop();
    return lower.concat(upper);
  }

  function inPolygon(pt, poly) {
    var inside = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var a = poly[i];
      var b = poly[j];
      if (a.y > pt.y !== b.y > pt.y && pt.x < ((b.x - a.x) * (pt.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
    }
    return inside;
  }

  function leave(st, e, from, to) {
    clearTimeout(st.timer);
    if (!isOpen(st.content)) return;
    if (st.noHover) {
      hide(st);
      return;
    }
    var pt = { x: e.clientX, y: e.clientY };
    var side = exitSide(pt, from.getBoundingClientRect());
    grace = { st: st, polygon: hull(paddedExit(pt, side).concat(corners(to.getBoundingClientRect()))) };
  }

  document.addEventListener("pointermove", function (e) {
    if (!grace) return;
    var st = grace.st;
    if (st.trigger.contains(e.target) || st.content.contains(e.target)) {
      grace = null;
      return;
    }
    if (!inPolygon({ x: e.clientX, y: e.clientY }, grace.polygon)) hide(st);
  });

  // ---------------------------------------------------------------- setup

  function setup(root) {
    var content = own(root, '[data-slot="tooltip-content"]')[0];
    if (!content) return;
    var trigger = own(root, '[data-castanet-trigger="tooltip"], [data-slot="tooltip-trigger"]').filter(function (t) {
      return !content.contains(t);
    })[0];
    if (!trigger) return;
    var provider = providerOf(root);
    var st = {
      root: root,
      content: content,
      trigger: trigger,
      provider: provider,
      delay: num(root, "data-delay-duration", provider.delay),
      noHover: root.getAttribute("data-disable-hoverable-content") === "true",
      side: content.getAttribute("data-side") || "top",
      align: content.getAttribute("data-align") || "center",
      sideOffset: parseFloat(content.getAttribute("data-side-offset")) || 0,
      alignOffset: parseFloat(content.getAttribute("data-align-offset")) || 0,
      timer: 0,
      pointerDown: false,
      moved: false,
      ownState: ownsState(trigger),
    };
    states.set(content, st);
    C.ensureId(content, "castanet-tooltip");
    var described = (trigger.getAttribute("aria-describedby") || "").split(/\s+/).filter(Boolean);
    if (described.indexOf(content.id) < 0) described.push(content.id);
    trigger.setAttribute("aria-describedby", described.join(" "));

    trigger.addEventListener("pointermove", function (e) {
      if (e.pointerType === "touch" || st.moved) return;
      if (grace && grace.st !== st) {
        // Moving onto another trigger ends the other tooltip's grace period.
        hide(grace.st);
      }
      st.moved = true;
      triggerEnter(st);
    });
    trigger.addEventListener("pointerleave", function (e) {
      st.moved = false;
      if (e.pointerType === "touch") return;
      if (!isOpen(content)) {
        clearTimeout(st.timer);
        return;
      }
      leave(st, e, trigger, content);
    });
    trigger.addEventListener("pointerdown", function () {
      hide(st);
      st.pointerDown = true;
      document.addEventListener("pointerup", function () {
        st.pointerDown = false;
      }, { once: true });
    });
    trigger.addEventListener("focus", function () {
      if (!st.pointerDown) show(st, "instant-open");
    });
    trigger.addEventListener("blur", function () {
      hide(st);
    });
    trigger.addEventListener("click", function () {
      hide(st);
    });
    content.addEventListener("pointerleave", function (e) {
      if (e.pointerType === "touch" || st.noHover) return;
      if (st.trigger.contains(e.relatedTarget)) return;
      leave(st, e, content, trigger);
    });
  }

  C.register("tooltip", function (root) {
    C.claim(root, '[data-slot="tooltip"]', "tooltip").forEach(setup);
  });

  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape" || !current) return;
    e.preventDefault();
    hide(states.get(current));
  });

  // Radix closes a tooltip when an ancestor of its trigger scrolls.
  window.addEventListener(
    "scroll",
    function (e) {
      if (!current) return;
      var st = states.get(current);
      var t = e.target;
      if (t && (t === document || (t.nodeType === 1 && t.contains(st.trigger)))) hide(st);
    },
    true
  );
})(window.Castanet);
