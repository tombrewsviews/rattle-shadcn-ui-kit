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
