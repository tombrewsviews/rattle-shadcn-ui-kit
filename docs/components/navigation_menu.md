# Navigation Menu

A collection of links for navigating websites. Port of shadcn/ui `navigation-menu` (new-york-v4).
**Port path C:** server-rendered links and panels plus `js/navigation_menu.js` for Radix's
behaviour: hover and click to open, a shared animated viewport, and the keyboard.

```rust
use castanet::navigation_menu as nm;
use castanet::text;

nm::NavigationMenu::new().render(&nm::List::new().render(&[
    nm::Item::new().value("start").render(&[
        nm::Trigger::new().render(&text("Getting started")),
        nm::Content::new().render(&format!("<ul class=\"my-grid\">{}</ul>", [
            format!("<li>{}</li>", nm::Link::new().href("/docs").render(&text("Introduction"))),
            format!("<li>{}</li>", nm::Link::new().href("/docs/install").render(&text("Installation"))),
        ].concat())),
    ].concat()),
    nm::Item::new().render(&nm::Link::new().href("/docs").active(true).class(nm::trigger_style()).render(&text("Docs"))),
].concat()));

// Each panel under its own item instead of the shared viewport (shadcn's own demo):
nm::NavigationMenu::new().viewport(false).render("…");
```

## Parts

| shadcn | Castanet | Element | `data-slot` | Builders |
|---|---|---|---|---|
| `NavigationMenu` | `NavigationMenu` | `<nav aria-label="Main" data-viewport>`; renders the viewport | `navigation-menu` | `.viewport(bool)` (default true) |
| `NavigationMenuList` | `List` | `<ul>` | `navigation-menu-list` | |
| `NavigationMenuItem` | `Item` | `<li>` | `navigation-menu-item` | `.value(v)` (reported in events) |
| `NavigationMenuTrigger` | `Trigger` | `<button aria-expanded>` + rotating chevron | `navigation-menu-trigger` | `.disabled(bool)` |
| `NavigationMenuContent` | `Content` | `<div hidden>` | `navigation-menu-content` | |
| `NavigationMenuLink` | `Link` | `<a>` | `navigation-menu-link` | `.href(url)`, `.active(bool)` (`aria-current="page"`) |
| `NavigationMenuIndicator` | `Indicator` | `<div aria-hidden>` + arrow; place after the `List` | `navigation-menu-indicator` | `render()` |
| `NavigationMenuViewport` | `Viewport` | wrapper `<div>` + `<div hidden>` | `navigation-menu-viewport` | `render()` (rendered for you) |
| `navigationMenuTriggerStyle()` | `trigger_style()` | the class `cn-navigation-menu-trigger-style` | | `.class(trigger_style())` |

## Behaviour (Radix NavigationMenu)

| Key / action | Result |
|---|---|
| hover a trigger | open after 200ms; at once while another panel is open or within 300ms of closing |
| leave trigger and panel | close after 150ms |
| click a trigger | toggle (after a click-close, hovering does not reopen until the pointer leaves) |
| ← → Home End | move between top-level triggers and links (reversed in RTL) |
| Enter / Space | toggle the panel |
| ↓ or Tab on an open trigger | into the panel's first link |
| arrows in a panel | previous / next link; Home / End |
| Shift+Tab on the first link | back to the trigger; Tab on the last link goes to the next item |
| Esc | close, refocus the trigger |
| focus leaves the menu, pointer down outside, a panel link is followed | close |

With the viewport (default) the script moves each `Content` into the viewport (as Radix portals it),
sets `--radix-navigation-menu-viewport-width/-height` from the open panel (and follows its size with a
ResizeObserver), and sets `data-motion="from-start|from-end|to-start|to-end"` when switching items so
shadcn's slide animations run; the viewport zooms in and out (`data-state`). With `.viewport(false)`
each panel opens under its own item with its own border and fade/zoom.

## Events

`castanet:value-change` on the root (`detail.value`: the item's `.value()` or its index, `""` when
closed); `castanet:select` on a panel link when it is clicked (cancelable: `preventDefault()` keeps
the panel open).

## Differences from shadcn

- Radix renders `data-active=""` on an active link, which shadcn's `data-[active=true]:` classes never
  match; Castanet emits `data-active="true"` so the active styles shadcn wrote actually apply.
- Upstream's viewport class has `origin-top-center`, which is not a Tailwind utility (no CSS); it is
  left out.
- Vertical orientation (Radix `orientation`) is not offered: shadcn styles only the horizontal menu.
- Without the script, panels stay hidden and top-level links still work.
