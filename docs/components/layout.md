# Layout: Stack, Inline, Toolbar (Castanet extra)

**Not part of shadcn/ui.** Small layout primitives so a Rattle app can arrange components without
utility CSS, and so rows of form controls line up correctly.

```rust
use castanet::button::{Button, Variant};
use castanet::field::{Error, Field, Label};
use castanet::layout::{Gap, Inline, Justify, Size, Stack, Toolbar};
use castanet::{input::Input, text};

// A filter bar: labelled input, unlabelled button, a count, all aligned on the control boxes.
Toolbar::new().render(&[
    Field::new().render(&[
        Label::new().for_id("q").render(&text("Search")),
        Input::new().id("q").name("q").render(),
    ].concat()),
    Button::new().submit().render(&text("Search")),
    format!("<span>{}</span>", text("42 results")),
].concat());

Inline::new().gap(Gap::Sm).render(&buttons);                          // a row of buttons
Inline::new().justify(Justify::Between).render(&[title, actions].concat());
Stack::new().gap(Gap::Xl).render(&sections);                           // vertical rhythm
```

## Parts

| Struct | Element | `data-slot` | Builders (defaults) |
|---|---|---|---|
| `Stack` | `<div>` flex column | `stack` | `.gap(Gap)` (`Lg` = 1rem), `.align(Align)` (`Stretch`) |
| `Inline` | `<div>` flex row | `inline` | `.gap(Gap)` (`Sm` = 0.5rem), `.align(Align)` (`Center`), `.justify(Justify)` (`Start`), `.wrap(bool)` (true) |
| `Toolbar` | `<div>` flex row, wraps | `toolbar` | `.gap(Gap)` (`Md` = 0.75rem), `.justify(Justify)` (`Start`), `.size(Size::Default \| Sm)` |

`Gap`: `None` 0, `Xs` 0.25rem, `Sm` 0.5rem, `Md` 0.75rem, `Lg` 1rem, `Xl` 1.5rem, `Xxl` 2rem
(Tailwind steps 0/1/2/3/4/6/8, emitted as `data-gap`). `Align`: `Start`, `Center`, `End`,
`Baseline`, `Stretch`. `Justify`: `Start`, `Center`, `End`, `Between`.

## The alignment rule

1. **One control height.** Every control box is 36px (shadcn `h-9`): inputs, selects, comboboxes,
   default buttons, toggles. In a `Toolbar` of `Size::Sm`, inputs, selects, input groups, toggles and
   default/icon buttons in the row become 32px (`h-8` / `size-8`).
2. **A Toolbar aligns on the control boxes, not on the labels.** The row is
   `align-items: flex-end`. A vertical `field::Field` (label above control) keeps its label above.
   Every other item (an unlabelled button, a horizontal checkbox field, plain text, a nested
   `Inline`) is made exactly one control tall with its content centred. So all control boxes share
   one top, bottom and centre line, text centres on that line, and every label sits the field gap
   (`gap-3`) above its control.
3. **Messages never move controls.** In a `Toolbar`, a field's `Description` and `Error` are taken
   out of the flow and drawn under its control. The toolbar reserves room for one line under the
   row (and between wrapped lines) when any field has one. An `Error` replaces the description while
   shown. Keep these messages short; a long explanation belongs in a vertical form.
4. **`Inline` centres**, and is for rows **without** labelled fields: buttons, an input with a
   button, a badge with text. A labelled field in a centred `Inline` is misaligned by design, and the
   checker flags it. Use a `Toolbar`. A text input (or native select, input group) placed directly
   in an `Inline` grows into the free space (`flex: 1 1 12rem`) instead of taking the full line.
5. **Vertical forms** use `Stack` or `field::Group`. Nothing special is needed there.

| Row | Use |
|---|---|
| labelled input + unlabelled button + count text | `Toolbar` |
| two date fields + "Include archived" checkbox | `Toolbar` (the checkbox is a horizontal `Field`) |
| fields where some show an error | `Toolbar` (errors hang below) |
| buttons only, input + button | `Inline` |
| title left, actions right | `Inline::new().justify(Justify::Between)` |

## Checked automatically

`tests/lib/alignment.mjs` runs on every demo page. For every `Toolbar`, every centred `Inline` and
every other flex row of form controls, it checks each visual line:

- control boxes (input, select, button, `[role=combobox]`, checkbox/radio labels, the control of a
  labelled field) share one height (±1px);
- every item shares one vertical centre (±1px), measured on the control box for labelled fields;
- labels sit a uniform distance above their controls and share one top (±1px).

A row that mixes sizes on purpose (a size showcase) opts out with
`.attr("data-castanet-align", "off")` on the row or an ancestor.

The demo page `layout` holds the tricky rows (labelled input + unlabelled button + count text; two
date fields + a checkbox with a label; a field with an error next to one without; a small toolbar;
a justified row), and they must pass.
