/*
 * Navigation Menu (port path C). Behaviour modelled on Radix UI's NavigationMenu (MIT).
 *
 * Markup (src/navigation_menu.rt): a [data-slot=navigation-menu] <nav> (data-viewport) with a
 * [data-slot=navigation-menu-list] of [data-slot=navigation-menu-item]s; an item holds a
 * [data-slot=navigation-menu-trigger] + [data-slot=navigation-menu-content], or a link. With
 * data-viewport="true" the script moves every content into the [data-slot=navigation-menu-viewport]
 * (as Radix portals it there), sizes the viewport with --radix-navigation-menu-viewport-width /
 * -height and sets data-motion (from-start/from-end/to-start/to-end) when switching items.
 *
 * - Pointer: hovering a trigger opens its panel after 200ms (at once while another is open or
 *   within 300ms of closing); leaving trigger and panel closes after 150ms; a click toggles (and a
 *   click-close suppresses hover-open until the pointer leaves). A pointerdown outside closes.
 * - Keyboard: ← → Home End move between the top-level triggers and links; Enter / Space toggle;
 *   ↓ on an open trigger, or Tab, moves into its panel; inside the panel the arrows move between
 *   links, Shift+Tab from the first goes back to the trigger, Tab from the last to the next item;
 *   Esc closes and refocuses the trigger; focus leaving the menu closes it.
 * - Emits castanet:value-change { value } on the root, castanet:select on a panel link.
 */
