# Popover

Displays rich content in a portal, triggered by a button. Port of shadcn/ui `popover`
(new-york-v4). **Port path B:** the `popover` attribute (top layer) with `js/popover.js` for opening
and closing with the exit animation, positioning (`Castanet.position`: side, align, offsets, flip,
clamp), focus and dismissal.

```rust
use castanet::button::{Button, Variant};
use castanet::popover::{Content, Description, Header, Popover, Title, Trigger};
use castanet::{text, Align};

Popover::new().render(&[
    Trigger::new().apply(Button::new().variant(Variant::Outline)).render(&text("Open popover")),
    Content::new().align(Align::Start).render(&[
        Header::new().render(&[
            Title::new().render(&text("Dimensions")),
            Description::new().render(&text("Set the dimensions for the layer.")),
        ].concat()),
        fields_html,
    ].concat()),
].concat());
```

## Parts

| shadcn | Castanet | Element | `data-slot` | Builders |
|---|---|---|---|---|
| `Popover` | `popover::Popover` | `<div>` (`display: contents`) | `popover` | |
| `PopoverTrigger` | `popover::Trigger` | `.apply(Button)` (keeps `data-slot="button"`) or a plain `<button>` | `popover-trigger` (plain) | |
| `PopoverContent` | `popover::Content` | `<div popover="manual" role="dialog" tabindex="-1">` | `popover-content` | `.side(Side)` (default bottom), `.align(Align)` (default center), `.side_offset(px)` (default 4), `.align_offset(px)` (default 0) |
| `PopoverAnchor` | `popover::Anchor` | `<div>` | `popover-anchor` | (the content is placed against it instead of the trigger) |
| `PopoverHeader` | `popover::Header` | `<div>` | `popover-header` | |
| `PopoverTitle` | `popover::Title` | `<div>` (as upstream) | `popover-title` | (wired to `aria-labelledby`) |
| `PopoverDescription` | `popover::Description` | `<p>` | `popover-description` | (wired to `aria-describedby`) |
| Radix `Popover.Portal` | none | | | the top layer is the portal |

`Side` and `Align` are `castanet::Side` / `castanet::Align`. The content is `w-72` by default;
override with `.class()` or a `style`.

## Behaviour

Non-modal, as Radix Popover:

| Action | Result |
|---|---|
| click (or Enter / Space) on the trigger | toggles; on open, focus moves to the first tabbable element in the content, else the content |
| Esc | closes, focus returns to the trigger |
| pointer press outside content and trigger | closes (focus stays where the press put it) |
| focus moving outside content and trigger (Tab past the last field) | closes |
| scroll / resize while open | the content follows its anchor; it flips to the opposite side when there is no room and is clamped inside the viewport |

`data-state="open|closed"` on the content and trigger drives shadcn's animate-in/out classes;
`data-side` / `data-align` report the placement in use (after a flip). The JS sets
`--radix-popover-content-transform-origin` (and the other popper variables).

Events on the content: `castanet:open`, `castanet:close` (`detail.trigger`).

JS API: `Castanet.popover.open(el)`, `Castanet.popover.close(el, focusTrigger)` and
`Castanet.popover.isOpen(el)`, where `el` is the content or any element inside it (for example a
"Done" button, or a calendar that closes its date picker on select). `open` / `close` return
`false` when `el` is not inside a Castanet popover.

## Accessibility

Trigger: `aria-haspopup="dialog"`, `aria-expanded`, `aria-controls` (set by the JS). Content:
`role="dialog"`, labelled by its Title (else by the trigger) and described by its Description.

## Differences from shadcn

- The `popover` attribute is used in manual mode (the JS opens and closes it, so the exit
  animation can play); Radix's portal is the top layer.
- No `modal` prop (always non-modal) and no `open` / `onOpenChange`: listen for `castanet:open`
  / `castanet:close`.
- Positioning is `Castanet.position` (flip + clamp), not Floating UI: no `avoidCollisions`,
  `collisionBoundary`, `sticky` or `hideWhenDetached` options.

## Shared helpers

The show / animate-out / hide sequence and the scroll/resize follower are `Castanet.floating`
(`js/00-core.js`), shared with the hover card, the tooltip and the menus.
