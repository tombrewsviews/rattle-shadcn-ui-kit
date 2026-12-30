# Empty

Use the Empty component to display an empty state. Port of shadcn/ui `empty` (new-york-v4).
**Port path A** (HTML + CSS).

```rust
use castanet::empty::{Content, Description, Empty, Header, Media, MediaVariant, Title};
use castanet::button::Button;
use castanet::{icon, text};

Empty::new().render(&format!("{}{}",
    Header::new().render(&format!("{}{}{}",
        Media::new().variant(MediaVariant::Icon).render(&icon::search().render()),
        Title::new().render(&text("No results")),
        Description::new().render(&text("Try another search.")))),
    Content::new().render(&Button::new().render(&text("Clear filters")))));
```

## Parts

| shadcn | Castanet | Element | `data-slot` |
|---|---|---|---|
| `Empty` | `empty::Empty` | `<div>` | `empty` |
| `EmptyHeader` | `empty::Header` | `<div>` | `empty-header` |
| `EmptyMedia` | `empty::Media` | `<div>` | `empty-icon` (sic, as upstream) |
| `EmptyTitle` | `empty::Title` | `<div>` | `empty-title` |
| `EmptyDescription` | `empty::Description` | `<div>` | `empty-description` |
| `EmptyContent` | `empty::Content` | `<div>` | `empty-content` |

Builders: `Media::variant(MediaVariant)`, plus the common `.id .class .attr .data .aria` on all.

| `MediaVariant` | `data-variant` | |
|---|---|---|
| `Default` | `default` | transparent, for an avatar or image |
| `Icon` | `icon` | 40px muted tile, icons 24px unless sized |

Links in a `Description` are underlined.

## Differences from shadcn

- `Empty` has `border-dashed` but no border width, as upstream; shadcn's examples add `border`.
  Castanet has no utilities: add the width with app CSS or `.attr("style", "border-width:1px")`.
- Media variant rules use `:where([data-variant])` (one utility's weight, as in shadcn).
