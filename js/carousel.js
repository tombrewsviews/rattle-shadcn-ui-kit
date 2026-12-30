/*
 * Carousel (port path B/C). Behaviour modelled on shadcn's Carousel over Embla (MIT).
 * Markup (src/carousel.rt): [data-slot=carousel][data-orientation][data-align][data-loop?]
 * holding [data-slot=carousel-content] (a CSS scroll-snap scroller) > track > slides
 * ([data-slot=carousel-item]), and the previous / next buttons ([data-castanet-carousel=prev|next]).
 * - The snap list is one position per slide (Embla's slidesToScroll 1), merged where the end of
 *   the strip makes slides share a position (Embla's trimSnaps).
 * - Previous / next scroll to the neighbouring snap; they are disabled at the ends unless
 *   data-loop (then they wrap). ← / → on the region do the same (capture phase, as shadcn).
 * - Touch, trackpad and wheel scrolling are native; a mouse drag scrolls too and snaps on
 *   release (to the next snap when dragged past 10% of the viewport).
 * - Slide widths: [data-basis] on an item is re-applied as flex-basis through the CSSOM (CSP-safe).
 * Event (bubbling, on the root): castanet:value-change, detail { index, count }.
 * API: Castanet.carousel(el) → { scrollPrev(), scrollNext(), scrollTo(i), selectedScrollSnap(),
 *   scrollSnapList(), canScrollPrev(), canScrollNext() }.
 */
