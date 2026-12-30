# Native Select

A styled native HTML select element with consistent design system integration. Port of shadcn/ui
`native-select` (new-york-v4). **Port path A** (HTML + CSS).

```rust
use castanet::native_select::{NativeSelect, OptGroup, OptionItem, Size};
use castanet::text;

NativeSelect::new().id("status").name("status").render(&[
    OptionItem::new().value("").render(&text("Select status")),
    OptionItem::new().value("todo").selected(true).render(&text("Todo")),
    OptGroup::new().label("Closed").render(&OptionItem::new().value("done").render(&text("Done"))),
].concat());
NativeSelect::new().size(Size::Sm).aria("label", "Rows per page").render(&options);
```

## Parts

| shadcn | Castanet | Element | `data-slot` |
|---|---|---|---|
| `NativeSelect` | `native_select::NativeSelect` | `<div>` wrapper + `<select>` + chevron `<svg>` | `native-select-wrapper`, `native-select`, `native-select-icon` |
| `NativeSelectOption` | `native_select::OptionItem` | `<option>` | `native-select-option` |
| `NativeSelectOptGroup` | `native_select::OptGroup` | `<optgroup label>` | `native-select-optgroup` |

`NativeSelect`: `.size(Size)` (`Sm` h-8, `Default` h-9; `data-size`), `.name()`, `.disabled(bool)`
(dims the wrapper), `.required(bool)`, `.invalid(bool)`, `.multiple(bool)`, common builders —
which, as upstream, go to the `<select>`. `render(children)`: options and groups.
`OptionItem`: `.value()`, `.selected(bool)`, `.disabled(bool)`, `render(text_html)`.
`OptGroup`: `.label(text)`, `.disabled(bool)`, `render(options)`.

## Accessibility

A native select: label it with `<label for>` or `.aria("label", ..)`. The chevron is
`aria-hidden`.

## Differences from shadcn

- `NativeSelectOption` is `OptionItem` (`Option` is a Rust prelude name).
- The wrapper is `w-fit`, as upstream; inside a `Field` it becomes full width. `layout`'s
  "text controls grow in an Inline/Toolbar" rule targets `[data-slot=native-select]`, which here is
  inside the wrapper, so in a toolbar the select keeps its content width (see the report).
