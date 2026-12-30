# Menubar

A visually persistent menu common in desktop applications that provides quick access to a consistent
set of commands. Port of shadcn/ui `menubar` (new-york-v4). **Port path C:** each menu's content is a
`popover="manual"` element and `js/menubar.js` adds the WAI-ARIA menubar keyboard on top of the
shared menu engine `Castanet.menuTree` (`js/00-core.js`).

```rust
use castanet::menubar as mb;
use castanet::text;

mb::Menubar::new().render(&[
    mb::Menu::new().render(&[
        mb::Trigger::new().render(&text("File")),
        mb::Content::new().render(&[
            mb::Item::new().render(&format!("{}{}", text("New Tab"), mb::Shortcut::new().render(&text("⌘T")))),
            mb::Item::new().disabled(true).render(&text("New Incognito Window")),
            mb::Separator::new().render(),
            mb::Sub::new().render(&[
                mb::SubTrigger::new().render(&text("Share")),
                mb::SubContent::new().render(&mb::Item::new().render(&text("Email link"))),
            ].concat()),
        ].concat()),
    ].concat()),
    mb::Menu::new().render(&[
        mb::Trigger::new().render(&text("View")),
        mb::Content::new().render(&[
            mb::CheckboxItem::new().checked(true).render(&text("Always Show Full URLs")),
            mb::Item::new().inset(true).render(&text("Reload")),
        ].concat()),
    ].concat()),
].concat());
```

## Parts

| shadcn | Castanet | Element / role | `data-slot` | Builders |
|---|---|---|---|---|
| `Menubar` | `Menubar` | `<div role="menubar">` | `menubar` | |
| `MenubarMenu` | `Menu` | `<div>` (`display: contents`) | `menubar-menu` | |
| `MenubarTrigger` | `Trigger` | `<button role="menuitem" aria-haspopup="menu">` | `menubar-trigger` | `.disabled(bool)` |
| `MenubarContent` | `Content` | `<div popover="manual" role="menu">` | `menubar-content` | `.side(Side)` (bottom), `.align(Align)` (start), `.side_offset(px)` (8), `.align_offset(px)` (-4) — upstream's defaults |
| `MenubarGroup` | `Group` | `role="group"` | `menubar-group` | |
| `MenubarLabel` | `Label` | `<div>` | `menubar-label` | `.inset(bool)` |
| `MenubarItem` | `Item` | `<div role="menuitem">`, `<a>` with `.href()`, `<button type="submit">` with `.submit()` | `menubar-item` | `.variant(ItemVariant::Default \| Destructive)`, `.inset(bool)`, `.disabled(bool)` |
| `MenubarCheckboxItem` | `CheckboxItem` | `role="menuitemcheckbox"` | `menubar-checkbox-item` | `.checked(bool)`, `.disabled(bool)` |
| `MenubarRadioGroup` | `RadioGroup` | `role="group"` | `menubar-radio-group` | |
| `MenubarRadioItem` | `RadioItem` | `role="menuitemradio"` | `menubar-radio-item` | `.value(v)`, `.checked(bool)`, `.disabled(bool)` |
| `MenubarSeparator` | `Separator` | `role="separator"`, `render()` | `menubar-separator` | |
| `MenubarShortcut` | `Shortcut` | `<span>` | `menubar-shortcut` | |
| `MenubarSub` | `Sub` | `<div>` (`display: contents`) | `menubar-sub` | |
| `MenubarSubTrigger` | `SubTrigger` | `role="menuitem" aria-haspopup="menu"` + chevron | `menubar-sub-trigger` | `.inset(bool)`, `.disabled(bool)` |
| `MenubarSubContent` | `SubContent` | `<div popover="manual" role="menu">` | `menubar-sub-content` | |
| `MenubarPortal` | none | | | the top layer is the portal |

## Keyboard and pointer (WAI-ARIA menubar pattern)

| Where | Key / action | Result |
|---|---|---|
| bar | Tab | one tab stop (the last used trigger) |
| bar | ← → (wrap), Home, End | move between triggers (disabled skipped; reversed in RTL) |
| trigger | ↓, Enter, Space | open the menu on its first item |
| trigger | ↑ | open on the last item |
| trigger | click | toggle the menu |
| trigger | hover while another menu is open | switch to this menu |
| menu | ↓ ↑ Home End, typeahead | move focus (no wrap) |
| menu | → on a sub trigger / ← in a submenu | open / close the submenu |
| menu | → / ← elsewhere | open the next / previous menu of the bar (wrapping) on its first item |
| menu | Enter, Space, click | select; the menu closes and the trigger gets focus back |
| menu | Esc | close, refocus the trigger; Tab closes |
| anywhere | pointer down outside the bar and menus | close |

## Events

As the dropdown menu: `castanet:select` (cancelable), `castanet:checked-change` on items;
`castanet:open` / `castanet:close` on the content.

## Differences from shadcn

- `popover="manual"` + JS instead of Radix's portal and popper.
- Upstream's `MenubarContent` has no `data-[state=closed]:animate-out`, so the menu closes at once
  (kept verbatim); submenus animate out.
- Radix opens a menubar menu on pointerdown; here on click (like the dropdown menu), which also
  makes the trigger work for keyboard-synthesised clicks.