(function (C) {
  "use strict";
  var states = new WeakMap();

  function rootOf(el) {
    return el.closest('[data-slot="carousel"]');
  }
  function own(root, selector) {
    return Array.prototype.filter.call(root.querySelectorAll(selector), function (el) {
      return rootOf(el) === root;
    });
  }

  function measure(st) {
    var v = st.viewport;
    var vert = st.vertical;
    var vr = v.getBoundingClientRect();
    var scroll = vert ? v.scrollTop : v.scrollLeft;
    var max = vert ? v.scrollHeight - v.clientHeight : v.scrollWidth - v.clientWidth;
    var align = st.root.getAttribute("data-align") || "start";
    var snaps = [];
    st.slides().forEach(function (s) {
      var r = s.getBoundingClientRect();
      var cs = getComputedStyle(s);
      // The slide's content box: the item padding is Embla's slide spacing.
      var start = vert ? r.top + parseFloat(cs.paddingTop) - vr.top : r.left + parseFloat(cs.paddingLeft) - vr.left;
      var size = vert ? r.bottom - r.top - parseFloat(cs.paddingTop) : r.right - r.left - parseFloat(cs.paddingLeft);
      var view = vert ? v.clientHeight : v.clientWidth;
      var pos = scroll + start;
      if (align === "center") pos -= (view - size) / 2;
      else if (align === "end") pos -= view - size;
      pos = Math.round(Math.min(Math.max(pos, 0), Math.max(max, 0)));
      if (!snaps.length || Math.abs(pos - snaps[snaps.length - 1]) > 1) snaps.push(pos);
    });
    if (!snaps.length) snaps.push(0);
    st.snaps = snaps;
    return scroll;
  }

  function nearest(st, scroll) {
    var best = 0;
    st.snaps.forEach(function (p, i) {
      if (Math.abs(p - scroll) < Math.abs(st.snaps[best] - scroll)) best = i;
    });
    return best;
  }

  function looping(st) {
    return st.root.hasAttribute("data-loop") && st.snaps.length > 1;
  }

  function update(st, index) {
    var count = st.snaps.length;
    var prev = looping(st) || index > 0;
    var next = looping(st) || index < count - 1;
    var prevs = own(st.root, '[data-castanet-carousel="prev"]');
    var nexts = own(st.root, '[data-castanet-carousel="next"]');
    // A button that disables while focused (the last Next press) would drop focus to <body>,
    // where ← → no longer reach the carousel: hand focus to the opposite button.
    var active = document.activeElement;
    var lost = (!prev && prevs.indexOf(active) >= 0) || (!next && nexts.indexOf(active) >= 0);
    prevs.forEach(function (b) { b.disabled = !prev; });
    nexts.forEach(function (b) { b.disabled = !next; });
    if (lost) C.focus((!next ? prevs : nexts)[0] || st.root);
    if (index !== st.index) {
      var first = st.index === null;
      st.index = index;
      if (!first) C.emit(st.root, "castanet:value-change", { index: index, count: count });
    }
  }

  function scrollTo(st, index, instant) {
    measure(st);
    var count = st.snaps.length;
    if (looping(st)) index = (index + count) % count;
    index = Math.max(0, Math.min(count - 1, index));
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var opts = { behavior: instant || reduce ? "instant" : "smooth" };
    opts[st.vertical ? "top" : "left"] = st.snaps[index];
    st.target = index;
    st.viewport.scrollTo(opts);
    update(st, index);
  }

  function current(st) {
    return st.target !== null ? st.target : st.index || 0;
  }

  function setup(root) {
    var viewport = own(root, '[data-slot="carousel-content"]')[0];
    if (!viewport) return null;
    var st = {
      root: root,
      viewport: viewport,
      vertical: root.getAttribute("data-orientation") === "vertical",
      snaps: [0],
      index: null,
      target: null,
      slides: function () {
        return Array.prototype.filter.call(viewport.querySelectorAll('[data-slot="carousel-item"]'), function (s) {
          return rootOf(s) === root;
        });
      },
    };
    states.set(root, st);
    var raf = 0;
    viewport.addEventListener("scroll", function () {
      if (raf) return;
      raf = requestAnimationFrame(function () {
        raf = 0;
        var scroll = measure(st);
        var i = nearest(st, scroll);
        if (st.target !== null && i === st.target) st.target = null;
        if (st.target === null) update(st, i);
      });
    }, { passive: true });
    viewport.addEventListener("scrollend", function () {
      st.target = null;
      update(st, nearest(st, measure(st)));
    });
    if (typeof ResizeObserver === "function") {
      new ResizeObserver(function () {
        update(st, nearest(st, measure(st)));
      }).observe(viewport);
    }
    root.addEventListener("keydown", function (e) {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      scrollTo(st, current(st) + (e.key === "ArrowLeft" ? -1 : 1));
    }, true);
    drag(st);
    update(st, nearest(st, measure(st)));
    return st;
  }

  function drag(st) {
    var v = st.viewport;
    v.addEventListener("pointerdown", function (e) {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      if (e.target.closest("input, textarea, select, [contenteditable]")) return;
      var startPos = st.vertical ? e.clientY : e.clientX;
      var startScroll = st.vertical ? v.scrollTop : v.scrollLeft;
      var startIndex = current(st);
      var moved = false;
      function move(ev) {
        var d = (st.vertical ? ev.clientY : ev.clientX) - startPos;
        if (!moved && Math.abs(d) < 5) return;
        if (!moved) {
          moved = true;
          v.setAttribute("data-dragging", "");
          try {
            v.setPointerCapture(e.pointerId);
          } catch (err) {
            /* synthetic events have no active pointer */
          }
        }
        if (st.vertical) v.scrollTop = startScroll - d;
        else v.scrollLeft = startScroll - d;
      }
      function up(ev) {
        document.removeEventListener("pointermove", move);
        document.removeEventListener("pointerup", up);
        document.removeEventListener("pointercancel", up);
        if (!moved) return;
        var d = (st.vertical ? ev.clientY : ev.clientX) - startPos;
        var view = st.vertical ? v.clientHeight : v.clientWidth;
        var scroll = measure(st);
        v.removeAttribute("data-dragging");
        var to = nearest(st, scroll);
        if (Math.abs(d) > view * 0.1 && to === startIndex) to = startIndex + (d < 0 ? 1 : -1);
        if (!looping(st)) to = Math.max(0, Math.min(st.snaps.length - 1, to));
        scrollTo(st, to);
        // Swallow the click that ends a drag (links and buttons inside slides).
        var swallow = function (ce) {
          ce.preventDefault();
          ce.stopPropagation();
        };
        v.addEventListener("click", swallow, true);
        setTimeout(function () {
          v.removeEventListener("click", swallow, true);
        }, 0);
      }
      document.addEventListener("pointermove", move);
      document.addEventListener("pointerup", up);
      document.addEventListener("pointercancel", up);
    });
    v.addEventListener("dragstart", function (e) {
      e.preventDefault();
    });
  }

  function stateOf(root) {
    return states.get(root) || setup(root);
  }

  C.carousel = function (el) {
    var root = el.matches('[data-slot="carousel"]') ? el : rootOf(el);
    var st = root && stateOf(root);
    if (!st) return null;
    return {
      scrollPrev: function () { scrollTo(st, current(st) - 1); },
      scrollNext: function () { scrollTo(st, current(st) + 1); },
      scrollTo: function (i, instant) { scrollTo(st, i, instant); },
      selectedScrollSnap: function () { return current(st); },
      scrollSnapList: function () { measure(st); return st.snaps.slice(); },
      canScrollPrev: function () { return looping(st) || current(st) > 0; },
      canScrollNext: function () { measure(st); return looping(st) || current(st) < st.snaps.length - 1; },
    };
  };

  C.register("carousel", function (root) {
    // Item widths (CarouselItem.basis) through the CSSOM, so a CSP blocking inline styles keeps them.
    C.claim(root, '[data-slot="carousel-item"][data-basis]', "carousel-item").forEach(function (it) {
      it.style.flexBasis = it.getAttribute("data-basis");
    });
    C.claim(root, '[data-slot="carousel"]', "carousel").forEach(stateOf);
  });

  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-castanet-carousel]");
    var root = b && rootOf(b);
    if (!root || b.disabled) return;
    var st = stateOf(root);
    if (!st) return;
    scrollTo(st, current(st) + (b.getAttribute("data-castanet-carousel") === "prev" ? -1 : 1));
  });
})(window.Castanet);
