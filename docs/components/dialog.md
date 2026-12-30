# Dialog

A window overlaid on either the primary window or another dialog window, rendering the content
underneath inert. Port of shadcn/ui `dialog` (new-york-v4). **Port path B:** a native modal
`<dialog>` (`showModal()`: top layer, inert background, Esc) driven by the shared modal controller
`Castanet.modal` in `js/00-core.js`.

```rust
use castanet::button::{Button, Variant};
use castanet::dialog::{Content, Description, Dialog, Footer, Header, Title, Trigger};
use castanet::text;

Dialog::new().render(&[
    Trigger::new().apply(Button::new().variant(Variant::Outline)).render(&text("Edit Profile")),
    Content::new().render(&format!("<form method=\"dialog\">{}</form>", [
        Header::new().render(&[
            Title::new().render(&text("Edit profile")),
            Description::new().render(&text("Make changes to your profile here.")),
        ].concat()),
        fields_html,
        Footer::new().show_close_button(true).close_label("Cancel")
            .render(&Button::new().submit().render(&text("Save changes"))),
    ].concat())),
].concat());
```

A trigger elsewhere on the page opens a dialog by id: `Trigger::new().target("edit-profile")`
with `Content::new().id("edit-profile")`.

## Parts

| shadcn | Castanet | Element | `data-slot` | Builders |
|---|---|---|---|---|
| `Dialog` | `dialog::Dialog` | `<div data-castanet-root>` | `dialog` | |
| `DialogTrigger` | `dialog::Trigger` | `.apply(Button)` (keeps `data-slot="button"`) or a plain `<button>` | `dialog-trigger` (plain) | `.target(id)` (also adds `commandfor` + `command="show-modal"`: opens without JS) |
| `DialogContent` | `dialog::Content` | `<dialog data-castanet-modal>` | `dialog-content` | `.show_close_button(bool)` (the X, default on), `.close_label(text)` (its sr-only text, default "Close"), `.close_on_outside_click(bool)` (default on) |
| `DialogHeader` | `dialog::Header` | `<div>` | `dialog-header` | |
| `DialogFooter` | `dialog::Footer` | `<div>` | `dialog-footer` | `.show_close_button(bool)` (adds an outline "Close" button), `.close_label(text)`, `.close_target(id)` (that button closes without JS) |
| `DialogTitle` | `dialog::Title` | `<h2>` | `dialog-title` | (wired to `aria-labelledby` by the JS) |
| `DialogDescription` | `dialog::Description` | `<p>` | `dialog-description` | (wired to `aria-describedby`) |
| `DialogClose` | `dialog::Close` | `.apply(Button)` or a plain `<button>` | `dialog-close` | `.target(id)` (adds `commandfor` + `command="close"`: closes without JS) |
| `DialogPortal`, `DialogOverlay` | none | | | the top layer is the portal; `::backdrop` is the overlay (`bg-black/50`, animated) |

## Behaviour

| Action | Result |
|---|---|
| click on `[data-castanet-open="<id>"]` (empty value: the `<dialog>` in the same `Dialog`) | opens with `showModal()`, `data-state="open"` (zoom/fade in), focuses `[autofocus]` or the first focusable element, traps Tab |
| Esc, `[data-castanet-close]`, a `<form method="dialog">` submit, a backdrop click (unless `close_on_outside_click(false)`) | `data-state="closed"`, waits for the exit animation, closes, returns focus to the opener |
| triggers | `aria-haspopup="dialog"`, `aria-expanded` and `data-state` kept in sync |

JS API: `Castanet.modal.open(dialog, opener)`, `Castanet.modal.close(dialog, returnValue)`. Events on
the `<dialog>`: `castanet:open` and `castanet:close` (`detail.returnValue`). A `<form
method="dialog">` keeps its native `returnValue`. A normal form (`method="post"`) submits as usual.

While a modal is open, the page behind it doesn't scroll (`:root:has(dialog[open])`).

**Without JS.** A trigger with `.target(id)`, a `Close` with `.target(id)`, a footer close button
with `.close_target(id)` and the X of a `Content` that has an `.id()` carry the HTML invoker
command attributes (`commandfor`, `command="show-modal"` / `"close"`), so the browser opens and
closes the dialog by itself; Esc works natively. With JS the script handles the click (and cancels
the native command), so the animations, focus trap and focus return still apply.

## Confirm (alert dialog shortcut)

`data-confirm="Delete this project?"` on any button, link or form (plus optional
`data-confirm-description`, `data-confirm-action`, `data-confirm-cancel`,
`data-confirm-variant="destructive"`) asks first with an alert dialog. The click or submit goes
through only after confirmation. In JS: `await Castanet.confirm({ title, description, action,
cancel, variant })` → `true`/`false`.

## Differences from shadcn

- Native `<dialog>` instead of Radix's portal + focus scope. Behaviour matches: modal, focus trap,
  Esc, outside click, focus return, animations.
- No `open`/`onOpenChange` props: the state is in the DOM. Listen for `castanet:open`/`castanet:close`.
