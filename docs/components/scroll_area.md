# Scroll Area

Augments native scroll functionality for custom, cross-browser styling. Port of shadcn/ui
`scroll-area` (new-york-v4), behaviour of Radix ScrollArea. **Port path A** (native overflow),
enhanced by `js/scroll_area.js` (custom scrollbars).

```rust
use castanet::scroll_area::{ScrollArea, ScrollBar, Type};
use castanet::Orientation;

ScrollArea::new()
    .attr("style", "height:18rem;width:12rem")
    .viewport_attr("tabindex", "0").viewport_attr("aria-label", "Tags")
    .render(&tags_html);

ScrollArea::new()
    .scrollbar(ScrollBar::new().orientation(Orientation::Horizontal))
    .render(&wide_row_html);
```

## Parts

| shadcn | Castanet | Element | `data-slot` |
|---|---|---|---|
| `ScrollArea` | `scroll_area::ScrollArea` | `<div>` | `scroll-area` |
| (Radix `Viewport`) | rendered by `ScrollArea` | `<div>` | `scroll-area-viewport` |
| `ScrollBar` | `scroll_area::ScrollBar` | `<div data-orientation data-state aria-hidden>` | `scroll-area-scrollbar` |
| (Radix `Thumb`) | rendered by `ScrollBar` | `<div>` | `scroll-area-thumb` |
| (Radix `Corner`) | — | — | — |

Builders: `ScrollArea::kind(Type)` (Radix `type`, default `Hover`), `scroll_hide_delay(ms)` (default
600), `scrollbar(ScrollBar)`, `viewport_attr(k, v)`; `ScrollBar::orientation(Orientation)` (default
vertical); the common `.id .class .attr .data .aria` on both.

As in shadcn a vertical bar is always rendered; `.scrollbar(ScrollBar::new().orientation(Horizontal))`
adds the horizontal one (upstream: a `<ScrollBar orientation="horizontal" />` child). An axis without a
bar doesn't scroll (Radix sets `overflow: hidden` on it).

| `Type` | Bars show |
|---|---|
| `Hover` | while the pointer is over an overflowing area; hidden `scroll_hide_delay` ms after it leaves |
| `Scroll` | while scrolling; hidden after the delay |
| `Auto` | while the content overflows |
| `Always` | always (the thumb only while the content overflows, as Radix) |

## Behaviour and JS

- Without JS: the viewport scrolls natively with thin, `--border`-coloured scrollbars.
- With JS the root gets `data-castanet-scrollbars="custom"`: native bars are hidden, the shadcn bars
  (10px, 1px padding, rounded `bg-border` thumb) are sized from viewport/content (min 18px) and
  follow the scroll position (`--radix-scroll-area-thumb-width/height`, as Radix). Bars carry
  `data-state="visible|hidden"`.
- Pointer: dragging the thumb scrolls; pressing the track jumps the thumb's centre there and keeps
  dragging; the wheel over a bar scrolls the viewport.
- With both bars shown, each stops short of the other (`--radix-scroll-area-corner-width/height`).
- Re-init safe (`Castanet.init`); content changes and resizes are tracked (ResizeObserver,
  MutationObserver). RTL: the vertical bar moves to the left and the horizontal thumb mirrors.

## Accessibility

Keyboard scrolling is native. Make the viewport reachable with
`.viewport_attr("tabindex", "0")` and name it with `.viewport_attr("aria-label", …)`; it then shows
shadcn's focus ring. The custom bars are `aria-hidden` (pointer affordances only), as in Radix.

## Differences from shadcn

- Radix wraps children in an extra `display: table` div; Castanet doesn't. For horizontal content,
  give the row a width (`width: max-content`).
- `type`/`scrollHideDelay` are emitted as `data-type` / `data-scroll-hide-delay`; no `Corner` element.
- `viewport_attr` is an addition (Radix's viewport takes no props from shadcn).
