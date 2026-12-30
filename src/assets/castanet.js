/*! Castanet UI v0.1.0 | MIT License | contains behaviour ported from Radix UI, Base UI, cmdk,
 *  command-score, sonner, input-otp, React DayPicker, react-resizable-panels, Embla Carousel and Recharts
 *  (all MIT); see THIRD_PARTY_NOTICES.md in the castanet-ui repository */
(function () {
if (window.Castanet && window.Castanet.__core) return;

/* ---- js/00-core.js ---- */
/*
 * Castanet UI core: component registry, init, and the helpers components share.
 * Vanilla, no dependencies, CSP-safe (no inline handlers, no eval).
 *
 * Contract for component files (js/<name>.js), see docs/CONVENTIONS.md:
 *
 *   Castanet.register("my-thing", function (root) {
 *     Castanet.claim(root, "[data-slot=my-thing]", "my-thing").forEach(setup);
 *   });
 *
 * - Castanet.init(root) runs every registered init over `root` (default: document). It runs
 *   automatically on DOMContentLoaded; call it again after inserting HTML.
 * - Castanet.claim(...) returns only elements not yet set up for that name, so init is
 *   idempotent per element.
 * - Prefer delegated document listeners (installed once) for triggers, so swapped-in HTML
 *   works without re-init.
 */
(function () {
  "use strict";
  if (window.Castanet && window.Castanet.__core) return;

  var C = (window.Castanet = window.Castanet || {});
  C.__core = true;
  C.version = "0.1.0";

  // ---------------------------------------------------------------- registry

  var registry = [];
  var claimed = new WeakMap();
  var ready = document.readyState !== "loading";

  function run(entry, root) {
    try {
      entry.fn(root);
    } catch (err) {
      console.error("castanet: init of " + entry.name + " failed", err);
    }
  }

  /** Registers `fn(root)` under `name`; runs it at once if the document is ready. */
  C.register = function (name, fn) {
    var entry = { name: name, fn: fn };
    registry.push(entry);
    if (ready) run(entry, document);
  };

  /** Runs every registered init over `root` (an element or the document). */
  C.init = function (root) {
    root = root || document;
    for (var i = 0; i < registry.length; i++) run(registry[i], root);
  };

  /** Elements matching `selector` in `root` (and `root` itself) not yet claimed for `name`. */
  C.claim = function (root, selector, name) {
    root = root || document;
    var found = [];
    if (root.nodeType === 1 && root.matches(selector)) found.push(root);
    var list = root.querySelectorAll(selector);
    for (var i = 0; i < list.length; i++) found.push(list[i]);
    return found.filter(function (el) {
      var names = claimed.get(el);
      if (!names) claimed.set(el, (names = {}));
      if (names[name]) return false;
      names[name] = true;
      return true;
    });
  };

  if (!ready) {
    document.addEventListener("DOMContentLoaded", function () {
      ready = true;
      C.init(document);
    });
  }

  // ---------------------------------------------------------------- small utils

  var uid = 0;
  /** A fresh id `<prefix>-<n>` that is not in the document. */
  C.uid = function (prefix) {
    var id;
    do {
      id = (prefix || "castanet") + "-" + ++uid;
    } while (document.getElementById(id));
    return id;
  };

  /** Ensures `el` has an id; returns it. */
  C.ensureId = function (el, prefix) {
    if (!el.id) el.id = C.uid(prefix);
    return el.id;
  };

  /**
   * Gives `el` (e.g. a listbox) the accessible name of `source` (its trigger or input) when `el` has
   * none: `source`'s aria-labelledby, else its first <label>, else its aria-label.
   */
  C.nameFrom = function (el, source) {
    if (!el || !source || el.hasAttribute("aria-labelledby") || el.hasAttribute("aria-label")) return;
    var by = source.getAttribute("aria-labelledby");
    var label = source.labels && source.labels[0];
    if (by) el.setAttribute("aria-labelledby", by);
    else if (label) el.setAttribute("aria-labelledby", C.ensureId(label, "castanet-label"));
    else if (source.hasAttribute("aria-label")) el.setAttribute("aria-label", source.getAttribute("aria-label"));
  };

  /** Dispatches a bubbling CustomEvent; returns false if a listener called preventDefault. */
  C.emit = function (el, type, detail, cancelable) {
    return el.dispatchEvent(new CustomEvent(type, { bubbles: true, cancelable: !!cancelable, detail: detail }));
  };

  C.isDisabled = function (el) {
    return el.hasAttribute("disabled") || el.hasAttribute("data-disabled") || el.getAttribute("aria-disabled") === "true";
  };

  /**
   * Mirrors the checked state of native inputs matching `selector` into Radix's data-state:
   * "checked" | "unchecked" ("indeterminate" for a checkbox whose .indeterminate is set). Syncs on
   * every change (a radio re-syncs all, since its siblings get no change event), then calls
   * onChange(el); and after a form reset. Returns syncAll(root) for the component's init.
   * Code that sets .checked itself should dispatch a "change" event (or call Castanet.init).
   */
  C.syncChecked = function (selector, onChange) {
    function sync(el) {
      el.setAttribute("data-state", el.indeterminate ? "indeterminate" : el.checked ? "checked" : "unchecked");
    }
    function syncAll(root) {
      root = root || document;
      if (root.nodeType === 1 && root.matches(selector)) sync(root);
      Array.prototype.forEach.call(root.querySelectorAll(selector), sync);
    }
    document.addEventListener("change", function (e) {
      var el = e.target;
      if (!el || !el.matches || !el.matches(selector)) return;
      if (el.type === "radio") syncAll(document);
      else sync(el);
      if (onChange) onChange(el);
    });
    document.addEventListener("reset", function () {
      setTimeout(function () {
        syncAll(document);
      }, 0);
    });
    return syncAll;
  };

  /**
   * Returns `url` unchanged if it is safe for href/src, otherwise "#": rejects the javascript:,
   * vbscript: and data: schemes, ignoring case, whitespace and control characters (as browsers
   * do). The JS twin of castanet::core::safe_url.
   */
  C.safeUrl = function (url) {
    var u = String(url);
    var m = /^([^:/?#]*):/.exec(u.replace(/[\s\u0000-\u001f]/g, ""));
    return m && /^(javascript|vbscript|data)$/i.test(m[1]) ? "#" : u;
  };

  // ---------------------------------------------------------------- state + animation

  var stateToken = new WeakMap();

  /**
   * Sets data-state="open"|"closed" on `el` (and the optional extra elements, e.g. a trigger).
   * For "closed" it waits for the exit animations shadcn's classes start (animate-out ...) on
   * the element itself and its pseudo-elements such as ::backdrop. Resolves to true if the
   * state is still the one requested (false if it changed meanwhile, e.g. re-opened).
   */
  C.setState = function (el, state, also) {
    var token = {};
    stateToken.set(el, token);
    el.setAttribute("data-state", state);
    (also || []).forEach(function (o) {
      if (o) o.setAttribute("data-state", state);
    });
    if (state !== "closed" || typeof el.getAnimations !== "function") return Promise.resolve(true);
    var anims = el.getAnimations({ subtree: true }).filter(function (a) {
      var fx = a.effect;
      if (!fx || fx.target !== el) return false; // own animations and own pseudo-elements only
      var end = fx.getComputedTiming().endTime;
      return isFinite(end) && end > 0;
    });
    var done = anims.length
      ? Promise.all(anims.map(function (a) { return a.finished.catch(function () {}); }))
      : Promise.resolve();
    var timeout = new Promise(function (resolve) { setTimeout(resolve, 1000); });
    return Promise.race([done, timeout]).then(function () {
      return stateToken.get(el) === token;
    });
  };

  // ---------------------------------------------------------------- positioning

  function num(v, d) {
    var n = parseFloat(v);
    return isFinite(n) ? n : d;
  }
  var OPPOSITE = { top: "bottom", bottom: "top", left: "right", right: "left" };

  /**
   * Places fixed-position `content` next to `anchor` (both elements), like Radix's Popper:
   *   opts.side "top"|"right"|"bottom"|"left" (default bottom), opts.align "start"|"center"|"end"
   *   (default center), opts.sideOffset / opts.alignOffset in px, opts.padding (collision
   *   padding, default 8), opts.prefix: also set --<prefix>-available-height etc.
   * Flips to the opposite side when the preferred one has less room, then shifts along the
   * anchor so the content stays inside the viewport. Sets data-side / data-align, top/left, and
   * the CSS variables --castanet-available-width/height, --castanet-transform-origin,
   * --castanet-anchor-width/height (plus the Radix-named copies). Returns {side, align}.
   */
  C.position = function (content, anchor, opts) {
    opts = opts || {};
    var side = opts.side || "bottom";
    var align = opts.align || "center";
    var off = num(opts.sideOffset, 0);
    var aoff = num(opts.alignOffset, 0);
    var pad = num(opts.padding, 8);
    var vw = document.documentElement.clientWidth;
    var vh = document.documentElement.clientHeight;
    var a = anchor.getBoundingClientRect();
    var style = content.style;

    style.position = "fixed";
    style.top = "0px";
    style.left = "0px";
    var w = content.offsetWidth;
    var h = content.offsetHeight;

    var space = {
      top: a.top - off - pad,
      bottom: vh - a.bottom - off - pad,
      left: a.left - off - pad,
      right: vw - a.right - off - pad,
    };
    var vertical = side === "top" || side === "bottom";
    var need = vertical ? h : w;
    if (need > space[side] && space[OPPOSITE[side]] > space[side]) side = OPPOSITE[side];
    vertical = side === "top" || side === "bottom";

    var availH = vertical ? Math.max(0, space[side]) : Math.max(0, vh - 2 * pad);
    var availW = vertical ? Math.max(0, vw - 2 * pad) : Math.max(0, space[side]);
    var origin =
      side === "bottom" ? (align === "start" ? "0% 0%" : align === "end" ? "100% 0%" : "50% 0%")
      : side === "top" ? (align === "start" ? "0% 100%" : align === "end" ? "100% 100%" : "50% 100%")
      : side === "right" ? (align === "start" ? "0% 0%" : align === "end" ? "0% 100%" : "0% 50%")
      : align === "start" ? "100% 0%" : align === "end" ? "100% 100%" : "100% 50%";
    var vars = {
      "available-height": availH + "px",
      "available-width": availW + "px",
      "transform-origin": origin,
      "anchor-width": a.width + "px",
      "anchor-height": a.height + "px",
    };
    Object.keys(vars).forEach(function (k) {
      style.setProperty("--castanet-" + k, vars[k]);
      style.setProperty("--radix-popper-" + k, vars[k]);
      if (opts.prefix) style.setProperty("--" + opts.prefix + "-" + k, vars[k]);
    });
    // The available size may have shrunk the content: measure again.
    w = content.offsetWidth;
    h = content.offsetHeight;

    var x, y;
    if (vertical) {
      y = side === "bottom" ? a.bottom + off : a.top - off - h;
      x = align === "start" ? a.left + aoff : align === "end" ? a.right - w - aoff : a.left + (a.width - w) / 2;
      x = Math.min(Math.max(x, pad), Math.max(pad, vw - w - pad));
    } else {
      x = side === "right" ? a.right + off : a.left - off - w;
      y = align === "start" ? a.top + aoff : align === "end" ? a.bottom - h - aoff : a.top + (a.height - h) / 2;
      y = Math.min(Math.max(y, pad), Math.max(pad, vh - h - pad));
    }
    style.left = Math.round(x) + "px";
    style.top = Math.round(y) + "px";
    content.setAttribute("data-side", side);
    content.setAttribute("data-align", align);
    return { side: side, align: align };
  };

  // ---------------------------------------------------------------- floating content

  /**
   * Shared plumbing for floating [popover=manual] content (popover, hover card, tooltip and the
   * menus of C.menuTree); placement itself is C.position.
   *   C.floating.show(el)        showPopover() (hidden=false where the popover API is missing).
   *   C.floating.hide(el, also)  data-state="closed" on `el` (and `also`), then hidePopover()
   *                              once the exit animation is done, unless it was reopened
   *                              meanwhile. Returns C.setState's promise.
   *   C.floating.follow(isActive, place, ignore)
   *                              on resize and on scroll (except scrolls inside an element
   *                              matching the selector `ignore`), calls place() at most once per
   *                              frame while isActive() is true.
   */
  C.floating = {
    show: function (el) {
      if (typeof el.showPopover === "function") {
        if (!el.matches(":popover-open")) el.showPopover();
      } else {
        el.hidden = false;
      }
    },
    hide: function (el, also) {
      return C.setState(el, "closed", also).then(function (still) {
        if (!still) return still;
        if (typeof el.hidePopover === "function") {
          if (el.matches(":popover-open")) el.hidePopover();
        } else {
          el.hidden = true;
        }
        return still;
      });
    },
    follow: function (isActive, place, ignore) {
      var frame = 0;
      function reposition(e) {
        if (!isActive()) return;
        if (ignore && e && e.type === "scroll" && e.target && e.target.nodeType === 1 && e.target.closest(ignore)) return;
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(place);
      }
      window.addEventListener("resize", reposition);
      document.addEventListener("scroll", reposition, true);
    },
  };

  /**
   * C.isClippedOut(el): true when nothing of `el` is visible: its box lies wholly outside the
   * viewport or outside an ancestor that clips its overflow (a scroll container, overflow
   * hidden/clip). Used to dismiss floating content whose anchor was scrolled away.
   */
  C.isClippedOut = function (el) {
    var r = el.getBoundingClientRect();
    var left = Math.max(r.left, 0), top = Math.max(r.top, 0);
    var right = Math.min(r.right, window.innerWidth), bottom = Math.min(r.bottom, window.innerHeight);
    for (var p = el.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
      var cs = getComputedStyle(p);
      if (cs.overflowX === "visible" && cs.overflowY === "visible") continue;
      var pr = p.getBoundingClientRect();
      if (cs.overflowX !== "visible") { left = Math.max(left, pr.left); right = Math.min(right, pr.right); }
      if (cs.overflowY !== "visible") { top = Math.max(top, pr.top); bottom = Math.min(bottom, pr.bottom); }
    }
    return right - left <= 0 || bottom - top <= 0;
  };

  // ---------------------------------------------------------------- focus

  var FOCUSABLE =
    'a[href], area[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), iframe, [contenteditable=""], [contenteditable="true"], [tabindex]';

  /** Tabbable descendants of `container` in DOM order (visible, tabindex >= 0). */
  C.focusable = function (container) {
    return Array.prototype.filter.call(container.querySelectorAll(FOCUSABLE), function (el) {
      if (el.tabIndex < 0 || el.closest("[inert]")) return false;
      return el.getClientRects().length > 0;
    });
  };

  /** Focuses `el` without scrolling the page. */
  C.focus = function (el) {
    if (el && typeof el.focus === "function") el.focus({ preventScroll: true });
  };

  /**
   * Keeps Tab / Shift+Tab inside `container`. Returns a function that releases the trap.
   */
  C.trapFocus = function (container) {
    function onKey(e) {
      if (e.key !== "Tab") return;
      var items = C.focusable(container);
      if (!items.length) {
        e.preventDefault();
        return;
      }
      var first = items[0];
      var last = items[items.length - 1];
      var active = document.activeElement;
      if (e.shiftKey && (active === first || !container.contains(active))) {
        e.preventDefault();
        C.focus(last);
      } else if (!e.shiftKey && (active === last || !container.contains(active))) {
        e.preventDefault();
        C.focus(first);
      }
    }
    container.addEventListener("keydown", onKey);
    return function () {
      container.removeEventListener("keydown", onKey);
    };
  };

  /** Remembers the focused element; the returned function focuses it again (if still there). */
  C.returnFocus = function (fallback) {
    var prev = document.activeElement;
    return function () {
      var target = prev && prev !== document.body && prev.isConnected ? prev : fallback;
      C.focus(target);
    };
  };

  /**
   * Roving focus: for an arrow/Home/End key, focuses and returns the next item of `items`
   * (an array) after `current`, or null if the key is not a navigation key.
   *   opts.orientation "vertical" (↑↓, default) | "horizontal" (←→) | "both"; opts.loop (false).
   */
  C.roving = function (e, items, current, opts) {
    opts = opts || {};
    var o = opts.orientation || "vertical";
    var next = o !== "horizontal" ? "ArrowDown" : "ArrowRight";
    var prev = o !== "horizontal" ? "ArrowUp" : "ArrowLeft";
    var i = items.indexOf(current);
    var target = null;
    if (!items.length) return null;
    if (e.key === next || (o === "both" && e.key === "ArrowRight")) {
      target = i < 0 ? items[0] : i + 1 < items.length ? items[i + 1] : opts.loop ? items[0] : items[i];
    } else if (e.key === prev || (o === "both" && e.key === "ArrowLeft")) {
      target = i < 0 ? items[items.length - 1] : i > 0 ? items[i - 1] : opts.loop ? items[items.length - 1] : items[i];
    } else if (e.key === "Home" || e.key === "PageUp") {
      target = items[0];
    } else if (e.key === "End" || e.key === "PageDown") {
      target = items[items.length - 1];
    } else {
      return null;
    }
    e.preventDefault();
    C.focus(target);
    return target;
  };

  /**
   * Typeahead, as in Radix menus: returns a function (e, items, current) that, for a printable
   * key, focuses and returns the next item whose text starts with what was typed in the last
   * second (repeating one letter cycles through matches), else returns null.
   */
  C.typeahead = function (getText) {
    var buffer = "";
    var timer = 0;
    getText =
      getText ||
      function (el) {
        return (el.getAttribute("data-text-value") || el.textContent || "").trim();
      };
    return function (e, items, current) {
      if (e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey) return null;
      if (e.key === " " && !buffer) return null;
      clearTimeout(timer);
      timer = setTimeout(function () { buffer = ""; }, 1000);
      buffer += e.key.toLowerCase();
      var search = buffer;
      var same = search.split("").every(function (ch) { return ch === search[0]; });
      if (same) search = search[0];
      // Search from the current item onwards (wrapping); a one-letter search skips the current
      // item so that repeating the letter cycles.
      var start = Math.max(0, items.indexOf(current));
      var ordered = items.slice(start).concat(items.slice(0, start));
      if (search.length === 1) {
        ordered = ordered.filter(function (it) { return it !== current; });
      }
      for (var i = 0; i < ordered.length; i++) {
        if (getText(ordered[i]).toLowerCase().indexOf(search) === 0) {
          e.preventDefault();
          C.focus(ordered[i]);
          return ordered[i];
        }
      }
      return null;
    };
  };

  // ---------------------------------------------------------------- menus

  var MENU_ITEM = '[role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"]';

  /**
   * C.menuTree(cfg) → { register, registerSubs, open, close, closeAll, isOpen, rootOf, menuOf,
   * openRoots, state }. One engine per component kind.
   *   cfg.prefix       popper CSS variable prefix, e.g. "radix-context-menu-content"
   *   cfg.slot         slot prefix for submenus, e.g. "context-menu" (→ context-menu-sub …)
   *   cfg.onArrow(rootMenu, dir, e)  ← / → that no submenu handles (menubar switches menus)
   *   cfg.refocus(rootMenu, st)       focus after Esc / select (default: the trigger)
   *   cfg.keepOpen(target, rootMenu)  true if a pointerdown on target must not dismiss
   *   cfg.onClose(rootMenu)           after a root menu starts closing
   */
  C.menuTree = function (cfg) {
    var menus = new WeakMap();
    var subOf = new WeakMap();
    var roots = [];

    function menuOf(el) {
      return el.closest('[role="menu"]');
    }
    function itemsOf(menu) {
      return Array.prototype.filter.call(menu.querySelectorAll(MENU_ITEM), function (it) {
        return menuOf(it) === menu && !C.isDisabled(it);
      });
    }
    function isOpen(menu) {
      return menu.getAttribute("data-state") === "open";
    }
    function rootOf(menu) {
      var st = menus.get(menu);
      while (st && st.parent) {
        menu = st.parent;
        st = menus.get(menu);
      }
      return menu;
    }
    function currentItem(menu) {
      var a = document.activeElement;
      return a && a.matches && a.matches(MENU_ITEM) && menuOf(a) === menu ? a : null;
    }
    function prefs(menu) {
      return {
        side: menu.getAttribute("data-side") || "bottom",
        align: menu.getAttribute("data-align") || "center",
        sideOffset: parseFloat(menu.getAttribute("data-side-offset")) || 0,
        alignOffset: parseFloat(menu.getAttribute("data-align-offset")) || 0,
      };
    }
    function place(menu) {
      var st = menus.get(menu);
      var p = st.prefs;
      C.position(menu, st.anchor, {
        side: p.side,
        align: p.align,
        sideOffset: p.sideOffset,
        alignOffset: p.alignOffset,
        prefix: cfg.prefix,
      });
    }
    function focusIn(menu, where) {
      var items = itemsOf(menu);
      if (where === "first" && items.length) C.focus(items[0]);
      else if (where === "last" && items.length) C.focus(items[items.length - 1]);
      else if (where) C.focus(menu);
    }

    function open(menu, where) {
      var st = menus.get(menu);
      if (!st) return;
      if (isOpen(menu)) {
        place(menu);
        if (where) focusIn(menu, where);
        return;
      }
      if (!st.parent) {
        roots.slice().forEach(function (m) {
          if (m !== menu) close(m);
        });
        roots.push(menu);
      } else {
        var pst = menus.get(st.parent);
        if (pst.sub && pst.sub !== menu) close(pst.sub);
        pst.sub = menu;
      }
      C.floating.show(menu);
      if (st.trigger.hasAttribute("aria-haspopup")) st.trigger.setAttribute("aria-expanded", "true");
      C.setState(menu, "open", [st.trigger]);
      place(menu);
      if (st.parent) {
        // The parent may still be zooming in, which skews the trigger's rect: place again after.
        Promise.all(st.parent.getAnimations().map(function (a) { return a.finished.catch(function () {}); })).then(function () {
          if (isOpen(menu)) place(menu);
        });
      }
      focusIn(menu, where);
      C.emit(menu, "castanet:open", { trigger: st.trigger });
    }

    function close(menu, refocus) {
      var st = menus.get(menu);
      if (!st || !isOpen(menu)) return;
      clearTimeout(st.timer);
      if (st.sub) close(st.sub);
      st.sub = null;
      if (st.parent) {
        var pst = menus.get(st.parent);
        if (pst && pst.sub === menu) pst.sub = null;
      } else {
        roots = roots.filter(function (m) { return m !== menu; });
      }
      if (st.trigger.hasAttribute("aria-haspopup")) st.trigger.setAttribute("aria-expanded", "false");
      C.floating.hide(menu, [st.trigger]);
      if (refocus) {
        if (!st.parent && cfg.refocus) cfg.refocus(menu, st);
        else C.focus(st.trigger);
      }
      C.emit(menu, "castanet:close", { trigger: st.trigger });
      if (!st.parent && cfg.onClose) cfg.onClose(menu);
    }

    function closeAll(menu, refocus) {
      close(rootOf(menu), refocus);
    }

    function select(item) {
      var role = item.getAttribute("role");
      if (role === "menuitemcheckbox") {
        var on = item.getAttribute("aria-checked") !== "true";
        item.setAttribute("aria-checked", on ? "true" : "false");
        item.setAttribute("data-state", on ? "checked" : "unchecked");
        C.emit(item, "castanet:checked-change", { checked: on });
      } else if (role === "menuitemradio") {
        var group = item.closest('[role="group"]') || menuOf(item);
        Array.prototype.forEach.call(group.querySelectorAll('[role="menuitemradio"]'), function (r) {
          var me = r === item;
          r.setAttribute("aria-checked", me ? "true" : "false");
          r.setAttribute("data-state", me ? "checked" : "unchecked");
        });
        C.emit(item, "castanet:checked-change", { checked: true, value: item.getAttribute("data-value") });
      }
      if (C.emit(item, "castanet:select", { value: item.getAttribute("data-value") }, true)) {
        closeAll(menuOf(item), true);
      }
    }

    function setupMenu(menu) {
      var st = menus.get(menu);

      menu.addEventListener("keydown", function (e) {
        var target = e.target;
        if (target !== menu && menuOf(target) !== menu) return; // a nested submenu handles it
        var items = itemsOf(menu);
        var cur = currentItem(menu);
        switch (e.key) {
          case "Escape":
            e.preventDefault();
            e.stopPropagation();
            closeAll(menu, true);
            return;
          case "Tab":
            e.preventDefault();
            closeAll(menu, true);
            return;
          case "ArrowRight":
            if (cur && subOf.get(cur)) {
              e.preventDefault();
              open(subOf.get(cur), "first");
            } else if (cfg.onArrow) {
              e.preventDefault();
              cfg.onArrow(rootOf(menu), 1, e);
            }
            return;
          case "ArrowLeft":
            e.preventDefault();
            if (st.parent) {
              close(menu);
              C.focus(st.trigger);
            } else if (cfg.onArrow) {
              cfg.onArrow(menu, -1, e);
            }
            return;
          case "Enter":
          case " ":
            if (cur) {
              e.preventDefault();
              if (subOf.get(cur)) open(subOf.get(cur), "first");
              else cur.click();
            }
            return;
        }
        if (!C.roving(e, items, cur, { orientation: "vertical", loop: false })) st.typeahead(e, items, cur);
      });

      menu.addEventListener("click", function (e) {
        var item = e.target.closest(MENU_ITEM);
        if (!item || menuOf(item) !== menu) return;
        if (C.isDisabled(item)) {
          e.preventDefault();
          return;
        }
        var sub = subOf.get(item);
        if (sub) {
          open(sub, e.detail === 0 ? "first" : null);
          return;
        }
        select(item);
      });

      // No native context menu on top of ours.
      menu.addEventListener("contextmenu", function (e) {
        e.preventDefault();
      });

      menu.addEventListener("pointermove", function (e) {
        if (e.pointerType && e.pointerType !== "mouse") return;
        var item = e.target.closest(MENU_ITEM);
        if (!item || menuOf(item) !== menu) return;
        if (st.parent) clearTimeout(menus.get(st.parent).timer);
        clearTimeout(st.timer);
        if (C.isDisabled(item)) return;
        if (document.activeElement !== item) C.focus(item);
        var sub = subOf.get(item);
        if (sub) {
          if (!isOpen(sub)) open(sub, null);
        } else if (st.sub) {
          var pending = st.sub;
          st.timer = setTimeout(function () {
            if (st.sub === pending) close(pending);
          }, 200);
        }
      });
    }

    /** Registers a menu element with its trigger (or a virtual anchor) and parent menu. */
    function register(menu, trigger, parent, anchor) {
      C.ensureId(menu, "castanet-menu");
      // Menus may be rendered popover="auto" so they open, close on Esc and light-dismiss without
      // JS; from here on the engine opens, places and dismisses them itself.
      if (menu.hasAttribute("popover") && menu.getAttribute("popover") !== "manual") menu.setAttribute("popover", "manual");
      if (trigger.hasAttribute("aria-haspopup")) {
        C.ensureId(trigger, "castanet-menu-trigger");
        trigger.setAttribute("aria-controls", menu.id);
        if (!menu.hasAttribute("aria-labelledby")) menu.setAttribute("aria-labelledby", trigger.id);
      }
      menus.set(menu, {
        anchor: anchor || trigger,
        trigger: trigger,
        parent: parent,
        prefs: prefs(menu),
        typeahead: C.typeahead(),
        sub: null,
        timer: 0,
        restore: null,
      });
      setupMenu(menu);
      return menus.get(menu);
    }

    /** Registers every [data-slot=<slot>-sub] inside `container`. */
    function registerSubs(container) {
      Array.prototype.forEach.call(container.querySelectorAll('[data-slot="' + cfg.slot + '-sub"]'), function (sub) {
        var t = sub.querySelector('[data-slot="' + cfg.slot + '-sub-trigger"]');
        var c = sub.querySelector('[data-slot="' + cfg.slot + '-sub-content"]');
        if (!t || !c || menuOf(t) === c || menus.has(c)) return;
        subOf.set(t, c);
        register(c, t, menuOf(t));
      });
    }

    document.addEventListener(
      "pointerdown",
      function (e) {
        roots.slice().forEach(function (menu) {
          var st = menus.get(menu);
          var m = menu;
          while (m) {
            if (m.contains(e.target)) return;
            m = menus.get(m).sub;
          }
          if (cfg.keepOpen ? cfg.keepOpen(e.target, menu, e) : st.trigger.contains(e.target)) return;
          close(menu, false);
        });
      },
      true
    );

    C.floating.follow(
      function () { return roots.length > 0; },
      function () {
        roots.slice().forEach(function (menu) {
          // A menu whose trigger has been scrolled out of view (out of its scroll container or
          // the viewport) closes instead of floating over unrelated content.
          var anchor = menus.get(menu).anchor;
          if (anchor && anchor.nodeType === 1 && C.isClippedOut(anchor)) {
            close(menu, false);
            return;
          }
          var m = menu;
          while (m && isOpen(m)) {
            place(m);
            m = menus.get(m).sub;
          }
        });
      },
      '[role="menu"]'
    );

    return {
      register: register,
      registerSubs: registerSubs,
      open: open,
      close: close,
      closeAll: closeAll,
      isOpen: isOpen,
      rootOf: rootOf,
      menuOf: menuOf,
      state: function (menu) { return menus.get(menu); },
      openRoots: function () { return roots.slice(); },
    };
  };

  // ---------------------------------------------------------------- theme

  /**
   * Light/dark theme. The choice ("light" | "dark" | "system") is stored in localStorage under
   * <html data-castanet-theme-key="..."> (default "castanet.theme"). "dark" puts `.dark` on <html>,
   * "light" puts `.light`, "system" removes both (the CSS then follows prefers-color-scheme).
   * Any [data-castanet-theme-toggle] flips light/dark; [data-castanet-theme-set="light|dark|system"]
   * sets a mode. Toggles get aria-pressed="true" while dark.
   */
  var html = document.documentElement;
  var media = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  C.theme = {
    key: function () {
      return html.getAttribute("data-castanet-theme-key") || "castanet.theme";
    },
    get: function () {
      try {
        var v = localStorage.getItem(C.theme.key());
        return v === "light" || v === "dark" ? v : "system";
      } catch (e) {
        return "system";
      }
    },
    /** The theme in effect: "light" or "dark". */
    resolved: function () {
      if (html.classList.contains("dark")) return "dark";
      if (html.classList.contains("light")) return "light";
      return media && media.matches ? "dark" : "light";
    },
    set: function (mode) {
      try {
        if (mode === "light" || mode === "dark") localStorage.setItem(C.theme.key(), mode);
        else localStorage.removeItem(C.theme.key());
      } catch (e) {
        /* storage unavailable: apply for this page only */
      }
      apply(mode);
    },
    toggle: function () {
      C.theme.set(C.theme.resolved() === "dark" ? "light" : "dark");
    },
  };
  function apply(mode) {
    html.classList.toggle("dark", mode === "dark");
    html.classList.toggle("light", mode === "light");
    var dark = C.theme.resolved() === "dark";
    var toggles = document.querySelectorAll("[data-castanet-theme-toggle]");
    for (var i = 0; i < toggles.length; i++) toggles[i].setAttribute("aria-pressed", dark ? "true" : "false");
    C.emit(html, "castanet:theme-change", { mode: mode, resolved: dark ? "dark" : "light" });
  }
  // Apply before first paint when loaded in <head>.
  if (C.theme.get() !== "system") apply(C.theme.get());
  C.register("theme", function () {
    apply(C.theme.get());
  });
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-castanet-theme-toggle], [data-castanet-theme-set]");
    if (!t) return;
    var set = t.getAttribute("data-castanet-theme-set");
    if (set) C.theme.set(set);
    else C.theme.toggle();
  });

  // ---------------------------------------------------------------- modal (<dialog>)

  /**
   * Shared controller for native modal <dialog data-castanet-modal> elements (dialog, alert
   * dialog, sheet, drawer). Opening: showModal(), data-state=open, focus the first focusable
   * (or [autofocus]), trap Tab. Closing (Esc, backdrop click unless
   * data-castanet-outside-close="false", any [data-castanet-close] inside, or C.modal.close):
   * data-state=closed, wait for the exit animation, close(), return focus to the opener.
   * Openers: [data-castanet-open="<dialog id>"], or an empty value inside [data-castanet-root].
   * Events on the dialog: castanet:open, castanet:close.
   */
  var modalState = new WeakMap();

  function triggersOf(dialog) {
    if (!dialog.id) return [];
    return Array.prototype.slice.call(document.querySelectorAll('[data-castanet-open="' + CSS.escape(dialog.id) + '"]'));
  }

  // Opening marks only the opener (several triggers may share one dialog by id; without an opener,
  // all of them); closing resets every trigger.
  function setExpanded(dialog, open, opener) {
    var list = open && opener ? [opener] : triggersOf(dialog).concat(opener ? [opener] : []);
    list.forEach(function (t) {
      if (t.hasAttribute("aria-expanded")) t.setAttribute("aria-expanded", open ? "true" : "false");
      if (t.hasAttribute("data-state")) t.setAttribute("data-state", open ? "open" : "closed");
    });
  }

  function labelFromSlots(dialog) {
    if (!dialog.hasAttribute("aria-labelledby")) {
      var title = dialog.querySelector('[data-slot$="-title"]');
      if (title) dialog.setAttribute("aria-labelledby", C.ensureId(title, "castanet-title"));
    }
    if (!dialog.hasAttribute("aria-describedby")) {
      var desc = dialog.querySelector('[data-slot$="-description"]');
      if (desc) dialog.setAttribute("aria-describedby", C.ensureId(desc, "castanet-description"));
    }
  }

  C.modal = {
    bind: function (dialog) {
      if (modalState.has(dialog)) return;
      modalState.set(dialog, {});
      labelFromSlots(dialog);
      dialog.addEventListener("cancel", function (e) {
        e.preventDefault();
        C.modal.close(dialog);
      });
      dialog.addEventListener("close", function () {
        finish(dialog);
      });
      // <form method="dialog"> inside: close with the exit animation instead of at once.
      dialog.addEventListener("submit", function (e) {
        var form = e.target;
        if (e.defaultPrevented || !form || (form.getAttribute("method") || "").toLowerCase() !== "dialog") return;
        if (form.closest("dialog") !== dialog) return;
        e.preventDefault();
        C.modal.close(dialog, e.submitter && e.submitter.value ? e.submitter.value : "");
      });
      dialog.addEventListener("click", function (e) {
        var closer = e.target.closest("[data-castanet-close]");
        if (closer && dialog.contains(closer) && closer.closest("dialog") === dialog) {
          e.preventDefault();
          C.modal.close(dialog);
          return;
        }
        if (e.target !== dialog || dialog.getAttribute("data-castanet-outside-close") === "false") return;
        var r = dialog.getBoundingClientRect();
        var inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
        if (!inside && (e.clientX || e.clientY)) C.modal.close(dialog);
      });
    },

    open: function (dialog, opener) {
      C.modal.bind(dialog);
      var st = modalState.get(dialog);
      if (dialog.open && dialog.getAttribute("data-state") === "open") return;
      st.restore = C.returnFocus(opener);
      st.opener = opener || null;
      if (!dialog.open) dialog.showModal();
      C.setState(dialog, "open");
      setExpanded(dialog, true, opener);
      if (st.release) st.release();
      st.release = C.trapFocus(dialog);
      var first = dialog.querySelector("[autofocus]") || C.focusable(dialog)[0] || dialog;
      if (first === dialog && !dialog.hasAttribute("tabindex")) dialog.setAttribute("tabindex", "-1");
      C.focus(first);
      C.emit(dialog, "castanet:open", { opener: opener || null });
    },

    close: function (dialog, returnValue) {
      if (!dialog.open) return Promise.resolve();
      return C.setState(dialog, "closed").then(function (still) {
        if (still && dialog.open) dialog.close(returnValue);
      });
    },
  };

  function finish(dialog) {
    var st = modalState.get(dialog) || {};
    dialog.setAttribute("data-state", "closed");
    if (st.release) st.release();
    st.release = null;
    setExpanded(dialog, false, st.opener);
    if (st.restore) st.restore();
    st.restore = null;
    C.emit(dialog, "castanet:close", { returnValue: dialog.returnValue });
  }

  C.register("modal", function (root) {
    C.claim(root, "dialog[data-castanet-modal]", "modal").forEach(C.modal.bind);
  });

  document.addEventListener("click", function (e) {
    var opener = e.target.closest && e.target.closest("[data-castanet-open]");
    if (!opener || C.isDisabled(opener)) return;
    var id = opener.getAttribute("data-castanet-open");
    var dialog = id ? document.getElementById(id) : null;
    if (!dialog) {
      var scope = opener.closest("[data-castanet-root]");
      dialog = scope && scope.querySelector("dialog[data-castanet-modal]");
    }
    if (!dialog || dialog.tagName !== "DIALOG") return;
    e.preventDefault();
    C.modal.open(dialog, opener);
  });

  // ---------------------------------------------------------------- confirm (data-confirm)

  /**
   * Castanet.confirm({title, description, action, cancel, variant}) → Promise<boolean>.
   * Shows an alert dialog built with the dialog + button classes. Focus starts on Cancel
   * (as Radix AlertDialog); a backdrop click does not dismiss; Esc cancels.
   *
   * Declarative: data-confirm="Delete this item?" on a button, link or form asks first and only
   * then lets the click/submit through. Optional: data-confirm-description, data-confirm-action
   * (default: the control's own text, else "Continue"), data-confirm-cancel (default "Cancel"),
   * data-confirm-variant="destructive".
   */
  C.confirm = function (o) {
    o = o || {};
    return new Promise(function (resolve) {
      var d = document.createElement("dialog");
      d.className = "cn-dialog-content";
      d.setAttribute("role", "alertdialog");
      d.setAttribute("data-slot", "alert-dialog-content");
      d.setAttribute("data-state", "closed");
      d.setAttribute("data-castanet-modal", "");
      d.setAttribute("data-castanet-outside-close", "false");
      d.setAttribute("data-castanet-confirm", "");
      var header = el("div", "cn-dialog-header", "alert-dialog-header");
      header.appendChild(el("h2", "cn-dialog-title", "alert-dialog-title", o.title || "Are you sure?"));
      if (o.description) header.appendChild(el("p", "cn-dialog-description", "alert-dialog-description", o.description));
      var footer = el("div", "cn-dialog-footer", "alert-dialog-footer");
      var cancel = el("button", "cn-button", "button", o.cancel || "Cancel");
      cancel.type = "button";
      cancel.setAttribute("data-variant", "outline");
      cancel.setAttribute("data-size", "default");
      cancel.setAttribute("data-castanet-close", "");
      var ok = el("button", "cn-button", "button", o.action || "Continue");
      ok.type = "button";
      ok.setAttribute("data-variant", o.variant === "destructive" ? "destructive" : "default");
      ok.setAttribute("data-size", "default");
      footer.appendChild(cancel);
      footer.appendChild(ok);
      d.appendChild(header);
      d.appendChild(footer);
      document.body.appendChild(d);
      var answer = false;
      ok.addEventListener("click", function () {
        answer = true;
        C.modal.close(d);
      });
      d.addEventListener("castanet:close", function () {
        d.remove();
        resolve(answer);
      });
      C.modal.open(d, document.activeElement);
      C.focus(cancel);
    });
  };

  function el(tag, cls, slot, text) {
    var n = document.createElement(tag);
    n.className = cls;
    n.setAttribute("data-slot", slot);
    if (text) n.textContent = text;
    return n;
  }

  function confirmOptions(src, control) {
    var own = control && (control.getAttribute("aria-label") || control.textContent || "").trim();
    return {
      title: src.getAttribute("data-confirm"),
      description: src.getAttribute("data-confirm-description"),
      action: src.getAttribute("data-confirm-action") || own || "Continue",
      cancel: src.getAttribute("data-confirm-cancel") || "Cancel",
      variant: src.getAttribute("data-confirm-variant"),
    };
  }

  var confirmed = new WeakSet();

  document.addEventListener(
    "click",
    function (e) {
      var t = e.target.closest && e.target.closest("[data-confirm]");
      if (!t || t.tagName === "FORM" || confirmed.has(t)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      C.confirm(confirmOptions(t, t)).then(function (yes) {
        if (!yes) return;
        confirmed.add(t);
        try {
          t.click();
        } finally {
          confirmed.delete(t);
        }
      });
    },
    true
  );

  document.addEventListener(
    "submit",
    function (e) {
      var form = e.target;
      if (!form.hasAttribute || !form.hasAttribute("data-confirm") || confirmed.has(form)) return;
      e.preventDefault();
      var submitter = e.submitter || null;
      C.confirm(confirmOptions(form, submitter)).then(function (yes) {
        if (!yes) return;
        confirmed.add(form);
        try {
          if (form.requestSubmit) form.requestSubmit(submitter && submitter.form === form ? submitter : undefined);
          else form.submit();
        } finally {
          confirmed.delete(form);
        }
      });
    },
    true
  );
})();

/* ---- js/accordion.js ---- */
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

/* ---- js/alert_dialog.js ---- */
/*
 * Alert Dialog (port path B). Behaviour modelled on Radix UI's AlertDialog (MIT).
 *
 * The <dialog role="alertdialog" data-castanet-modal> is opened, closed and focus-trapped by the
 * shared modal controller (Castanet.modal in 00-core.js; the backdrop never dismisses it because
 * of data-castanet-outside-close="false"). This file only adds Radix's initial focus: on open,
 * focus moves to the Cancel button ([data-slot=alert-dialog-cancel]) unless an element inside has
 * [autofocus].
 */
(function (C) {
  "use strict";
  document.addEventListener("castanet:open", function (e) {
    var d = e.target;
    if (!d || d.tagName !== "DIALOG" || d.getAttribute("role") !== "alertdialog") return;
    if (d.querySelector("[autofocus]")) return;
    var cancel = d.querySelector('[data-slot="alert-dialog-cancel"]');
    if (cancel && cancel.closest("dialog") === d && !C.isDisabled(cancel)) C.focus(cancel);
  });
})(window.Castanet);

/* ---- js/aspect_ratio.js ---- */
/*
 * Aspect Ratio (port path A, plus this). The ratio is an inline style on the wrapper; this
 * applies the same `aspect-ratio` from data-ratio through the CSSOM, so it also holds where a
 * CSP blocks inline style attributes.
 */
(function (C) {
  "use strict";
  C.register("aspect-ratio", function (root) {
    C.claim(root, "[data-radix-aspect-ratio-wrapper][data-ratio]", "aspect-ratio").forEach(function (el) {
      var r = parseFloat(el.getAttribute("data-ratio"));
      if (r > 0 && isFinite(r)) el.style.aspectRatio = String(r);
    });
  });
})(window.Castanet);

/* ---- js/avatar.js ---- */
/*
 * Avatar (port path A, plus this). Behaviour modelled on Radix UI's Avatar (MIT): the fallback
 * shows until the image has loaded, and stays if it fails.
 *
 * Markup (src/avatar.rt): [data-slot=avatar] holding img[data-slot=avatar-image] stacked over
 * [data-slot=avatar-fallback]. This script sets `hidden` on an image that failed to load (or
 * has no src), so the fallback underneath shows instead of the broken-image glyph, and clears
 * it again when a new src loads.
 */
(function (C) {
  "use strict";
  var IMG = 'img[data-slot="avatar-image"]';

  function failed(img) {
    return !img.getAttribute("src") || (img.complete && img.naturalWidth === 0);
  }

  // error and load don't bubble: listen in the capture phase, once, for every avatar image.
  document.addEventListener(
    "error",
    function (e) {
      var t = e.target;
      if (t && t.matches && t.matches(IMG)) t.hidden = true;
    },
    true
  );
  document.addEventListener(
    "load",
    function (e) {
      var t = e.target;
      if (t && t.matches && t.matches(IMG)) t.hidden = false;
    },
    true
  );

  // Images that failed before this script ran (or before an HTML swap was initialised).
  C.register("avatar", function (root) {
    C.claim(root, IMG, "avatar").forEach(function (img) {
      if (failed(img)) img.hidden = true;
    });
  });
})(window.Castanet);

/* ---- js/calendar.js ---- */
/*
 * Calendar (port path C). Behaviour modelled on react-day-picker v9 (MIT), which shadcn's Calendar
 * wraps; keyboard per the WAI-ARIA APG date picker grid.
 *
 * Markup (src/calendar.rt): a [data-slot=calendar] root whose data attributes hold the whole state
 * (data-mode, data-month "YYYY-MM", data-selected "YYYY-MM-DD,...", data-range-from/-to, data-today,
 * data-week-starts-on, data-number-of-months, data-show-outside-days, data-show-week-number,
 * data-fixed-weeks, data-caption-layout, data-button-variant, data-disabled-dates /-before /-after
 * /-weekdays, data-start-month, data-end-month, data-required, data-output, data-close-popover,
 * data-input).
 * This script re-renders .cn-calendar-months from them with the same markup as the Rust code.
 *
 * - Previous / next buttons and the month / year dropdowns change the month.
 * - Click / Enter / Space on a day selects it: single toggles (unless data-required), multiple
 *   toggles each day, range picks a start then an end (react-day-picker's addToRange).
 * - Keys on a day: ← → ±1 day, ↑ ↓ ±1 week, Home / End start / end of week, PageUp / PageDown
 *   ±1 month (Shift: ±1 year); disabled days are skipped and leaving the shown months navigates.
 *   One day is in the tab order (roving tabindex); the focused day's cell gets data-focused.
 *
 * Castanet extras for shadcn's "date picker with input" (calendar-28):
 * - Date input: <input data-castanet-date-input> (or any input a calendar is bound to). Digits
 *   get their dashes as you type (2027 -> 2027-); on change 2027-1-5, 2027/1/5, 2027.1.5 and
 *   20270105 become 2027-01-05; a malformed, impossible (2027-02-30) or out-of-range (min / max
 *   attributes, ISO) value gets aria-invalid, the Field's data-invalid and an inline FieldError
 *   wired to aria-describedby, cleared once valid. A form submit normalises every date input and
 *   is stopped (first invalid focused) while one is invalid, before other submit handlers
 *   (data-confirm) run; a formnovalidate submitter skips the check. maxlength 10 unless set.
 *   data-castanet-date-input="quiet" formats and normalises but leaves messages to the app.
 * - data-input="<id>" on a single-mode calendar binds it to that input: a chosen day writes ISO
 *   into it (with input + change events), typing a complete date (YYYY-MM-DD or YYYYMMDD)
 *   selects it and shows its month (an invalid value on change clears the selection; one
 *   outside min / max is not selected, its bound's month is shown), the input's min / max
 *   disable the days outside, ArrowDown (or Alt+ArrowDown) in the input opens the calendar's
 *   popover on the selected day (focus on the popover itself when no day is enabled), focus
 *   returns to the input when the popover closes, and moving into the open calendar does not
 *   count as leaving the field (its message waits for the close). A hidden input-group addon holding the popover is shown (no-JS pages
 *   keep a plain text field).
 * API: Castanet.dateInput.attach(input), .check(input) -> "" or the message (shown),
 *   .parse(text) -> { iso, error } (iso "" for empty, null when invalid).
 */
(function (C) {
  "use strict";
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var SVG = '<svg class="lucide lucide-NAME cn-icon CLS" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">PATH</svg>';
  var PATHS = {
    "chevron-left": '<path d="m15 18-6-6 6-6"/>',
    "chevron-right": '<path d="m9 18 6-6-6-6"/>',
    "chevron-down": '<path d="m6 9 6 6 6-6"/>',
  };
  var focusDates = new WeakMap(); // root -> days number of the roving focus

  function svg(name, cls) {
    return SVG.replace("NAME", name).replace(" CLS", cls ? " " + cls : "").replace("PATH", PATHS[name]);
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  // ---- dates as day numbers (days since 1970-01-01, UTC arithmetic)

  function days(y, m, d) {
    return Math.round(Date.UTC(y, m - 1, d) / 864e5);
  }
  function ymd(n) {
    var t = new Date(n * 864e5);
    return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
  }
  function daysIn(y, m) {
    return new Date(Date.UTC(y, m, 0)).getUTCDate();
  }
  function weekday(n) {
    return (((n + 4) % 7) + 7) % 7;
  }
  function pad(n, w) {
    var s = String(Math.abs(n));
    while (s.length < w) s = "0" + s;
    return (n < 0 ? "-" : "") + s;
  }
  function iso(n) {
    var a = ymd(n);
    return pad(a.y, 4) + "-" + pad(a.m, 2) + "-" + pad(a.d, 2);
  }
  function parse(s) {
    var m = /^\s*(-?\d+)-(\d{1,2})(?:-(\d{1,2}))?\s*$/.exec(s || "");
    if (!m) return null;
    var y = +m[1], mo = +m[2], d = m[3] ? +m[3] : 1;
    if (mo < 1 || mo > 12 || d < 1 || d > daysIn(y, mo)) return null;
    return days(y, mo, d);
  }
  function monthKey(n) {
    var a = ymd(n);
    return a.y * 12 + a.m;
  }
  function addMonths(n, k) {
    var a = ymd(n);
    var total = a.y * 12 + (a.m - 1) + k;
    var y = Math.floor(total / 12);
    var m = total - y * 12 + 1;
    return days(y, m, Math.min(a.d, daysIn(y, m)));
  }
  function firstOf(n) {
    var a = ymd(n);
    return days(a.y, a.m, 1);
  }
  function ordinal(n) {
    var t = n % 100;
    if (t >= 11 && t <= 13) return n + "th";
    return n + ({ 1: "st", 2: "nd", 3: "rd" }[n % 10] || "th");
  }
  function formatLong(n) {
    var a = ymd(n);
    return WEEKDAYS[weekday(n)] + ", " + MONTHS[a.m - 1] + " " + ordinal(a.d) + ", " + a.y;
  }
  function formatPPP(n) {
    var a = ymd(n);
    return MONTHS[a.m - 1] + " " + ordinal(a.d) + ", " + a.y;
  }
  function formatShort(n) {
    var a = ymd(n);
    return MONTHS[a.m - 1].slice(0, 3) + " " + pad(a.d, 2) + ", " + a.y;
  }

  // ---- config (state lives in the root's attributes)

  function list(root, name) {
    return (root.getAttribute(name) || "").split(",").map(parse).filter(function (n) { return n !== null; });
  }
  function config(root) {
    var a = function (n) { return root.getAttribute(n); };
    var cfg = {
      mode: a("data-mode") || "single",
      month: parse(a("data-month") || ""),
      today: parse(a("data-today") || ""),
      selected: list(root, "data-selected"),
      from: parse(a("data-range-from") || ""),
      to: parse(a("data-range-to") || ""),
      weekStart: (+a("data-week-starts-on") || 0) % 7,
      months: Math.max(1, Math.min(12, +a("data-number-of-months") || 1)),
      outside: a("data-show-outside-days") !== "false",
      weekNumber: a("data-show-week-number") === "true",
      fixed: a("data-fixed-weeks") === "true",
      layout: a("data-caption-layout") || "label",
      variant: a("data-button-variant") || "ghost",
      disabledDates: list(root, "data-disabled-dates"),
      before: parse(a("data-disabled-before") || ""),
      after: parse(a("data-disabled-after") || ""),
      weekdays: (a("data-disabled-weekdays") || "").split(",").filter(Boolean).map(Number),
      start: parse(a("data-start-month") || ""),
      end: parse(a("data-end-month") || ""),
      required: a("data-required") === "true",
    };
    var input = boundInput(root);
    if (input) {
      var lo = parse(input.getAttribute("min") || ""), hi = parse(input.getAttribute("max") || "");
      if (lo !== null && (cfg.before === null || lo > cfg.before)) cfg.before = lo;
      if (hi !== null && (cfg.after === null || hi < cfg.after)) cfg.after = hi;
    }
    return cfg;
  }
  function boundInput(root) {
    var id = root.getAttribute("data-input");
    var el = id && root.getAttribute("data-mode") !== "range" && root.getAttribute("data-mode") !== "multiple" ? document.getElementById(id) : null;
    return el && el.tagName === "INPUT" ? el : null;
  }
  function isDisabled(c, n) {
    if (c.disabledDates.indexOf(n) >= 0) return true;
    if (c.before !== null && n < c.before) return true;
    if (c.after !== null && n > c.after) return true;
    return c.weekdays.indexOf(weekday(n)) >= 0;
  }
  function stateOf(c, n, outside) {
    var s = { outside: outside, today: c.today === n, disabled: isDisabled(c, n), selected: false, start: false, middle: false, end: false };
    if (c.mode === "range") {
      if (c.from !== null) {
        var to = c.to !== null ? c.to : c.from;
        var lo = Math.min(c.from, to), hi = Math.max(c.from, to);
        s.start = n === lo;
        s.end = c.to !== null && n === hi;
        s.middle = n > lo && n < hi;
        s.selected = n >= lo && n <= hi;
      }
    } else {
      s.selected = c.selected.indexOf(n) >= 0;
    }
    return s;
  }
  function focusTarget(c, first) {
    var last = addMonths(first, c.months) - 1;
    var shown = function (n) { return n >= first && n <= last; };
    var cands = (c.mode === "range" ? (c.from !== null ? [c.from] : []) : c.selected.slice()).sort(function (x, y) { return x - y; });
    for (var i = 0; i < cands.length; i++) if (shown(cands[i]) && !isDisabled(c, cands[i])) return cands[i];
    if (c.today !== null && shown(c.today) && !isDisabled(c, c.today)) return c.today;
    for (var n = first; n <= last; n++) if (!isDisabled(c, n)) return n;
    return null;
  }
  function weekNumber(c, weekStartDay) {
    var year = ymd(weekStartDay + 6).y;
    var jan1 = days(year, 1, 1);
    var back = (weekday(jan1) + 7 - c.weekStart) % 7;
    return Math.floor((weekStartDay - (jan1 - back)) / 7) + 1;
  }

  // ---- markup (mirrors src/calendar.rt)

  function navButton(c, dir, disabled) {
    var prev = dir < 0;
    return (
      '<button class="cn-button ' + (prev ? "cn-calendar-button-previous" : "cn-calendar-button-next") + '" type="button" data-slot="button" data-variant="' + esc(c.variant) +
      '" data-size="default" aria-label="' + (prev ? "Go to the Previous Month" : "Go to the Next Month") + '" data-calendar-nav="' + (prev ? "-1" : "1") + '"' +
      (disabled ? ' disabled="" aria-disabled="true"' : "") + ">" + svg(prev ? "chevron-left" : "chevron-right", "cn-calendar-chevron") + "</button>"
    );
  }

  function yearRange(c, month) {
    var y = ymd(month).y;
    var start = c.start !== null ? ymd(c.start).y : y - 100;
    var end = c.end !== null ? ymd(c.end).y : Math.max(y, c.today !== null ? ymd(c.today).y : y);
    // At most 1000 years either side (as src/calendar.rt's YEAR_SPAN).
    return [Math.max(Math.min(start, y), y - 1000), Math.min(Math.max(end, y), y + 1000)];
  }

  function dropdown(kind, label, options, current, shown) {
    var opts = options.map(function (o) {
      return '<option value="' + esc(o[0]) + '"' + (o[0] === current ? " selected" : "") + (o[2] ? " disabled" : "") + ">" + esc(o[1]) + "</option>";
    }).join("");
    return (
      '<span class="cn-calendar-dropdown-root"><select class="cn-calendar-dropdown" aria-label="' + label + '" data-calendar-dropdown="' + kind + '">' + opts +
      '</select><span class="cn-calendar-caption-label" aria-hidden="true">' + esc(shown) + svg("chevron-down", "") + "</span></span>"
    );
  }

  function caption(c, month) {
    var a = ymd(month);
    var label = function (t) { return '<span class="cn-calendar-caption-label" role="status" aria-live="polite">' + esc(t) + "</span>"; };
    var monthDd = function () {
      var opts = MONTHS.map(function (name, i) {
        var k = a.y * 12 + i + 1;
        var off = (c.start !== null && k < monthKey(c.start)) || (c.end !== null && k > monthKey(c.end));
        return [String(i + 1), name.slice(0, 3), off];
      });
      return dropdown("month", "Choose the Month", opts, String(a.m), MONTHS[a.m - 1].slice(0, 3));
    };
    var yearDd = function () {
      var r = yearRange(c, month);
      var opts = [];
      for (var y = r[0]; y <= r[1]; y++) opts.push([String(y), String(y), false]);
      return dropdown("year", "Choose the Year", opts, String(a.y), String(a.y));
    };
    var inner;
    if (c.layout === "dropdown") inner = '<div class="cn-calendar-dropdowns">' + monthDd() + yearDd() + "</div>";
    else if (c.layout === "dropdown-months") inner = '<div class="cn-calendar-dropdowns">' + monthDd() + "<span>" + a.y + "</span></div>";
    else if (c.layout === "dropdown-years") inner = '<div class="cn-calendar-dropdowns"><span>' + MONTHS[a.m - 1].slice(0, 3) + "</span>" + yearDd() + "</div>";
    else inner = label(MONTHS[a.m - 1] + " " + a.y);
    return '<div class="cn-calendar-month-caption">' + inner + "</div>";
  }

  function dayButton(n, s, focus) {
    var single = s.selected && !s.start && !s.end && !s.middle;
    var label = formatLong(n);
    if (s.today) label = "Today, " + label;
    if (s.selected) label += ", selected";
    var tf = function (b) { return b ? "true" : "false"; };
    return (
      '<button class="cn-button cn-calendar-day-button" type="button" data-slot="button" data-variant="ghost" data-size="icon" data-day="' + iso(n) +
      '" data-selected-single="' + tf(single) + '" data-range-start="' + tf(s.start) + '" data-range-end="' + tf(s.end) + '" data-range-middle="' + tf(s.middle) +
      '" tabindex="' + (focus ? "0" : "-1") + '" aria-label="' + label + '"' + (s.disabled ? ' disabled=""' : "") + ">" + ymd(n).d + "</button>"
    );
  }

  function dayCell(c, n, s, focus) {
    var hidden = s.outside && !c.outside;
    var a = ' role="gridcell" data-day="' + iso(n) + '"';
    if (s.today) a += ' data-today="true"';
    if (s.selected && !hidden) a += ' data-selected="true" aria-selected="true"';
    if (s.disabled) a += ' data-disabled="true"';
    if (s.outside) a += ' data-outside="true"';
    if (hidden) a += ' data-hidden="true"';
    if (!hidden) {
      if (s.start) a += ' data-range-start="true"';
      if (s.middle) a += ' data-range-middle="true"';
      if (s.end) a += ' data-range-end="true"';
    }
    return '<td class="cn-calendar-day group/day"' + a + ">" + (hidden ? "" : dayButton(n, s, focus)) + "</td>";
  }

  function grid(c, month, focus) {
    var a = ymd(month);
    var title = MONTHS[a.m - 1] + " " + a.y;
    var h = '<table role="grid" class="cn-calendar-month-grid" aria-label="' + title + '"' + (c.mode !== "single" ? ' aria-multiselectable="true"' : "") + '><thead aria-hidden="true"><tr class="cn-calendar-weekdays">';
    if (c.weekNumber) h += '<th class="cn-calendar-week-number-header" aria-label="Week Number" scope="col"></th>';
    for (var i = 0; i < 7; i++) {
      var name = WEEKDAYS[(c.weekStart + i) % 7];
      h += '<th class="cn-calendar-weekday" aria-label="' + name + '" scope="col">' + name.slice(0, 2) + "</th>";
    }
    h += '</tr></thead><tbody class="cn-calendar-weeks">';
    var first = firstOf(month);
    var last = addMonths(first, 1) - 1;
    var day = first - ((weekday(first) + 7 - c.weekStart) % 7);
    for (var w = 0; w < 6 && (c.fixed || day <= last); w++) {
      h += '<tr class="cn-calendar-week">';
      if (c.weekNumber) {
        var wn = weekNumber(c, day);
        h += '<td class="cn-calendar-week-number" role="rowheader" aria-label="Week ' + wn + '"><div class="cn-calendar-week-number-inner">' + wn + "</div></td>";
      }
      for (var k = 0; k < 7; k++, day++) {
        var d = ymd(day);
        var outside = d.m !== a.m || d.y !== a.y;
        h += dayCell(c, day, stateOf(c, day, outside), !outside && focus === day);
      }
      h += "</tr>";
    }
    return h + "</tbody></table>";
  }

  function monthsHtml(c, first, focus) {
    if (first === null) return "";
    var prevOff = c.start !== null && monthKey(first) <= monthKey(c.start);
    var nextOff = c.end !== null && monthKey(addMonths(first, c.months - 1)) >= monthKey(c.end);
    var h = '<nav class="cn-calendar-nav" aria-label="Navigation bar">' + navButton(c, -1, prevOff) + navButton(c, 1, nextOff) + "</nav>";
    for (var i = 0; i < c.months; i++) {
      var m = addMonths(first, i);
      h += '<div class="cn-calendar-month" data-calendar-month="' + iso(m).slice(0, 7) + '">' + caption(c, m) + grid(c, m, focus) + "</div>";
    }
    return h;
  }

  // ---- render + state changes

  function shownFirst(root, c) {
    if (c.month !== null) return firstOf(c.month);
    var pick = c.mode === "range" ? c.from : c.selected[0];
    var base = pick !== null && pick !== undefined ? pick : c.today;
    return base === null || base === undefined ? null : firstOf(base);
  }

  function render(root, focusDay) {
    var c = config(root);
    var first = shownFirst(root, c);
    if (first !== null && !root.getAttribute("data-month")) root.setAttribute("data-month", iso(first).slice(0, 7));
    var last = first === null ? null : addMonths(first, c.months) - 1;
    var focus = focusDay !== undefined && focusDay !== null && focusDay >= first && focusDay <= last ? focusDay : first === null ? null : focusTarget(c, first);
    if (focus !== null) focusDates.set(root, focus);
    else focusDates.delete(root);
    var box = root.querySelector(".cn-calendar-months");
    if (box) box.innerHTML = monthsHtml(c, first, focus);
    syncInputs(root, c);
    syncOutput(root, c);
  }

  function syncInputs(root, c) {
    var box = root.querySelector("[data-calendar-inputs]");
    if (!box) return;
    var name = box.getAttribute("data-calendar-inputs");
    var input = function (n, v) {
      return '<input type="hidden" name="' + esc(n) + '" value="' + esc(v) + '" data-slot="calendar-input">';
    };
    if (c.mode === "range") box.innerHTML = input(name + "_from", c.from !== null ? iso(c.from) : "") + input(name + "_to", c.to !== null ? iso(c.to) : "");
    else if (c.mode === "multiple") box.innerHTML = c.selected.map(function (n) { return input(name, iso(n)); }).join("");
    else box.innerHTML = input(name, c.selected.length ? iso(c.selected[0]) : "");
  }

  function syncOutput(root, c) {
    var id = root.getAttribute("data-output");
    var out = id && document.getElementById(id);
    if (!out) return;
    if (!out.hasAttribute("data-placeholder")) out.setAttribute("data-placeholder", out.textContent);
    var text;
    if (c.mode === "range") text = c.from === null ? "" : formatShort(c.from) + (c.to !== null && c.to !== c.from ? " - " + formatShort(c.to) : "");
    else if (c.mode === "multiple") text = c.selected.length ? (c.selected.length === 1 ? formatPPP(c.selected[0]) : c.selected.length + " dates") : "";
    else text = c.selected.length ? formatPPP(c.selected[0]) : "";
    out.textContent = text || out.getAttribute("data-placeholder");
    if (text) out.removeAttribute("data-empty");
    else out.setAttribute("data-empty", "");
  }

  function value(root, c) {
    if (c.mode === "range") return { from: c.from !== null ? iso(c.from) : "", to: c.to !== null ? iso(c.to) : "" };
    if (c.mode === "multiple") return c.selected.map(iso);
    return c.selected.length ? iso(c.selected[0]) : "";
  }

  // react-day-picker's addToRange (min 0).
  function addToRange(n, from, to, required) {
    if (from === null && to === null) return [n, n];
    if (from !== null && to === null) {
      if (n === from) return [from, n];
      return n < from ? [n, from] : [from, n];
    }
    if (n === from && n === to) return required ? [from, to] : [null, null];
    if (n === from) return [from, n];
    if (n === to) return [n, n];
    if (n < from) return [n, to];
    return [from, n];
  }

  function choose(root, n) {
    var c = config(root);
    if (isDisabled(c, n)) return;
    if (c.mode === "range") {
      var r = addToRange(n, c.from, c.to, c.required);
      if (r[0] === null) {
        root.removeAttribute("data-range-from");
        root.removeAttribute("data-range-to");
      } else {
        root.setAttribute("data-range-from", iso(r[0]));
        root.setAttribute("data-range-to", iso(r[1]));
      }
    } else if (c.mode === "multiple") {
      var sel = c.selected.slice();
      var i = sel.indexOf(n);
      if (i >= 0) {
        if (!(c.required && sel.length === 1)) sel.splice(i, 1);
      } else {
        sel.push(n);
      }
      sel.sort(function (x, y) { return x - y; });
      root.setAttribute("data-selected", sel.map(iso).join(","));
    } else {
      var on = c.selected[0] === n;
      root.setAttribute("data-selected", on && !c.required ? "" : iso(n));
    }
    render(root, n);
    focusDay(root, n);
    var nc = config(root);
    var bound = boundInput(root);
    if (bound && nc.mode === "single") {
      bound.value = nc.selected.length ? iso(nc.selected[0]) : "";
      bound.dispatchEvent(new Event("input", { bubbles: true }));
      bound.dispatchEvent(new Event("change", { bubbles: true }));
    }
    C.emit(root, "castanet:value-change", { value: value(root, nc) });
    if (root.getAttribute("data-close-popover") === "true") {
      var done = nc.mode === "range" ? nc.from !== null && nc.to !== null && nc.from !== nc.to : nc.mode === "single" ? nc.selected.length > 0 : false;
      var pop = root.closest("[popover]");
      if (!done || !pop || !pop.matches(":popover-open")) return;
      // A Castanet popover closes through its API (focus back on its trigger); a bare [popover]
      // is hidden directly.
      if (!(C.popover && C.popover.close(pop, true)) && typeof pop.hidePopover === "function") {
        pop.hidePopover();
      }
    }
  }

  function focusDay(root, n) {
    var b = root.querySelector('.cn-calendar-day:not([data-outside]) > button[data-day="' + iso(n) + '"]') || root.querySelector('button[data-day="' + iso(n) + '"]');
    if (b) C.focus(b);
  }

  function setMonth(root, first, focus) {
    var c = config(root);
    if (c.start !== null && monthKey(first) < monthKey(c.start)) first = firstOf(c.start);
    if (c.end !== null && monthKey(addMonths(first, c.months - 1)) > monthKey(c.end)) first = addMonths(firstOf(c.end), -(c.months - 1));
    var before = root.getAttribute("data-month");
    root.setAttribute("data-month", iso(first).slice(0, 7));
    render(root, focus);
    if (before !== root.getAttribute("data-month")) C.emit(root, "castanet:month-change", { month: root.getAttribute("data-month") });
  }

  function navigate(root, from, key, shift) {
    var c = config(root);
    var step;
    var rtl = getComputedStyle(root).direction === "rtl";
    if (key === "ArrowLeft") step = function (n) { return n + (rtl ? 1 : -1); };
    else if (key === "ArrowRight") step = function (n) { return n + (rtl ? -1 : 1); };
    else if (key === "ArrowUp") step = function (n) { return n - 7; };
    else if (key === "ArrowDown") step = function (n) { return n + 7; };
    else if (key === "PageUp") step = function (n) { return addMonths(n, shift ? -12 : -1); };
    else if (key === "PageDown") step = function (n) { return addMonths(n, shift ? 12 : 1); };
    else if (key === "Home") step = function (n) { return n - ((weekday(n) + 7 - c.weekStart) % 7); };
    else if (key === "End") step = function (n) { return n + (6 - ((weekday(n) + 7 - c.weekStart) % 7)); };
    else return null;
    var lo = c.start !== null ? firstOf(c.start) : -Infinity;
    var hi = c.end !== null ? addMonths(firstOf(c.end), 1) - 1 : Infinity;
    var target = step(from);
    // Skip disabled days in the direction of travel (react-day-picker tries up to a year).
    var dir = target >= from ? 1 : -1;
    for (var i = 0; i < 366 && isDisabled(c, target) && target >= lo && target <= hi; i++) target += dir;
    if (target < lo || target > hi || isDisabled(c, target)) return from;
    return target;
  }

  function setup(root) {
    if (!root.querySelector(".cn-calendar-months")) return;
    var needsRender = false;
    if (!root.hasAttribute("data-today")) {
      var now = new Date();
      root.setAttribute("data-today", iso(days(now.getFullYear(), now.getMonth() + 1, now.getDate())));
      needsRender = true;
    }
    if (!root.getAttribute("data-month")) needsRender = true;
    if (needsRender) render(root);
    else {
      var btn = root.querySelector('.cn-calendar-day-button[tabindex="0"]');
      if (btn) focusDates.set(root, parse(btn.getAttribute("data-day")));
      syncOutput(root, config(root));
    }
    var bound = boundInput(root);
    if (bound) bind(root, bound);

    root.addEventListener("click", function (e) {
      var nav = e.target.closest("[data-calendar-nav]");
      if (nav && root.contains(nav)) {
        if (nav.disabled) return;
        var c = config(root);
        var dir = +nav.getAttribute("data-calendar-nav");
        var first = shownFirst(root, c);
        if (first === null) return;
        setMonth(root, addMonths(first, dir));
        var again = root.querySelector('[data-calendar-nav="' + dir + '"]');
        if (again && !again.disabled) C.focus(again);
        else focusDay(root, focusDates.get(root));
        return;
      }
      var b = e.target.closest(".cn-calendar-day-button");
      if (!b || !root.contains(b) || b.disabled) return;
      choose(root, parse(b.getAttribute("data-day")));
    });

    root.addEventListener("change", function (e) {
      var sel = e.target.closest("[data-calendar-dropdown]");
      if (!sel) return;
      var c = config(root);
      var cur = ymd(shownFirst(root, c));
      var kind = sel.getAttribute("data-calendar-dropdown");
      var y = kind === "year" ? +sel.value : cur.y;
      var m = kind === "month" ? +sel.value : cur.m;
      setMonth(root, days(y, m, 1));
      var again = root.querySelector('[data-calendar-dropdown="' + kind + '"]');
      if (again) C.focus(again);
    });

    root.addEventListener("keydown", function (e) {
      var b = e.target.closest(".cn-calendar-day-button");
      if (!b || !root.contains(b) || e.altKey || e.ctrlKey || e.metaKey) return;
      var from = parse(b.getAttribute("data-day"));
      var target = navigate(root, from, e.key, e.shiftKey);
      if (target === null) return;
      e.preventDefault();
      if (target === from) return;
      var c = config(root);
      var first = shownFirst(root, c);
      var last = addMonths(first, c.months) - 1;
      if (target < first) setMonth(root, firstOf(target), target);
      else if (target > last) setMonth(root, addMonths(firstOf(target), -(c.months - 1)), target);
      else render(root, target);
      focusDay(root, target);
    });

    root.addEventListener("focusin", function (e) {
      var b = e.target.closest(".cn-calendar-day-button");
      if (!b) return;
      var td = b.parentNode;
      td.setAttribute("data-focused", "true");
      focusDates.set(root, parse(b.getAttribute("data-day")));
      // Roving tabindex: the focused day is the grid's one tab stop.
      Array.prototype.forEach.call(root.querySelectorAll('.cn-calendar-day-button[tabindex="0"]'), function (x) {
        if (x !== b) x.setAttribute("tabindex", "-1");
      });
      b.setAttribute("tabindex", "0");
    });
    root.addEventListener("focusout", function (e) {
      var b = e.target.closest && e.target.closest(".cn-calendar-day-button");
      if (b && b.parentNode) b.parentNode.removeAttribute("data-focused");
    });
  }

  // ---- date input + binding (Castanet extras)

  var FORMAT_ERROR = "Enter a date as YYYY-MM-DD.";
  var MONTH_ERROR = "Enter a month from 01 to 12.";
  var DAY_ERROR = "Enter a day from 01 to 31.";
  var attached = new WeakSet();
  var errors = new WeakMap(); // input -> { el, ownInvalid, ownField }
  var openedFromInput = new WeakMap(); // calendar root -> bool
  var picking = new WeakSet(); // inputs whose calendar is open (a blur into it is not a "leave")
  var pending = new WeakSet(); // inputs whose change came while picking: checked when left

  function parseText(text) {
    var s = String(text === null || text === undefined ? "" : text).trim();
    if (!s) return { iso: "", error: "" };
    var m = /^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})$/.exec(s) || /^(\d{4})(\d{2})(\d{2})$/.exec(s);
    if (!m) return { iso: null, error: FORMAT_ERROR };
    var y = +m[1], mo = +m[2], d = +m[3];
    if (mo < 1 || mo > 12) return { iso: null, error: MONTH_ERROR };
    if (d < 1) return { iso: null, error: DAY_ERROR };
    if (d > daysIn(y, mo)) return { iso: null, error: MONTHS[mo - 1] + " " + y + " has only " + daysIn(y, mo) + " days." };
    return { iso: pad(y, 4) + "-" + pad(mo, 2) + "-" + pad(d, 2), error: "" };
  }

  function boundsError(input, value) {
    var n = parse(value);
    var lo = parse(input.getAttribute("min") || ""), hi = parse(input.getAttribute("max") || "");
    if (lo !== null && n < lo) return "Choose a date on or after " + iso(lo) + ".";
    if (hi !== null && n > hi) return "Choose a date on or before " + iso(hi) + ".";
    return "";
  }

  function describedBy(input, id, on) {
    var ids = (input.getAttribute("aria-describedby") || "").split(/\s+/).filter(function (x) { return x && x !== id; });
    if (on) ids.push(id);
    if (ids.length) input.setAttribute("aria-describedby", ids.join(" "));
    else input.removeAttribute("aria-describedby");
  }

  function showError(input, msg) {
    var st = errors.get(input);
    var field = input.closest('[data-slot="field"]');
    if (!msg) {
      if (!st) return;
      errors.delete(input);
      describedBy(input, st.el.id, false);
      if (st.el.parentNode) st.el.parentNode.removeChild(st.el);
      if (st.ownInvalid) input.removeAttribute("aria-invalid");
      if (st.ownField && field) field.removeAttribute("data-invalid");
      return;
    }
    if (input.getAttribute("data-castanet-date-input") === "quiet") return;
    if (!st) {
      var el = document.createElement("div");
      el.className = "cn-field-error";
      el.setAttribute("role", "alert");
      el.setAttribute("data-slot", "field-error");
      el.setAttribute("data-castanet-date-error", "");
      C.ensureId(el, "castanet-date-error");
      st = { el: el, ownInvalid: input.getAttribute("aria-invalid") !== "true", ownField: !!field && !field.hasAttribute("data-invalid") };
      errors.set(input, st);
      if (field) field.appendChild(el);
      else {
        var after = input.closest('[data-slot="input-group"]') || input;
        after.parentNode.insertBefore(el, after.nextSibling);
      }
      input.setAttribute("aria-invalid", "true");
      if (field) field.setAttribute("data-invalid", "true");
      describedBy(input, el.id, true);
    }
    st.el.textContent = msg;
  }

  // Checks the value; with `show`, normalises it and shows (or clears) the message, otherwise
  // only clears a message that no longer applies. Returns the message ("" when valid).
  function check(input, show) {
    var r = parseText(input.value);
    var msg = r.error || (r.iso ? boundsError(input, r.iso) : "");
    if (show && r.iso && input.value !== r.iso) input.value = r.iso;
    if (show || !msg) showError(input, msg);
    return msg;
  }

  // Auto-dashes while typing at the end of the field.
  function format(input, e) {
    var v = input.value;
    var atEnd = input.selectionStart === v.length && input.selectionEnd === v.length;
    var nv = v;
    if (e.inputType === "insertText" && atEnd && /^\d$/.test(e.data || "")) {
      nv = v.replace(/^(\d{4})(\d)$/, "$1-$2").replace(/^(\d{4}-\d{2})(\d)$/, "$1-$2");
      if (/^\d{4}$/.test(nv) || /^\d{4}-\d{2}$/.test(nv)) nv += "-";
    } else if (e.inputType === "insertText" && atEnd && /^[-\/.]$/.test(e.data || "")) {
      nv = v.slice(0, -1);
      if (!/-$/.test(nv)) nv += "-";
    } else if (e.inputType === "insertFromPaste" || e.inputType === "insertFromDrop") {
      var r = parseText(v);
      if (r.iso) nv = r.iso;
    }
    if (nv !== v) {
      input.value = nv;
      if (atEnd || e.inputType === "insertFromPaste") input.setSelectionRange(nv.length, nv.length);
    }
  }

  function attach(input) {
    if (!input || attached.has(input)) return;
    attached.add(input);
    if (!input.hasAttribute("data-castanet-date-input")) input.setAttribute("data-castanet-date-input", "");
    if (!input.hasAttribute("inputmode")) input.setAttribute("inputmode", "numeric");
    if (!input.hasAttribute("autocomplete")) input.setAttribute("autocomplete", "off");
    // The longest accepted form (2027/01/05) is 10 characters.
    if (!input.hasAttribute("maxlength")) input.setAttribute("maxlength", "10");
    input.addEventListener("input", function (e) {
      if (e.isTrusted) format(input, e);
      check(input, false);
    });
    input.addEventListener("change", function () {
      // Focus moving into the open calendar is not leaving the field: no message yet.
      if (picking.has(input)) {
        pending.add(input);
        check(input, false);
      } else check(input, true);
    });
    input.addEventListener("blur", function () {
      if (!pending.has(input) || picking.has(input)) return;
      pending.delete(input);
      check(input, true);
    });
  }

  // The input's date becomes the selection (and, when it changed or with `showMonth`, the
  // shown month). While typing (`typing`) only a complete YYYY-MM-DD or YYYYMMDD counts, so
  // 2027-02-3 on the way to 2027-02-30 selects nothing; otherwise an invalid value clears the
  // selection. A date outside the input's min / max is not selected: the bound's month is shown.
  function syncFromInput(root, input, showMonth, typing) {
    var text = String(input.value || "").trim();
    if (typing && text && !/^\d{4}-\d{2}-\d{2}$/.test(text) && !/^\d{8}$/.test(text)) return;
    var r = parseText(text);
    var cur = root.getAttribute("data-selected") || "";
    var pick = r.iso || "";
    var month = null;
    if (pick) {
      var c = config(root), n = parse(pick);
      if (c.before !== null && n < c.before) { pick = ""; month = c.before; }
      else if (c.after !== null && n > c.after) { pick = ""; month = c.after; }
      else month = n;
    }
    if (r.iso === null && typing) return;
    var mk = month === null ? null : iso(month).slice(0, 7);
    if (pick === cur && !showMonth && (mk === null || mk === root.getAttribute("data-month"))) return;
    root.setAttribute("data-selected", pick);
    if (mk !== null) root.setAttribute("data-month", mk);
    render(root);
  }

  function bind(root, input) {
    attach(input);
    syncFromInput(root, input, true);
    input.addEventListener("input", function () { syncFromInput(root, input, false, true); });
    input.addEventListener("change", function () { syncFromInput(root, input); });
    var pop = root.closest('[data-slot="popover-content"]');
    if (!pop) return;
    var pr = pop.closest('[data-slot="popover"]');
    var addon = pr && pr.closest('[data-slot="input-group-addon"]');
    if (addon && addon.hidden) addon.hidden = false;
    input.addEventListener("keydown", function (e) {
      if (e.key !== "ArrowDown" || e.ctrlKey || e.metaKey || e.shiftKey || e.defaultPrevented || !C.popover) return;
      if (C.popover.isOpen(pop)) return;
      e.preventDefault();
      openedFromInput.set(root, true);
      picking.add(input);
      C.popover.open(pop);
    });
    // On open the grid shows the input's date (and its min / max) and focus is on that day.
    pop.addEventListener("castanet:open", function (e) {
      if (e.target !== pop) return;
      picking.add(input);
      syncFromInput(root, input, true);
      // Nothing typed: today's month, or the nearest bound's when today is outside min / max (a
      // typed date outside them already shows that bound's month).
      var c = config(root);
      if (!c.selected.length && c.today !== null && !parseText(input.value).iso) {
        var show = c.before !== null && c.today < c.before ? c.before : c.after !== null && c.today > c.after ? c.after : c.today;
        root.setAttribute("data-month", iso(show).slice(0, 7));
      }
      // A typed date outside min / max: focus lands on the nearest bound.
      var typed = parse(parseText(input.value).iso || "");
      var near = typed === null ? null : c.before !== null && typed < c.before ? c.before : c.after !== null && typed > c.after ? c.after : null;
      render(root, near !== null && !isDisabled(c, near) ? near : undefined);
      var n = focusDates.get(root);
      if (n !== undefined) focusDay(root, n);
      // No enabled day to land on (or the render dropped the focused nav button): the content
      // takes focus, so Esc still reaches it.
      if (!pop.contains(document.activeElement)) C.focus(pop);
    });
    pop.addEventListener("castanet:close", function (e) {
      if (e.target !== pop) return;
      var back = openedFromInput.get(root);
      openedFromInput.set(root, false);
      picking.delete(input);
      if (back && document.activeElement === (e.detail && e.detail.trigger)) C.focus(input);
      // Closed with focus elsewhere: the field was left, so its value is checked now.
      else if (document.activeElement !== input && pending.has(input)) {
        pending.delete(input);
        check(input, true);
      }
    });
  }

  // A submit normalises every date input in the form and waits while one is invalid. On
  // window (capture), so it runs before document-level submit handlers such as data-confirm's
  // dialog; a submitter with formnovalidate skips it.
  window.addEventListener(
    "submit",
    function (e) {
      var form = e.target;
      if (!form || !form.elements) return;
      if (e.submitter && e.submitter.formNoValidate) return;
      var first = null;
      Array.prototype.forEach.call(form.elements, function (el) {
        if (!attached.has(el) || el.disabled) return;
        var msg = check(el, true);
        if (msg && !first && el.getAttribute("data-castanet-date-input") !== "quiet") first = el;
      });
      if (first) {
        // Nothing else handles a submit that waits for a date fix.
        e.preventDefault();
        e.stopPropagation();
        C.focus(first);
      }
    },
    true
  );

  C.dateInput = {
    attach: attach,
    check: function (input) { return attached.has(input) ? check(input, true) : ""; },
    parse: parseText,
  };

  C.register("calendar", function (root) {
    C.claim(root, '[data-slot="calendar"]', "calendar").forEach(setup);
    C.claim(root, "input[data-castanet-date-input]", "date-input").forEach(attach);
  });
})(window.Castanet);

/* ---- js/carousel.js ---- */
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

/* ---- js/chart.js ---- */
/*
 * Chart tooltip (port path D substitute). Behaviour modelled on recharts' Tooltip (MIT) with
 * its accessibility layer: the server renders the charts (src/chart.rt); this script shows the
 * tooltip.
 *
 * Markup: [data-castanet-chart] wrapper (tabindex=0, data-count, data-scale="band"|"point")
 * holding the .cn-chart-plot SVG, cursors and active dots with data-index (hidden), a
 * .cn-chart-tooltip-wrapper and one <template data-chart-tooltip="i"> per category.
 *
 * - Pointer: moving over the plot shows the category under it: its cursor (a muted band for
 *   bars, a line for line/area charts), the active dots, and its tooltip 10px right of and below
 *   the pointer (flipped left / up near the edges). Leaving hides it.
 * - Keyboard (focus the chart): ← → move between categories, Home / End jump to the first /
 *   last, Esc hides the tooltip; it also hides on blur.
 * - Event: castanet:value-change { index } on the wrapper when the active category changes
 *   (index -1 when hidden).
 */
(function (C) {
  "use strict";
  var OFFSET = 10;

  function setup(w) {
    var plot = w.querySelector(".cn-chart-plot");
    var tip = w.querySelector(".cn-chart-tooltip-wrapper");
    if (!plot || !tip) return;
    var st = { w: w, plot: plot, tip: tip, n: parseInt(w.getAttribute("data-count"), 10) || 0, band: w.getAttribute("data-scale") === "band", index: -1 };

    w.addEventListener("pointermove", function (e) {
      var r = plot.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) {
        hide(st);
        return;
      }
      var wr = w.getBoundingClientRect();
      show(st, indexAt(st, e.clientX), e.clientX - wr.left, e.clientY - wr.top);
    });
    w.addEventListener("pointerleave", function () { hide(st); });
    w.addEventListener("blur", function () { hide(st); });
    w.addEventListener("keydown", function (e) {
      if (!st.n) return;
      var i = st.index;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") i = i < 0 ? 0 : Math.min(st.n - 1, i + 1);
      else if (e.key === "ArrowLeft" || e.key === "ArrowUp") i = i < 0 ? st.n - 1 : Math.max(0, i - 1);
      else if (e.key === "Home") i = 0;
      else if (e.key === "End") i = st.n - 1;
      else if (e.key === "Escape") {
        if (st.index >= 0) e.preventDefault();
        hide(st);
        return;
      } else return;
      e.preventDefault();
      var pr = plot.getBoundingClientRect();
      var wr = w.getBoundingClientRect();
      show(st, i, centerOf(st, i) * pr.width + pr.left - wr.left, pr.top - wr.top + pr.height / 3);
    });
  }

  function centerOf(st, i) {
    if (st.band) return (i + 0.5) / st.n;
    return st.n > 1 ? i / (st.n - 1) : 0.5;
  }

  function indexAt(st, clientX) {
    var r = st.plot.getBoundingClientRect();
    var f = r.width ? (clientX - r.left) / r.width : 0;
    var i = st.band ? Math.floor(f * st.n) : Math.round(f * (st.n - 1));
    return Math.max(0, Math.min(st.n - 1, i));
  }

  function mark(st, i) {
    var els = st.w.querySelectorAll(".recharts-tooltip-cursor[data-index], .recharts-active-dot[data-index]");
    for (var k = 0; k < els.length; k++) {
      els[k].setAttribute("visibility", els[k].getAttribute("data-index") === String(i) ? "visible" : "hidden");
    }
  }

  function show(st, i, x, y) {
    if (i < 0 || i >= st.n) return hide(st);
    var tip = st.tip;
    var first = tip.hidden;
    if (i !== st.index) {
      var tpl = st.w.querySelector('template[data-chart-tooltip="' + i + '"]');
      while (tip.firstChild) tip.removeChild(tip.firstChild);
      if (tpl) tip.appendChild(tpl.content.cloneNode(true));
      mark(st, i);
      st.index = i;
      st.w.setAttribute("data-active-index", String(i));
      C.emit(st.w, "castanet:value-change", { index: i });
    }
    if (!tip.firstChild) return;
    tip.hidden = false;
    if (first) tip.setAttribute("data-instant", "");
    var ww = st.w.clientWidth;
    var wh = st.w.clientHeight;
    var tw = tip.offsetWidth;
    var th = tip.offsetHeight;
    var left = x + OFFSET;
    if (left + tw > ww) left = Math.max(0, x - OFFSET - tw);
    var top = y + OFFSET;
    if (top + th > wh) top = Math.max(0, y - OFFSET - th);
    tip.style.transform = "translate(" + Math.round(left) + "px, " + Math.round(top) + "px)";
    if (first) {
      void tip.offsetWidth; // apply the first position without the transition
      tip.removeAttribute("data-instant");
    }
  }

  function hide(st) {
    if (st.index < 0 && st.tip.hidden) return;
    st.tip.hidden = true;
    mark(st, -1);
    var was = st.index;
    st.index = -1;
    st.w.removeAttribute("data-active-index");
    if (was >= 0) C.emit(st.w, "castanet:value-change", { index: -1 });
  }

  C.register("chart", function (root) {
    C.claim(root, "[data-castanet-chart]", "chart").forEach(setup);
  });
})(window.Castanet);

