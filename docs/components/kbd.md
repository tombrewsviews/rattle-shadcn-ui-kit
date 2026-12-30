# Kbd

Used to display textual user input from keyboard. Port of shadcn/ui `kbd` (new-york-v4).
**Port path A** (HTML + CSS).

```rust
use castanet::kbd::{Group, Kbd};
use castanet::text;

Kbd::new().render(&text("Esc"));
Group::new().render(&[Kbd::new().render("⌘"), Kbd::new().render(&text("K"))].concat());
```

## Parts

| shadcn | Castanet | Element | `data-slot` |
|---|---|---|---|
| `Kbd` | `kbd::Kbd` | `<kbd>` | `kbd` |
| `KbdGroup` | `kbd::Group` | `<kbd>` | `kbd-group` |

Common builders `.id .class .attr .data .aria`. A key is 20px high, at least 20px wide; icons inside
are 12px unless sized. Inside an element with `data-slot="tooltip-content"` keys turn translucent on
the tooltip colour, as upstream.

## Accessibility

Nested `<kbd>` is the HTML way to write a key combination. Keys have `pointer-events: none` and
`user-select: none`, as upstream; don't put interactive content inside.

## Differences from shadcn

None.
