# Item

A versatile component that you can use to display any content. Port of shadcn/ui `item`
(new-york-v4). **Port path A** (HTML + CSS).

```rust
use castanet::item::{Actions, Content, Description, Item, Media, MediaVariant, Size, Title, Variant};
use castanet::button::{self, Button};
use castanet::{icon, text};

Item::new().variant(Variant::Outline).render(&format!("{}{}",
    Content::new().render(&format!("{}{}",
        Title::new().render(&text("Basic Item")),
        Description::new().render(&text("A simple item with title and description.")))),
    Actions::new().render(&Button::new().variant(button::Variant::Outline).size(button::Size::Sm).render(&text("Action")))));

Item::new().size(Size::Sm).href("/profile").render(&format!("{}{}",       // renders <a>
    Content::new().render(&Title::new().render(&text("Your profile has been verified."))),
    Actions::new().render(&icon::chevron_right().size(16).render())));
```

## Parts

| shadcn | Castanet | Element | `data-slot` |
|---|---|---|---|
| `Item` | `item::Item` | `<div>`, or `<a>` with `.href()` | `item` |
| `ItemMedia` | `item::Media` | `<div>` | `item-media` |
| `ItemContent` | `item::Content` | `<div>` | `item-content` |
| `ItemTitle` | `item::Title` | `<div>` | `item-title` |
| `ItemDescription` | `item::Description` | `<p>` | `item-description` |
| `ItemActions` | `item::Actions` | `<div>` | `item-actions` |
| `ItemHeader` | `item::Header` | `<div>` | `item-header` |
| `ItemFooter` | `item::Footer` | `<div>` | `item-footer` |
| `ItemGroup` | `item::Group` | `<div role="list">` | `item-group` |
| `ItemSeparator` | `item::Separator` | `<div role="none" data-orientation="horizontal">` | `item-separator` |

Builders: `Item::variant(Variant)`, `Item::size(Size)`, `Item::href(url)` (asChild with a link, through
`safe_url`); `Media::variant(MediaVariant)`; the common `.id .class .attr .data .aria` on all.
`Separator::render()` takes no children.

| `Variant` | | `Size` | | `MediaVariant` | |
|---|---|---|---|---|---|
| `Default` | transparent | `Default` | `p-4 gap-4` | `Default` | transparent |
| `Outline` | border | `Sm` | `px-4 py-3 gap-2.5` | `Icon` | 32px tile, 16px icon |
| `Muted` | `bg-muted/50` | | | `Image` | 40px, image covers |

Media moves to the top when the item has a description; a second `Content` doesn't grow; `Header` and
`Footer` take a full row.

## Accessibility

A link item is one focusable `<a>` with the 3px focus ring; don't nest other links or buttons in it.
`Group` is `role="list"`; upstream doesn't give items `role="listitem"` — add
`.attr("role", "listitem")` if you need a strict list.

## Differences from shadcn

- `asChild` is `.href(url)`.
- Variant and size rules use `:where([data-variant])`, so `focus-visible:border-ring` still beats the
  outline border, as with Tailwind utilities.