/* ---- js/checkbox.js ---- */
/*
 * Checkbox (port path A: a native <input type="checkbox">). Behaviour modelled on Radix UI's
 * Checkbox (MIT). The browser toggles, submits and validates it; this script only mirrors the
 * state into Radix's data-state="checked|unchecked|indeterminate", which selectors outside the
 * checkbox use (e.g. Field's has-data-[state=checked]).
 *
 * - Init: data-state="indeterminate" from the server sets the `indeterminate` property; then
 *   data-state is synced (also after the browser restores form state on back navigation).
 * - change: syncs data-state and emits `castanet:checked-change` ({ checked }).
 * - form reset: re-syncs the checkboxes.
 * Syncing is Castanet.syncChecked (js/00-core.js). Code that sets `.checked` / `.indeterminate`
 * itself should dispatch a "change" event (or call Castanet.init) so data-state follows.
 */
(function (C) {
  "use strict";
  var SEL = '[data-slot="checkbox"]';

  var syncAll = C.syncChecked(SEL, function (el) {
    C.emit(el, "castanet:checked-change", { checked: el.checked });
  });

  C.register("checkbox", function (root) {
    C.claim(root, SEL, "checkbox").forEach(function (el) {
      if (el.getAttribute("data-state") === "indeterminate" && !el.checked) el.indeterminate = true;
    });
    syncAll(root);
  });
})(window.Castanet);

