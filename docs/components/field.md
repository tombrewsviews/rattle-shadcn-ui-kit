# Field

Combine labels, controls, and help text to compose accessible form fields. Port of shadcn/ui
`field` (new-york-v4). **Port path A.** Castanet uses `field` in place of shadcn's `form`: validate
on the server and render the errors with `field::Error`.

```rust
use castanet::field::{Description, Error, Field, Label};
use castanet::{input::Input, text};

Field::new().invalid(!errors.is_empty()).render(&[
    Label::new().for_id("email").render(&text("Email")),
    Input::new().kind("email").id("email").invalid(!errors.is_empty())
        .aria("describedby", "email-help").render(),
    Description::new().id("email-help").render(&text("We'll never share your email.")),
    Error::new().errors(&errors).render(""),          // renders nothing when there are none
].concat());
```

## Parts

| shadcn | Castanet | Element | `data-slot` | Builders |
|---|---|---|---|---|
| `Field` | `field::Field` | `<div role="group">` | `field` | `.orientation(Orientation)`, `.invalid(bool)` (`data-invalid`), `.disabled(bool)` (`data-disabled`), `.in_label(bool)` (no `role="group"`; see below) |
| `FieldLabel` | `field::Label` | `<label>` | `field-label` | `.for_id(id)` |
| `FieldTitle` | `field::Title` | `<div>` | `field-label` | (a label-styled title, e.g. for a group of checkboxes) |
| `FieldDescription` | `field::Description` | `<p>` | `field-description` | |
| `FieldError` | `field::Error` | `<div role="alert">` | `field-error` | `.errors(&[&str])`: none → nothing rendered; one → its text; several (de-duplicated) → a `<ul>` |
| `FieldGroup` | `field::Group` | `<div>` | `field-group` | |
| `FieldSet` | `field::Set` | `<fieldset>` | `field-set` | `.disabled(bool)` |
| `FieldLegend` | `field::Legend` | `<legend>` | `field-legend` | `.variant(LegendVariant::Legend \| Label)` |
| `FieldSeparator` | `field::Separator` | `<div>` + line | `field-separator` | `render(content)`: optional text in the middle (`data-content`) |
| `FieldContent` | `field::Content` | `<div>` | `field-content` | (groups label + description next to a checkbox/switch) |

`Orientation`: `Vertical` (default: label above), `Horizontal` (label beside, for checkboxes and
switches), `Responsive` (vertical, horizontal from the `@md/field-group` container width up).

## Error text

`Error::errors` escapes each message. To render custom HTML instead, pass it as children:
`Error::new().render(&html)`. Children win over `.errors()`.

## In a toolbar

In a `layout::Toolbar`, a field's description and error are placed under its control without
moving it (see [layout.md](layout.md)).

## Accessibility

- `Field` is `role="group"`. Use `Set` + `Legend` for a real group of related controls.
- Set `.invalid(true)` on the control too (`aria-invalid`), and point `aria-describedby` at the
  description/error ids. `Error` is `role="alert"`, so new errors are announced.

## Differences from shadcn

`form` (react-hook-form) is not ported. `Error`'s list rendering follows shadcn's `errors` prop.

## Choice cards (`FieldLabel` wrapping a `Field`)

shadcn's choice card puts a whole `Field` inside a `FieldLabel`. Mark that inner field with
`.in_label(true)` (a Castanet extension): it then renders without `role="group"`. A group inside
a `<label>` leaves the checkbox, switch or radio it labels with an empty accessible name in
Chromium, so its title and description would not be announced.

```rust
field::Label::new().for_id("plan-pro").render(
    &field::Field::new().in_label(true).orientation(field::Orientation::Horizontal).render(&[
        field::Content::new().render(&[
            field::Title::new().render(&text("Pro")),
            field::Description::new().render(&text("For growing teams.")),
        ].concat()),
        radio_group::Item::new().id("plan-pro").value("pro").render(),
    ].concat()),
)
```

