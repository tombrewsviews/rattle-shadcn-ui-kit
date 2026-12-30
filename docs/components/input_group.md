# Input Group

Display additional information or actions to an input or textarea. Port of shadcn/ui
`input-group` (new-york-v4). **Port path A** (HTML + CSS; `js/input_group.js` adds upstream's
addon click-to-focus).

```rust
use castanet::input_group::{Addon, Align, Button, Input, InputGroup, Size, Text, Textarea};
use castanet::{icon, text};

InputGroup::new().render(&[
    Input::new().placeholder("Search...").aria("label", "Search").render(),
    Addon::new().render(&icon::search().render()),
    Addon::new().align(Align::InlineEnd).render(&text("12 results")),
].concat());

InputGroup::new().render(&[
    Textarea::new().placeholder("Ask, Search or Chat...").aria("label", "Message").render(),
    Addon::new().align(Align::BlockEnd).render(&[
        Text::new().render(&text("52% used")),
        Button::new().size(Size::IconXs).aria("label", "Send").render(&icon::arrow_right().render()),
    ].concat()),
].concat());
```

## Parts

| shadcn | Castanet | Element | `data-slot` |
|---|---|---|---|
| `InputGroup` | `input_group::InputGroup` | `<div role="group">` | `input-group` |
| `InputGroupAddon` | `input_group::Addon` | `<div role="group" data-align>` | `input-group-addon` |
| `InputGroupButton` | `input_group::Button` | a `button::Button` (`<button type="button">`) | `button` (`data-size` = the group size) |
| `InputGroupText` | `input_group::Text` | `<span>` | (none, as upstream) |
| `InputGroupInput` | `input_group::Input::new()` → `input::Input` | `<input>` | `input-group-control` |
| `InputGroupTextarea` | `input_group::Textarea::new()` → `textarea::Textarea` | `<textarea>` | `input-group-control` |

- `InputGroup`: `.disabled(bool)` (`data-disabled="true"`: dims the addons; disable the control
  too), common builders, `render(children)`.
- `Addon`: `.align(Align)`: `InlineStart` (default), `InlineEnd`, `BlockStart`, `BlockEnd`.
  Add `.class("border-b")` / `.class("border-t")` for upstream's separated block addons.
- `Button`: `.variant(button::Variant)` (default `Ghost`), `.size(Size)`: `Xs` (default, h-6),
  `Sm` (h-8), `IconXs` (24²), `IconSm` (32²); `.kind(button::Type)`, `.disabled(bool)`.
  `.button()` returns the configured `button::Button` for parts that wrap a Button (shadcn's
  `asChild`): `popover::Trigger::new().apply(Button::new().size(Size::IconXs).button())`. A
  popover / dropdown-menu / tooltip root (`display: contents`) between an inline addon and its
  button keeps upstream's `has-[>button]` margin.
- `Input::new()` / `Textarea::new()` return the regular builders with the control slot and the
  override class set, so every `Input`/`Textarea` builder works.

Put the control first, then the addons (upstream's selectors look for `>input`/`>textarea`
children; `order-first`/`order-last` place the addons visually).

## Behaviour

Focus or an invalid control (`aria-invalid="true"`) styles the whole group (ring / destructive
border); the control itself has no border or ring. A click on an addon outside its buttons
focuses the group's `<input>` (upstream's `onClick`).

## Differences from shadcn

- Upstream merges `inputGroupButtonVariants` over Button's *default* size with tailwind-merge.
  The Castanet Button styles by `data-size`, so `.cn-button.cn-input-group-button[data-size=…]`
  rules (doubled class for specificity) override button.css; the leftover `py-2` from Button's
  default size is not reproduced (it has no visible effect at h-6/h-8).
- `Input`/`Textarea` are constructor shims returning `input::Input` / `textarea::Textarea`
  rather than separate structs.