/* ---- js/collapsible.js ---- */
/*
 * Collapsible (port path B). Behaviour modelled on Radix UI's Collapsible (MIT).
 * Markup (src/collapsible.rt): [data-slot=collapsible] holding a trigger
 * ([data-castanet-trigger=collapsible], aria-expanded) and a [data-slot=collapsible-content],
 * hidden="until-found" while closed (find-in-page reveals it: the beforematch event opens it).
 * A trigger with aria-controls toggles that element instead.
 * - Click (or Enter / Space on the button) toggles. data-state="open|closed" on the root, the
 *   trigger(s) and the content; --radix-collapsible-content-height/-width are set while open.
 * Events (bubbling, on the root, else the content): castanet:open, castanet:close.
 * API: Castanet.collapsible.open(rootOrContent) / .close(..) / .toggle(..).
 */
(function (C) {
  "use strict";
  var TRIGGER = '[data-castanet-trigger="collapsible"]';

  function rootOf(el) {
    return el.closest('[data-slot="collapsible"]');
  }
  function contentOf(root) {
    var list = root.querySelectorAll('[data-slot="collapsible-content"]');
    for (var i = 0; i < list.length; i++) if (rootOf(list[i]) === root) return list[i];
    return null;
  }
  function triggersOf(content) {
    var root = rootOf(content);
    var list = [];
    if (root) {
      Array.prototype.forEach.call(root.querySelectorAll(TRIGGER), function (t) {
        if (rootOf(t) === root && !t.hasAttribute("aria-controls")) list.push(t);
      });
    }
    if (content.id) {
      Array.prototype.forEach.call(document.querySelectorAll('[aria-controls="' + CSS.escape(content.id) + '"]'), function (t) {
        if (t.matches(TRIGGER) && list.indexOf(t) < 0) list.push(t);
      });
    }
    return list;
  }
  function resolve(el) {
    if (!el) return null;
    if (el.matches('[data-slot="collapsible-content"]')) return el;
    if (el.matches(TRIGGER) && el.getAttribute("aria-controls")) return document.getElementById(el.getAttribute("aria-controls"));
    var root = el.matches('[data-slot="collapsible"]') ? el : rootOf(el);
    return root ? contentOf(root) : null;
  }
  function isOpen(content) {
    return content.getAttribute("data-state") === "open";
  }

  function set(content, open) {
    if (!content || isOpen(content) === open) return;
    var root = rootOf(content);
    var triggers = triggersOf(content);
    triggers.forEach(function (t) {
      t.setAttribute("aria-expanded", open ? "true" : "false");
    });
    var also = triggers.concat(root ? [root] : []);
    if (open) {
      content.removeAttribute("hidden");
      var r = content.getBoundingClientRect();
      content.style.setProperty("--radix-collapsible-content-height", content.scrollHeight + "px");
      content.style.setProperty("--radix-collapsible-content-width", r.width + "px");
      C.setState(content, "open", also);
    } else {
      content.style.setProperty("--radix-collapsible-content-height", content.getBoundingClientRect().height + "px");
      C.setState(content, "closed", also).then(function (still) {
        if (still) content.setAttribute("hidden", "until-found");
      });
    }
    C.emit(root || content, open ? "castanet:open" : "castanet:close", { content: content });
  }

  C.collapsible = {
    open: function (el) { set(resolve(el), true); },
    close: function (el) { set(resolve(el), false); },
    toggle: function (el) {
      var c = resolve(el);
      if (c) set(c, !isOpen(c));
    },
  };

  C.register("collapsible", function (root) {
    C.claim(root, '[data-slot="collapsible-content"]', "collapsible").forEach(function (content) {
      C.ensureId(content, "collapsible-content");
      triggersOf(content).forEach(function (t) {
        if (!t.hasAttribute("aria-controls")) t.setAttribute("aria-controls", content.id);
      });
      content.addEventListener("beforematch", function () {
        set(content, true);
      });
    });
  });

  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest(TRIGGER);
    if (!t || C.isDisabled(t)) return;
    var root = rootOf(t);
    if (root && root.hasAttribute("data-disabled") && !t.getAttribute("aria-controls")) return;
    C.collapsible.toggle(t);
  });
})(window.Castanet);

