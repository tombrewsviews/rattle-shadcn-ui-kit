# Alert Dialog

A modal dialog that interrupts the user with important content and expects a response. Port of
shadcn/ui `alert-dialog` (new-york-v4). **Port path B:** a native modal `<dialog role="alertdialog">`
(`showModal()`: top layer, inert background, Esc) driven by the shared modal controller
`Castanet.modal` in `js/00-core.js`, plus `js/alert_dialog.js` for Radix's initial focus on Cancel.

```rust
use castanet::alert_dialog::{Action, AlertDialog, Cancel, Content, Description, Footer, Header, Title, Trigger};
use castanet::button::{self, Button, Variant};
use castanet::text;

AlertDialog::new().render(&[
    Trigger::new().apply(Button::new().variant(Variant::Outline)).render(&text("Show Dialog")),
    Content::new().render(&[
        Header::new().render(&[
            Title::new().render(&text("Are you absolutely sure?")),
            Description::new().render(&text("This action cannot be undone.")),
        ].concat()),
        Footer::new().render(&[
            Cancel::new().render(&text("Cancel")),
            Action::new().variant(button::Variant::Destructive).render(&text("Delete")),
        ].concat()),
    ].concat()),
].concat());
```

To act on the server, make the Action a submit button of a form: put the `Content` children in a
`<form method="post" action="/projects/1/delete">` and use `Action::new().submit()`. Inside a
`<form method="dialog">` the submit closes the dialog with the exit animation and sets
`dialog.returnValue` to the button's `value`.

A trigger elsewhere on the page opens a dialog by id: `Trigger::new().target("delete-project")`
with `Content::new().id("delete-project")` (several triggers may share one dialog, e.g. a Delete
button per table row).

## Parts

| shadcn | Castanet | Element | `data-slot` | Builders |
|---|---|---|---|---|
| `AlertDialog` | `alert_dialog::AlertDialog` | `<div data-castanet-root>` (`display: contents`) | `alert-dialog` | |
| `AlertDialogTrigger` | `alert_dialog::Trigger` | `.apply(Button)` (keeps `data-slot="button"`) or a plain `<button>` | `alert-dialog-trigger` (plain) | `.target(id)` |
| `AlertDialogContent` | `alert_dialog::Content` | `<dialog role="alertdialog" data-castanet-modal>` | `alert-dialog-content` | `.size(Size)` → `data-size` |
| `AlertDialogHeader` | `alert_dialog::Header` | `<div>` | `alert-dialog-header` | |
| `AlertDialogFooter` | `alert_dialog::Footer` | `<div>` | `alert-dialog-footer` | |
| `AlertDialogMedia` | `alert_dialog::Media` | `<div>` | `alert-dialog-media` | (icons inside are `size-8`) |
| `AlertDialogTitle` | `alert_dialog::Title` | `<h2>` | `alert-dialog-title` | (wired to `aria-labelledby`) |
| `AlertDialogDescription` | `alert_dialog::Description` | `<p>` | `alert-dialog-description` | (wired to `aria-describedby`) |
| `AlertDialogAction` | `alert_dialog::Action` | a `Button` (`<button>`, or `<a>` with `.href`) | `alert-dialog-action` | `.variant(button::Variant)` (default `Default`), `.size(button::Size)`, `.submit()`, `.href(url)`, `.disabled(bool)` |
| `AlertDialogCancel` | `alert_dialog::Cancel` | a `Button` | `alert-dialog-cancel` | `.variant(button::Variant)` (default `Outline`), `.size(button::Size)` |
| `AlertDialogPortal`, `AlertDialogOverlay` | none | | | the top layer is the portal; `::backdrop` is the overlay (`bg-black/50`, fades) |

## Sizes

`Size::Default` (`sm:max-w-lg`, header left-aligned from `sm` up, buttons right-aligned in a row,
media beside the title) and `Size::Sm` (`max-w-xs`, everything centred, Cancel and Action in two
equal columns, media above the title). `Size::ALL` lists both.

## Behaviour

| Action | Result |
|---|---|
| click on the trigger | `showModal()`, `data-state="open"` (zoom/fade in), **focus on Cancel** (or an `[autofocus]` element), Tab trapped |
| Esc, Cancel, a plain Action | `data-state="closed"`, exit animation, `close()`, focus returns to the trigger |
| click on the backdrop | nothing (`data-castanet-outside-close="false"`), as Radix AlertDialog |
| `Action::submit()` | submits its form (a `<form method="dialog">` closes the dialog with the animation) |
| `Action::href(url)` | follows the link |

Events on the `<dialog>`: `castanet:open` (`detail.opener`) and `castanet:close`
(`detail.returnValue`). For a one-off confirmation without markup, `data-confirm` /
`Castanet.confirm()` (see [Dialog](dialog.md)) build the same alert dialog in JS.

## Accessibility

`role="alertdialog"`, modal through `showModal()`; labelled by the Title and described by the
Description (ids are set by the JS). The trigger has `aria-haspopup="dialog"` and
`aria-expanded`. Initial focus goes to the least destructive choice (Cancel), per the WAI-ARIA APG
alert dialog pattern.

## Differences from shadcn

- Native `<dialog>` instead of Radix's portal + focus scope; Portal and Overlay have no part.
- `Action` closes the dialog through `data-castanet-close` only when it is a plain button: a
  submit button or link keeps its native behaviour (Radix would close first, then the app
  navigates).
- No `open` / `onOpenChange`: the state is in the DOM; listen for `castanet:open` / `castanet:close`.
- Several triggers may open one dialog by id; only the one that opened it gets
  `aria-expanded="true"` (all are reset on close).

## Shared helpers

`Trigger` comes from `crate::modal_trigger!` in `core.rt`, shared with `dialog`, `sheet` and
`drawer` (they differ only in `data-slot`).

