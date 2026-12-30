/*
 * Scroll Area (port path A, enhanced). Behaviour modelled on Radix UI's ScrollArea (MIT).
 *
 * Markup (src/scroll_area.rt): [data-slot=scroll-area][data-type][data-scroll-hide-delay]
 * holding [data-slot=scroll-area-viewport] and one [data-slot=scroll-area-scrollbar]
 * [data-orientation] per axis, each with a [data-slot=scroll-area-thumb].
 *
 * - Marks the root data-castanet-scrollbars="custom": the CSS then hides the native scrollbars.
 * - Thumb size = track * viewport / content (at least 18px), position follows the scroll offset
 *   (--radix-scroll-area-thumb-width/height + a transform, as Radix).
 * - Visibility (data-state="visible|hidden") per data-type: always; auto (while overflowing);
 *   hover (overflowing and pointer over the area, hidden data-scroll-hide-delay ms after it
 *   leaves); scroll (while scrolling, hidden after the delay).
 * - Pointer: dragging the thumb scrolls; pressing the track jumps the thumb's centre there and
 *   keeps dragging. The wheel over a scrollbar scrolls the viewport.
 * - Keyboard: the viewport scrolls natively (make it focusable with .viewport_attr("tabindex", "0")).
 */
(function (C) {
  "use strict";
  var MIN_THUMB = 18;

  function px(v) {
    var n = parseFloat(v);
    return isFinite(n) ? n : 0;
  }

  function setup(root) {
    var viewport = null;
    var bars = [];
    Array.prototype.forEach.call(root.children, function (c) {
      var slot = c.getAttribute("data-slot");
      if (slot === "scroll-area-viewport") viewport = c;
      else if (slot === "scroll-area-scrollbar") bars.push(c);
    });
    if (!viewport) return;
    root.setAttribute("data-castanet-scrollbars", "custom");

    var type = root.getAttribute("data-type") || "hover";
    var delay = parseFloat(root.getAttribute("data-scroll-hide-delay"));
    if (!isFinite(delay)) delay = 600;
    var hovered = false;
    var scrolling = false;
    var dragging = null;
    var hideTimer = null;

    function vertical(bar) {
      return bar.getAttribute("data-orientation") !== "horizontal";
    }
    function rtl() {
      return getComputedStyle(viewport).direction === "rtl";
    }
    function sizes(bar) {
      var v = vertical(bar);
      var cs = getComputedStyle(bar);
      var pad = v ? px(cs.paddingTop) + px(cs.paddingBottom) : px(cs.paddingLeft) + px(cs.paddingRight);
      var trackLen = (v ? bar.clientHeight : bar.clientWidth) - pad;
      var view = v ? viewport.clientHeight : viewport.clientWidth;
      var content = v ? viewport.scrollHeight : viewport.scrollWidth;
      var thumb = content > 0 ? Math.max(trackLen * Math.min(view / content, 1), MIN_THUMB) : 0;
      return { v: v, track: trackLen, view: view, content: content, thumb: Math.min(thumb, trackLen), max: content - view };
    }
    function overflows(bar) {
      return vertical(bar)
        ? viewport.scrollHeight > viewport.clientHeight
        : viewport.scrollWidth > viewport.clientWidth;
    }
    function scrollPos(v) {
      return v ? viewport.scrollTop : Math.abs(viewport.scrollLeft);
    }

    function paint(bar) {
      if (bar.getAttribute("data-state") !== "visible") return;
      var s = sizes(bar);
      var thumbEl = bar.querySelector('[data-slot="scroll-area-thumb"]');
      if (!thumbEl) return;
      // Radix renders the thumb only while the content overflows (type "always" shows an empty track).
      thumbEl.hidden = s.max <= 0;
      var ratio = s.max > 0 ? Math.min(Math.max(scrollPos(s.v) / s.max, 0), 1) : 0;
      var offset = ratio * (s.track - s.thumb);
      if (s.v) {
        bar.style.setProperty("--radix-scroll-area-thumb-height", s.thumb + "px");
        thumbEl.style.transform = "translate3d(0, " + offset + "px, 0)";
      } else {
        bar.style.setProperty("--radix-scroll-area-thumb-width", s.thumb + "px");
        if (rtl()) offset = -offset;
        thumbEl.style.transform = "translate3d(" + offset + "px, 0, 0)";
      }
    }

    function wantVisible(bar) {
      if (type === "always") return true;
      if (!overflows(bar)) return false;
      if (dragging && dragging.bar === bar) return true;
      if (type === "auto") return true;
      if (type === "scroll") return scrolling;
      return hovered; // hover
    }

    function update() {
      var shown = { v: null, h: null };
      bars.forEach(function (bar) {
        var vis = wantVisible(bar);
        var state = vis ? "visible" : "hidden";
        if (bar.getAttribute("data-state") !== state) bar.setAttribute("data-state", state);
        if (vis) shown[vertical(bar) ? "v" : "h"] = bar;
      });
      // The corner: each bar stops short of the other when both show.
      var both = shown.v && shown.h;
      root.style.setProperty("--radix-scroll-area-corner-width", (both ? shown.v.offsetWidth : 0) + "px");
      root.style.setProperty("--radix-scroll-area-corner-height", (both ? shown.h.offsetHeight : 0) + "px");
      bars.forEach(paint);
    }

    function hideLater() {
      clearTimeout(hideTimer);
      hideTimer = setTimeout(function () {
        hovered = root.matches(":hover");
        scrolling = false;
        update();
      }, delay);
    }

    root.addEventListener("pointerenter", function () {
      clearTimeout(hideTimer);
      hovered = true;
      update();
    });
    root.addEventListener("pointerleave", function () {
      if (type === "hover") {
        clearTimeout(hideTimer);
        hideTimer = setTimeout(function () {
          hovered = false;
          update();
        }, delay);
      }
    });
    viewport.addEventListener(
      "scroll",
      function () {
        if (type === "scroll") {
          scrolling = true;
          update();
          hideLater();
        } else {
          bars.forEach(paint);
        }
      },
      { passive: true }
    );

    bars.forEach(function (bar) {
      bar.addEventListener(
        "wheel",
        function (e) {
          var s = sizes(bar);
          if (s.max <= 0) return;
          if (s.v) viewport.scrollTop += e.deltaY;
          else viewport.scrollLeft += e.deltaX || e.deltaY;
          e.preventDefault();
        },
        { passive: false }
      );
      bar.addEventListener("pointerdown", function (e) {
        if (e.button !== 0) return;
        var thumbEl = bar.querySelector('[data-slot="scroll-area-thumb"]');
        var s = sizes(bar);
        var r = bar.getBoundingClientRect();
        var cs = getComputedStyle(bar);
        var startPad = s.v ? px(cs.paddingTop) : px(cs.paddingLeft);
        var trackStart = (s.v ? r.top : r.left) + startPad;
        var pointer = function (ev) {
          var p = (s.v ? ev.clientY : ev.clientX) - trackStart;
          return !s.v && rtl() ? s.track - p : p;
        };
        var grab;
        if (thumbEl && (e.target === thumbEl || thumbEl.contains(e.target))) {
          var tr = thumbEl.getBoundingClientRect();
          grab = s.v ? e.clientY - tr.top : rtl() ? tr.right - e.clientX : e.clientX - tr.left;
        } else {
          grab = s.thumb / 2;
        }
        dragging = { bar: bar, s: s, grab: grab, pointer: pointer };
        e.preventDefault();
        if (bar.setPointerCapture) bar.setPointerCapture(e.pointerId);
        document.documentElement.style.setProperty("user-select", "none");
        move(e);
      });
      function move(e) {
        if (!dragging || dragging.bar !== bar) return;
        var d = dragging;
        var room = d.s.track - d.s.thumb;
        var ratio = room > 0 ? Math.min(Math.max((d.pointer(e) - d.grab) / room, 0), 1) : 0;
        var pos = ratio * d.s.max;
        if (d.s.v) viewport.scrollTop = pos;
        else viewport.scrollLeft = rtl() ? -pos : pos;
      }
      function end(e) {
        if (!dragging || dragging.bar !== bar) return;
        dragging = null;
        if (bar.hasPointerCapture && bar.hasPointerCapture(e.pointerId)) bar.releasePointerCapture(e.pointerId);
        document.documentElement.style.removeProperty("user-select");
        if (type === "hover") hovered = root.matches(":hover");
        update();
      }
      bar.addEventListener("pointermove", move);
      bar.addEventListener("pointerup", end);
      bar.addEventListener("pointercancel", end);
    });

    var ro = null;
    function observeChildren() {
      // Observing an element twice is a no-op, so new children can simply be added.
      if (ro) Array.prototype.forEach.call(viewport.children, function (c) {
        ro.observe(c);
      });
    }
    if (typeof ResizeObserver === "function") {
      ro = new ResizeObserver(update);
      ro.observe(viewport);
      observeChildren();
    }
    if (typeof MutationObserver === "function") {
      new MutationObserver(function () {
        observeChildren();
        update();
      }).observe(viewport, { childList: true, subtree: true, characterData: true });
    }
    hovered = root.matches(":hover");
    update();
  }

  C.register("scroll-area", function (root) {
    C.claim(root, '[data-slot="scroll-area"]', "scroll-area").forEach(setup);
  });
})(window.Castanet);
