# Alert

Displays a callout for user attention. Port of shadcn/ui `alert` (new-york-v4). **Port path A** (HTML + CSS).

```rust
use castanet::alert::{Alert, Description, Title, Variant};
use castanet::{icon, text};

Alert::new().render(&format!("{}{}{}",
    icon::circle_check().render(),
    Title::new().render(&text("Success! Your changes have been saved")),
    Description::new().render(&text("This is an alert with icon, title and description."))));
Alert::new().variant(Variant::Destructive).render(&format!("{}{}",
    icon::circle_alert().render(),
    Title::new().render(&text("Unable to process your payment."))));
```

## Parts

| shadcn | Castanet | Element | `data-slot` |
|---|---|---|---|
| `Alert` | `alert::Alert` | `<div role="alert">` | `alert` |
| `AlertTitle` | `alert::Title` | `<div>` | `alert-title` |
| `AlertDescription` | `alert::Description` | `<div>` | `alert-description` |

Builders: `Alert::variant(Variant)`, plus the common `.id .class .attr .data .aria` on every part.
`render(children)`: children are trusted HTML. An `<svg>` placed as the **first direct child** of
`Alert` gets the 16px icon column (`has-[>svg]:grid-cols-…`); without one the text starts at the padding.

| `Variant` | `data-variant` |
|---|---|
| `Default` | `default` |
| `Destructive` | `destructive` |

## Accessibility

`role="alert"` is a live region: screen readers announce it when it is inserted. For a static
callout that is already on the page at load, `.attr("role", "status")` or `.attr("role", "note")` is
quieter (the caller's `role` replaces the default). Icons are `aria-hidden`.

## Differences from shadcn

- The root emits `data-variant` (shadcn doesn't): Castanet's CSS selects variants on it.
- Variant rules use `:where([data-variant])`, so they weigh one utility, as in shadcn.
- `Title` uses `line-clamp-1` as upstream: long titles are cut to one line.
