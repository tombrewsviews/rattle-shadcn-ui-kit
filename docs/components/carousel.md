# Carousel

A carousel with motion and swipe. Port of shadcn/ui `carousel` (new-york-v4), which is built on
Embla. **Port path B/C**: the viewport is a native CSS scroll-snap scroller (touch, trackpad and
wheel come from the browser); `js/carousel.js` adds the buttons, ← → keys, mouse drag and an API.

```rust
use castanet::carousel::Carousel;

let c = Carousel::new();   // .orientation(Orientation::Vertical), .align(Align::Center), .looping(true)
c.render(&[
    c.content().render(&(1..=5).map(|n| c.item().basis(1, 3).render(&slide(n))).collect::<String>()),
    c.previous().render(),
    c.next().render(),
].concat());
```

## Parts

| shadcn | Castanet | Element | `data-slot` |
|---|---|---|---|
| `Carousel` | `carousel::Carousel` | `<div role="region" aria-roledescription="carousel">` | `carousel` |
| `CarouselContent` | `carousel::Content` | viewport `<div>` > track `<div>` | `carousel-content` |
| `CarouselItem` | `carousel::Item` | `<div role="group" aria-roledescription="slide">` | `carousel-item` |
| `CarouselPrevious` | `carousel::Previous` | outline icon `Button` | `carousel-previous` |
| `CarouselNext` | `carousel::Next` | outline icon `Button` | `carousel-next` |
| `CarouselApi` | `Castanet.carousel(el)` (JS) | | |

`Carousel`: `.orientation()`, `.align(Align)` (Embla `align`, default start), `.looping(bool)`
(Embla `loop`), and `.content()` / `.item()` / `.previous()` / `.next()` (parts preset with the
orientation, shadcn's context). `Content`: builders go on the track (shadcn's `className`
target, e.g. `.attr("style", "height: 200px")` for vertical). `Item`: `.basis(n, d)` (shadcn's
`basis-1/3` → `.basis(1, 3)`). `Previous` / `Next`: `.variant()`, `.size()`, `.label()`.

## Behaviour and keyboard

- One snap per slide, merged at the end where slides share a position (Embla `trimSnaps`).
- Previous / next go to the neighbouring snap and are disabled at the ends unless looping. ← / →
  on the region (capture phase, as shadcn, also when vertical).
- Mouse drag scrolls and snaps on release (one slide further when dragged past 10%); the click
  ending a drag is swallowed.
- Event on the root: `castanet:value-change` (`detail.index`, `detail.count`). API:
  `scrollPrev() scrollNext() scrollTo(i) selectedScrollSnap() scrollSnapList() canScrollPrev()
  canScrollNext()`.

## Differences from shadcn / Embla

- Native scrolling instead of transforms: no Embla plugins (autoplay, wheel gestures…), no
  `slidesToScroll`/`dragFree`/`containScroll` options; `loop` scrolls back to the first slide
  rather than an endless strip. Item spacing is shadcn's fixed `-ml-4`/`pl-4` (a negative
  `scroll-margin` aligns the slide content with the viewport as Embla does); responsive
  `md:basis-*` is not available (`.basis()` is one value).
- The root carries `data-orientation`/`data-align` (shadcn decides classes in JS); the buttons are
  rendered disabled until the script runs.
