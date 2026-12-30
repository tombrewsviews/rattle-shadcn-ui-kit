# Separator

Visually or semantically separates content. Port of shadcn/ui `separator` (new-york-v4), with the
behaviour of Radix Separator. **Port path A** (HTML + CSS).

```rust
use castanet::separator::Separator;
use castanet::Orientation;

Separator::new().render();
Separator::new().orientation(Orientation::Vertical).render();   // or .vertical()
Separator::new().decorative(false).render();                    // role="separator"
```

## Parts

| shadcn | Castanet | Element | `data-slot` |
|---|---|---|---|
| `Separator` | `separator::Separator` | `<div>` (no children) | `separator` |

Builders: `.orientation(Orientation)` / `.vertical()`, `.decorative(bool)` (default `true`), plus the
common `.id .class .attr .data .aria`. `render()` takes no children.

Horizontal: 1px high, full width. Vertical: 1px wide, full height of its (sized) parent.

## Accessibility

As Radix: always `data-orientation`; decorative (default) → `role="none"`; `.decorative(false)` →
`role="separator"`, plus `aria-orientation="vertical"` when vertical (horizontal is the implicit value).

## Shared helpers

`separator::render_separator(base_class, slot, orientation, decorative, attrs)` renders Radix's
separator markup under another `data-slot`; `item::Separator`, `button_group::Separator` and
`field::Separator`'s line use it. (`sidebar::Separator` keeps its own markup for its extra
`data-sidebar` attribute.)

## Differences from shadcn

None in markup or style.
