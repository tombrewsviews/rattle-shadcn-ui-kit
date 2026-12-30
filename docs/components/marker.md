# Marker

A small inline note in a conversation or a feed: a date, an event, a status. Port of shadcn/ui
`marker` (new-york-v4). **Port path A** (HTML + CSS).

```rust
use castanet::marker::{Content, Icon, Marker, Variant};
use castanet::{icon, text};

Marker::new().variant(Variant::Separator).render(&Content::new().render(&text("Today")));
Marker::new().render(&format!("{}{}",
    Icon::new().render(&icon::info().render()),
    Content::new().render(&text("Messages are end-to-end encrypted"))));
Marker::new().href("/history").render(&Content::new().render(&text("Load earlier messages")));
```

## Parts

| shadcn | Castanet | Element | `data-slot` |
|---|---|---|---|
| `Marker` | `marker::Marker` | `<div>`, or `<a>` with `.href()` | `marker` (+ `data-variant`) |
| `MarkerIcon` | `marker::Icon` | `<span aria-hidden="true">` | `marker-icon` |
| `MarkerContent` | `marker::Content` | `<span>` | `marker-content` |
| `markerVariants` | `css/components/marker.css` | | |

Builders: `Marker` has `.variant(Variant)` and `.href(url)` (through `safe_url`); every part has the
common `.id .class .attr .data .aria`. `render(children)` takes trusted HTML.

| `Variant` | `data-variant` | Look |
|---|---|---|
| `Default` | `default` | muted `text-sm` row, `gap-2` |
| `Separator` | `separator` | a hairline on each side, content centred |
| `Border` | `border` | a bottom border, `pb-2` |

`Variant::ALL` lists them. Links (the marker itself or `<a>` inside `Content`) are underlined and
turn `foreground` on hover, as upstream.

## Accessibility

- The icon wrapper is `aria-hidden`; the text in `Content` carries the meaning.
- A separator marker is only visual. For a date heading that structures a long transcript you can
  add `.attr("role", "separator")` and an `.aria("label", …)`, or use a real heading inside.

## Differences from shadcn

- `asChild` becomes `.href(url)`, which renders the marker as an `<a>`. Other `asChild` targets
  are not offered.
- `markerVariants` has no cva default upstream; the Rust default is `Variant::Default`, which is
  what upstream's prop default renders.
