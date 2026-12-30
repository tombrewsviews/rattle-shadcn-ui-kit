# Drawer

A drawer component, sliding in from an edge of the screen. Port of shadcn/ui `drawer`
(new-york-v4), which is built on vaul. **Port path B:** a native modal `<dialog>` attached to one
edge (bottom by default) with vaul's own slide animation, driven by the shared modal controller
`Castanet.modal` in `js/00-core.js`. No drawer-specific JS.

```rust
use castanet::button::{Button, Variant};
use castanet::drawer::{Close, Content, Description, Direction, Drawer, Footer, Header, Title, Trigger};
use castanet::text;

Drawer::new().render(&[
    Trigger::new().apply(Button::new().variant(Variant::Outline)).render(&text("Open Drawer")),
    Content::new().render(&[
        Header::new().render(&[
            Title::new().render(&text("Move Goal")),
            Description::new().render(&text("Set your daily activity goal.")),
        ].concat()),
        body_html,
        Footer::new().render(&[
            Button::new().render(&text("Submit")),
            Close::new().apply(Button::new().variant(Variant::Outline)).render(&text("Cancel")),
        ].concat()),
    ].concat()),
].concat());
```

`Content::new().direction(Direction::Right)` attaches it to another edge.

## Parts

| shadcn | Castanet | Element | `data-slot` | Builders |
|---|---|---|---|---|
| `Drawer` | `drawer::Drawer` | `<div data-castanet-root>` (`display: contents`) | `drawer` | |
| `DrawerTrigger` | `drawer::Trigger` | `.apply(Button)` or a plain `<button>` | `drawer-trigger` (plain) | `.target(id)` |
| `DrawerClose` | `drawer::Close` | `.apply(Button)` or a plain `<button>` | `drawer-close` (plain) | |
| `DrawerContent` | `drawer::Content` | `<dialog data-castanet-modal data-vaul-drawer data-vaul-drawer-direction>`, starting with the handle | `drawer-content` | `.direction(Direction)` (default `Bottom`), `.close_on_outside_click(bool)` (default on) |
| `DrawerHeader` | `drawer::Header` | `<div>` | `drawer-header` | |
| `DrawerFooter` | `drawer::Footer` | `<div>` (`mt-auto`) | `drawer-footer` | |
| `DrawerTitle` | `drawer::Title` | `<h2>` | `drawer-title` | (wired to `aria-labelledby`) |
| `DrawerDescription` | `drawer::Description` | `<p>` | `drawer-description` | (wired to `aria-describedby`) |
| `DrawerPortal`, `DrawerOverlay` | none | | | top layer / `::backdrop` (`bg-black/50`) |

## Directions

`Direction::Top`, `Bottom` (default), `Left`, `Right` (`Direction::ALL`). Top and bottom are full
width, at most `80vh` tall, with rounded inner corners; left and right are full height, `w-3/4`,
`sm:max-w-sm`. The handle (`.cn-drawer-handle`, 100×8 px) shows on bottom drawers only, and the
header is centred on top/bottom drawers, as in shadcn.

## Behaviour

| Action | Result |
|---|---|
| click on the trigger | `showModal()`, slides in from its edge (vaul: 0.5 s, `cubic-bezier(0.32, 0.72, 0, 1)`), overlay fades in, focus the first focusable element, Tab trapped |
| Esc, any `Close`, a `<form method="dialog">` submit, a backdrop click (unless `.close_on_outside_click(false)`) | slides out, `close()`, focus returns to the trigger |

Events on the `<dialog>`: `castanet:open`, `castanet:close`.

## Differences from shadcn

- **No drag-to-dismiss, snap points or background scaling** (vaul features needing a pointer
  runtime; docs/DESIGN.md). The handle is decorative (`aria-hidden`).
- vaul's `direction` prop (on the root in shadcn) is `Content::direction`, because the content
  carries the attribute.
- vaul's stylesheet (MIT) is reproduced as `cn-drawer-*` keyframes keyed on `data-state`, so the
  exit animation plays before the `<dialog>` closes.
- `.close_on_outside_click(false)` stands in for vaul's `dismissible={false}` (Esc still closes).

## Shared helpers

`Trigger` and `Close` come from `crate::modal_trigger!` / `crate::modal_close!` in `core.rt`,
shared with `dialog`, `alert_dialog` and `sheet`. vaul (MIT) is credited in
`THIRD_PARTY_NOTICES.md` for the reproduced animation.

