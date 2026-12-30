# Aspect Ratio

Displays content within a desired ratio. Port of shadcn/ui `aspect-ratio` (new-york-v4), markup of
Radix AspectRatio. **Port path A** (CSS `aspect-ratio`), plus a CSP fallback in JS.

```rust
use castanet::aspect_ratio::AspectRatio;

AspectRatio::new()
    .ratio(16.0 / 9.0)
    .class("photo-frame")
    .render("<img src=\"/photo.jpg\" alt=\"Photo by Drew Beamer\">");
```

## Parts

| shadcn | Castanet | Element | `data-slot` |
|---|---|---|---|
| `AspectRatio` | `aspect_ratio::AspectRatio` | `<div data-radix-aspect-ratio-wrapper>` › `<div>` | `aspect-ratio` (inner) |

Builders: `.ratio(f64)` (width / height, default 1; invalid → 1), plus the common
`.id .class .attr .data .aria`, which go on the inner `data-slot` element, as in Radix.

## Behaviour

The wrapper is `position: relative; width: 100%` with `aspect-ratio` (inline `style`, and also set by
`js/aspect_ratio.js` from `data-ratio` where a CSP blocks inline styles). The inner element is
`position: absolute; inset: 0`.

## Differences from shadcn

- Radix sizes the wrapper with `padding-bottom`; Castanet uses CSS `aspect-ratio` (same box).
- A direct `<img>`/`<video>` child fills the box with `object-fit: cover` (shadcn's examples add
  `h-full w-full object-cover`; Castanet markup has no utilities).
