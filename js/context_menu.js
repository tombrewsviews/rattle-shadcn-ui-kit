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