/* ---- js/combobox.js ---- */
/*
 * Combobox (port path C). Behaviour modelled on Base UI's Combobox (MIT) and the WAI-ARIA APG
 * combobox pattern (list autocomplete, focus stays in the input, aria-activedescendant).
 *
 * Markup (src/combobox.rt): a [data-slot=combobox] root (data-multiple, data-disabled,
 * data-auto-highlight) holding hidden inputs [data-slot=combobox-hidden-input] (the value), an
 * input ([data-combobox-input]: in an input group, in [data-slot=combobox-chips], or inside the
 * content for a button trigger [data-combobox-trigger]), and a [data-slot=combobox-content]
 * popover with [data-slot=combobox-item] options (data-value, data-label).
 *
 * - Typing opens and filters (case- and accent-insensitive "contains"); groups without matches and,
 *   while filtering, separators hide; the content gets data-empty when nothing matches.
 * - ↓ / ↑ open (highlighting the selected item, else the first / last) and move the highlight;
 *   Home / End while open; hover highlights; Enter or click selects; Esc closes; Tab, blur and a
 *   pointer down outside close. Clicking the input or the chevron button toggles the list.
 * - Single: the input shows the selected label; closing restores it (an emptied input clears the
 *   value). Multiple: items toggle, the list stays open, chips mirror the value; Backspace in the
 *   empty input removes the last chip; a chip's X removes it.
 * - Button trigger: opens the list and focuses the search input inside it; the
 *   [data-slot=combobox-value] shows the selection.
 */
(function (C) {
  "use strict";
  var ITEM = '[data-slot="combobox-item"]';
  var openSt = null;

  function q(el, sel) {
    return el ? el.querySelector(sel) : null;
  }
  function qa(el, sel) {
    return el ? Array.prototype.slice.call(el.querySelectorAll(sel)) : [];
  }
  function norm(s) {
    return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  }
  function labelOf(item) {
    return item.getAttribute("data-label") || (item.textContent || "").trim();
  }
  function items(st) {
    return qa(st.content, ITEM);
  }
  function shownItems(st) {
    return items(st).filter(function (it) { return !it.hidden && !C.isDisabled(it) && !(it.closest('[data-slot="combobox-group"]') || {}).hidden; });
  }
  function itemFor(st, value) {
    return items(st).filter(function (it) { return it.getAttribute("data-value") === value; })[0] || null;
  }
  function isOpen(st) {
    return st.content.hasAttribute("data-open");
  }
  function multiple(st) {
    return st.root.hasAttribute("data-multiple");
  }
  function values(st) {
    return qa(st.root, '[data-slot="combobox-hidden-input"]')
      .filter(function (i) { return !i.closest("template"); })
      .map(function (i) { return i.value; });
  }

  // ---- value

  function setValues(st, vals, emit) {
    var before = values(st).join("\u0000");
    var inputs = qa(st.root, '[data-slot="combobox-hidden-input"]').filter(function (i) { return !i.closest("template"); });
    inputs.forEach(function (i) { i.remove(); });
    var tpl = q(st.root, 'template[data-slot="combobox-value-template"]');
    var added = vals.map(function (v) {
      var input = tpl && tpl.content.firstElementChild ? tpl.content.firstElementChild.cloneNode(true) : document.createElement("input");
      if (!tpl) {
        input.type = "hidden";
        input.setAttribute("data-slot", "combobox-hidden-input");
      }
      input.value = v;
      st.root.insertBefore(input, tpl || null);
      return input;
    });
    render(st);
    if (emit && before !== vals.join("\u0000")) {
      (added.length ? added : [st.root]).forEach(function (i) {
        if (i !== st.root) i.dispatchEvent(new Event("change", { bubbles: true }));
      });
      C.emit(st.root, "castanet:value-change", { value: multiple(st) ? vals.slice() : vals[0] || "", values: vals.slice() });
    }
  }

  // Mirrors the value into items, the input text, the chips and the trigger's Value.
  function render(st) {
    var vals = values(st);
    items(st).forEach(function (it) {
      var on = vals.indexOf(it.getAttribute("data-value")) >= 0;
      it.setAttribute("aria-selected", on ? "true" : "false");
      if (on) it.setAttribute("data-selected", "");
      else it.removeAttribute("data-selected");
    });
    if (st.value) {
      var labels = vals.map(function (v) { var it = itemFor(st, v); return it ? labelOf(it) : v; });
      st.value.textContent = labels.length ? labels.join(", ") : st.value.getAttribute("data-placeholder-text") || "";
      if (labels.length) st.trigger && st.trigger.removeAttribute("data-placeholder");
      else st.trigger && st.trigger.setAttribute("data-placeholder", "");
    }
    if (st.chips) renderChips(st, vals);
    else if (!multiple(st) && st.input && !st.popupInput) {
      var sel = vals.length ? itemFor(st, vals[0]) : null;
      if (!isOpen(st) || document.activeElement !== st.input) st.input.value = sel ? labelOf(sel) : vals[0] || "";
    }
    if (st.clear) st.clear.hidden = !vals.length && !(st.input && st.input.value);
  }

  function renderChips(st, vals) {
    var tpl = q(st.chips, 'template[data-slot="combobox-chip-template"]');
    var chips = qa(st.chips, '[data-slot="combobox-chip"]').filter(function (c) { return !c.closest("template"); });
    chips.forEach(function (c) {
      if (vals.indexOf(c.getAttribute("data-value")) < 0) c.remove();
    });
    var anchor = st.input && st.input.parentNode === st.chips ? st.input : null;
    vals.forEach(function (v) {
      var have = qa(st.chips, '[data-slot="combobox-chip"]').filter(function (c) { return !c.closest("template") && c.getAttribute("data-value") === v; })[0];
      if (have) {
        st.chips.insertBefore(have, anchor);
        return;
      }
      if (!tpl || !tpl.content.firstElementChild) return;
      var chip = tpl.content.firstElementChild.cloneNode(true);
      chip.setAttribute("data-value", v);
      var text = q(chip, '[data-slot="combobox-chip-text"]') || chip;
      var it = itemFor(st, v);
      text.textContent = it ? labelOf(it) : v;
      st.chips.insertBefore(chip, anchor);
    });
  }

  function choose(st, item) {
    if (!item || C.isDisabled(item)) return;
    var v = item.getAttribute("data-value") || "";
    if (multiple(st)) {
      var vals = values(st);
      var i = vals.indexOf(v);
      if (i >= 0) vals.splice(i, 1);
      else vals.push(v);
      if (st.input) st.input.value = "";
      setValues(st, vals, true);
      filter(st);
      highlight(st, item.hidden ? shownItems(st)[0] : item);
      place(st);
    } else {
      if (st.input && !st.popupInput) st.input.value = labelOf(item);
      setValues(st, [v], true);
      close(st, true);
    }
  }

  // ---- filtering and highlight

  function query(st) {
    if (!st.input) return "";
    var text = st.input.value;
    if (!multiple(st) && !st.popupInput) {
      var sel = values(st)[0];
      var it = sel !== undefined ? itemFor(st, sel) : null;
      if (it && labelOf(it) === text) return ""; // showing the selection: list everything
    }
    return norm(text);
  }

  function filter(st) {
    var needle = query(st);
    var count = 0;
    items(st).forEach(function (it) {
      var match = !needle || norm(labelOf(it)).indexOf(needle) >= 0;
      it.hidden = !match;
      if (match) count++;
    });
    qa(st.content, '[data-slot="combobox-group"]').forEach(function (g) {
      g.hidden = !qa(g, ITEM).some(function (it) { return !it.hidden; });
    });
    qa(st.content, '[data-slot="combobox-separator"]').forEach(function (s) { s.hidden = !!needle; });
    [st.content, st.list].forEach(function (el) {
      if (!el) return;
      if (count) el.removeAttribute("data-empty");
      else el.setAttribute("data-empty", "");
    });
    if (st.highlighted && (st.highlighted.hidden || !st.content.contains(st.highlighted))) highlight(st, null);
    if (needle && st.root.hasAttribute("data-auto-highlight")) highlight(st, shownItems(st)[0]);
    return count;
  }

  function highlight(st, item, scroll) {
    if (st.highlighted && st.highlighted !== item) st.highlighted.removeAttribute("data-highlighted");
    st.highlighted = item || null;
    var owner = st.input;
    if (item) {
      item.setAttribute("data-highlighted", "");
      if (owner) owner.setAttribute("aria-activedescendant", C.ensureId(item, "castanet-combobox-item"));
      if (scroll !== false) item.scrollIntoView({ block: "nearest" });
    } else if (owner) {
      owner.removeAttribute("aria-activedescendant");
    }
  }

  function moveHighlight(st, e) {
    var list = shownItems(st);
    if (!list.length) return;
    var i = list.indexOf(st.highlighted);
    var k = e.key;
    var next;
    if (k === "ArrowDown") next = i < 0 ? list[0] : list[Math.min(list.length - 1, i + 1)];
    else if (k === "ArrowUp") next = i < 0 ? list[list.length - 1] : list[Math.max(0, i - 1)];
    else if (k === "Home") next = list[0];
    else if (k === "End") next = list[list.length - 1];
    if (next) highlight(st, next);
  }

  // ---- open / close / position

  function anchorOf(st) {
    var id = st.content.getAttribute("data-anchor");
    if (id) {
      var el = document.getElementById(id);
      if (el) return el;
    }
    if (st.content.getAttribute("data-chips") === "true" && st.chips) return st.chips;
    if (st.trigger && st.popupInput) return st.trigger;
    return st.input || st.trigger;
  }

  function place(st) {
    if (!isOpen(st)) return;
    var c = st.content;
    var anchor = anchorOf(st);
    var r = anchor.getBoundingClientRect();
    c.style.setProperty("--anchor-width", r.width + "px");
    c.style.setProperty("--anchor-height", r.height + "px");
    C.position(c, anchor, {
      side: st.side,
      align: st.align,
      sideOffset: st.sideOffset,
      alignOffset: st.alignOffset,
    });
    ["available-width", "available-height", "transform-origin"].forEach(function (k) {
      c.style.setProperty("--" + k, c.style.getPropertyValue("--castanet-" + k));
    });
  }

  function waitExit(el) {
    var anims = typeof el.getAnimations === "function" ? el.getAnimations().filter(function (a) {
      var t = a.effect && a.effect.getComputedTiming().endTime;
      return isFinite(t) && t > 0;
    }) : [];
    var done = Promise.all(anims.map(function (a) { return a.finished.catch(function () {}); }));
    return Promise.race([done, new Promise(function (r) { setTimeout(r, 1000); })]);
  }

  function setExpanded(st, open) {
    [st.input, st.trigger, st.button].forEach(function (el) {
      if (!el) return;
      if (el.hasAttribute("aria-expanded")) el.setAttribute("aria-expanded", open ? "true" : "false");
      if (open) el.setAttribute("data-popup-open", "");
      else el.removeAttribute("data-popup-open");
    });
  }

  function open(st, where) {
    if (st.root.hasAttribute("data-disabled")) return;
    if (isOpen(st)) return;
    if (openSt && openSt !== st) close(openSt, false);
    openSt = st;
    var c = st.content;
    st.token = {};
    if (typeof c.showPopover === "function" && !c.matches(":popover-open")) c.showPopover();
    c.removeAttribute("data-closed");
    c.setAttribute("data-open", "");
    setExpanded(st, true);
    filter(st);
    place(st);
    if (st.popupInput) C.focus(st.popupInput);
    var list = shownItems(st);
    var sel = values(st).map(function (v) { return itemFor(st, v); }).filter(function (it) { return it && list.indexOf(it) >= 0; })[0];
    if (where === "first") highlight(st, sel || list[0]);
    else if (where === "last") highlight(st, sel || list[list.length - 1]);
    else if (sel) sel.scrollIntoView({ block: "nearest" });
    C.emit(c, "castanet:open", {});
  }

  function close(st, focus) {
    if (!isOpen(st)) return;
    if (openSt === st) openSt = null;
    var c = st.content;
    var token = (st.token = {});
    c.removeAttribute("data-open");
    c.setAttribute("data-closed", "");
    setExpanded(st, false);
    highlight(st, null);
    // Single input: show the selection again (an emptied input clears it).
    if (st.input && !multiple(st) && !st.popupInput) {
      if (!st.input.value && values(st).length) setValues(st, [], true);
      else render(st);
    }
    if (st.popupInput || multiple(st)) {
      if (st.popupInput) st.popupInput.value = "";
      else if (st.input) st.input.value = "";
    }
    waitExit(c).then(function () {
      if (st.token !== token) return;
      if (typeof c.hidePopover === "function" && c.matches(":popover-open")) c.hidePopover();
    });
    if (focus) C.focus(st.popupInput ? st.trigger : st.input);
    C.emit(c, "castanet:close", {});
  }

  // ---- setup

  function setup(root) {
    var content = q(root, '[data-slot="combobox-content"]');
    if (!content) return;
    var inputs = qa(root, "[data-combobox-input]");
    var popupInput = inputs.filter(function (i) { return content.contains(i); })[0] || null;
    var outerInput = inputs.filter(function (i) { return !content.contains(i); })[0] || null;
    var group = outerInput ? outerInput.closest('[data-slot="input-group"]') : null;
    var st = {
      root: root,
      content: content,
      list: q(content, '[data-slot="combobox-list"]'),
      input: outerInput || popupInput,
      popupInput: outerInput ? null : popupInput,
      chips: q(root, '[data-slot="combobox-chips"]'),
      trigger: qa(root, "[data-combobox-trigger]").filter(function (t) { return !content.contains(t); })[0] || null,
      button: group ? q(group, '[data-slot="input-group-button"]') : null,
      clear: q(root, '[data-slot="combobox-clear"]'),
      value: q(root, '[data-slot="combobox-value"]'),
      side: content.getAttribute("data-side") || "bottom",
      align: content.getAttribute("data-align") || "start",
      sideOffset: parseFloat(content.getAttribute("data-side-offset")) || 0,
      alignOffset: parseFloat(content.getAttribute("data-align-offset")) || 0,
      highlighted: null,
      token: null,
    };
    if (!st.input && !st.trigger) return;
    var lb = st.list || content;
    C.ensureId(lb, "castanet-combobox-list");
    [st.input, st.trigger].forEach(function (el) {
      if (el) el.setAttribute("aria-controls", lb.id);
    });
    items(st).forEach(function (it) { C.ensureId(it, "castanet-combobox-item"); });
    C.nameFrom(lb, st.input || st.trigger);
    qa(content, '[data-slot="combobox-group"]').forEach(function (g) {
      var l = q(g, '[data-slot="combobox-label"]');
      if (l && !g.hasAttribute("aria-labelledby")) g.setAttribute("aria-labelledby", C.ensureId(l, "castanet-combobox-label"));
    });
    if (multiple(st)) lb.setAttribute("aria-multiselectable", "true");
    if (root.hasAttribute("data-disabled")) {
      [st.input, st.trigger, st.button, st.clear].forEach(function (el) { if (el) el.disabled = true; });
      if (group) group.setAttribute("data-disabled", "true");
    }
    // Initial value: hidden inputs; chips rendered server-side also count.
    var vals = values(st);
    if (st.chips && !vals.length) {
      vals = qa(st.chips, '[data-slot="combobox-chip"][data-value]').filter(function (c) { return !c.closest("template"); }).map(function (c) { return c.getAttribute("data-value"); });
      if (vals.length) setValues(st, vals, false);
    }
    render(st);

    var input = st.input;
    if (input) {
      input.addEventListener("input", function () {
        if (!isOpen(st)) open(st);
        filter(st);
        if (st.clear) st.clear.hidden = !values(st).length && !input.value;
        place(st);
      });
      input.addEventListener("keydown", function (e) {
        if (e.isComposing) return;
        var k = e.key;
        if (k === "ArrowDown" || k === "ArrowUp") {
          e.preventDefault();
          if (!isOpen(st)) open(st, k === "ArrowDown" ? "first" : "last");
          else moveHighlight(st, e);
        } else if ((k === "Home" || k === "End") && isOpen(st) && st.highlighted) {
          e.preventDefault();
          moveHighlight(st, e);
        } else if (k === "Enter") {
          if (isOpen(st) && st.highlighted) {
            e.preventDefault();
            choose(st, st.highlighted);
          } else if (isOpen(st)) {
            e.preventDefault();
          }
        } else if (k === "Escape") {
          if (isOpen(st)) {
            e.preventDefault();
            e.stopPropagation();
            close(st, true);
          }
        } else if (k === "Tab") {
          close(st, false);
        } else if (k === "Backspace" && multiple(st) && !input.value) {
          var vals = values(st);
          if (vals.length) {
            vals.pop();
            setValues(st, vals, true);
            place(st);
          }
        }
      });
      if (!st.popupInput) {
        input.addEventListener("click", function () {
          if (!isOpen(st)) open(st);
        });
      }
    }

    if (st.button) {
      st.button.addEventListener("click", function (e) {
        e.preventDefault();
        if (isOpen(st)) close(st, true);
        else {
          open(st);
          C.focus(input);
        }
      });
    }
    if (st.clear) {
      st.clear.addEventListener("click", function (e) {
        e.preventDefault();
        if (input) input.value = "";
        setValues(st, [], true);
        filter(st);
        C.focus(input);
      });
    }
    if (st.trigger) {
      st.trigger.addEventListener("click", function (e) {
        e.preventDefault();
        if (isOpen(st)) close(st, true);
        else open(st, e.detail === 0 ? "first" : null);
      });
      st.trigger.addEventListener("keydown", function (e) {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          open(st, e.key === "ArrowDown" ? "first" : "last");
        }
      });
    }
    if (st.chips) {
      st.chips.addEventListener("click", function (e) {
        var rm = e.target.closest('[data-slot="combobox-chip-remove"]');
        if (rm) {
          e.preventDefault();
          var chip = rm.closest('[data-slot="combobox-chip"]');
          var v = chip && chip.getAttribute("data-value");
          setValues(st, values(st).filter(function (x) { return x !== v; }), true);
          place(st);
          C.focus(input);
          return;
        }
        if (input && e.target === st.chips) C.focus(input);
      });
    }

    content.addEventListener("pointermove", function (e) {
      var it = e.target.closest(ITEM);
      if (!it || C.isDisabled(it) || it === st.highlighted) return;
      highlight(st, it, false);
    });
    content.addEventListener("pointerleave", function () {
      highlight(st, null);
    });
    content.addEventListener("mousedown", function (e) {
      // Keep focus in the input while clicking the list.
      if (!e.target.closest("[data-combobox-input]")) e.preventDefault();
    });
    content.addEventListener("click", function (e) {
      var it = e.target.closest(ITEM);
      if (!it || C.isDisabled(it)) return;
      choose(st, it);
    });
    content.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && isOpen(st) && e.target === content) {
        e.preventDefault();
        close(st, true);
      }
    });
    root.addEventListener("focusout", function (e) {
      var to = e.relatedTarget;
      if (!isOpen(st) || (to && (root.contains(to) || content.contains(to)))) return;
      setTimeout(function () {
        var a = document.activeElement;
        if (isOpen(st) && !(a && (root.contains(a) || content.contains(a)))) close(st, false);
      }, 0);
    });
  }

  C.register("combobox", function (root) {
    C.claim(root, '[data-slot="combobox"]', "combobox").forEach(setup);
  });

  document.addEventListener(
    "pointerdown",
    function (e) {
      if (!openSt) return;
      var st = openSt;
      if (st.content.contains(e.target) || st.root.contains(e.target)) return;
      close(st, false);
    },
    true
  );
  var frame = 0;
  function follow(e) {
    if (!openSt) return;
    if (e && e.type === "scroll" && e.target && e.target.nodeType === 1 && openSt.content.contains(e.target)) return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(function () { if (openSt) place(openSt); });
  }
  window.addEventListener("resize", follow);
  document.addEventListener("scroll", follow, true);
})(window.Castanet);

