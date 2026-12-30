# Button Group

A container that groups related buttons together with consistent styling. Port of shadcn/ui
`button-group` (new-york-v4). **Port path A** (HTML + CSS).

```rust
use castanet::button::{Button, Variant};
use castanet::button_group::{ButtonGroup, Separator, Text};

ButtonGroup::new().aria("label", "Archive actions").render(&[
    Button::new().variant(Variant::Outline).render(&text("Archive")),
    Button::new().variant(Variant::Outline).render(&text("Report")),
].concat());
ButtonGroup::new().render(&[
    Text::new().html_for("url").render(&text("https://")),
    castanet::input::Input::new().id("url").render(),
].concat());
```

## Parts

| shadcn | Castanet | Element | `data-slot` |
|---|---|---|---|
| `ButtonGroup` (`buttonGroupVariants`) | `button_group::ButtonGroup` | `<div role="group" data-orientation>` | `button-group` |
| `ButtonGroupText` | `button_group::Text` | `<div>`, or `<label for>` with `.html_for(id)` | `button-group-text` |
| `ButtonGroupSeparator` | `button_group::Separator` | `<div role="none" data-orientation>` | `button-group-separator` |

`ButtonGroup`: `.orientation(Orientation::Horizontal | Vertical)` (default horizontal).
`Separator`: `.orientation()` (default vertical, as shadcn). `.render()` takes no children.

Children's inner corners and borders are removed (`[&>*:not(:first-child)]:rounded-l-none …`);
nest groups to space them (`has-[>[data-slot=button-group]]:gap-2`); an `<input>` child grows.

## Accessibility

`role="group"`; give it an `aria-label` describing the set. The separator is decorative.

## Differences from shadcn

- `ButtonGroupText` gets `data-slot="button-group-text"` (shadcn sets none) so it has a `cn-*` class.
  `asChild` + `<Label>` is `.html_for(id)`.
- `ButtonGroupSeparator` renders Radix's separator markup through `separator::render_separator`,
  with its own class (the separator classes merged with its own as tailwind-merge would:
  `bg-input`, `data-[orientation=vertical]:h-auto`).
- Radix roots that render no element in React (`DropdownMenu`, `Popover`, `Tooltip`, `Dialog` …)
  are `display: contents` wrappers here; an extra rule joins the trigger inside such a wrapper as
  if it were a direct child.
