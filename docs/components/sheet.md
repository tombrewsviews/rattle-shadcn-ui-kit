# Sheet

Extends the Dialog component to display content that complements the main content of the screen.
Port of shadcn/ui `sheet` (new-york-v4). **Port path B:** a native modal `<dialog>` pinned to one
edge, driven by the shared modal controller `Castanet.modal` in `js/00-core.js`. No sheet-specific
JS.

```rust
use castanet::button::{Button, Variant};
use castanet::sheet::{Close, Content, Description, Footer, Header, Sheet, Side, Title, Trigger};
use castanet::text;

Sheet::new().render(&[
    Trigger::new().apply(Button::new().variant(Variant::Outline)).render(&text("Open")),
    Content::new().side(Side::Right).render(&[
        Header::new().render(&[
            Title::new().render(&text("Edit profile")),
            Description::new().render(&text("Make changes to your profile here.")),
        ].concat()),
        fields_html,
        Footer::new().render(&[
            Button::new().submit().render(&text("Save changes")),
            Close::new().apply(Button::new().variant(Variant::Outline)).render(&text("Close")),
        ].concat()),
    ].concat()),
].concat());
```

Wrap the children in `<form method="dialog">` to close on submit with the animation, or in a normal
`<form method="post">` to submit to the server. A trigger elsewhere opens a sheet by id with
`Trigger::new().target(id)`.

## Parts

| shadcn | Castanet | Element | `data-slot` | Builders |
|---|---|---|---|---|
| `Sheet` | `sheet::Sheet` | `<div data-castanet-root>` (`display: contents`) | `sheet` | |
| `SheetTrigger` | `sheet::Trigger` | `.apply(Button)` or a plain `<button>` | `sheet-trigger` (plain) | `.target(id)` |
| `SheetClose` | `sheet::Close` | `.apply(Button)` or a plain `<button>` | `sheet-close` (plain) | |
| `SheetContent` | `sheet::Content` | `<dialog data-castanet-modal data-side>` + the X button | `sheet-content` | `.side(Side)` (default `Right`), `.show_close_button(bool)` (default on), `.close_label(text)` (default "Close"), `.close_on_outside_click(bool)` (default on) |
| `SheetHeader` | `sheet::Header` | `<div>` | `sheet-header` | |
| `SheetFooter` | `sheet::Footer` | `<div>` (`mt-auto`) | `sheet-footer` | |
| `SheetTitle` | `sheet::Title` | `<h2>` | `sheet-title` | (wired to `aria-labelledby`) |
| `SheetDescription` | `sheet::Description` | `<p>` | `sheet-description` | (wired to `aria-describedby`) |
| `SheetPortal`, `SheetOverlay` | none | | | top layer / `::backdrop` (`bg-black/50`, fades) |

## Sides

`Side::Top`, `Right` (default), `Bottom`, `Left` (`Side::ALL`). Right and left are full height,
`w-3/4` and `sm:max-w-sm`; top and bottom are full width with their content's height. Each slides
in from its edge (500 ms) and out (300 ms) with shadcn's `slide-in-from-*` / `slide-out-to-*`.

## Behaviour

| Action | Result |
|---|---|
| click on the trigger | `showModal()`, slide in, focus the first focusable element (or `[autofocus]`), Tab trapped |
| Esc, the X button, any `Close`, a `<form method="dialog">` submit, a backdrop click (unless `.close_on_outside_click(false)`) | slide out, `close()`, focus returns to the trigger |

Events on the `<dialog>`: `castanet:open`, `castanet:close`. The page behind does not scroll while
it is open; long content scrolls inside the sheet.

## Accessibility

Modal dialog (`showModal`), labelled by the Title, described by the Description; the X button has
sr-only text ("Close", `.close_label`). Trigger: `aria-haspopup="dialog"`, `aria-expanded`.

## Differences from shadcn

- Native `<dialog>`; no Portal/Overlay parts.
- shadcn picks the side's classes in React; Castanet emits `data-side` on the content and selects
  on it (the class strings are unchanged).
- `.close_on_outside_click(false)` is a Castanet builder (Radix needs an `onInteractOutside`
  handler).

## Shared helpers

`Trigger` and `Close` come from `crate::modal_trigger!` / `crate::modal_close!` in `core.rt`,
shared with `dialog`, `alert_dialog` and `drawer`.