/* ---- js/command.js ---- */
/*
 * Command (port path C). Behaviour modelled on cmdk (MIT, Paco Coursey), including its ranking
 * function command-score (MIT, Superhuman).
 *
 * Markup (src/command.rt): a [cmdk-root] (data-should-filter, data-loop, data-vim-bindings,
 * data-value) with an [cmdk-input], an [cmdk-list] of [cmdk-group]s ([cmdk-group-heading] +
 * [cmdk-group-items]) and [cmdk-item]s (data-value, data-keywords, data-disabled), [cmdk-empty] and
 * [cmdk-separator]s. A CommandDialog is a <dialog data-castanet-modal> around it; with
 * data-command-shortcut="k" ⌘K / Ctrl+K toggles it.
 *
 * - Typing filters and ranks the items (groups sorted by their best item), selects the first match,
 *   hides empty groups and (while searching) separators, and shows [cmdk-empty] when nothing matches.
 * - ↓ ↑, Ctrl+N/J and Ctrl+P/K (vim bindings), Home End, ⌘↓/⌘↑ (first/last), Alt+↓/↑ (next or
 *   previous group) move the selection; data-loop wraps. Pointer movement selects. Enter or a click
 *   chooses: castanet:select (cancelable) on the item; link items then navigate.
 * - Focus stays in the input; aria-activedescendant follows the selection, aria-selected and
 *   data-selected mark it.
 */
(function (C) {
  "use strict";
  var ITEM = "[cmdk-item]";
  var states = new WeakMap(); // root -> state

  // ---- command-score (ported from the command-score package used by cmdk)
  var SCORE_CONTINUE_MATCH = 1;
  var SCORE_SPACE_WORD_JUMP = 0.9;
  var SCORE_NON_SPACE_WORD_JUMP = 0.8;
  var SCORE_CHARACTER_JUMP = 0.17;
  var SCORE_TRANSPOSITION = 0.1;
  var PENALTY_SKIPPED = 0.999;
  var PENALTY_CASE_MISMATCH = 0.9999;
  var PENALTY_NOT_COMPLETE = 0.99;
  var IS_GAP_REGEXP = /[\\\/_+.#"@\[\(\{&]/;
  var COUNT_GAPS_REGEXP = /[\\\/_+.#"@\[\(\{&]/g;
  var IS_SPACE_REGEXP = /[\s-]/;
  var COUNT_SPACE_REGEXP = /[\s-]/g;

  function scoreInner(str, abbr, lowerStr, lowerAbbr, si, ai, memo) {
    if (ai === abbr.length) return si === str.length ? SCORE_CONTINUE_MATCH : PENALTY_NOT_COMPLETE;
    var key = si + "," + ai;
    if (memo[key] !== undefined) return memo[key];
    var ch = lowerAbbr.charAt(ai);
    var index = lowerStr.indexOf(ch, si);
    var high = 0;
    var score, transposed, breaks;
    while (index >= 0) {
      score = scoreInner(str, abbr, lowerStr, lowerAbbr, index + 1, ai + 1, memo);
      if (score > high) {
        if (index === si) {
          score *= SCORE_CONTINUE_MATCH;
        } else if (IS_GAP_REGEXP.test(str.charAt(index - 1))) {
          score *= SCORE_NON_SPACE_WORD_JUMP;
          breaks = str.slice(si, index - 1).match(COUNT_GAPS_REGEXP);
          if (breaks && si > 0) score *= Math.pow(PENALTY_SKIPPED, breaks.length);
        } else if (IS_SPACE_REGEXP.test(str.charAt(index - 1))) {
          score *= SCORE_SPACE_WORD_JUMP;
          breaks = str.slice(si, index - 1).match(COUNT_SPACE_REGEXP);
          if (breaks && si > 0) score *= Math.pow(PENALTY_SKIPPED, breaks.length);
        } else {
          score *= SCORE_CHARACTER_JUMP;
          if (si > 0) score *= Math.pow(PENALTY_SKIPPED, index - si);
        }
        if (str.charAt(index) !== abbr.charAt(ai)) score *= PENALTY_CASE_MISMATCH;
      }
      if (
        (score < SCORE_TRANSPOSITION && lowerStr.charAt(index - 1) === lowerAbbr.charAt(ai + 1)) ||
        (lowerAbbr.charAt(ai + 1) === lowerAbbr.charAt(ai) && lowerStr.charAt(index - 1) !== lowerAbbr.charAt(ai))
      ) {
        transposed = scoreInner(str, abbr, lowerStr, lowerAbbr, index + 1, ai + 2, memo);
        if (transposed * SCORE_TRANSPOSITION > score) score = transposed * SCORE_TRANSPOSITION;
      }
      if (score > high) high = score;
      index = lowerStr.indexOf(ch, index + 1);
    }
    memo[key] = high;
    return high;
  }
  function formatInput(s) {
    return s.toLowerCase().replace(COUNT_SPACE_REGEXP, " ");
  }
  function commandScore(str, abbr, keywords) {
    str = keywords && keywords.length ? str + " " + keywords.join(" ") : str;
    return scoreInner(str, abbr, formatInput(str), formatInput(abbr), 0, 0, {});
  }

  // ---- helpers

  function q(el, sel) {
    return el.querySelector(sel);
  }
  function own(st, el) {
    return el.closest("[cmdk-root]") === st.root;
  }
  function itemsOf(st) {
    return Array.prototype.filter.call(st.root.querySelectorAll(ITEM), function (it) { return own(st, it); });
  }
  function visibleItems(st) {
    return itemsOf(st).filter(function (it) {
      return !it.hidden && !(it.closest("[cmdk-group]") || {}).hidden && it.getAttribute("data-disabled") !== "true";
    });
  }
  function valueOf(it) {
    return it.getAttribute("data-value") || "";
  }
  function groupOf(it) {
    return it.closest("[cmdk-group]");
  }

  function select(st, item, scroll) {
    if (st.selected === item) return;
    if (st.selected) {
      st.selected.setAttribute("aria-selected", "false");
      st.selected.setAttribute("data-selected", "false");
    }
    st.selected = item || null;
    if (st.input) {
      if (item) st.input.setAttribute("aria-activedescendant", C.ensureId(item, "castanet-command-item"));
      else st.input.removeAttribute("aria-activedescendant");
    }
    if (!item) return;
    item.setAttribute("aria-selected", "true");
    item.setAttribute("data-selected", "true");
    if (scroll !== false) scrollTo(st, item);
    C.emit(st.root, "castanet:value-change", { value: valueOf(item) });
  }

  function scrollTo(st, item) {
    var group = groupOf(item);
    var heading = group && q(group, "[cmdk-group-heading]");
    if (heading && visibleItems(st).filter(function (i) { return groupOf(i) === group; })[0] === item) {
      // The first item of a group: bring its heading into view too.
      heading.scrollIntoView({ block: "nearest" });
    }
    item.scrollIntoView({ block: "nearest" });
  }

  function filter(st) {
    var search = st.input ? st.input.value : "";
    var items = itemsOf(st);
    var shouldFilter = st.root.getAttribute("data-should-filter") !== "false";
    var scores = new Map();
    var count = 0;
    items.forEach(function (it) {
      var forced = it.getAttribute("data-force-mount") === "true" || (groupOf(it) && groupOf(it).getAttribute("data-force-mount") === "true");
      var kw = (it.getAttribute("data-keywords") || "").split(/\s+/).filter(Boolean);
      // As cmdk: force-mounted items stay visible but keep their real score (for sorting and
      // for the empty state).
      var s = !search || !shouldFilter ? 1 : commandScore(valueOf(it), search, kw);
      scores.set(it, s);
      it.hidden = s <= 0 && !forced;
      if (s > 0) count++;
    });
    var groups = Array.prototype.filter.call(st.root.querySelectorAll("[cmdk-group]"), function (g) { return own(st, g); });
    groups.forEach(function (g) {
      if (g.getAttribute("data-force-mount") === "true") {
        g.hidden = false;
        return;
      }
      g.hidden = !Array.prototype.some.call(g.querySelectorAll(ITEM), function (it) { return !it.hidden; });
    });
    Array.prototype.forEach.call(st.root.querySelectorAll("[cmdk-separator]"), function (sep) {
      if (own(st, sep)) sep.hidden = !!search && sep.getAttribute("data-always-render") !== "true";
    });
    if (st.empty) st.empty.hidden = count > 0;
    sort(st, search && shouldFilter ? scores : null, groups);
    if (st.list) {
      var sizer = q(st.list, "[cmdk-list-sizer]") || st.list;
      st.list.style.setProperty("--cmdk-list-height", sizer.offsetHeight + "px");
    }
    if (st.input) st.input.setAttribute("aria-expanded", "true");
    return count;
  }

  // Ranks items inside each items container by score (stable), and groups by their best item. An
  // empty search restores the original order.
  function sort(st, scores, groups) {
    var containers = [];
    itemsOf(st).forEach(function (it) {
      if (containers.indexOf(it.parentNode) < 0) containers.push(it.parentNode);
    });
    containers.forEach(function (box) {
      var kids = Array.prototype.filter.call(box.children, function (c) { return c.matches(ITEM); });
      kids
        .slice()
        .sort(function (a, b) {
          var d = scores ? scores.get(b) - scores.get(a) : 0;
          return d || st.order.get(a) - st.order.get(b);
        })
        .forEach(function (it) { box.appendChild(it); });
    });
    var parents = [];
    groups.forEach(function (g) {
      if (parents.indexOf(g.parentNode) < 0) parents.push(g.parentNode);
    });
    parents.forEach(function (parent) {
      var gs = Array.prototype.filter.call(parent.children, function (c) { return c.matches("[cmdk-group]"); });
      if (gs.length < 2) return;
      var best = function (g) {
        var m = 0;
        Array.prototype.forEach.call(g.querySelectorAll(ITEM), function (it) {
          if (scores && scores.get(it) > m) m = scores.get(it);
        });
        return m;
      };
      var sorted = gs.slice().sort(function (a, b) {
        var d = scores ? best(b) - best(a) : 0;
        return d || st.order.get(a) - st.order.get(b);
      });
      // Swap the groups into the slots they occupied, so separators and other children stay put.
      var placeholders = gs.map(function (g) {
        var p = document.createComment("");
        parent.insertBefore(p, g);
        return p;
      });
      sorted.forEach(function (g, i) { parent.insertBefore(g, placeholders[i]); });
      placeholders.forEach(function (p) { p.remove(); });
    });
  }

  function move(st, delta) {
    var items = visibleItems(st);
    if (!items.length) return;
    var i = items.indexOf(st.selected);
    var next = i + delta;
    if (st.root.getAttribute("data-loop") === "true") next = (next + items.length) % items.length;
    else next = Math.max(0, Math.min(items.length - 1, next));
    if (i < 0) next = delta > 0 ? 0 : items.length - 1;
    select(st, items[next]);
  }

  function moveGroup(st, delta) {
    var items = visibleItems(st);
    var cur = st.selected && groupOf(st.selected);
    var groups = [];
    items.forEach(function (it) {
      var g = groupOf(it);
      if (g && groups.indexOf(g) < 0) groups.push(g);
    });
    var gi = groups.indexOf(cur) + delta;
    if (st.root.getAttribute("data-loop") === "true") gi = (gi + groups.length) % groups.length;
    var g = groups[gi];
    if (!g) {
      move(st, delta);
      return;
    }
    select(st, items.filter(function (it) { return groupOf(it) === g; })[0]);
  }

  // Enter: a link item is clicked (the click handler reports it and it navigates unless cancelled).
  function choose(st, item) {
    if (!item || item.getAttribute("data-disabled") === "true") return;
    select(st, item, false);
    if (item.tagName === "A" && item.hasAttribute("href")) item.click();
    else C.emit(item, "castanet:select", { value: valueOf(item) }, true);
  }

  function setup(root) {
    var st = {
      root: root,
      input: Array.prototype.filter.call(root.querySelectorAll("[cmdk-input]"), function (i) { return i.closest("[cmdk-root]") === root; })[0] || null,
      list: q(root, "[cmdk-list]"),
      empty: q(root, "[cmdk-empty]"),
      selected: null,
      order: new Map(),
    };
    states.set(root, st);
    var n = 0;
    Array.prototype.forEach.call(root.querySelectorAll(ITEM + ", [cmdk-group]"), function (el) { st.order.set(el, n++); });
    itemsOf(st).forEach(function (it) {
      C.ensureId(it, "castanet-command-item");
      if (!it.hasAttribute("data-value")) it.setAttribute("data-value", (it.textContent || "").trim());
    });
    Array.prototype.forEach.call(root.querySelectorAll("[cmdk-group]"), function (g) {
      var h = q(g, "[cmdk-group-heading]");
      var box = q(g, "[cmdk-group-items]");
      if (h && box) box.setAttribute("aria-labelledby", C.ensureId(h, "castanet-command-heading"));
    });
    if (st.list && st.input) {
      st.input.setAttribute("aria-controls", C.ensureId(st.list, "castanet-command-list"));
      var label = q(root, "[cmdk-label]");
      if (label) {
        label.setAttribute("for", C.ensureId(st.input, "castanet-command-input"));
        st.input.setAttribute("aria-labelledby", C.ensureId(label, "castanet-command-label"));
      }
    }
    filter(st);
    var initial = root.getAttribute("data-value");
    var first = visibleItems(st).filter(function (it) { return initial !== null && valueOf(it) === initial; })[0] || visibleItems(st)[0];
    select(st, first, false);

    if (st.input) {
      st.input.addEventListener("input", function () {
        filter(st);
        C.emit(root, "castanet:search", { search: st.input.value });
        var vis = visibleItems(st);
        if (st.selected) {
          st.selected.setAttribute("aria-selected", "false");
          st.selected.setAttribute("data-selected", "false");
          st.selected = null;
        }
        select(st, vis[0]);
        if (st.list) st.list.scrollTop = 0;
      });
    }

    root.addEventListener("keydown", function (e) {
      if (e.defaultPrevented || e.isComposing || e.keyCode === 229) return;
      var dlg = root.closest("dialog[data-command-shortcut]");
      // A dialog's own Ctrl+<key> shortcut wins over the vim binding on that key.
      var vim = root.getAttribute("data-vim-bindings") !== "false" && e.ctrlKey && !(dlg && dlg.getAttribute("data-command-shortcut") === e.key.toLowerCase());
      var k = e.key;
      if (k === "ArrowDown" || (vim && (k === "n" || k === "j"))) {
        e.preventDefault();
        if (e.metaKey) select(st, visibleItems(st).slice(-1)[0]);
        else if (e.altKey) moveGroup(st, 1);
        else move(st, 1);
      } else if (k === "ArrowUp" || (vim && (k === "p" || k === "k"))) {
        e.preventDefault();
        if (e.metaKey) select(st, visibleItems(st)[0]);
        else if (e.altKey) moveGroup(st, -1);
        else move(st, -1);
      } else if (k === "Home") {
        e.preventDefault();
        select(st, visibleItems(st)[0]);
      } else if (k === "End") {
        e.preventDefault();
        select(st, visibleItems(st).slice(-1)[0]);
      } else if (k === "Enter") {
        e.preventDefault();
        choose(st, st.selected);
      }
    });

    root.addEventListener("pointermove", function (e) {
      var it = e.target.closest && e.target.closest(ITEM);
      if (!it || !own(st, it) || it.getAttribute("data-disabled") === "true") return;
      select(st, it, false);
    });
    root.addEventListener("click", function (e) {
      var it = e.target.closest && e.target.closest(ITEM);
      if (!it || !own(st, it)) return;
      if (it.getAttribute("data-disabled") === "true") {
        e.preventDefault();
        return;
      }
      select(st, it, false);
      if (!C.emit(it, "castanet:select", { value: valueOf(it) }, true)) e.preventDefault();
    });
    // Keep focus in the input when the list is clicked.
    root.addEventListener("mousedown", function (e) {
      if (st.input && e.target.closest && e.target.closest("[cmdk-list]") && document.activeElement === st.input) e.preventDefault();
    });
  }

  C.register("command", function (root) {
    C.claim(root, "[cmdk-root]", "command").forEach(setup);
  });

  // CommandDialog: opening focuses the input and starts from a clean search.
  document.addEventListener("castanet:open", function (e) {
    var d = e.target;
    if (!d.matches || !d.matches("dialog.cn-command-dialog-content")) return;
    var root = q(d, "[cmdk-root]");
    var st = root && states.get(root);
    if (!st || !st.input) return;
    if (st.input.value) {
      st.input.value = "";
      st.input.dispatchEvent(new Event("input", { bubbles: true }));
    }
    C.focus(st.input);
  });

  // ⌘K / Ctrl+K style shortcuts (data-command-shortcut on the dialog).
  document.addEventListener("keydown", function (e) {
    if (e.defaultPrevented || !(e.metaKey || e.ctrlKey) || e.altKey || e.key.length !== 1) return;
    var d = document.querySelector('dialog[data-command-shortcut="' + CSS.escape(e.key.toLowerCase()) + '"]');
    if (!d) return;
    e.preventDefault();
    if (d.open) C.modal.close(d);
    else C.modal.open(d, document.activeElement);
  });
})(window.Castanet);

/* ---- js/context_menu.js ---- */
/*
 * Context Menu (port path C). Behaviour modelled on Radix UI's ContextMenu (MIT).
 *
 * Markup (src/context_menu.rt): a [data-slot=context-menu] root holding a
 * [data-slot=context-menu-trigger] area and a [popover=manual][role=menu] content. Submenus are
 * [data-slot=context-menu-sub] wrappers (sub trigger + sub content) nested inside the menu.
 *
 * - Opens on the `contextmenu` event over the trigger (right click, the Menu key, Shift+F10) and
 *   on a 700ms touch long-press, at the pointer (side right, align start, offset 2, flipping and
 *   clamping into the viewport). A disabled trigger ([data-disabled]) leaves the native menu.
 *   A pointer open focuses the menu itself, a keyboard open its first item.
 * - Menu: ↑ ↓ Home End (no wrap), typeahead, Enter / Space select, → opens a submenu, ← closes it,
 *   Esc / Tab close everything and give focus back to where it was; a pointerdown outside closes;
 *   a right click elsewhere on the trigger reopens it there. Hover focuses items and opens subs.
 * - Selecting: checkbox items toggle, radio items check within their group, then
 *   castanet:select (cancelable) fires and the menu closes unless cancelled.
 *
 * The menus themselves run on Castanet.menuTree (js/00-core.js), shared with dropdown_menu and
 * menubar.
 */
(function (C) {
  "use strict";

  // ------------------------------------------------------------------ context menu

  var tree = C.menuTree({
    prefix: "radix-context-menu-content",
    slot: "context-menu",
    refocus: function (menu, st) {
      if (st.restore) st.restore();
    },
    onClose: function (menu) {
      tree.state(menu).restore = null;
    },
    keepOpen: function () {
      return false; // any pointerdown outside the menu closes; a right click reopens it
    },
  });
  var contentOf = new WeakMap(); // trigger -> content

  function point(x, y) {
    return {
      getBoundingClientRect: function () {
        return { top: y, bottom: y, left: x, right: x, width: 0, height: 0, x: x, y: y };
      },
    };
  }

  function openAt(trigger, x, y, where) {
    var content = contentOf.get(trigger);
    if (!content || C.isDisabled(trigger)) return;
    var st = tree.state(content);
    var restore = st.restore; // reopening elsewhere keeps the focus to return to
    if (tree.isOpen(content)) tree.close(content, false);
    st.anchor = point(x, y);
    st.restore = restore || C.returnFocus(trigger);
    tree.open(content, where);
  }

  function setup(root) {
    var content = root.querySelector('[data-slot="context-menu-content"]');
    var trigger = root.querySelector('[data-slot="context-menu-trigger"]');
    if (!content || !trigger || content.contains(trigger)) return;
    tree.register(content, trigger, null);
    tree.registerSubs(content);
    contentOf.set(trigger, content);

    // Touch / pen long-press (700ms, as Radix).
    var timer = 0;
    function cancel() {
      clearTimeout(timer);
    }
    trigger.addEventListener("contextmenu", function (e) {
      cancel(); // a platform long-press fires contextmenu itself: don't open a second time
      if (C.isDisabled(trigger)) return; // the native menu, as Radix
      e.preventDefault();
      var x = e.clientX;
      var y = e.clientY;
      // The Menu key / Shift+F10 fire it with button 0 (a mouse right click has button 2).
      var keyboard = e.button !== 2;
      if (keyboard && x === 0 && y === 0) {
        var r = trigger.getBoundingClientRect();
        x = r.left;
        y = r.top;
      }
      openAt(trigger, x, y, keyboard ? "first" : "content");
    });

    var pressed = false; // a long-press opened the menu and the finger is still down
    var releasedAt = 0;
    trigger.addEventListener("pointerdown", function (e) {
      if (e.pointerType === "mouse") return;
      cancel();
      var x = e.clientX;
      var y = e.clientY;
      timer = setTimeout(function () {
        pressed = true;
        openAt(trigger, x, y, "content");
      }, 700);
    });
    trigger.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "mouse") cancel();
    });
    function release() {
      cancel();
      if (pressed) releasedAt = Date.now();
      pressed = false;
    }
    trigger.addEventListener("pointerup", release);
    trigger.addEventListener("pointercancel", release);
    // Lifting the finger can send compatibility mouse events to the trigger; that mousedown would
    // move focus out of the menu that just opened.
    trigger.addEventListener("mousedown", function (e) {
      if (Date.now() - releasedAt < 500) e.preventDefault();
    });
  }

  C.register("context-menu", function (root) {
    C.claim(root, '[data-slot="context-menu"]', "context-menu").forEach(setup);
  });
})(window.Castanet);

/* ---- js/dialog.js ---- */
/*
 * Dialog (port path B). The behaviour is the shared modal controller in 00-core.js
 * (Castanet.modal): every <dialog data-castanet-modal> is bound there, and any
 * [data-castanet-open] opens one. Nothing dialog-specific is needed here; this file stays as
 * the place for it.
 */

/* ---- js/dropdown_menu.js ---- */
/*
 * Dropdown Menu (port path C). Behaviour modelled on Radix UI's DropdownMenu (MIT).
 *
 * Markup (src/dropdown_menu.rt): a [data-slot=dropdown-menu] root holding a trigger
 * ([data-castanet-trigger=dropdown-menu]) and a [popover=manual][role=menu] content. Submenus are
 * [data-slot=dropdown-menu-sub] wrappers (sub trigger + sub content) nested inside a menu.
 *
 * - Trigger: click toggles (focus goes to the menu); Enter / Space / ↓ open on the first item,
 *   ↑ on the last.
 * - Menu: ↑ ↓ Home End move focus (no wrap), typeahead, Enter / Space select, → opens a submenu,
 *   ← closes it, Esc and Tab close everything and refocus the trigger, a pointerdown outside
 *   closes. Hovering an item focuses it; hovering a sub trigger opens its submenu.
 * - Selecting: checkbox items toggle, radio items check within their group, then
 *   `castanet:select` (cancelable) fires and the menu closes unless it was cancelled.
 * - Positioning: Castanet.position (side/align/offsets with flip + clamp), kept in place on
 *   scroll and resize; data-state open/closed drives shadcn's animate-in/out classes.
 *
 * The menu engine is Castanet.menuTree (js/00-core.js), shared with context_menu and menubar.
 */
(function (C) {
  "use strict";
  var tree = C.menuTree({ prefix: "radix-dropdown-menu-content", slot: "dropdown-menu" });

  function setupRoot(root) {
    var content = root.querySelector('[data-slot="dropdown-menu-content"]');
    if (!content) return;
    var trigger = Array.prototype.filter.call(
      root.querySelectorAll('[data-castanet-trigger="dropdown-menu"], [data-slot="dropdown-menu-trigger"]'),
      function (t) { return !content.contains(t); }
    )[0];
    if (!trigger) return;
    tree.register(content, trigger, null);
    tree.registerSubs(content);

    var skipClick = false;
    function clearSkip() {
      setTimeout(function () { skipClick = false; }, 0);
    }
    trigger.addEventListener("keydown", function (e) {
      if (C.isDisabled(trigger)) return;
      if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
        e.preventDefault();
        skipClick = e.key !== "ArrowDown";
        // Focus moves into the menu, so the keyup lands elsewhere: clear the flag on the next
        // keyup anywhere (after the click a Space keyup may synthesise on the trigger).
        if (skipClick) document.addEventListener("keyup", clearSkip, { capture: true, once: true });
        tree.open(content, "first");
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        tree.open(content, "last");
      }
    });
    trigger.addEventListener("click", function (e) {
      if (skipClick) {
        skipClick = false;
        return;
      }
      if (C.isDisabled(trigger)) return;
      e.preventDefault();
      if (tree.isOpen(content)) tree.close(content, false);
      else tree.open(content, e.detail === 0 ? "first" : "content");
    });
  }

  C.register("dropdown-menu", function (root) {
    C.claim(root, '[data-slot="dropdown-menu"]', "dropdown-menu").forEach(setupRoot);
  });
})(window.Castanet);

/* ---- js/hover_card.js ---- */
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

/* ---- js/input_group.js ---- */
/*
 * Input Group (port path A). Upstream's InputGroupAddon onClick: a click on an addon, outside
 * its buttons, focuses the group's input. One delegated listener, nothing to initialise.
 */
(function () {
  "use strict";
  document.addEventListener("click", function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var addon = t.closest('[data-slot="input-group-addon"]');
    if (!addon || t.closest("button")) return;
    var input = addon.parentElement && addon.parentElement.querySelector("input");
    if (input) input.focus();
  });
})();

/* ---- js/input_otp.js ---- */
/*
 * Input OTP (port path C). Behaviour modelled on the input-otp library (MIT) that shadcn's
 * InputOTP wraps.
 *
 * Markup (src/input_otp.rt): a [data-input-otp-container] holding the slots
 * ([data-slot=input-otp-slot][data-index]) and one transparent <input data-input-otp> laid over
 * them. The input holds the value; this script mirrors it into the slots:
 *
 * - each slot shows its character; the slot at the selection gets data-active="true" (focus
 *   ring) and, when empty, a blinking fake caret;
 * - selection is kept as the library keeps it: on focus the caret goes to the end (or the last
 *   character is selected when full); a collapsed caret inside the value selects the character
 *   after it, so typing overwrites it; ← → move one slot;
 * - a change that doesn't match the input's `pattern` (a regular expression for the whole
 *   value) is rejected;
 * - events on the input: `castanet:value-change` ({ value }), and `castanet:complete`
 *   ({ value }) once every slot is filled.
 */
