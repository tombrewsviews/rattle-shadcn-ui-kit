# Context Menu

Displays a menu to the user, such as a set of actions or functions, triggered by a right click.
Port of shadcn/ui `context-menu` (new-york-v4). **Port path C:** the content is a `popover="manual"`
element (top layer, no portal needed) and `js/context_menu.js` opens it at the pointer and runs the
menu keyboard.

```rust
use castanet::context_menu as cm;
use castanet::text;

cm::ContextMenu::new().render(&[
    cm::Trigger::new().class("my-drop-zone").render(&text("Right click here")),
    cm::Content::new().render(&[
        cm::Item::new().inset(true).render(&format!("{}{}", text("Back"), cm::Shortcut::new().render(&text("⌘[")))),
        cm::Item::new().inset(true).disabled(true).render(&text("Forward")),
        cm::Sub::new().render(&[
            cm::SubTrigger::new().inset(true).render(&text("More Tools")),
            cm::SubContent::new().render(&cm::Item::new().render(&text("Save Page..."))),
        ].concat()),
        cm::Separator::new().render(),
        cm::CheckboxItem::new().checked(true).render(&text("Show Bookmarks")),
        cm::RadioGroup::new().render(&[
            cm::Label::new().inset(true).render(&text("People")),
            cm::RadioItem::new().value("pedro").checked(true).render(&text("Pedro Duarte")),
            cm::RadioItem::new().value("colm").render(&text("Colm Tuite")),
        ].concat()),
        cm::Item::new().variant(cm::ItemVariant::Destructive).render(&text("Delete")),
    ].concat()),
].concat());
```

## Parts

| shadcn | Castanet | Element / role | `data-slot` | Builders |
|---|---|---|---|---|
| `ContextMenu` | `ContextMenu` | `<div>` (`display: contents`) | `context-menu` | |
| `ContextMenuTrigger` | `Trigger` | `<span data-state>` (style it with `.class()`) | `context-menu-trigger` | `.disabled(bool)` |
| `ContextMenuContent` | `Content` | `<div popover="manual" role="menu">` | `context-menu-content` | (opens at the pointer: side right, align start, offset 2) |
| `ContextMenuGroup` | `Group` | `role="group"` | `context-menu-group` | |
| `ContextMenuLabel` | `Label` | `<div>` | `context-menu-label` | `.inset(bool)` |
| `ContextMenuItem` | `Item` | `<div role="menuitem">`, `<a>` with `.href()`, `<button type="submit">` with `.submit()` | `context-menu-item` | `.variant(ItemVariant::Default \| Destructive)`, `.inset(bool)`, `.disabled(bool)` |
| `ContextMenuCheckboxItem` | `CheckboxItem` | `role="menuitemcheckbox"` + check | `context-menu-checkbox-item` | `.checked(bool)`, `.disabled(bool)` |
| `ContextMenuRadioGroup` | `RadioGroup` | `role="group"` | `context-menu-radio-group` | |
| `ContextMenuRadioItem` | `RadioItem` | `role="menuitemradio"` + dot | `context-menu-radio-item` | `.value(v)`, `.checked(bool)`, `.disabled(bool)` |
| `ContextMenuSeparator` | `Separator` | `role="separator"`, `render()` | `context-menu-separator` | |
| `ContextMenuShortcut` | `Shortcut` | `<span>` | `context-menu-shortcut` | |
| `ContextMenuSub` | `Sub` | `<div>` (`display: contents`) | `context-menu-sub` | |
| `ContextMenuSubTrigger` | `SubTrigger` | `role="menuitem" aria-haspopup="menu"` + chevron | `context-menu-sub-trigger` | `.inset(bool)`, `.disabled(bool)` |
| `ContextMenuSubContent` | `SubContent` | `<div popover="manual" role="menu">` | `context-menu-sub-content` | (right of the trigger, first item level with it) |
| `ContextMenuPortal` | none | | | the top layer is the portal |

`ItemVariant::ALL` lists the item variants.

## Keyboard and pointer (WAI-ARIA menu pattern)

| Where | Key / action | Result |
|---|---|---|
| trigger | right click | open at the pointer, focus the menu |
| trigger | touch / pen long-press (700ms) | open at the touch point |
| focused trigger | Shift+F10, Menu key | open at the trigger's corner, focus the first item |
| trigger | right click elsewhere while open | reopen at the new point |
| menu | ↓ ↑ Home End | move focus (disabled items skipped; no wrap) |
| menu | printable characters | typeahead |
| menu | Enter, Space, click | select; checkbox items toggle, radio items check; the menu closes |
| menu | → on a sub trigger, or hover | open the submenu on its first item; ← closes it |
| menu | Esc, Tab | close everything and return focus to where it was |
| anywhere | pointer down outside | close |

A disabled trigger (`.disabled(true)`, `data-disabled`) lets the browser's own menu show, as Radix.
The trigger is a `<span>`, so it is not focusable unless you add `.attr("tabindex", "0")`.
The menu flips to the left / up and clamps into the viewport near the edges, and sets
`--radix-context-menu-content-transform-origin` / `-available-height` for the copied classes.

## Events

On the item, bubbling: `castanet:select` (cancelable: `preventDefault()` keeps the menu open) and
`castanet:checked-change` (`detail.checked`, `detail.value`). On the content: `castanet:open` /
`castanet:close`.

## Differences from shadcn

- `popover="manual"` + JS instead of Radix's portal and popper; the behaviour follows Radix.
- Radix's context menu is modal (blocks outside pointer events and page scroll while open); here
  the page stays interactive and a pointerdown outside closes the menu.
- No `onOpenChange` / `onCheckedChange` props: use the events, or read `aria-checked` / `data-state`.
- Content placement props (`alignOffset`, `collisionPadding`, …) are fixed at Radix's defaults
  (collision padding 8px).

## Shared helpers

- `Castanet.menuTree(cfg)`, the menu engine (registration, submenus, roving focus, typeahead,
  select, dismissal, repositioning), lives in `js/00-core.js` and is shared by dropdown_menu,
  context_menu and menubar.
- Proposed: the menu part structs are the same for dropdown-menu, context-menu and menubar; a
  shared Rust macro in `core.rt` could generate them from the slot prefix.

