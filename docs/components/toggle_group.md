# Toggle Group

A set of two-state buttons that can be toggled on or off. Port of shadcn/ui `toggle-group`
(new-york-v4). **Port path C** (`js/toggle_group.js`: selection + roving focus).

```rust
use castanet::toggle::Variant;
use castanet::toggle_group::{Kind, ToggleGroup};

let g = ToggleGroup::new().kind(Kind::Multiple).variant(Variant::Outline).name("format");
g.render(&[
    g.item().value("bold").aria("label", "Toggle bold").render(&bold_icon),
    g.item().value("italic").pressed(true).aria("label", "Toggle italic").render(&italic_icon),
].concat());
```

## Parts

| shadcn | Castanet | Element | `data-slot` |
|---|---|---|---|
| `ToggleGroup` | `toggle_group::ToggleGroup` | `<div role="group">` | `toggle-group` |
| `ToggleGroupItem` | `toggle_group::Item` | `<button>` | `toggle-group-item` |

`ToggleGroup`: `.kind(Kind::Single | Multiple)` (Radix `type`, default single), `.variant()`,
`.size()` (the `toggle` enums), `.spacing(u32)` (gap in 0.25rem steps, default 0 = joined),
`.orientation(Orientation)` (arrow keys only; default both axes), `.disabled(bool)`, `.name(n)`,
and **`.item()`**, which returns an `Item` preset with the group's type, variant, size, spacing,
disabled state and name (shadcn passes these through React context).
`Item`: `.value(v)` (→ `data-value`), `.pressed(bool)` (in the group's `defaultValue`),
`.disabled(bool)`, and the same setters for standalone use.

The root emits `data-type`, `data-variant`, `data-size`, `data-spacing` and `style="--gap: N"`
(as shadcn); items emit `data-variant`, `data-size`, `data-spacing`, `data-state="on|off"`.

## Behaviour and keyboard

- Single: click / Enter / Space turns the item on and the others off; on the "on" item turns it off.
- Multiple: each item flips.
- Roving focus (Radix RovingFocusGroup): one tab stop (the first pressed item, else the first);
  ← → ↑ ↓ move with wrapping (limited to one axis with `.orientation`), Home / End.
- Event on the root: `castanet:value-change`, `detail.value` (string for single, array for multiple).

## Accessibility

Radix markup: single items are `role="radio"` + `aria-checked`, multiple items use `aria-pressed`.
Give the group an `aria-label`, icon-only items `.aria("label", …)`.

## Differences from shadcn

- `.item()` replaces React context.
- `.name()` (Castanet extra): every item carries a hidden input enabled only while pressed, so the
  group posts its value(s) with a form.
- CSS: shadcn's `cn()` (tailwind-merge) drops the size's `min-w-*`/`px-*` for the item's
  `min-w-0 px-3`; that merge is done by hand (the size rules keep only the height). Variant/size
  rules use `:where()` as in `toggle`.