(function (C) {
  "use strict";
  var INPUT = "input[data-input-otp]";
  var last = new WeakMap(); // input -> last accepted value

  function container(input) {
    return input.closest("[data-input-otp-container]");
  }
  function maxOf(input) {
    var n = parseInt(input.getAttribute("maxlength"), 10);
    return n > 0 ? n : 6;
  }
  function regexOf(input) {
    var p = input.getAttribute("pattern");
    if (!p) return null;
    try {
      return new RegExp(p);
    } catch (err) {
      return null;
    }
  }

  function render(input) {
    var box = container(input);
    if (!box) return;
    var value = input.value;
    var focused = document.activeElement === input;
    var s = input.selectionStart;
    var e = input.selectionEnd;
    var slots = box.querySelectorAll('[data-slot="input-otp-slot"]');
    Array.prototype.forEach.call(slots, function (slot, pos) {
      var i = parseInt(slot.getAttribute("data-index"), 10);
      if (!(i >= 0)) i = pos;
      var ch = value.charAt(i);
      var active = focused && s !== null && e !== null && ((s === e && i === s) || (i >= s && i < e));
      slot.setAttribute("data-active", active ? "true" : "false");
      var caret = active && !ch;
      if (slot.textContent !== ch || !!slot.querySelector(".cn-input-otp-caret") !== caret) {
        slot.textContent = ch;
        if (caret) {
          var wrap = document.createElement("div");
          wrap.className = "cn-input-otp-caret";
          wrap.appendChild(document.createElement("div"));
          slot.appendChild(wrap);
        }
      }
    });
  }

  /** The library's selection model (see the header). */
  function normalize(input) {
    if (document.activeElement !== input) return;
    var s = input.selectionStart;
    var e = input.selectionEnd;
    if (s === null || s !== e) return;
    var len = input.value.length;
    var max = maxOf(input);
    if (s < len) input.setSelectionRange(s, s + 1);
    else if (len >= max) input.setSelectionRange(max - 1, max);
  }

  function isOtp(el) {
    return !!(el && el.matches && el.matches(INPUT));
  }

  C.register("input-otp", function (root) {
    C.claim(root, INPUT, "input-otp").forEach(function (input) {
      last.set(input, input.value);
      render(input);
    });
  });

  document.addEventListener("focusin", function (e) {
    var input = e.target;
    if (!isOtp(input)) return;
    var len = input.value.length;
    input.setSelectionRange(Math.min(len, maxOf(input) - 1), len);
    render(input);
  });
  document.addEventListener("focusout", function (e) {
    if (isOtp(e.target)) render(e.target);
  });

  document.addEventListener("input", function (e) {
    var input = e.target;
    if (!isOtp(input)) return;
    var re = regexOf(input);
    var prev = last.has(input) ? last.get(input) : "";
    if (re && input.value !== "" && !re.test(input.value)) {
      var at = Math.min(prev.length, input.selectionStart === null ? prev.length : input.selectionStart);
      input.value = prev;
      input.setSelectionRange(at, at);
      normalize(input);
      render(input);
      return;
    }
    last.set(input, input.value);
    normalize(input);
    render(input);
    if (input.value !== prev) {
      C.emit(input, "castanet:value-change", { value: input.value });
      if (input.value.length === maxOf(input)) C.emit(input, "castanet:complete", { value: input.value });
    }
  });

  // ← / → move one slot at a time (handled here, not left to selectionchange, which fires later).
  document.addEventListener("keydown", function (e) {
    var input = e.target;
    if (!isOtp(input) || e.shiftKey || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    var s = input.selectionStart;
    if (s === null) return;
    var len = input.value.length;
    var max = maxOf(input);
    var to = e.key === "ArrowLeft" ? Math.max(0, s - 1) : Math.min(len, s + 1);
    e.preventDefault();
    if (to < len) input.setSelectionRange(to, to + 1);
    else if (len >= max) input.setSelectionRange(max - 1, max);
    else input.setSelectionRange(len, len);
    render(input);
  });

  // Caret moves (arrows, clicks, Home/End) only fire selectionchange.
  document.addEventListener("selectionchange", function () {
    var input = document.activeElement;
    if (!isOtp(input)) return;
    normalize(input);
    render(input);
  });

  document.addEventListener("reset", function (e) {
    var form = e.target;
    setTimeout(function () {
      Array.prototype.forEach.call(form.querySelectorAll ? form.querySelectorAll(INPUT) : [], function (input) {
        last.set(input, input.value);
        render(input);
      });
    }, 0);
  });
})(window.Castanet);

/* ---- js/menubar.js ---- */
/*
 * Menubar (port path C). Behaviour modelled on Radix UI's Menubar (MIT), WAI-ARIA APG menubar.
 * Uses Castanet.menuTree (js/00-core.js) for the menus themselves.
 *
 * Markup (src/menubar.rt): a [role=menubar][data-slot=menubar] bar of [data-slot=menubar-menu]
 * wrappers, each holding a [data-slot=menubar-trigger] button and a [popover=manual][role=menu]
 * content; submenus are [data-slot=menubar-sub] wrappers inside a menu.
 *
 * - Bar: one tab stop (roving tabindex); ← → move between triggers (wrapping, reversed in RTL),
 *   Home / End go to the first / last; ↓ Enter Space open the menu on its first item, ↑ on the
 *   last. A click toggles the menu; while one menu is open, hovering another trigger switches.
 * - Menu: as the dropdown menu (↑ ↓ Home End, typeahead, Enter / Space select, → / ← open and
 *   close submenus). ← / → on an item without a submenu open the previous / next menu of the
 *   bar. Esc closes and refocuses the trigger, Tab closes, a pointerdown outside the bar closes.
 */
(function (C) {
  "use strict";

  var bars = new WeakMap(); // content -> { bar, trigger }

  function triggersOf(bar) {
    return Array.prototype.filter.call(bar.querySelectorAll('[data-slot="menubar-trigger"]'), function (t) {
      return t.closest('[data-slot="menubar"]') === bar;
    });
  }
  function enabled(bar) {
    return triggersOf(bar).filter(function (t) { return !C.isDisabled(t); });
  }
  function contentOf(trigger) {
    var m = trigger.closest('[data-slot="menubar-menu"]');
    return m && m.querySelector('[data-slot="menubar-content"]');
  }
  function openIn(bar) {
    return tree.openRoots().filter(function (m) {
      var b = bars.get(m);
      return b && b.bar === bar;
    })[0];
  }
  function rtl(bar) {
    return getComputedStyle(bar).direction === "rtl";
  }
  function setTabStop(bar, trigger) {
    triggersOf(bar).forEach(function (t) {
      t.tabIndex = t === trigger ? 0 : -1;
    });
  }
  function neighbour(bar, trigger, dir) {
    var list = enabled(bar);
    var i = list.indexOf(trigger);
    if (!list.length) return null;
    return list[(i + dir + list.length) % list.length];
  }

  var tree = C.menuTree({
    prefix: "radix-menubar-content",
    slot: "menubar",
    onArrow: function (menu, dir) {
      var b = bars.get(menu);
      if (!b) return;
      if (rtl(b.bar)) dir = -dir;
      var next = neighbour(b.bar, b.trigger, dir);
      if (!next || next === b.trigger) return;
      setTabStop(b.bar, next);
      tree.open(contentOf(next), "first");
    },
    keepOpen: function (target, menu) {
      var b = bars.get(menu);
      return !!(b && b.bar.contains(target));
    },
  });

  function setupBar(bar) {
    var list = triggersOf(bar);
    var first = enabled(bar)[0] || null;
    setTabStop(bar, first);
    list.forEach(function (trigger) {
      var content = contentOf(trigger);
      if (!content) return;
      tree.register(content, trigger, null);
      tree.registerSubs(content);
      bars.set(content, { bar: bar, trigger: trigger });

      var skipClick = false;
      function clearSkip() {
        setTimeout(function () { skipClick = false; }, 0);
      }
      trigger.addEventListener("keydown", function (e) {
        if (C.isDisabled(trigger)) return;
        var key = e.key;
        if (rtl(bar) && (key === "ArrowLeft" || key === "ArrowRight")) key = key === "ArrowLeft" ? "ArrowRight" : "ArrowLeft";
        if (key === "Enter" || key === " " || key === "ArrowDown") {
          e.preventDefault();
          skipClick = key !== "ArrowDown";
          // Focus moves into the menu, so the keyup lands elsewhere: clear the flag on the next
          // keyup anywhere (after the click a Space keyup may synthesise on the trigger).
          if (skipClick) document.addEventListener("keyup", clearSkip, { capture: true, once: true });
          tree.open(content, "first");
        } else if (key === "ArrowUp") {
          e.preventDefault();
          tree.open(content, "last");
        } else if (key === "ArrowLeft" || key === "ArrowRight" || key === "Home" || key === "End") {
          e.preventDefault();
          var all = enabled(bar);
          var next =
            key === "Home" ? all[0] : key === "End" ? all[all.length - 1] : neighbour(bar, trigger, key === "ArrowRight" ? 1 : -1);
          if (!next) return;
          setTabStop(bar, next);
          C.focus(next);
        } else if (key === "Escape" && tree.isOpen(content)) {
          e.preventDefault();
          tree.close(content, true);
        }
      });
      trigger.addEventListener("click", function (e) {
        if (skipClick) {
          skipClick = false;
          return;
        }
        if (C.isDisabled(trigger)) return;
        e.preventDefault();
        setTabStop(bar, trigger);
        if (tree.isOpen(content)) tree.close(content, false);
        else tree.open(content, e.detail === 0 ? "first" : "content");
      });
      trigger.addEventListener("pointerenter", function (e) {
        if (e.pointerType && e.pointerType !== "mouse") return;
        var current = openIn(bar);
        if (!current || current === content || C.isDisabled(trigger)) return;
        setTabStop(bar, trigger);
        tree.open(content, "content");
      });
      trigger.addEventListener("focus", function () {
        setTabStop(bar, trigger);
      });
    });
  }

  C.register("menubar", function (root) {
    C.claim(root, '[data-slot="menubar"]', "menubar").forEach(setupBar);
  });
})(window.Castanet);

/* ---- js/message_scroller.js ---- */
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

/* ---- js/navigation_menu.js ---- */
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

/* ---- js/popover.js ---- */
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

/* ---- js/progress.js ---- */
/*
 * Progress (port path A, plus this). Behaviour modelled on Radix UI's Progress (MIT).
 *
 * Markup (src/progress.rt): [data-slot=progress][role=progressbar] holding
 * [data-slot=progress-indicator]; both carry data-state, data-value (if any) and data-max.
 *
 * - On init, applies the indicator's transform from data-value / data-max through the CSSOM,
 *   so the bar renders even where a CSP blocks inline style attributes.
 * - Castanet.progress.set(el, value, max?) updates a progress bar in place (value null or out
 *   of range = indeterminate), with Radix's ARIA and data attributes, and emits
 *   `castanet:value-change` { value, max }.
 */
(function (C) {
  "use strict";

  function valid(v, max) {
    return typeof v === "number" && isFinite(v) && v >= 0 && v <= max;
  }
  function round2(x) {
    return Math.round(x * 100) / 100;
  }

  function apply(el, value, max) {
    var ind = el.querySelector('[data-slot="progress-indicator"]');
    var state = value === null ? "indeterminate" : value === max ? "complete" : "loading";
    var pct = value === null ? 0 : round2((value / max) * 100);
    [el, ind].forEach(function (n) {
      if (!n) return;
      n.setAttribute("data-state", state);
      n.setAttribute("data-max", String(max));
      if (value === null) n.removeAttribute("data-value");
      else n.setAttribute("data-value", String(value));
    });
    el.setAttribute("aria-valuemax", String(max));
    el.setAttribute("aria-valuemin", "0");
    if (value === null) {
      el.removeAttribute("aria-valuenow");
      el.removeAttribute("aria-valuetext");
    } else {
      el.setAttribute("aria-valuenow", String(value));
      el.setAttribute("aria-valuetext", Math.round((value / max) * 100) + "%");
    }
    if (ind) ind.style.transform = "translateX(-" + round2(100 - pct) + "%)";
  }

  function read(el) {
    var max = parseFloat(el.getAttribute("data-max"));
    if (!(max > 0) || !isFinite(max)) max = 100;
    var v = el.hasAttribute("data-value") ? parseFloat(el.getAttribute("data-value")) : null;
    return { value: valid(v, max) ? v : null, max: max };
  }

  C.progress = {
    /** Sets the value (and optionally the max) of a [data-slot=progress] element. */
    set: function (el, value, max) {
      if (!el) return;
      var cur = read(el);
      var m = typeof max === "number" && max > 0 && isFinite(max) ? max : cur.max;
      var v = valid(value, m) ? value : null;
      apply(el, v, m);
      C.emit(el, "castanet:value-change", { value: v, max: m });
    },
  };

  C.register("progress", function (root) {
    C.claim(root, '[data-slot="progress"]', "progress").forEach(function (el) {
      var cur = read(el);
      apply(el, cur.value, cur.max);
    });
  });
})(window.Castanet);

/* ---- js/radio_group.js ---- */
/*
 * Radio Group (port path A: native <input type="radio">). Behaviour modelled on Radix UI's
 * RadioGroup (MIT). The browser supplies the keyboard model (one tab stop on the checked item,
 * arrow keys move and check, wrapping) and form submission; this script mirrors the state into
 * Radix's data-state="checked|unchecked" on every item (Castanet.syncChecked).
 *
 * - change: re-syncs the items (checking one unchecks its siblings without a change event on
 *   them) and emits `castanet:value-change` ({ value, name }) on the radio group.
 * - Init and form reset re-sync. Code that sets `.checked` itself should dispatch a "change"
 *   event (or call Castanet.init).
 */
(function (C) {
  "use strict";
  C.register(
    "radio-group",
    C.syncChecked('[data-slot="radio-group-item"]', function (el) {
      var group = el.closest('[data-slot="radio-group"]') || el;
      C.emit(group, "castanet:value-change", { value: el.value, name: el.name });
    })
  );
})(window.Castanet);

/* ---- js/resizable.js ---- */
/*
 * Resizable (port path C). Behaviour modelled on react-resizable-panels (MIT) and the WAI-ARIA
 * window splitter pattern.
 * Markup (src/resizable.rt): [data-slot=resizable-panel-group][aria-orientation] whose direct
 * children are [data-slot=resizable-panel] (data-default-size / data-min-size / data-max-size /
 * data-collapsible / data-collapsed-size, all percentages) and [data-slot=resizable-handle]
 * (role=separator) between them. A panel's size is its flex-grow.
 * - Pointer: drag a handle to resize the panels on either side (clamped to their min/max; a
 *   collapsible panel dragged below half its min size snaps to its collapsed size).
 * - Keyboard on a focused handle: ← → (side-by-side panels) or ↑ ↓ (stacked) resize by 10%,
 *   Home / End set the panel before the handle to its min / max, Enter collapses or restores
 *   it when it is collapsible.
 * - The handle's aria-valuenow / -valuemin / -valuemax describe the panel before it.
 * Event (bubbling, on the group): castanet:value-change, detail.layout (array of percentages).
 * API: Castanet.resizable(group) → { getLayout(), setLayout(array) }.
 */
(function (C) {
  "use strict";
  var STEP = 10;
  var groups = new WeakMap();

  function num(v, d) {
    var n = parseFloat(v);
    return isFinite(n) ? n : d;
  }
  function round(v) {
    return Math.round(v * 1000) / 1000;
  }
  function kids(group, slot) {
    return Array.prototype.filter.call(group.children, function (c) {
      return c.getAttribute("data-slot") === slot;
    });
  }
  function horizontal(group) {
    return (group.getAttribute("aria-orientation") || group.getAttribute("data-orientation")) !== "vertical";
  }

  function setup(group) {
    var panels = kids(group, "resizable-panel").map(function (el) {
      return {
        el: el,
        def: el.hasAttribute("data-default-size") ? num(el.getAttribute("data-default-size"), null) : null,
        min: num(el.getAttribute("data-min-size"), 0),
        max: num(el.getAttribute("data-max-size"), 100),
        collapsible: el.hasAttribute("data-collapsible"),
        collapsed: num(el.getAttribute("data-collapsed-size"), 0),
        restore: null,
      };
    });
    var given = 0;
    var free = 0;
    panels.forEach(function (p) {
      if (p.def === null) free++;
      else given += p.def;
    });
    var share = free ? Math.max(0, 100 - given) / free : 0;
    var layout = panels.map(function (p) {
      return p.def === null ? share : p.def;
    });
    var total = layout.reduce(function (a, b) { return a + b; }, 0) || 1;
    layout = layout.map(function (v) { return (v * 100) / total; });
    var st = { group: group, panels: panels, handles: kids(group, "resizable-handle"), layout: layout };
    groups.set(group, st);
    var handleOrientation = horizontal(group) ? "vertical" : "horizontal";
    st.handles.forEach(function (h) {
      h.setAttribute("aria-orientation", handleOrientation);
    });
    apply(st);
    return st;
  }

  function stateOf(group) {
    return groups.get(group) || setup(group);
  }

  function apply(st) {
    st.panels.forEach(function (p, i) {
      var v = round(st.layout[i]);
      p.el.style.flexGrow = String(v);
      p.el.setAttribute("data-panel-size", String(v));
    });
    st.handles.forEach(function (h, i) {
      var p = st.panels[i];
      if (!p) return;
      h.setAttribute("aria-controls", C.ensureId(p.el, "resizable-panel"));
      h.setAttribute("aria-valuenow", String(Math.round(st.layout[i])));
      h.setAttribute("aria-valuemin", String(Math.round(p.collapsible ? p.collapsed : p.min)));
      h.setAttribute("aria-valuemax", String(Math.round(p.max)));
    });
  }

  function clampPanel(p, size) {
    if (p.collapsible && size < p.min) return size < (p.min + p.collapsed) / 2 ? p.collapsed : p.min;
    return Math.min(p.max, Math.max(p.min, size));
  }

  /** The layout after moving handle `i` by `delta` percent, starting from `base`. */
  function resized(st, base, i, delta) {
    var a = st.panels[i];
    var b = st.panels[i + 1];
    if (!a || !b) return base;
    var pair = base[i] + base[i + 1];
    var d1 = clampPanel(a, base[i] + delta) - base[i];
    var d2 = base[i + 1] - clampPanel(b, base[i + 1] - delta);
    var d = Math.abs(d1) < Math.abs(d2) ? d1 : d2;
    if ((d1 > 0) !== (d2 > 0)) d = 0;
    var next = base.slice();
    next[i] = base[i] + d;
    next[i + 1] = pair - next[i];
    // The smaller move may leave a snapping (collapsible) panel between its collapsed and min size.
    if (Math.abs(clampPanel(a, next[i]) - next[i]) > 1e-6 || Math.abs(clampPanel(b, next[i + 1]) - next[i + 1]) > 1e-6) return base;
    return next;
  }

  function commit(st, layout) {
    var changed = layout.some(function (v, k) { return Math.abs(v - st.layout[k]) > 1e-6; });
    st.layout = layout;
    apply(st);
    if (changed) C.emit(st.group, "castanet:value-change", { layout: layout.map(round) });
  }

  C.resizable = function (group) {
    var st = stateOf(group);
    return {
      getLayout: function () { return st.layout.map(round); },
      setLayout: function (layout) {
        if (!layout || layout.length !== st.panels.length) return;
        commit(st, layout.map(function (v, k) { return clampPanel(st.panels[k], num(v, 0)); }));
      },
    };
  };

  C.register("resizable", function (root) {
    C.claim(root, '[data-slot="resizable-panel-group"]', "resizable").forEach(setup);
  });

  function handleInfo(h) {
    var group = h.parentElement;
    if (!group || group.getAttribute("data-slot") !== "resizable-panel-group") return null;
    var st = stateOf(group);
    var i = st.handles.indexOf(h);
    return i < 0 ? null : { st: st, i: i };
  }

  document.addEventListener("pointerdown", function (e) {
    var h = e.target.closest && e.target.closest('[data-slot="resizable-handle"]');
    if (!h || e.button !== 0 || C.isDisabled(h)) return;
    var info = handleInfo(h);
    if (!info) return;
    e.preventDefault();
    var st = info.st;
    var horiz = horizontal(st.group);
    var px = st.panels.reduce(function (sum, p) {
      var r = p.el.getBoundingClientRect();
      return sum + (horiz ? r.width : r.height);
    }, 0) || 1;
    var start = horiz ? e.clientX : e.clientY;
    var base = st.layout.slice();
    h.setAttribute("data-resize-handle-state", "drag");
    C.focus(h);
    try {
      h.setPointerCapture(e.pointerId);
    } catch (err) {
      /* synthetic events have no active pointer */
    }
    function move(ev) {
      var delta = (((horiz ? ev.clientX : ev.clientY) - start) / px) * 100;
      var next = resized(st, base, info.i, delta);
      st.layout = next;
      apply(st);
    }
    function up() {
      h.removeEventListener("pointermove", move);
      h.removeEventListener("pointerup", up);
      h.removeEventListener("pointercancel", up);
      h.setAttribute("data-resize-handle-state", "inactive");
      var final = st.layout;
      st.layout = base;
      commit(st, final);
    }
    h.addEventListener("pointermove", move);
    h.addEventListener("pointerup", up);
    h.addEventListener("pointercancel", up);
  });

  document.addEventListener("keydown", function (e) {
    var h = e.target.closest && e.target.closest('[data-slot="resizable-handle"]');
    if (!h || C.isDisabled(h) || e.altKey || e.ctrlKey || e.metaKey) return;
    var info = handleInfo(h);
    if (!info) return;
    var st = info.st;
    var i = info.i;
    var p = st.panels[i];
    var horiz = horizontal(st.group);
    var cur = st.layout[i];
    var delta = null;
    if (e.key === (horiz ? "ArrowLeft" : "ArrowUp")) delta = -STEP;
    else if (e.key === (horiz ? "ArrowRight" : "ArrowDown")) delta = STEP;
    else if (e.key === "Home") delta = (p.collapsible ? p.collapsed : p.min) - cur;
    else if (e.key === "End") delta = p.max - cur;
    else if (e.key === "Enter" && p.collapsible) {
      if (Math.abs(cur - p.collapsed) < 1e-6) {
        delta = (p.restore !== null ? p.restore : Math.max(p.min, p.def || p.min)) - cur;
      } else {
        p.restore = cur;
        delta = p.collapsed - cur;
      }
    }
    if (delta === null) return;
    e.preventDefault();
    var next = resized(st, st.layout, i, delta);
    commit(st, next);
  });

  document.addEventListener("pointerover", function (e) {
    var h = e.target.closest && e.target.closest('[data-slot="resizable-handle"]');
    if (h && h.getAttribute("data-resize-handle-state") === "inactive" && !C.isDisabled(h)) h.setAttribute("data-resize-handle-state", "hover");
  });
  document.addEventListener("pointerout", function (e) {
    var h = e.target.closest && e.target.closest('[data-slot="resizable-handle"]');
    if (h && h.getAttribute("data-resize-handle-state") === "hover") h.setAttribute("data-resize-handle-state", "inactive");
  });
})(window.Castanet);

/* ---- js/scroll_area.js ---- */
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

/* ---- js/select.js ---- */
/*
 * Select (port path C). Behaviour modelled on Radix UI's Select (MIT).
 *
 * Markup (src/select.rt): a [data-slot=select] root (data-value, data-disabled, data-required)
 * holding a [data-slot=select-trigger] button (role=combobox) with a [data-slot=select-value],
 * a [data-slot=select-content] popover (role=listbox, data-position item-aligned|popper, side,
 * align, offsets) with [data-slot=select-item] options (data-value), and an optional hidden
 * [data-slot=select-input] that carries the value for forms.
 *
 * - Trigger: pointer down (mouse) or click opens; Enter / Space / ↓ / ↑ open; typing while closed
 *   selects the matching item without opening (typeahead).
 * - Open: focus goes to the selected item (else the first); ↑ ↓ Home End move (no wrap), typeahead,
 *   Enter / Space / click select and close; Esc, Tab (blocked), pointer down outside, window blur
 *   or resize close. Focus returns to the trigger. Hovering an item focuses it; press on the
 *   trigger, drag and release over an item selects it (as Radix).
 * - Item-aligned: the selected item is placed over the trigger, its text over the value; popper:
 *   Castanet.position below/above the trigger. Scroll buttons show while the list can scroll that
 *   way and scroll it on hover.
 */
(function (C) {
  "use strict";
  var PREFIX = "radix-select-content";
  var PAD = 10;
  var roots = new WeakMap(); // root -> state
  var current = null; // open state

  function q(el, slot) {
    return el.querySelector('[data-slot="' + slot + '"]');
  }
  function allItems(st) {
    return Array.prototype.slice.call(st.content.querySelectorAll('[data-slot="select-item"]'));
  }
  function enabledItems(st) {
    return allItems(st).filter(function (it) { return !C.isDisabled(it); });
  }
  function textOf(item) {
    var t = item.getAttribute("data-text-value");
    if (t) return t.trim();
    var span = q(item, "select-item-text");
    return ((span || item).textContent || "").trim();
  }
  function selectedOf(st) {
    return st.content.querySelector('[data-slot="select-item"][aria-selected="true"]');
  }
  function isOpen(st) {
    return st.content.getAttribute("data-state") === "open";
  }
  function disabled(st) {
    return st.root.hasAttribute("data-disabled") || st.trigger.disabled;
  }

  function show(st, item) {
    allItems(st).forEach(function (it) {
      var on = it === item;
      it.setAttribute("aria-selected", on ? "true" : "false");
      it.setAttribute("data-state", on ? "checked" : "unchecked");
    });
    var value = item ? item.getAttribute("data-value") || "" : "";
    if (st.value) {
      if (item) {
        var span = q(item, "select-item-text");
        if (span) st.value.innerHTML = span.innerHTML;
        else st.value.textContent = textOf(item);
      } else {
        st.value.textContent = st.value.getAttribute("data-placeholder-text") || "";
      }
    }
    if (item) st.trigger.removeAttribute("data-placeholder");
    else st.trigger.setAttribute("data-placeholder", "");
    if (st.input) st.input.value = value;
    st.root.setAttribute("data-value", value);
    return value;
  }

  function choose(st, item) {
    if (!item || C.isDisabled(item)) return;
    var before = st.root.getAttribute("data-value");
    var value = show(st, item);
    if (st.trigger.getAttribute("aria-invalid") === "true" && st.root.hasAttribute("data-required")) {
      st.trigger.removeAttribute("aria-invalid");
    }
    if (value !== before) {
      if (st.input) st.input.dispatchEvent(new Event("change", { bubbles: true }));
      C.emit(st.root, "castanet:value-change", { value: value, text: textOf(item) });
    }
  }

  function updateScrollButtons(st) {
    var v = st.viewport;
    var up = v.scrollTop > 0;
    var down = Math.ceil(v.scrollTop + v.clientHeight) < v.scrollHeight;
    if (st.up) st.up.hidden = !up;
    if (st.down) st.down.hidden = !down;
  }

  function placeItemAligned(st) {
    var content = st.content;
    var style = content.style;
    var vw = document.documentElement.clientWidth;
    var vh = document.documentElement.clientHeight;
    var t = st.trigger.getBoundingClientRect();
    var item = selectedOf(st) || enabledItems(st)[0];
    content.removeAttribute("data-side");
    style.position = "fixed";
    style.left = "0px";
    style.top = "0px";
    style.height = "";
    style.setProperty("--" + PREFIX + "-available-height", Math.max(0, vh - 2 * PAD) + "px");
    st.viewport.scrollTop = 0;
    if (st.up) st.up.hidden = true;
    if (st.down) st.down.hidden = true;

    // Measured with offsets, not rects: the opening zoom-in animation scales the content.
    // Horizontal: the item text starts where the value text starts.
    var vp = st.viewport;
    var vr = (st.value || st.trigger).getBoundingClientRect();
    var textEl = item ? q(item, "select-item-text") || item : null;
    var textOffset = textEl ? content.clientLeft + vp.offsetLeft + offsetIn(textEl, vp, "offsetLeft") : 0;
    var left = vr.left - textOffset;
    style.minWidth = Math.round(t.width + (t.left - left)) + "px";
    var w = content.offsetWidth;
    left = Math.min(Math.max(left, PAD), Math.max(PAD, vw - PAD - w));

    // Vertical: centre the item on the trigger, scrolling the list when it would go off-screen.
    var h = content.offsetHeight;
    var top;
    var centre = function () {
      return content.clientTop + vp.offsetTop + offsetIn(item, vp, "offsetTop") - vp.scrollTop + item.offsetHeight / 2;
    };
    if (item) {
      top = t.top + t.height / 2 - centre();
      // Scroll the list instead; the up button may then take room above the items, so measure again.
      for (var i = 0; i < 3 && top < PAD - 0.5; i++) {
        vp.scrollTop += PAD - top;
        updateScrollButtons(st);
        top = t.top + t.height / 2 - centre();
      }
      top = Math.max(PAD, top);
    } else {
      top = t.top;
    }
    h = content.offsetHeight;
    var below = vh - PAD - top;
    if (h > below) {
      // Too tall below the aligned position: shrink the list (it scrolls) while the item still fits,
      // as Radix does; otherwise move it up.
      if (item && below >= centre() + item.offsetHeight / 2 + 8) style.height = Math.floor(below) + "px";
      else top = Math.max(PAD, vh - PAD - h);
    }
    style.left = Math.round(left) + "px";
    style.top = Math.round(top) + "px";
    style.setProperty("--" + PREFIX + "-transform-origin", Math.round(t.left + t.width / 2 - left) + "px " + Math.round(t.top + t.height / 2 - top) + "px");
    updateScrollButtons(st);
  }

  // Offset of `el` inside `ancestor` (an offsetParent on its chain), along "offsetTop"/"offsetLeft".
  function offsetIn(el, ancestor, prop) {
    var n = 0;
    while (el && el !== ancestor) {
      n += el[prop];
      el = el.offsetParent;
    }
    return n;
  }

  function place(st) {
    var t = st.trigger.getBoundingClientRect();
    st.content.style.setProperty("--radix-select-trigger-width", t.width + "px");
    st.content.style.setProperty("--radix-select-trigger-height", t.height + "px");
    if (st.content.getAttribute("data-position") === "popper") {
      C.position(st.content, st.trigger, {
        side: st.side,
        align: st.align,
        sideOffset: st.sideOffset,
        alignOffset: st.alignOffset,
        prefix: PREFIX,
      });
      updateScrollButtons(st);
    } else {
      placeItemAligned(st);
    }
  }

  function focusItem(st, item) {
    if (!item) {
      C.focus(st.content);
      return;
    }
    C.focus(item);
    item.scrollIntoView({ block: "nearest" });
  }

  function open(st, where) {
    if (disabled(st) || isOpen(st)) return;
    if (current && current !== st) close(current, false);
    current = st;
    var c = st.content;
    if (typeof c.showPopover === "function") {
      if (!c.matches(":popover-open")) c.showPopover();
    } else {
      c.hidden = false;
    }
    st.trigger.setAttribute("aria-expanded", "true");
    C.setState(c, "open", [st.trigger]);
    place(st);
    var items = enabledItems(st);
    var sel = selectedOf(st);
    var target = sel && !C.isDisabled(sel) ? sel : where === "last" ? items[items.length - 1] : items[0];
    focusItem(st, target);
    updateScrollButtons(st);
    C.emit(c, "castanet:open", { trigger: st.trigger });
  }

  function close(st, focusTrigger) {
    if (!isOpen(st)) return;
    if (current === st) current = null;
    stopScroll(st);
    st.down0 = null;
    st.trigger.setAttribute("aria-expanded", "false");
    var c = st.content;
    C.setState(c, "closed", [st.trigger]).then(function (still) {
      if (!still) return;
      if (typeof c.hidePopover === "function") {
        if (c.matches(":popover-open")) c.hidePopover();
      } else {
        c.hidden = true;
      }
    });
    if (focusTrigger !== false) C.focus(st.trigger);
    C.emit(c, "castanet:close", { trigger: st.trigger });
  }

  function stopScroll(st) {
    clearInterval(st.scrollTimer);
    st.scrollTimer = 0;
  }
  function startScroll(st, dir) {
    stopScroll(st);
    st.scrollTimer = setInterval(function () {
      var first = enabledItems(st)[0];
      st.viewport.scrollTop += dir * (first ? first.offsetHeight : 32);
      updateScrollButtons(st);
      if ((dir < 0 && st.up && st.up.hidden) || (dir > 0 && st.down && st.down.hidden)) stopScroll(st);
    }, 50);
  }

  function setup(root) {
    var trigger = q(root, "select-trigger");
    var content = q(root, "select-content");
    if (!trigger || !content) return;
    var st = {
      root: root,
      trigger: trigger,
      content: content,
      value: q(trigger, "select-value"),
      viewport: q(content, "select-viewport") || content,
      up: q(content, "select-scroll-up-button"),
      down: q(content, "select-scroll-down-button"),
      input: q(root, "select-input"),
      side: content.getAttribute("data-side") || "bottom",
      align: content.getAttribute("data-align") || "center",
      sideOffset: parseFloat(content.getAttribute("data-side-offset")) || 0,
      alignOffset: parseFloat(content.getAttribute("data-align-offset")) || 0,
      typeahead: C.typeahead(textOf),
      scrollTimer: 0,
      down0: null,
    };
    roots.set(root, st);
    C.ensureId(content, "castanet-select-content");
    trigger.setAttribute("aria-controls", content.id);
    C.nameFrom(content, trigger);
    if (root.hasAttribute("data-required")) trigger.setAttribute("aria-required", "true");
    if (root.hasAttribute("data-disabled")) trigger.disabled = true;
    Array.prototype.forEach.call(content.querySelectorAll('[data-slot="select-group"]'), function (g) {
      var label = q(g, "select-label");
      if (label && !g.hasAttribute("aria-labelledby")) g.setAttribute("aria-labelledby", C.ensureId(label, "castanet-select-label"));
    });

    // Initial value: Select::value, else an Item marked selected.
    var initial = null;
    if (root.hasAttribute("data-value")) {
      var v = root.getAttribute("data-value");
      initial = allItems(st).filter(function (it) { return it.getAttribute("data-value") === v; })[0] || null;
    } else {
      initial = selectedOf(st);
    }
    show(st, initial);

    trigger.addEventListener("pointerdown", function (e) {
      if (e.pointerType !== "mouse" || e.button !== 0 || disabled(st)) return;
      e.preventDefault();
      if (isOpen(st)) {
        close(st);
        return;
      }
      st.down0 = { x: e.clientX, y: e.clientY };
      open(st);
    });
    trigger.addEventListener("click", function (e) {
      // Touch, pen, keyboard-synthesised and assistive-technology clicks (mouse opens on pointerdown).
      if (e.pointerType === "mouse" && e.detail > 0) return;
      if (!isOpen(st)) open(st);
    });
    trigger.addEventListener("keydown", function (e) {
      if (disabled(st)) return;
      if (!isOpen(st) && e.key.length === 1 && e.key !== " ") {
        var items = enabledItems(st);
        var hit = st.typeahead(e, items, selectedOf(st));
        if (hit) choose(st, hit);
        return;
      }
      if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        open(st, e.key === "ArrowUp" ? "last" : "first");
      }
    });

    content.addEventListener("keydown", function (e) {
      var items = enabledItems(st);
      var cur = document.activeElement && document.activeElement.matches('[data-slot="select-item"]') ? document.activeElement : null;
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        close(st);
        return;
      }
      if (e.key === "Tab") {
        e.preventDefault();
        return;
      }
      if (e.key === "Enter" || (e.key === " " && !st.typing)) {
        e.preventDefault();
        if (cur) {
          choose(st, cur);
          close(st);
        }
        return;
      }
      var next = C.roving(e, items, cur, { orientation: "vertical", loop: false });
      if (!next) {
        next = st.typeahead(e, items, cur);
        if (next) {
          st.typing = true;
          clearTimeout(st.typingTimer);
          st.typingTimer = setTimeout(function () { st.typing = false; }, 1000);
        }
      }
      if (next) next.scrollIntoView({ block: "nearest" });
    });
    // Radix marks the focused item data-highlighted (app class strings may select on it).
    content.addEventListener("focusin", function (e) {
      var item = e.target.closest && e.target.closest('[data-slot="select-item"]');
      if (item) item.setAttribute("data-highlighted", "");
    });
    content.addEventListener("focusout", function (e) {
      var item = e.target.closest && e.target.closest('[data-slot="select-item"]');
      if (item) item.removeAttribute("data-highlighted");
    });
    content.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "mouse") return;
      var item = e.target.closest('[data-slot="select-item"]');
      if (!item || C.isDisabled(item)) return;
      if (document.activeElement !== item) C.focus(item);
    });
    content.addEventListener("pointerout", function (e) {
      var item = e.target.closest && e.target.closest('[data-slot="select-item"]');
      if (!item || (e.relatedTarget && item.contains(e.relatedTarget))) return;
      if (document.activeElement === item && isOpen(st)) C.focus(content);
    });
    content.addEventListener("pointerup", function (e) {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      var item = e.target.closest('[data-slot="select-item"]');
      var d = st.down0;
      st.down0 = null;
      // Releasing the press that opened the list right where it started selects nothing.
      if (!item || (d && Math.abs(e.clientX - d.x) < 10 && Math.abs(e.clientY - d.y) < 10)) return;
      if (C.isDisabled(item)) return;
      choose(st, item);
      close(st);
    });
    content.addEventListener("click", function (e) {
      if (e.pointerType === "mouse" && e.detail > 0) return; // handled on pointerup
      var item = e.target.closest('[data-slot="select-item"]');
      if (!item || C.isDisabled(item)) return;
      choose(st, item);
      close(st);
    });
    st.viewport.addEventListener("scroll", function () { updateScrollButtons(st); });
    [[st.up, -1], [st.down, 1]].forEach(function (pair) {
      var btn = pair[0];
      if (!btn) return;
      btn.addEventListener("pointerenter", function () { startScroll(st, pair[1]); });
      btn.addEventListener("pointerleave", function () { stopScroll(st); });
    });

    var form = (st.input && st.input.form) || root.closest("form");
    if (form && root.hasAttribute("data-required")) {
      form.addEventListener("submit", function (e) {
        if (st.root.getAttribute("data-value")) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        trigger.setAttribute("aria-invalid", "true");
        C.focus(trigger);
      }, true);
    }
  }

  C.register("select", function (root) {
    C.claim(root, '[data-slot="select"]', "select").forEach(setup);
  });

  document.addEventListener(
    "pointerdown",
    function (e) {
      if (!current) return;
      if (current.content.contains(e.target) || current.trigger.contains(e.target)) return;
      close(current);
    },
    true
  );
  window.addEventListener("resize", function () { if (current) close(current, false); });
  window.addEventListener("blur", function () { if (current) close(current, false); });
})(window.Castanet);