(function (C) {
  "use strict";

  var OPEN_DELAY = 200;
  var SKIP_DELAY = 300;
  var CLOSE_DELAY = 150;
  var states = new WeakMap(); // root -> state
  var all = [];

  function slot(name) {
    return '[data-slot="navigation-menu-' + name + '"]';
  }
  function rootOf(el) {
    return el.closest('[data-slot="navigation-menu"]');
  }

  function setup(root) {
    var list = root.querySelector(slot("list"));
    if (!list) return;
    var viewport = root.getAttribute("data-viewport") === "true" ? root.querySelector(slot("viewport")) : null;
    var st = {
      root: root,
      list: list,
      viewport: viewport,
      indicator: root.querySelector(slot("indicator")),
      items: [],
      open: null,
      openTimer: 0,
      closeTimer: 0,
      closedAt: 0,
    };
    Array.prototype.forEach.call(list.children, function (li, index) {
      if (!li.matches(slot("item"))) return;
      var trigger = li.querySelector(slot("trigger"));
      var content = li.querySelector(slot("content"));
      var item = { li: li, index: index, trigger: trigger, content: content, suppressHover: false };
      st.items.push(item);
      if (!trigger || !content) return;
      C.ensureId(trigger, "castanet-nav-trigger");
      C.ensureId(content, "castanet-nav-content");
      trigger.setAttribute("aria-controls", content.id);
      content.setAttribute("aria-labelledby", trigger.id);
      if (viewport) viewport.appendChild(content);
      bindItem(st, item);
    });
    if (viewport) {
      viewport.addEventListener("pointerenter", function () { clearTimeout(st.closeTimer); });
      viewport.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") scheduleClose(st); });
      if (typeof ResizeObserver === "function") {
        st.resize = new ResizeObserver(function () { if (st.open) size(st, st.open); });
      }
    }
    bindKeys(st);
    states.set(root, st);
    all.push(st);
  }

  function valueOf(item) {
    return item ? item.li.getAttribute("data-value") || String(item.index) : "";
  }

  function size(st, item) {
    if (!st.viewport) return;
    var c = item.content;
    st.viewport.style.setProperty("--radix-navigation-menu-viewport-width", c.offsetWidth + "px");
    st.viewport.style.setProperty("--radix-navigation-menu-viewport-height", c.offsetHeight + "px");
  }

  function hideWhenDone(el, token, key) {
    var anims = typeof el.getAnimations === "function" ? el.getAnimations() : [];
    var done = anims.length ? Promise.all(anims.map(function (a) { return a.finished.catch(function () {}); })) : Promise.resolve();
    Promise.race([done, new Promise(function (r) { setTimeout(r, 1000); })]).then(function () {
      if (el[key] === token) el.hidden = true;
    });
  }

  function placeIndicator(st, item) {
    var ind = st.indicator;
    if (!ind) return;
    if (item) {
      ind.hidden = false;
      ind.__token = {};
      var r = item.trigger.getBoundingClientRect();
      var base = st.root.getBoundingClientRect();
      ind.style.position = "absolute";
      ind.style.left = r.left - base.left + "px";
      ind.style.width = r.width + "px";
      ind.setAttribute("data-state", "visible");
    } else if (ind.getAttribute("data-state") === "visible") {
      var token = {};
      ind.__token = token;
      ind.setAttribute("data-state", "hidden");
      hideWhenDone(ind, token, "__token");
    }
  }

  function showContent(st, item, motion) {
    var c = item.content;
    c.__token = {};
    if (motion) c.setAttribute("data-motion", motion);
    else c.removeAttribute("data-motion");
    c.hidden = false;
    if (st.viewport) {
      c.setAttribute("data-state", "open");
    } else {
      C.setState(c, "open");
    }
    item.trigger.setAttribute("data-state", "open");
    item.trigger.setAttribute("aria-expanded", "true");
  }

  function hideContent(st, item, motion) {
    var c = item.content;
    var token = {};
    c.__token = token;
    item.trigger.setAttribute("data-state", "closed");
    item.trigger.setAttribute("aria-expanded", "false");
    if (motion) {
      c.setAttribute("data-motion", motion);
      c.setAttribute("data-state", "closed");
      hideWhenDone(c, token, "__token");
    } else if (st.viewport) {
      // Closing the whole menu: the viewport animates out, then the content hides.
      c.setAttribute("data-state", "closed");
      c.removeAttribute("data-motion");
    } else {
      C.setState(c, "closed").then(function (still) {
        if (still && c.__token === token) c.hidden = true;
      });
    }
  }

  function open(st, item) {
    clearTimeout(st.openTimer);
    clearTimeout(st.closeTimer);
    if (!item || !item.content || st.open === item || C.isDisabled(item.trigger)) return;
    all.forEach(function (o) { if (o !== st && o.open) close(o); });
    var prev = st.open;
    if (prev) {
      var forward = item.index > prev.index;
      hideContent(st, prev, forward ? "to-start" : "to-end");
      showContent(st, item, forward ? "from-end" : "from-start");
    } else {
      showContent(st, item, null);
    }
    st.open = item;
    if (st.viewport) {
      var v = st.viewport;
      v.__token = {};
      v.hidden = false;
      if (v.getAttribute("data-state") !== "open") C.setState(v, "open");
      size(st, item);
      if (st.resize) {
        st.resize.disconnect();
        st.resize.observe(item.content);
      }
    }
    placeIndicator(st, item);
    C.emit(st.root, "castanet:value-change", { value: valueOf(item) });
  }

  function close(st, refocus) {
    clearTimeout(st.openTimer);
    clearTimeout(st.closeTimer);
    var item = st.open;
    if (!item) return;
    st.open = null;
    st.closedAt = Date.now();
    hideContent(st, item, null);
    if (st.viewport) {
      var v = st.viewport;
      var token = {};
      v.__token = token;
      if (st.resize) st.resize.disconnect();
      C.setState(v, "closed").then(function (still) {
        if (!still || v.__token !== token) return;
        v.hidden = true;
        if (!st.open || st.open !== item) item.content.hidden = true;
      });
    }
    placeIndicator(st, null);
    if (refocus) C.focus(item.trigger);
    C.emit(st.root, "castanet:value-change", { value: "" });
  }

  function scheduleClose(st) {
    clearTimeout(st.openTimer);
    clearTimeout(st.closeTimer);
    st.closeTimer = setTimeout(function () { close(st); }, CLOSE_DELAY);
  }

  function bindItem(st, item) {
    var t = item.trigger;
    t.addEventListener("pointerenter", function (e) {
      if (e.pointerType !== "mouse" || item.suppressHover || C.isDisabled(t)) return;
      clearTimeout(st.closeTimer);
      clearTimeout(st.openTimer);
      if (st.open === item) return;
      var skip = st.open || Date.now() - st.closedAt < SKIP_DELAY;
      if (skip) open(st, item);
      else st.openTimer = setTimeout(function () { open(st, item); }, OPEN_DELAY);
    });
    t.addEventListener("pointerleave", function (e) {
      if (e.pointerType !== "mouse") return;
      item.suppressHover = false;
      clearTimeout(st.openTimer);
      if (st.open) scheduleClose(st);
    });
    t.addEventListener("click", function () {
      if (C.isDisabled(t)) return;
      if (st.open === item) {
        close(st);
        item.suppressHover = true;
      } else {
        open(st, item);
      }
    });
    var c = item.content;
    if (!st.viewport) {
      c.addEventListener("pointerenter", function () { clearTimeout(st.closeTimer); });
      c.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") scheduleClose(st); });
    }
    c.addEventListener("click", function (e) {
      var link = e.target.closest && e.target.closest("a[href]");
      if (!link || !c.contains(link)) return;
      if (C.emit(link, "castanet:select", { href: link.getAttribute("href") }, true)) close(st);
    });
  }

  function topLevel(st) {
    return st.items
      .map(function (it) {
        return it.trigger || it.li.querySelector(slot("link") + ", a[href], button");
      })
      .filter(function (el) { return el && !C.isDisabled(el); });
  }

  function itemOfTrigger(st, el) {
    return st.items.filter(function (it) { return it.trigger === el; })[0];
  }
  function itemOfContent(st, el) {
    return st.items.filter(function (it) { return it.content && it.content.contains(el); })[0];
  }

  function bindKeys(st) {
    function onKey(e) {
      var target = e.target;
      var tops = topLevel(st);
      var inList = tops.indexOf(target) >= 0;
      var panelItem = itemOfContent(st, target);
      if (e.key === "Escape" && st.open) {
        e.preventDefault();
        close(st, true);
        return;
      }
      if (inList) {
        var item = itemOfTrigger(st, target);
        if (item && st.open === item && (e.key === "ArrowDown" || (e.key === "Tab" && !e.shiftKey))) {
          var first = C.focusable(item.content)[0];
          if (first) {
            e.preventDefault();
            C.focus(first);
          }
          return;
        }
        var key = e.key;
        if (getComputedStyle(st.root).direction === "rtl" && (key === "ArrowLeft" || key === "ArrowRight")) {
          key = key === "ArrowLeft" ? "ArrowRight" : "ArrowLeft";
        }
        if (key === "ArrowLeft" || key === "ArrowRight" || key === "Home" || key === "End") {
          C.roving({ key: key, preventDefault: function () { e.preventDefault(); } }, tops, target, { orientation: "horizontal", loop: false });
        }
        return;
      }
      if (panelItem) {
        var links = C.focusable(panelItem.content);
        var i = links.indexOf(target);
        if (e.key === "Tab") {
          if (e.shiftKey && i === 0) {
            e.preventDefault();
            C.focus(panelItem.trigger);
          } else if (!e.shiftKey && i === links.length - 1) {
            var after = tops[tops.indexOf(panelItem.trigger) + 1];
            if (after) {
              e.preventDefault();
              close(st);
              C.focus(after);
            }
          }
          return;
        }
        var map = { ArrowDown: "ArrowDown", ArrowRight: "ArrowDown", ArrowUp: "ArrowUp", ArrowLeft: "ArrowUp", Home: "Home", End: "End" };
        if (map[e.key]) C.roving({ key: map[e.key], preventDefault: function () { e.preventDefault(); } }, links, target, { orientation: "vertical", loop: false });
      }
    }
    st.root.addEventListener("keydown", onKey);
    st.root.addEventListener("focusout", function (e) {
      var to = e.relatedTarget;
      if (st.open && to && !st.root.contains(to)) close(st);
    });
  }

  C.register("navigation-menu", function (root) {
    C.claim(root, '[data-slot="navigation-menu"]', "navigation-menu").forEach(setup);
  });

  document.addEventListener(
    "pointerdown",
    function (e) {
      all.forEach(function (st) {
        if (st.open && !st.root.contains(e.target)) close(st);
      });
    },
    true
  );
})(window.Castanet);
