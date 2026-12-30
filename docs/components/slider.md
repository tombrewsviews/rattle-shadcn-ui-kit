# Slider

An input where the user selects a value from within a given range. Port of shadcn/ui `slider`
(new-york-v4). **Port path C**: Radix's markup driven by `js/slider.js`.

```rust
use castanet::slider::Slider;
use castanet::Orientation;

Slider::new().value(50.0).max(100.0).step(1.0).thumb_labels(&["Volume"]).render();
Slider::new().values(&[25.0, 75.0]).name("price").render();          // a range
Slider::new().orientation(Orientation::Vertical).value(40.0).render();
```

## Parts

| shadcn / Radix | Castanet | Element | `data-slot` |
|---|---|---|---|
| `Slider` (Root) | `slider::Slider` | `<span>` | `slider` |
| Track | rendered by `Slider` | `<span>` | `slider-track` |
| Range | rendered by `Slider` | `<span>` | `slider-range` |
| Thumb (one per value) | rendered by `Slider` | `<span role="slider" tabindex="0">` in a positioned wrapper | `slider-thumb` |

Builders: `.value(f64)` / `.values(&[f64])` (one thumb per value; default `[min]`), `.min()` (0),
`.max()` (100), `.step()` (1), `.orientation(Orientation)`, `.inverted(bool)`, `.disabled(bool)`,
`.name()` (one hidden input per thumb; `name[]` when there are several, as Radix),
`.thumb_labels(&[..])` (`aria-label` per thumb; default: none for one thumb,
"Minimum"/"Maximum" for two, "Value N of M" beyond), `.thumb_labelledby(id)`
(`aria-labelledby` on every thumb, e.g. a Field label's id; an `aria-labelledby` set with
`.aria()` lands on the root, which has no role and so names nothing), plus common builders (on the root).
`render()`.

The server renders the positions (inline `left/right/bottom/top` + transform, as Radix's inline
styles), including Radix's in-bounds thumb offset, so it looks right before the script runs.

## Keyboard and pointer

- ←/↓ decrease, →/↑ increase (mirrored for `dir="rtl"` and `inverted`, per Radix's slide
  direction), Shift+arrow and PageUp/PageDown step ×10, Home/End go to min/max.
- Pressing the track moves the closest thumb there, focuses it and drags until release.
- Several thumbs may cross; values stay sorted and focus follows the moved value (Radix). Hidden inputs dispatch a bubbling `input` event when their value changes (Radix's BubbleInput).
- Values snap to `min + k·step`, rounded to the step's decimals.

## Events

On the root: `castanet:value-change` (`detail.value`: array) on every change;
`castanet:value-commit` after a key press or a drag that changed the value.

## Differences from shadcn

- Radix's `minStepsBetweenThumbs`, `onValueChange` props and controlled `value` have no
  equivalent; listen to the events and re-render instead.
- Uses inline `style` attributes for positions (as Radix does): a CSP with a strict `style-src`
  needs `'unsafe-inline'` for the server-rendered positions; the script's own updates use the
  CSSOM and are not affected.
- The server assumes LTR; the script re-lays out `dir="rtl"` sliders on init.
- Upstream's `disabled:` classes on the thumb never match a `<span>` (also true upstream);
  the disabled look comes from the root's `data-[disabled]:opacity-50`.
