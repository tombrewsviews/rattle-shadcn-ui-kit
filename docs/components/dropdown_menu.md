# Dropdown Menu

Displays a menu to the user, such as a set of actions or functions, triggered by a button. Port of
shadcn/ui `dropdown-menu` (new-york-v4). **Port path C:** the content is a `popover` element
(top layer, no portal needed), and `js/dropdown_menu.js` does positioning, focus and keyboard.

```rust
use castanet::button::{Button, Variant};
use castanet::dropdown_menu as dm;
use castanet::{text, Align};

dm::DropdownMenu::new().render(&[
    dm::Trigger::new().apply(Button::new().variant(Variant::Outline)).render(&text("Open")),
    dm::Content::new().align(Align::Start).render(&[
        dm::Label::new().render(&text("My Account")),
        dm::Group::new().render(&[
            dm::Item::new().href("/profile").render(&format!("{}{}", text("Profile"),
                dm::Shortcut::new().render(&text("⇧⌘P")))),
            dm::Item::new().disabled(true).render(&text("API")),
        ].concat()),
        dm::Separator::new().render(),
        dm::Sub::new().render(&[
            dm::SubTrigger::new().render(&text("Invite users")),
            dm::SubContent::new().render(&dm::Item::new().render(&text("Email"))),
        ].concat()),
        dm::CheckboxItem::new().checked(true).render(&text("Status Bar")),
        dm::RadioGroup::new().render(&[
            dm::RadioItem::new().value("top").checked(true).render(&text("Top")),
            dm::RadioItem::new().value("bottom").render(&text("Bottom")),
        ].concat()),
        dm::Item::new().variant(dm::ItemVariant::Destructive).submit().render(&text("Log out")),
    ].concat()),
].concat());
```

## Parts

| shadcn | Castanet | Element / role | `data-slot` | Builders |
|---|---|---|---|---|
| `DropdownMenu` | `DropdownMenu` | `<div>` | `dropdown-menu` | |
| `DropdownMenuTrigger` | `Trigger` | `.apply(Button)` or `<button>`; `aria-haspopup="menu"` | `dropdown-menu-trigger` | |
| `DropdownMenuContent` | `Content` | `<div popover="auto" role="menu">` (the script makes it `manual`) | `dropdown-menu-content` | `.side(Side)` (default bottom), `.align(Align)` (center), `.side_offset(px)` (4), `.align_offset(px)` (0) |
| `DropdownMenuGroup` | `Group` | `role="group"` | `dropdown-menu-group` | |
| `DropdownMenuLabel` | `Label` | `<div>` | `dropdown-menu-label` | `.inset(bool)` |
| `DropdownMenuItem` | `Item` | `<div role="menuitem">`, `<a>` with `.href()`, `<button type="submit">` with `.submit()`, `<button type="button">` with `.button()` (for `commandfor`/`command` or a dialog opener) | `dropdown-menu-item` | `.variant(ItemVariant::Default \| Destructive)`, `.inset(bool)`, `.disabled(bool)` |
| `DropdownMenuCheckboxItem` | `CheckboxItem` | `role="menuitemcheckbox"` + check indicator | `dropdown-menu-checkbox-item` | `.checked(bool)`, `.disabled(bool)` |
| `DropdownMenuRadioGroup` | `RadioGroup` | `role="group"` | `dropdown-menu-radio-group` | |
| `DropdownMenuRadioItem` | `RadioItem` | `role="menuitemradio"` + dot indicator | `dropdown-menu-radio-item` | `.value(v)` (`data-value`), `.checked(bool)`, `.disabled(bool)` |
| `DropdownMenuSeparator` | `Separator` | `role="separator"`, `render()` | `dropdown-menu-separator` | |
| `DropdownMenuShortcut` | `Shortcut` | `<span>` | `dropdown-menu-shortcut` | |
| `DropdownMenuSub` | `Sub` | `<div>` (`display: contents`) | `dropdown-menu-sub` | |
| `DropdownMenuSubTrigger` | `SubTrigger` | `role="menuitem"` + chevron; `aria-haspopup="menu"` | `dropdown-menu-sub-trigger` | `.inset(bool)`, `.disabled(bool)` |
| `DropdownMenuSubContent` | `SubContent` | `<div popover="auto" role="menu">` (the script makes it `manual`) | `dropdown-menu-sub-content` | `.side_offset(px)` (0), `.align_offset(px)` (-5) |
| `DropdownMenuPortal` | none | | | the top layer is the portal |

## Keyboard and pointer (WAI-ARIA menu button pattern)

| Where | Key / action | Result |
|---|---|---|
| trigger | Enter, Space, ↓ | open, focus the first item |
| trigger | ↑ | open, focus the last item |
| trigger | click | toggle (focus goes to the menu) |
| menu | ↓ ↑ Home End | move focus (disabled items skipped; no wrap, as in Radix) |
| menu | printable characters | typeahead (repeat a letter to cycle) |
| menu | Enter, Space, click | select the item; checkbox items toggle and radio items check, then the menu closes |
| menu | → on a sub trigger, or hover | open the submenu, focus its first item |
| submenu | ←, Esc | close the submenu, refocus its trigger (Esc closes everything) |
| menu | Esc, Tab | close everything, refocus the trigger |
| anywhere | pointer down outside | close |

Positioning: `Castanet.position` places the content on `side` with `align` and the offsets. It flips
to the opposite side when there's no room, clamps to the viewport (8px padding), sets `data-side` /
`data-align` (which drive shadcn's slide-in direction), and keeps the menu in place on scroll and
resize. It also sets `--radix-dropdown-menu-content-transform-origin` and `-available-height`.
When the trigger is scrolled out of view (out of its scroll container or the viewport), the menu
closes instead of floating over unrelated content (Radix blocks outside scrolling while a menu is
open; a page of panels needs to keep scrolling).

**Without JS.** Give the trigger `popovertarget="<content id>"`: the content is rendered
`popover="auto"`, so the browser opens it, and Esc or a click outside closes it. Where CSS anchor
positioning is supported, it sits under its trigger (`position-area`). Links and submit items work;
keyboard roving, typeahead and submenus need the script. When the script runs it switches every
menu to `popover="manual"` and takes over.

## Events

On the item, bubbling: `castanet:select` (`detail.value`; cancelable, so `preventDefault()` keeps
the menu open) and `castanet:checked-change` (`detail.checked`, `detail.value`). On the content:
`castanet:open` / `castanet:close`. Links navigate and submit items submit their form as usual.

## Differences from shadcn

- `popover` (manual once the script runs) + JS instead of Radix's portal and popper. Behaviour
  matches Radix's menu, except that scrolling outside stays possible and closes the menu once its
  trigger is out of view.
- No `open`/`onOpenChange`/`onCheckedChange` props: read the DOM (`aria-checked`, `data-state`) or
  listen for the events. Checkbox/radio state lives in the page only, so post it if the server needs it.
- Collision padding is 8px (Radix's default is 0).
