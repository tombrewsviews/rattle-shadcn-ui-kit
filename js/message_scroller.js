/*
 * Message Scroller (port path C). Behaviour modelled on shadcn's @shadcn/react/message-scroller
 * (MIT): stick to the newest message.
 *
 * Markup (src/message_scroller.rt): [data-slot=message-scroller] holding a
 * [data-slot=message-scroller-viewport] (the scroller, rendered with data-pending-scroll), its
 * [data-slot=message-scroller-content] and [data-slot=message-scroller-button] buttons
 * (data-direction="end"|"start").
 *
 * - On init the viewport is scrolled to the end, then data-pending-scroll is removed.
 * - While the viewport is at the end ("stuck"), growth of the content (new items, streamed text,
 *   images loading) keeps it at the end. Scrolling up (wheel, touch, keys, scrollbar) unsticks it;
 *   reaching the end again re-sticks it.
 * - An item added with data-scroll-anchor is scrolled to the top of the viewport instead (the
 *   content gets a bottom padding while what follows it is shorter than the viewport).
 * - Buttons get data-active="true" while there is more to scroll in their direction (and come
 *   back into the tab order); clicking one scrolls smoothly to that end. data-autoscrolling is
 *   set on the viewport during programmatic smooth scrolls.
 * - Castanet.messageScroller.scrollToEnd(el, smooth) / scrollToStart(el, smooth) /
 *   isAtEnd(el) / scrollToItem(el, item, smooth), `el` being the root or any element inside it.
 * - Events on the root: castanet:scroll-state { atStart, atEnd, stuck } when one of them changes.
 */
