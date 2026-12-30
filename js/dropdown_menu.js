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