/* ---- js/sidebar.js ---- */
/*
 * Sidebar (port path C). Behaviour modelled on shadcn's SidebarProvider / Sidebar (MIT), the
 * mobile sheet on Radix Dialog, the tooltips on Radix Tooltip (MIT).
 * Markup (src/sidebar.rt): [data-slot=sidebar-wrapper] (the provider, with
 * data-castanet-sidebar-cookie / -cookie-max-age / -shortcut) holding .cn-sidebar[data-slot=sidebar]
 * (data-state expanded|collapsed, data-collapsible, data-castanet-collapsible = its mode) and
 * triggers ([data-sidebar=trigger], [data-sidebar=rail]).
 * - Desktop (>= 768px): a trigger, the rail or Ctrl/⌘+B toggle expanded ↔ collapsed and write the
 *   cookie (`sidebar_state=true|false; path=/; max-age=604800`, as shadcn).
 * - Mobile (< 768px): they open the sidebar as a sheet: data-mobile-state=open on the sidebar,
 *   data-state=open on its container (role=dialog, aria-modal); focus moves in and is trapped;
 *   Esc, a click on the backdrop or a trigger close it and focus returns.
 * - A [data-sidebar=menu-button][data-tooltip] shows its tooltip on the right on hover / focus
 *   while the sidebar is collapsed (desktop only).
 * Events (bubbling, on the wrapper): castanet:open / castanet:close, detail { mobile }.
 * API: Castanet.sidebar(el) → { state(), open(), setOpen(bool), openMobile(), setOpenMobile(bool),
 *   isMobile(), toggleSidebar() } (shadcn's useSidebar).
 */
(function (C) {
  "use strict";
  var media = window.matchMedia ? window.matchMedia("(width < 48rem)") : null;
  var mobile = {}; // the open mobile sheet: { wrapper, sidebar, container, release, restore, saved }

  function isMobile() {
    return !!(media && media.matches);
  }
  function wrapperOf(el) {
    return el.closest('[data-slot="sidebar-wrapper"]');
  }
  function sidebarOf(wrapper) {
    var list = wrapper.querySelectorAll('.cn-sidebar[data-slot="sidebar"]');
    for (var i = 0; i < list.length; i++) if (wrapperOf(list[i]) === wrapper) return list[i];
    return null;
  }
  function containerOf(sidebar) {
    for (var i = 0; i < sidebar.children.length; i++) {
      if (sidebar.children[i].getAttribute("data-slot") === "sidebar-container") return sidebar.children[i];
    }
    return null;
  }
  function triggersOf(wrapper) {
    return Array.prototype.filter.call(wrapper.querySelectorAll('[data-sidebar="trigger"]'), function (t) {
      return wrapperOf(t) === wrapper;
    });
  }
  function isOpen(wrapper) {
    var sb = sidebarOf(wrapper);
    if (mobile.sidebar && mobile.sidebar === sb && mobile.saved) return mobile.saved.state === "expanded";
    return (sb ? sb.getAttribute("data-state") : wrapper.getAttribute("data-state")) !== "collapsed";
  }
  function isMobileOpen(wrapper) {
    return mobile.wrapper === wrapper && mobile.open === true;
  }
  function syncTriggers(wrapper) {
    var expanded = isMobile() ? isMobileOpen(wrapper) : isOpen(wrapper);
    var sb = sidebarOf(wrapper);
    var c = sb && containerOf(sb);
    triggersOf(wrapper).forEach(function (t) {
      t.setAttribute("aria-expanded", expanded ? "true" : "false");
      if (c) t.setAttribute("aria-controls", C.ensureId(c, "sidebar"));
    });
  }

  function setOpen(wrapper, open) {
    var sb = sidebarOf(wrapper);
    var state = open ? "expanded" : "collapsed";
    wrapper.setAttribute("data-state", state);
    if (sb) {
      if (mobile.sidebar === sb && mobile.saved) {
        mobile.saved.state = state;
        mobile.saved.collapsible = open ? "" : sb.getAttribute("data-castanet-collapsible") || "offcanvas";
      } else {
        sb.setAttribute("data-state", state);
        sb.setAttribute("data-collapsible", open ? "" : sb.getAttribute("data-castanet-collapsible") || "offcanvas");
      }
    }
    var name = wrapper.getAttribute("data-castanet-sidebar-cookie");
    if (name) {
      var age = wrapper.getAttribute("data-castanet-sidebar-cookie-max-age") || "604800";
      document.cookie = name + "=" + (open ? "true" : "false") + "; path=/; max-age=" + age;
    }
    hideTooltip();
    syncTriggers(wrapper);
    C.emit(wrapper, open ? "castanet:open" : "castanet:close", { mobile: false });
  }

  function openMobile(wrapper, opener) {
    var sb = sidebarOf(wrapper);
    var c = sb && containerOf(sb);
    if (!c || isMobileOpen(wrapper)) return;
    if (mobile.wrapper) closeMobile(mobile.wrapper, true);
    mobile = {
      wrapper: wrapper,
      sidebar: sb,
      container: c,
      open: true,
      restore: C.returnFocus(opener),
      saved: { state: sb.getAttribute("data-state"), collapsible: sb.getAttribute("data-collapsible") },
    };
    // The sheet always shows the full sidebar (shadcn renders it outside the collapsed state).
    sb.setAttribute("data-state", "expanded");
    sb.setAttribute("data-collapsible", "");
    sb.setAttribute("data-mobile-state", "open");
    sb.setAttribute("data-mobile", "true");
    c.setAttribute("role", "dialog");
    c.setAttribute("aria-modal", "true");
    c.setAttribute("aria-label", c.getAttribute("data-mobile-label") || "Sidebar");
    C.setState(c, "open");
    mobile.release = C.trapFocus(c);
    var first = C.focusable(c)[0];
    if (!first) {
      c.tabIndex = -1;
      first = c;
    }
    C.focus(first);
    syncTriggers(wrapper);
    C.emit(wrapper, "castanet:open", { mobile: true });
  }

  function closeMobile(wrapper, instant) {
    if (mobile.wrapper !== wrapper || !mobile.open) return;
    var m = mobile;
    m.open = false;
    if (m.release) m.release();
    function finish() {
      if (mobile === m) mobile = {};
      m.sidebar.removeAttribute("data-mobile-state");
      m.sidebar.removeAttribute("data-mobile");
      m.sidebar.setAttribute("data-state", m.saved.state || "expanded");
      m.sidebar.setAttribute("data-collapsible", m.saved.collapsible || "");
      m.container.removeAttribute("role");
      m.container.removeAttribute("aria-modal");
      m.container.removeAttribute("aria-label");
      m.container.removeAttribute("data-state");
      syncTriggers(wrapper);
    }
    m.sidebar.setAttribute("data-mobile-state", "closed");
    if (instant) finish();
    else C.setState(m.container, "closed").then(function (still) {
      if (still && !m.open) finish();
    });
    if (!instant && m.restore) m.restore();
    syncTriggers(wrapper);
    C.emit(wrapper, "castanet:close", { mobile: true });
  }

  function toggle(wrapper, opener) {
    if (isMobile()) {
      if (isMobileOpen(wrapper)) closeMobile(wrapper);
      else openMobile(wrapper, opener);
    } else {
      setOpen(wrapper, !isOpen(wrapper));
    }
  }

  C.sidebar = function (el) {
    var wrapper = el.matches('[data-slot="sidebar-wrapper"]') ? el : wrapperOf(el);
    if (!wrapper) return null;
    return {
      state: function () { return isOpen(wrapper) ? "expanded" : "collapsed"; },
      open: function () { return isOpen(wrapper); },
      setOpen: function (open) { if (open !== isOpen(wrapper)) setOpen(wrapper, !!open); },
      openMobile: function () { return isMobileOpen(wrapper); },
      setOpenMobile: function (open) { if (open) openMobile(wrapper, document.activeElement); else closeMobile(wrapper); },
      isMobile: isMobile,
      toggleSidebar: function () { toggle(wrapper, document.activeElement); },
    };
  };

  C.register("sidebar", function (root) {
    C.claim(root, '[data-slot="sidebar-wrapper"]', "sidebar").forEach(syncTriggers);
  });

  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest('[data-sidebar="trigger"], [data-sidebar="rail"]');
    var wrapper = t && wrapperOf(t);
    if (wrapper && !C.isDisabled(t)) {
      toggle(wrapper, t.getAttribute("data-sidebar") === "trigger" ? t : null);
      return;
    }
    // A click on the mobile backdrop (the sidebar element itself, outside its container).
    if (mobile.open && e.target === mobile.sidebar) closeMobile(mobile.wrapper);
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && mobile.open) {
      e.preventDefault();
      closeMobile(mobile.wrapper);
      return;
    }
    if (e.key === "Escape") hideTooltip();
    if ((e.key === "b" || e.key === "B") && (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey) {
      var wrappers = Array.prototype.filter.call(document.querySelectorAll('[data-slot="sidebar-wrapper"]'), function (w) {
        return w.getAttribute("data-castanet-sidebar-shortcut") === "b";
      });
      if (!wrappers.length) return;
      e.preventDefault();
      wrappers.forEach(function (w) { toggle(w, document.activeElement); });
    }
  });

  if (media) {
    var onChange = function () {
      if (!isMobile() && mobile.open) closeMobile(mobile.wrapper, true);
      hideTooltip();
      Array.prototype.forEach.call(document.querySelectorAll('[data-slot="sidebar-wrapper"]'), syncTriggers);
    };
    if (media.addEventListener) media.addEventListener("change", onChange);
    else if (media.addListener) media.addListener(onChange);
  }

  // ------------------------------------------------------------ tooltips (collapsed, desktop)

  var tip = null;
  var tipFor = null;

  function tooltipEl() {
    if (tip && tip.isConnected) return tip;
    tip = document.createElement("div");
    tip.className = "cn-sidebar-tooltip";
    tip.setAttribute("data-slot", "tooltip-content");
    tip.setAttribute("role", "tooltip");
    tip.setAttribute("popover", "manual");
    tip.setAttribute("data-state", "closed");
    tip.id = C.uid("sidebar-tooltip");
    document.body.appendChild(tip);
    return tip;
  }

  function showTooltip(button) {
    var sb = button.closest('.cn-sidebar[data-slot="sidebar"]');
    if (!sb || sb.getAttribute("data-state") !== "collapsed" || sb.hasAttribute("data-mobile-state") || isMobile()) return;
    var t = tooltipEl();
    tipFor = button;
    t.textContent = button.getAttribute("data-tooltip") || "";
    var arrow = document.createElement("span");
    arrow.className = "cn-sidebar-tooltip-arrow";
    arrow.setAttribute("aria-hidden", "true");
    t.appendChild(arrow);
    if (typeof t.showPopover === "function" && !t.matches(":popover-open")) t.showPopover();
    C.setState(t, "open");
    C.position(t, button, { side: "right", align: "center", sideOffset: 0, prefix: "radix-tooltip-content" });
    button.setAttribute("aria-describedby", t.id);
  }

  function hideTooltip() {
    if (!tip || !tipFor) return;
    var t = tip;
    tipFor.removeAttribute("aria-describedby");
    tipFor = null;
    C.setState(t, "closed").then(function (still) {
      if (still && typeof t.hidePopover === "function" && t.matches(":popover-open")) t.hidePopover();
    });
  }

  function tooltipTarget(e) {
    return e.target.closest && e.target.closest('[data-sidebar="menu-button"][data-tooltip]');
  }
  document.addEventListener("pointerover", function (e) {
    var b = tooltipTarget(e);
    if (b && b !== tipFor) showTooltip(b);
  });
  document.addEventListener("pointerout", function (e) {
    var b = tooltipTarget(e);
    if (b && b === tipFor && !(e.relatedTarget && b.contains(e.relatedTarget))) hideTooltip();
  });
  document.addEventListener("focusin", function (e) {
    var b = tooltipTarget(e);
    if (b && b.matches(":focus-visible")) showTooltip(b);
    else if (tipFor && !b) hideTooltip();
  });
  document.addEventListener("focusout", function (e) {
    if (tooltipTarget(e) === tipFor) hideTooltip();
  });
  document.addEventListener("pointerdown", function () {
    hideTooltip();
  });
})(window.Castanet);

/* ---- js/slider.js ---- */
/*
 * Slider (port path C). Behaviour modelled on Radix UI's Slider (MIT).
 *
 * Markup (src/slider.rt): [data-slot=slider] root with data-min / data-max / data-step,
 * data-orientation and optional data-inverted / data-disabled; a slider-track holding the
 * slider-range; then one .cn-slider-thumb-wrapper per value holding a [role=slider] thumb
 * (aria-valuenow is the value) and an optional hidden <input> for forms.
 *
 * - Keyboard on a thumb: ←/↓ decrease and →/↑ increase (mirrored for rtl / inverted, as Radix),
 *   Shift+arrow and PageUp/PageDown step ×10, Home → min, End → max.
 * - Pointer: pressing the root moves the closest thumb (or the pressed one) to the pointer,
 *   focuses it and drags it until release.
 * - Several thumbs may pass each other; the values stay sorted and focus follows the moved
 *   value, as in Radix.
 * - Events on the root: `castanet:value-change` ({ value: [..] }) on every change,
 *   `castanet:value-commit` ({ value: [..] }) after a key press or at the end of a drag that
 *   changed the value (as Radix's onValueCommit).
 */
(function (C) {
  "use strict";
  var drag = null; // { root, index } while a pointer drags a thumb

  function num(v, d) {
    var n = parseFloat(v);
    return isFinite(n) ? n : d;
  }
  function decimals(n) {
    var s = String(n);
    var i = s.indexOf(".");
    return i < 0 ? 0 : s.length - i - 1;
  }
  function cfg(root) {
    var min = num(root.getAttribute("data-min"), 0);
    var max = num(root.getAttribute("data-max"), 100);
    var step = num(root.getAttribute("data-step"), 1);
    if (!(step > 0)) step = 1;
    var vertical = root.getAttribute("data-orientation") === "vertical";
    var inverted = root.hasAttribute("data-inverted");
    var rtl = getComputedStyle(root).direction === "rtl";
    // Radix: horizontal slides from the left unless rtl xor inverted; vertical from the
    // bottom unless inverted.
    var fromStart = vertical ? !inverted : rtl === inverted;
    var start = vertical ? (fromStart ? "bottom" : "top") : fromStart ? "left" : "right";
    return { min: min, max: max, step: step, vertical: vertical, rtl: rtl, inverted: inverted, start: start };
  }
  function thumbs(root) {
    return Array.prototype.filter.call(root.querySelectorAll('[data-slot="slider-thumb"]'), function (t) {
      return t.closest('[data-slot="slider"]') === root;
    });
  }
  function values(root) {
    var c = cfg(root);
    return thumbs(root).map(function (t) {
      return num(t.getAttribute("aria-valuenow"), c.min);
    });
  }
  function percent(c, v) {
    var span = c.max - c.min;
    return span > 0 ? Math.max(0, Math.min(100, ((v - c.min) / span) * 100)) : 0;
  }
  function snap(c, v) {
    var d = decimals(c.step);
    var s = Math.round((v - c.min) / c.step) * c.step + c.min;
    s = Number(s.toFixed(d));
    return Math.max(c.min, Math.min(c.max, s));
  }

  var EDGES = ["left", "right", "top", "bottom"];
  var TRANSFORM = { left: "translateX(-50%)", right: "translateX(50%)", bottom: "translateY(50%)", top: "translateY(-50%)" };
  var OPPOSITE = { left: "right", right: "left", top: "bottom", bottom: "top" };

  /** Positions the range and thumbs for the current values. */
  function layout(root) {
    var c = cfg(root);
    var vals = values(root);
    var ps = vals.map(function (v) {
      return percent(c, v);
    });
    var range = root.querySelector('[data-slot="slider-range"]');
    if (range) {
      var lo = ps.length > 1 ? Math.min.apply(null, ps) : 0;
      var hi = ps.length ? Math.max.apply(null, ps) : 0;
      EDGES.forEach(function (e) {
        range.style.removeProperty(e);
      });
      range.style.setProperty(c.start, lo + "%");
      range.style.setProperty(OPPOSITE[c.start], 100 - hi + "%");
    }
    thumbs(root).forEach(function (t, i) {
      var wrap = t.parentElement;
      if (!wrap || !wrap.classList.contains("cn-slider-thumb-wrapper")) return;
      var size = c.vertical ? t.offsetHeight : t.offsetWidth;
      var half = (size || 16) / 2;
      var p = ps[i] || 0;
      var offset = half - (p * half) / 50; // Radix getThumbInBoundsOffset: stay inside the track
      EDGES.forEach(function (e) {
        wrap.style.removeProperty(e);
      });
      wrap.style.transform = TRANSFORM[c.start];
      wrap.style.setProperty(c.start, "calc(" + p + "% + " + offset + "px)");
    });
  }

  /** Sets value `index` to `v` (snapped); keeps values sorted; returns the new index of v. */
  function update(root, index, v) {
    var c = cfg(root);
    var ts = thumbs(root);
    var vals = values(root);
    var next = snap(c, v);
    if (vals[index] === next) return index;
    changed = true;
    vals[index] = next;
    var sorted = vals.slice().sort(function (a, b) {
      return a - b;
    });
    // The moved value's new index; with equal values, the one nearest the thumb's old index.
    var at = -1;
    sorted.forEach(function (x, i) {
      if (x === next && (at < 0 || Math.abs(i - index) < Math.abs(at - index))) at = i;
    });
    ts.forEach(function (t, i) {
      var s = String(sorted[i]);
      t.setAttribute("aria-valuenow", s);
      var input = t.parentElement && t.parentElement.querySelector('input[type="hidden"]');
      if (input && input.value !== s) {
        input.value = s;
        // As Radix's BubbleInput: let form listeners see the change.
        input.dispatchEvent(new Event("input", { bubbles: true }));
      }
    });
    layout(root);
    if (ts[at] && document.activeElement !== ts[at]) ts[at].focus();
    C.emit(root, "castanet:value-change", { value: sorted });
    return at;
  }

  var changed = false; // a value changed since the last commit

  function commit(root) {
    if (!changed) return;
    changed = false;
    C.emit(root, "castanet:value-commit", { value: values(root) });
  }

  function disabled(root) {
    return root.hasAttribute("data-disabled");
  }

  C.register("slider", function (root) {
    C.claim(root, '[data-slot="slider"]', "slider").forEach(function (el) {
      layout(el); // rtl and the measured thumb size can differ from the server's guess
    });
  });

  document.addEventListener("keydown", function (e) {
    var t = e.target;
    if (!t || !t.matches || !t.matches('[data-slot="slider-thumb"]')) return;
    var root = t.closest('[data-slot="slider"]');
    if (!root || disabled(root)) return;
    var c = cfg(root);
    var index = thumbs(root).indexOf(t);
    var v = values(root)[index];
    var key = e.key;
    var arrows = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"];
    var mult = key === "PageUp" || key === "PageDown" || (e.shiftKey && arrows.indexOf(key) >= 0) ? 10 : 1;
    // Radix BACK_KEYS per slide direction: these decrease, the other arrows increase.
    var back;
    if (c.vertical) back = c.start === "bottom" ? ["ArrowDown", "ArrowLeft"] : ["ArrowUp", "ArrowLeft"];
    else back = c.start === "left" ? ["ArrowLeft", "ArrowDown"] : ["ArrowRight", "ArrowDown"];
    var next;
    if (key === "Home") next = c.min;
    else if (key === "End") next = c.max;
    else if (key === "PageDown") next = v - c.step * mult;
    else if (key === "PageUp") next = v + c.step * mult;
    else if (arrows.indexOf(key) >= 0) next = back.indexOf(key) >= 0 ? v - c.step * mult : v + c.step * mult;
    else return;
    e.preventDefault();
    update(root, index, next);
    commit(root);
  });

  function valueAt(root, e) {
    var c = cfg(root);
    var r = root.getBoundingClientRect();
    var ratio;
    if (c.vertical) ratio = r.height ? (e.clientY - r.top) / r.height : 0;
    else ratio = r.width ? (e.clientX - r.left) / r.width : 0;
    ratio = Math.max(0, Math.min(1, ratio));
    // Sliding from left / top: the ratio grows with the value; from right / bottom: it shrinks.
    var grows = c.start === "left" || c.start === "top";
    return c.min + (grows ? ratio : 1 - ratio) * (c.max - c.min);
  }

  document.addEventListener("pointerdown", function (e) {
    if (e.button !== 0) return;
    var root = e.target && e.target.closest && e.target.closest('[data-slot="slider"]');
    if (!root || disabled(root)) return;
    e.preventDefault(); // no text selection; focus is moved to the thumb below
    var ts = thumbs(root);
    var v = valueAt(root, e);
    var index = ts.indexOf(e.target.closest('[data-slot="slider-thumb"]'));
    if (index < 0) {
      // Radix getClosestValueIndex.
      var vals = values(root);
      var best = Infinity;
      vals.forEach(function (x, i) {
        var d = Math.abs(x - v);
        if (d < best) {
          best = d;
          index = i;
        }
      });
    }
    if (index < 0) return;
    drag = { root: root, index: update(root, index, v) };
    if (ts[drag.index]) ts[drag.index].focus();
    try {
      root.setPointerCapture(e.pointerId);
    } catch (err) {
      /* synthetic events have no active pointer */
    }
  });

  document.addEventListener("pointermove", function (e) {
    if (drag) drag.index = update(drag.root, drag.index, valueAt(drag.root, e));
  });

  function end(e) {
    if (!drag) return;
    var root = drag.root;
    drag = null;
    try {
      root.releasePointerCapture(e.pointerId);
    } catch (err) {
      /* not captured */
    }
    commit(root);
  }
  document.addEventListener("pointerup", end);
  document.addEventListener("pointercancel", end);
})(window.Castanet);