(function (C) {
  "use strict";
  var EDGE = 4; // px of slack when deciding "at the edge"
  var roots = new WeakMap(); // root -> state

  function own(root, el) {
    return el && el.closest('[data-slot="message-scroller"]') === root;
  }

  function atEnd(vp) {
    return vp.scrollHeight - vp.scrollTop - vp.clientHeight <= EDGE;
  }
  function atStart(vp) {
    return vp.scrollTop <= EDGE;
  }

  function reduceMotion() {
    return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function update(st) {
    var vp = st.vp;
    var end = atEnd(vp);
    var start = atStart(vp);
    st.buttons().forEach(function (b) {
      var dir = b.getAttribute("data-direction") === "start" ? "start" : "end";
      var active = dir === "end" ? !end : !start;
      b.setAttribute("data-active", active ? "true" : "false");
      if (active) {
        b.removeAttribute("tabindex");
        b.removeAttribute("aria-hidden");
      } else {
        if (b === document.activeElement) C.focus(vp);
        b.setAttribute("tabindex", "-1");
        b.setAttribute("aria-hidden", "true");
      }
    });
    if (end !== st.lastEnd || start !== st.lastStart || st.stuck !== st.lastStuck) {
      st.lastEnd = end;
      st.lastStart = start;
      st.lastStuck = st.stuck;
      C.emit(st.root, "castanet:scroll-state", { atStart: start, atEnd: end, stuck: st.stuck });
    }
  }

  function scrollTo(st, top, smooth) {
    var vp = st.vp;
    var max = Math.max(0, vp.scrollHeight - vp.clientHeight);
    top = Math.max(0, Math.min(top, max));
    if (Math.abs(vp.scrollTop - top) < 1) {
      update(st);
      return;
    }
    if (smooth && !reduceMotion()) {
      st.auto = true;
      vp.setAttribute("data-autoscrolling", "");
      clearTimeout(st.autoTimer);
      st.autoTimer = setTimeout(function () { endAuto(st); }, 1000);
      vp.scrollTo({ top: top, behavior: "smooth" });
    } else {
      vp.scrollTop = top;
    }
  }

  function endAuto(st) {
    if (!st.auto) return;
    st.auto = false;
    clearTimeout(st.autoTimer);
    st.vp.removeAttribute("data-autoscrolling");
    if (st.followEnd) {
      st.followEnd = false;
      // Content may have grown during the animation: land exactly on the end.
      if (st.stuck) st.vp.scrollTop = st.vp.scrollHeight;
    }
    if (!st.anchoring) st.stuck = atEnd(st.vp);
    st.anchoring = false;
    update(st);
  }

  function toEnd(st, smooth) {
    st.stuck = true;
    st.followEnd = !!smooth;
    scrollTo(st, st.vp.scrollHeight, smooth);
    if (!st.auto) {
      st.followEnd = false;
      update(st);
    }
  }

  // While an anchored item is shown at the top, pad the content's bottom so there is room to
  // scroll it there (the reply below it is still short); the padding shrinks as the reply grows.
  function fillSpace(st) {
    var content = st.content;
    var item = st.anchorItem;
    if (content === st.vp) return;
    if (!item || !item.isConnected) {
      st.anchorItem = null;
      content.style.paddingBottom = "";
      return;
    }
    var cs = getComputedStyle(st.vp);
    var inner = st.vp.clientHeight - (parseFloat(cs.paddingTop) || 0) - (parseFloat(cs.paddingBottom) || 0);
    var current = parseFloat(content.style.paddingBottom) || 0;
    var below = content.getBoundingClientRect().bottom - current - item.getBoundingClientRect().top;
    var need = Math.max(0, Math.floor(inner - below));
    content.style.paddingBottom = need ? need + "px" : "";
  }

  function toItem(st, item, smooth) {
    var vp = st.vp;
    st.anchorItem = item;
    fillSpace(st);
    var top = item.getBoundingClientRect().top - vp.getBoundingClientRect().top + vp.scrollTop;
    var pad = parseFloat(getComputedStyle(vp).paddingTop) || 0;
    st.stuck = false;
    st.anchoring = true;
    scrollTo(st, top - pad, smooth);
    if (!st.auto) {
      st.anchoring = false;
      update(st);
    }
  }

  function unstick(st) {
    st.stuck = false;
    st.followEnd = false;
    if (st.auto) {
      st.auto = false;
      clearTimeout(st.autoTimer);
      st.vp.removeAttribute("data-autoscrolling");
    }
  }

  function setup(root) {
    var vp = root.querySelector('[data-slot="message-scroller-viewport"]');
    if (!vp || !own(root, vp)) return;
    var content = vp.querySelector('[data-slot="message-scroller-content"]') || vp;
    var st = {
      root: root,
      vp: vp,
      content: content,
      stuck: true,
      auto: false,
      buttons: function () {
        return Array.prototype.filter.call(root.querySelectorAll('[data-slot="message-scroller-button"]'), function (b) {
          return own(root, b);
        });
      },
    };
    roots.set(root, st);

    vp.scrollTop = vp.scrollHeight;
    // content-visibility:auto items get their real size once rendered: settle on the end again.
    requestAnimationFrame(function () {
      if (st.stuck) vp.scrollTop = vp.scrollHeight;
      vp.removeAttribute("data-pending-scroll");
      update(st);
    });

    vp.addEventListener("scroll", function () {
      if (!st.auto) st.stuck = atEnd(vp);
      update(st);
    }, { passive: true });
    vp.addEventListener("scrollend", function () {
      endAuto(st);
    });
    vp.addEventListener("wheel", function (e) {
      if (e.deltaY < 0) unstick(st);
    }, { passive: true });
    vp.addEventListener("touchmove", function () {
      unstick(st);
    }, { passive: true });
    vp.addEventListener("keydown", function (e) {
      if (e.key === "ArrowUp" || e.key === "PageUp" || e.key === "Home" || (e.key === " " && e.shiftKey)) unstick(st);
    });

    if (typeof ResizeObserver === "function") {
      new ResizeObserver(function () {
        fillSpace(st);
        if (st.stuck && !st.anchoring) {
          if (st.auto) st.followEnd = true;
          else vp.scrollTop = vp.scrollHeight;
        }
        update(st);
      }).observe(content);
    }
    if (typeof MutationObserver === "function") {
      new MutationObserver(function (records) {
        var anchor = null;
        records.forEach(function (r) {
          Array.prototype.forEach.call(r.addedNodes, function (n) {
            if (n.nodeType !== 1) return;
            if (n.hasAttribute("data-scroll-anchor")) anchor = n;
            else if (n.querySelector) {
              var inner = n.querySelector("[data-scroll-anchor]");
              if (inner) anchor = inner;
            }
          });
        });
        if (anchor) toItem(st, anchor, true);
        else if (st.stuck) toEnd(st, true);
        else update(st);
      }).observe(content, { childList: true, subtree: true });
    }
  }

  function stateOf(el) {
    var root = el && el.closest ? el.closest('[data-slot="message-scroller"]') : null;
    if (!root && el && el.querySelector) root = el.querySelector('[data-slot="message-scroller"]');
    return root ? roots.get(root) : null;
  }

  C.messageScroller = {
    scrollToEnd: function (el, smooth) {
      var st = stateOf(el);
      if (st) toEnd(st, smooth !== false);
    },
    scrollToStart: function (el, smooth) {
      var st = stateOf(el);
      if (!st) return;
      unstick(st);
      scrollTo(st, 0, smooth !== false);
    },
    scrollToItem: function (el, item, smooth) {
      var st = stateOf(el);
      if (st && item) toItem(st, item, smooth !== false);
    },
    isAtEnd: function (el) {
      var st = stateOf(el);
      return st ? atEnd(st.vp) : false;
    },
  };

  C.register("message-scroller", function (root) {
    C.claim(root, '[data-slot="message-scroller"]', "message-scroller").forEach(setup);
  });

  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest('[data-slot="message-scroller-button"]');
    if (!b || C.isDisabled(b)) return;
    var st = stateOf(b);
    if (!st) return;
    if (b.getAttribute("data-direction") === "start") C.messageScroller.scrollToStart(b, true);
    else toEnd(st, true);
  });
})(window.Castanet);
