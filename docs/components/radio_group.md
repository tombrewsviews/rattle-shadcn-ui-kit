# Radio Group

A set of checkable buttons, known as radio buttons, where no more than one of the buttons can be
checked at a time. Port of shadcn/ui `radio-group` (new-york-v4). **Port path A**: native radios,
plus a state-mirroring script (`js/radio_group.js`).

```rust
use castanet::radio_group::{Item, RadioGroup};
use castanet::label::Label;
use castanet::layout::{Gap, Inline};
use castanet::text;

RadioGroup::new().aria("label", "Density").render(&[
    Inline::new().gap(Gap::Md).render(&[
        Item::new().id("r1").name("density").value("default").checked(true).render(),
        Label::new().for_id("r1").render(&text("Default")),
    ].concat()),
    Inline::new().gap(Gap::Md).render(&[
        Item::new().id("r2").name("density").value("compact").render(),
        Label::new().for_id("r2").render(&text("Compact")),
    ].concat()),
].concat());
```

## Parts

| shadcn | Castanet | Element | `data-slot` |
|---|---|---|---|
| `RadioGroup` | `radio_group::RadioGroup` | `<div role="radiogroup">` | `radio-group` |
| `RadioGroupItem` | `radio_group::Item` | `<input type="radio" role="radio">` (void) | `radio-group-item` |
| `RadioGroupIndicator` + `CircleIcon` | none: the item's `::after` | | (`radio-group-indicator`) |

`RadioGroup`: `.orientation(Orientation)` (`aria-orientation`), `.disabled(bool)`
(`data-disabled`, `aria-disabled`), `.required(bool)` (`aria-required`), common builders,
`render(children)`. Name the group with `.aria("label", ..)` or `aria-labelledby`.

`Item`: `.name()` (**the same for every item of a group**), `.value()`, `.checked(bool)`,
`.disabled(bool)`, `.required(bool)`, `.invalid(bool)`, common builders, `render()`.
Items carry `data-state="checked|unchecked"`.

## Behaviour and keyboard

The browser supplies Radix's model: Tab enters on the checked item (or the first), arrow keys
move and check (wrapping, skipping disabled items), Space checks; it submits the checked value.
The script mirrors `data-state` on every item after a change, form reset and init (checking one
radio unchecks its siblings without a `change` on them), and emits `castanet:value-change`
(`detail.value`, `detail.name`) on the `RadioGroup`.

## Differences from shadcn

- Native radios instead of Radix's buttons: no script for keyboard or forms. Radix's
  `defaultValue`/`value` on the root becomes `.checked(true)` on an item, and `name` is set per
  item.
- `RadioGroup::disabled` marks the group only; disable the items too (Radix cascades it).
- The dot is the input's `::after` (8px × 22/24, i.e. Lucide's filled circle), only when checked.