/* ---- js/sonner.js ---- */
/*
 * Sonner (port path C): toasts. Behaviour and markup reimplemented from the `sonner` library by
 * Emil Kowalski (MIT), which shadcn's Toaster wraps.
 *
 * Markup (src/sonner.rt): <section data-castanet-toaster aria-live="polite"> holding
 * <ol data-sonner-toaster data-y-position data-x-position data-expand data-rich-colors
 * data-close-button data-invert data-visible-toasts data-duration data-gap data-offset> and
 * <template data-sonner-icon="success|info|warning|error|loading|close"> icons.
 *
 * API (as sonner's toast()):
 *   Castanet.toast(title, opts) → id; .success / .info / .warning / .error / .loading / .message
 *   Castanet.toast.promise(promise | fn, { loading, success, error, description }) → id
 *   Castanet.toast.dismiss(id?)  (all toasts without an id)
 *   opts: description, type, id (replace the toast with that id), duration (ms or Infinity),
 *         action { label, onClick(event), href }, cancel { label, onClick(event) }, closeButton,
 *         richColors, invert, dismissible, important, onDismiss(t), onAutoClose(t), className.
 * Declarative: a click on [data-castanet-toast="Title"] shows a toast from its data-toast-*
 * attributes (type, description, action, action-href, cancel, duration, close-button,
 * dismissible, important, id); <template data-castanet-flash data-toast-title …> shows one on load.
 *
 * Behaviour (sonner): the newest toast is in front; older ones stack behind it, scaled down,
 * and the stack expands while hovered (or focused, here) or with data-expand="true". Timers pause
 * while expanded, while a pointer is down and while the tab is hidden. Swipe towards the edge
 * dismisses; Alt+T focuses (and expands) the toasts; Esc collapses them again. The action button
 * closes the toast unless its click is cancelled; the cancel button closes it.
 * Events (bubbling from the toast, or from the trigger that made it): castanet:toast-action
 * (cancelable), castanet:toast-cancel, castanet:toast-dismiss { id, reason }.
 */
(function (C) {
  "use strict";
  var TIME_BEFORE_UNMOUNT = 200;
  var SWIPE_THRESHOLD = 45;
  var WIDTH = 356;
  var toasters = [];
  var count = 0;

  // ------------------------------------------------------------------ toaster

  function keyboardFocusIn(ol) {
    var a = document.activeElement;
    return !!a && ol.contains(a) && a.matches(":focus-visible");
  }

  function flag(el, name) {
    return el.getAttribute(name) === "true";
  }

  function setupToaster(section) {
    var ol = section.querySelector("[data-sonner-toaster]");
    if (!ol) return null;
    var icons = {};
    Array.prototype.forEach.call(section.querySelectorAll("template[data-sonner-icon]"), function (t) {
      icons[t.getAttribute("data-sonner-icon")] = t;
    });
    var st = {
      section: section,
      ol: ol,
      icons: icons,
      toasts: [],
      expanded: false,
      interacting: false,
      lastFocused: null,
      cfg: {
        expand: flag(ol, "data-expand"),
        richColors: flag(ol, "data-rich-colors"),
        closeButton: flag(ol, "data-close-button"),
        invert: flag(ol, "data-invert"),
        visible: parseInt(ol.getAttribute("data-visible-toasts"), 10) || 3,
        duration: parseFloat(ol.getAttribute("data-duration")) || 4000,
        gap: parseFloat(ol.getAttribute("data-gap")) || 14,
      },
    };
    var offset = ol.getAttribute("data-offset") || "24px";
    var mobile = ol.getAttribute("data-mobile-offset") || "16px";
    ["top", "right", "bottom", "left"].forEach(function (side) {
      ol.style.setProperty("--offset-" + side, offset);
      ol.style.setProperty("--mobile-offset-" + side, mobile);
    });
    ol.style.setProperty("--width", WIDTH + "px");
    ol.style.setProperty("--gap", st.cfg.gap + "px");
    ol.style.setProperty("--front-toast-height", "0px");
    ol.setAttribute("data-sonner-theme", C.theme ? C.theme.resolved() : "light");

    ol.addEventListener("mouseenter", function () { setExpanded(st, true); });
    ol.addEventListener("mousemove", function () { setExpanded(st, true); });
    ol.addEventListener("mouseleave", function () {
      if (!st.interacting && !keyboardFocusIn(ol)) setExpanded(st, false);
    });
    ol.addEventListener("pointerdown", function (e) {
      var li = e.target.closest("[data-sonner-toast]");
      if (li && li.getAttribute("data-dismissible") === "false") return;
      st.interacting = true;
      timers(st);
    });
    ol.addEventListener("pointerup", function () {
      st.interacting = false;
      timers(st);
    });
    ol.addEventListener("focusin", function (e) {
      if (!ol.contains(e.relatedTarget)) st.lastFocused = e.relatedTarget || null;
      if (!st.refocusing && keyboardFocusIn(ol)) setExpanded(st, true);
    });
    ol.addEventListener("focusout", function (e) {
      if (ol.contains(e.relatedTarget)) return;
      if (!ol.matches(":hover")) setExpanded(st, false);
    });
    ol.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        setExpanded(st, false, true);
      }
    });
    toasters.push(st);
    return st;
  }

  /** The first toaster in the document (one is created if the page has none). */
  function toaster() {
    toasters = toasters.filter(function (t) { return t.section.isConnected; });
    if (toasters.length) return toasters[0];
    var section = document.querySelector("[data-castanet-toaster]");
    if (!section) {
      section = document.createElement("section");
      section.setAttribute("aria-label", "Notifications alt+T");
      section.setAttribute("tabindex", "-1");
      section.setAttribute("aria-live", "polite");
      section.setAttribute("aria-relevant", "additions text");
      section.setAttribute("aria-atomic", "false");
      section.setAttribute("data-castanet-toaster", "");
      var ol = document.createElement("ol");
      ol.className = "cn-toaster toaster group";
      ol.setAttribute("data-sonner-toaster", "");
      ol.setAttribute("data-y-position", "bottom");
      ol.setAttribute("data-x-position", "right");
      ol.setAttribute("dir", "ltr");
      ol.setAttribute("tabindex", "-1");
      section.appendChild(ol);
      document.body.appendChild(section);
    }
    return C.claim(section, "[data-castanet-toaster]", "sonner").length ? setupToaster(section) : toasters[0];
  }

  function setExpanded(st, on, collapseOnly) {
    var want = !!on;
    if (st.expanded === want) return;
    if (collapseOnly && want) return;
    st.expanded = want;
    layout(st);
  }

  // ------------------------------------------------------------------ layout

  function active(st) {
    return st.toasts.filter(function (t) { return !t.removed; });
  }

  function layout(st) {
    var list = active(st);
    var expanded = st.expanded || st.cfg.expand;
    var before = 0;
    var focused = document.activeElement;
    var holder = focused && st.ol.contains(focused) && focused.closest ? focused.closest("[data-sonner-toast]") : null;
    st.ol.style.setProperty("--front-toast-height", (list.length ? list[0].height : 0) + "px");
    list.forEach(function (t, i) {
      var el = t.el;
      el.setAttribute("data-index", String(i));
      el.setAttribute("data-front", i === 0 ? "true" : "false");
      el.setAttribute("data-visible", i < st.cfg.visible ? "true" : "false");
      el.setAttribute("data-expanded", expanded ? "true" : "false");
      el.style.setProperty("--index", String(i));
      el.style.setProperty("--toasts-before", String(i));
      el.style.setProperty("--z-index", String(list.length - i));
      el.style.setProperty("--offset", before + i * st.cfg.gap + "px");
      el.style.setProperty("--initial-height", st.cfg.expand ? "auto" : t.height + "px");
      before += t.height;
      // Hidden (collapsed behind the front one, or beyond visibleToasts): out of the tab order.
      var hidden = i >= st.cfg.visible || (!expanded && i > 0);
      el.toggleAttribute("inert", hidden);
    });
    // Collapsing (Esc, pointer leaving) makes the toasts behind the front one inert: move focus
    // that was in one of them to the front toast instead of losing it to <body>.
    if (holder && holder.hasAttribute("inert") && list.length) {
      st.refocusing = true;
      C.focus(list[0].el);
      st.refocusing = false;
    }
    st.toasts.forEach(function (t) {
      if (t.removed) t.el.setAttribute("data-expanded", expanded ? "true" : "false");
    });
    timers(st);
  }

  function measure(t) {
    var el = t.el;
    var h = el.style.height;
    el.style.height = "auto";
    t.height = Math.round(el.getBoundingClientRect().height);
    el.style.height = h;
  }

  // ------------------------------------------------------------------ timers

  function paused(st) {
    return st.expanded || st.interacting || document.hidden;
  }

  function timers(st) {
    var stop = paused(st);
    st.toasts.forEach(function (t) {
      if (t.removed || t.type === "loading" || t.duration === Infinity || !isFinite(t.duration)) {
        clearTimeout(t.timer);
        t.timer = 0;
        return;
      }
      if (stop) {
        if (t.timer) {
          clearTimeout(t.timer);
          t.timer = 0;
          t.remaining -= Date.now() - t.started;
        }
      } else if (!t.timer) {
        t.started = Date.now();
        t.timer = setTimeout(function () {
          t.timer = 0;
          if (typeof t.onAutoClose === "function") t.onAutoClose(publicToast(t));
          remove(st, t, "auto");
        }, Math.max(0, t.remaining));
      }
    });
  }

  document.addEventListener("visibilitychange", function () {
    toasters.forEach(timers);
  });

  // ------------------------------------------------------------------ toast element

  function el(tag, attrs, text) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (text != null) n.textContent = text;
    return n;
  }

  // As safe_url in src/core.rt: javascript:, vbscript: and data: hrefs become "#" (the attribute
  // may come from markup the server didn't build with the Rattle builders, or from the JS API).
  function iconFor(st, type) {
    var tpl = st.icons[type];
    return tpl ? tpl.content.firstElementChild.cloneNode(true) : null;
  }

  function source(t) {
    return t.trigger && t.trigger.isConnected ? t.trigger : t.el;
  }

  function fill(st, t) {
    var li = t.el;
    while (li.firstChild) li.removeChild(li.firstChild);
    var close = t.closeButton != null ? t.closeButton : st.cfg.closeButton;
    li.setAttribute("data-type", t.type);
    li.setAttribute("data-rich-colors", (t.richColors != null ? t.richColors : st.cfg.richColors) ? "true" : "false");
    li.setAttribute("data-invert", (t.invert != null ? t.invert : st.cfg.invert) ? "true" : "false");
    li.setAttribute("data-dismissible", t.dismissible === false ? "false" : "true");
    li.setAttribute("data-promise", t.promise ? "true" : "false");
    li.setAttribute("aria-live", t.important ? "assertive" : "polite");
    li.setAttribute("aria-atomic", "true");
    li.setAttribute("role", "status");
    li.className = "cn-toast" + (t.className ? " " + t.className : "");
    if (close && t.type !== "loading" && t.dismissible !== false) {
      var x = el("button", { type: "button", "aria-label": "Close toast", "data-close-button": "" });
      var xi = iconFor(st, "close");
      if (xi) x.appendChild(xi);
      else x.textContent = "×";
      x.addEventListener("click", function () { remove(st, t, "close"); });
      li.appendChild(x);
    }
    if (t.type !== "default") {
      var ic = iconFor(st, t.type);
      if (ic) {
        var wrap = el("div", { "data-icon": "" });
        wrap.appendChild(ic);
        li.appendChild(wrap);
      }
    }
    var content = el("div", { "data-content": "" });
    content.appendChild(el("div", { "data-title": "" }, t.title));
    if (t.description) content.appendChild(el("div", { "data-description": "" }, t.description));
    li.appendChild(content);
    if (t.cancel && t.cancel.label) {
      var cancel = el("button", { type: "button", "data-button": "", "data-cancel": "" }, t.cancel.label);
      cancel.addEventListener("click", function (e) {
        if (t.dismissible === false) return;
        if (typeof t.cancel.onClick === "function") t.cancel.onClick(e);
        C.emit(source(t), "castanet:toast-cancel", { id: t.id });
        remove(st, t, "cancel");
      });
      li.appendChild(cancel);
    }
    if (t.action && t.action.label) {
      var action = t.action.href
        ? el("a", { href: C.safeUrl(t.action.href), "data-button": "", "data-action": "" }, t.action.label)
        : el("button", { type: "button", "data-button": "", "data-action": "" }, t.action.label);
      action.addEventListener("click", function (e) {
        if (typeof t.action.onClick === "function") t.action.onClick(e);
        if (e.defaultPrevented) return;
        if (!C.emit(source(t), "castanet:toast-action", { id: t.id }, true)) return;
        remove(st, t, "action");
      });
      li.appendChild(action);
    }
  }

  function create(st, t) {
    var li = el("li", {
      tabindex: "0",
      "data-sonner-toast": "",
      "data-styled": "true",
      "data-mounted": "false",
      "data-removed": "false",
      "data-swiping": "false",
      "data-swipe-out": "false",
      "data-swiped": "false",
      "data-y-position": st.ol.getAttribute("data-y-position") || "bottom",
      "data-x-position": st.ol.getAttribute("data-x-position") || "right",
      "data-front": "true",
      "data-expanded": "false",
      "data-visible": "true",
      "data-index": "0",
    });
    li.id = C.uid("castanet-toast");
    t.el = li;
    fill(st, t);
    swipe(st, t);
    st.ol.insertBefore(li, st.ol.firstChild);
    measure(t);
    st.toasts.unshift(t);
    layout(st);
    // Next frame: data-mounted=true starts the slide-in transition.
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        if (!t.removed) li.setAttribute("data-mounted", "true");
      });
    });
  }

  function remove(st, t, reason) {
    if (t.removed) return;
    t.removed = true;
    clearTimeout(t.timer);
    var li = t.el;
    var hadFocus = li.contains(document.activeElement);
    li.setAttribute("data-removed", "true");
    layout(st);
    if (typeof t.onDismiss === "function" && reason !== "auto") t.onDismiss(publicToast(t));
    C.emit(source(t), "castanet:toast-dismiss", { id: t.id, reason: reason });
    if (hadFocus) {
      var next = active(st)[0];
      var back = st.lastFocused && st.lastFocused.isConnected ? st.lastFocused : null;
      C.focus(next ? next.el : back || st.ol);
    }
    setTimeout(function () {
      var i = st.toasts.indexOf(t);
      if (i >= 0) st.toasts.splice(i, 1);
      if (li.parentNode) li.parentNode.removeChild(li);
      layout(st);
      if (!active(st).length && !st.ol.contains(document.activeElement)) {
        st.expanded = false;
        st.interacting = false;
      }
    }, TIME_BEFORE_UNMOUNT);
  }

  // ------------------------------------------------------------------ swipe

  function swipe(st, t) {
    var li = t.el;
    var start = null;
    var axis = null;
    var dirs = [];
    function dampen(d) {
      return d * (1 / (1.5 + Math.abs(d) / 20));
    }
    li.addEventListener("pointerdown", function (e) {
      if (e.button !== 0 || t.dismissible === false || t.type === "loading") return;
      if (e.target.closest("button, a")) return;
      start = { x: e.clientX, y: e.clientY, time: Date.now() };
      dirs = [li.getAttribute("data-y-position")];
      if (li.getAttribute("data-x-position") !== "center") dirs.push(li.getAttribute("data-x-position"));
      axis = null;
      try {
        li.setPointerCapture(e.pointerId);
      } catch (err) {
        /* synthetic pointer */
      }
    });
    li.addEventListener("pointermove", function (e) {
      if (!start) return;
      var dx = e.clientX - start.x;
      var dy = e.clientY - start.y;
      if (!axis && (Math.abs(dx) > 1 || Math.abs(dy) > 1)) axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      if (!axis) return;
      var amountX = 0;
      var amountY = 0;
      if (axis === "y") {
        var okY = (dy > 0 && dirs.indexOf("bottom") >= 0) || (dy < 0 && dirs.indexOf("top") >= 0);
        amountY = okY ? dy : dampen(dy);
      } else {
        var okX = (dx > 0 && dirs.indexOf("right") >= 0) || (dx < 0 && dirs.indexOf("left") >= 0);
        amountX = okX ? dx : dampen(dx);
      }
      li.setAttribute("data-swiping", "true");
      if (Math.abs(amountX) > 0 || Math.abs(amountY) > 0) li.setAttribute("data-swiped", "true");
      li.style.setProperty("--swipe-amount-x", amountX + "px");
      li.style.setProperty("--swipe-amount-y", amountY + "px");
    });
    function end(e) {
      if (!start) return;
      var dx = e.clientX - start.x;
      var dy = e.clientY - start.y;
      var time = Math.max(1, Date.now() - start.time);
      start = null;
      var amount = axis === "x" ? dx : axis === "y" ? dy : 0;
      var dir = axis === "x" ? (dx > 0 ? "right" : "left") : dy > 0 ? "bottom" : "top";
      var allowed = axis && dirs.indexOf(dir) >= 0;
      if (allowed && (Math.abs(amount) >= SWIPE_THRESHOLD || Math.abs(amount) / time > 0.11)) {
        li.setAttribute("data-swipe-direction", dir === "bottom" ? "down" : dir === "top" ? "up" : dir);
        li.setAttribute("data-swipe-out", "true");
        li.setAttribute("data-swiping", "false");
        remove(st, t, "swipe");
        return;
      }
      li.setAttribute("data-swiping", "false");
      li.style.setProperty("--swipe-amount-x", "0px");
      li.style.setProperty("--swipe-amount-y", "0px");
      setTimeout(function () { li.setAttribute("data-swiped", "false"); }, 0);
    }
    li.addEventListener("pointerup", end);
    li.addEventListener("pointercancel", end);
  }

  // ------------------------------------------------------------------ API

  function publicToast(t) {
    return { id: t.id, title: t.title, description: t.description, type: t.type };
  }

  function find(id) {
    for (var i = 0; i < toasters.length; i++) {
      var st = toasters[i];
      for (var j = 0; j < st.toasts.length; j++) {
        if (st.toasts[j].id === id && !st.toasts[j].removed) return { st: st, t: st.toasts[j] };
      }
    }
    return null;
  }

  function show(title, opts) {
    opts = opts || {};
    var st = toaster();
    if (!st) return null;
    var id = opts.id != null ? opts.id : ++count;
    var duration = opts.duration != null ? Number(opts.duration) : st.cfg.duration;
    var found = find(id);
    if (found) {
      var t = found.t;
      t.title = title != null ? String(title) : t.title;
      ["description", "type", "action", "cancel", "closeButton", "richColors", "invert", "dismissible", "important", "onDismiss", "onAutoClose", "className", "promise"].forEach(function (k) {
        if (k in opts) t[k] = opts[k];
      });
      t.type = opts.type || "default";
      t.duration = duration;
      t.remaining = duration;
      clearTimeout(t.timer);
      t.timer = 0;
      fill(found.st, t);
      measure(t);
      layout(found.st);
      return id;
    }
    create(st, {
      id: id,
      title: title != null ? String(title) : "",
      description: opts.description != null ? String(opts.description) : "",
      type: opts.type || "default",
      action: opts.action || null,
      cancel: opts.cancel || null,
      closeButton: opts.closeButton,
      richColors: opts.richColors,
      invert: opts.invert,
      dismissible: opts.dismissible,
      important: !!opts.important,
      onDismiss: opts.onDismiss,
      onAutoClose: opts.onAutoClose,
      className: opts.className || "",
      promise: !!opts.promise,
      trigger: opts.trigger || null,
      duration: duration,
      remaining: duration,
      height: 0,
      timer: 0,
    });
    return id;
  }

  function typed(type) {
    return function (title, opts) {
      var o = {};
      Object.keys(opts || {}).forEach(function (k) { o[k] = opts[k]; });
      o.type = type;
      return show(title, o);
    };
  }

  var toast = function (title, opts) {
    return show(title, opts);
  };
  toast.message = typed("default");
  toast.success = typed("success");
  toast.info = typed("info");
  toast.warning = typed("warning");
  toast.error = typed("error");
  toast.loading = typed("loading");
  toast.dismiss = function (id) {
    toasters.forEach(function (st) {
      st.toasts.slice().forEach(function (t) {
        if (id == null || t.id === id) remove(st, t, "api");
      });
    });
    return id;
  };
  toast.promise = function (p, o) {
    o = o || {};
    var id = show(o.loading || "Loading…", { type: "loading", id: o.id, description: o.description, promise: true });
    var pr = typeof p === "function" ? p() : p;
    Promise.resolve(pr).then(
      function (data) {
        var msg = typeof o.success === "function" ? o.success(data) : o.success;
        if (msg == null) return toast.dismiss(id);
        show(msg, { type: "success", id: id, promise: true, description: o.description });
      },
      function (err) {
        var msg = typeof o.error === "function" ? o.error(err) : o.error;
        if (msg == null) return toast.dismiss(id);
        show(msg, { type: "error", id: id, promise: true, description: o.description });
      }
    ).then(function () {
      if (typeof o.finally === "function") o.finally();
    });
    return id;
  };
  C.toast = toast;

  // ------------------------------------------------------------------ declarative

  function optionsFrom(src) {
    var g = function (k) { return src.getAttribute("data-toast-" + k); };
    var o = { type: g("type") || "default" };
    if (g("description")) o.description = g("description");
    if (g("action")) o.action = { label: g("action"), href: g("action-href") || null };
    if (g("cancel")) o.cancel = { label: g("cancel") };
    if (g("duration")) o.duration = g("duration") === "Infinity" ? Infinity : parseFloat(g("duration"));
    if (g("close-button")) o.closeButton = g("close-button") === "true";
    if (g("dismissible") === "false") o.dismissible = false;
    if (g("important") === "true") o.important = true;
    if (g("id")) o.id = g("id");
    return o;
  }

  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-castanet-toast]");
    if (!t || t.tagName === "TEMPLATE" || C.isDisabled(t)) return;
    var o = optionsFrom(t);
    o.trigger = t;
    show(t.getAttribute("data-castanet-toast"), o);
  });

  document.addEventListener("keydown", function (e) {
    if (!e.altKey || e.code !== "KeyT" || e.ctrlKey || e.metaKey) return;
    var st = toaster();
    if (!st || !active(st).length) return;
    e.preventDefault();
    setExpanded(st, true);
    C.focus(st.ol);
  });

  document.addEventListener("castanet:theme-change", function (e) {
    toasters.forEach(function (st) {
      st.ol.setAttribute("data-sonner-theme", e.detail && e.detail.resolved ? e.detail.resolved : C.theme.resolved());
    });
  });

  C.register("sonner", function (root) {
    C.claim(root, "[data-castanet-toaster]", "sonner").forEach(setupToaster);
    C.claim(root, "template[data-castanet-flash]", "sonner-flash").forEach(function (tpl) {
      show(tpl.getAttribute("data-toast-title") || "", optionsFrom(tpl));
      if (tpl.parentNode) tpl.parentNode.removeChild(tpl);
    });
  });
})(window.Castanet);

/* ---- js/switch.js ---- */
/*
 * Switch (port path A: a native <input type="checkbox" role="switch">). Behaviour modelled on
 * Radix UI's Switch (MIT). The browser toggles (click, Space), submits and validates it; this
 * script adds what Radix's <button> has and a checkbox lacks, and mirrors the state:
 *
 * - Enter toggles, as on Radix's button (Space is native).
 * - change: syncs data-state="checked|unchecked" and emits `castanet:checked-change`
 *   ({ checked }).
 * - Init and form reset re-sync data-state (Castanet.syncChecked). Code that sets `.checked`
 *   itself should dispatch a "change" event (or call Castanet.init).
 */
(function (C) {
  "use strict";
  var SEL = '[data-slot="switch"]';

  C.register(
    "switch",
    C.syncChecked(SEL, function (el) {
      C.emit(el, "castanet:checked-change", { checked: el.checked });
    })
  );

  document.addEventListener("keydown", function (e) {
    var el = e.target;
    if (e.key !== "Enter" || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (!el || !el.matches || !el.matches(SEL) || el.disabled) return;
    e.preventDefault(); // no implicit form submission: Enter toggles, as on Radix's button
    el.click();
  });
})(window.Castanet);

/* ---- js/tabs.js ---- */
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

/* ---- js/toggle.js ---- */
/*
 * Toggle (port path C, tiny). Behaviour modelled on Radix UI's Toggle (MIT).
 * Markup (src/toggle.rt): <button data-slot="toggle" aria-pressed data-state="on|off">, optionally
 * holding an <input type="hidden" data-castanet-toggle-input> that is enabled only while pressed.
 * Pointer / Enter / Space (native button activation) flip the state.
 * Event (bubbling, on the button): castanet:pressed-change, detail.pressed.
 */
(function (C) {
  "use strict";

  /** Sets a toggle's pressed state (aria-pressed, data-state, its form input). */
  C.setPressed = function (el, on) {
    el.setAttribute("aria-pressed", on ? "true" : "false");
    el.setAttribute("data-state", on ? "on" : "off");
    var input = el.querySelector("[data-castanet-toggle-input]");
    if (input) input.disabled = !on;
  };

  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest('[data-slot="toggle"]');
    if (!t || C.isDisabled(t)) return;
    var on = t.getAttribute("aria-pressed") !== "true";
    C.setPressed(t, on);
    C.emit(t, "castanet:pressed-change", { pressed: on });
  });
})(window.Castanet);

/* ---- js/toggle_group.js ---- */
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

/* ---- js/tooltip.js ---- */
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

})();
