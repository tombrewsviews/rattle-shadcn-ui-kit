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
