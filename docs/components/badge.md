# Badge

Displays a badge or a component that looks like a badge. Port of shadcn/ui `badge` (new-york-v4).
**Port path A** (HTML + CSS).

```rust
use castanet::badge::{Badge, Variant};
use castanet::{icon, text};

Badge::new().render(&text("New"));
Badge::new().variant(Variant::Secondary).render(&format!("{}{}", icon::check().render(), text("Verified")));
Badge::new().variant(Variant::Outline).href("/issues/42").render(&text("#42"));   // renders <a>
```

## Parts

| shadcn | Castanet | Element | `data-slot` |
|---|---|---|---|
| `Badge` (`badgeVariants`) | `badge::Badge` | `<span>`, or `<a>` with `.href()` | `badge` |

Builders: `.variant(Variant)`, `.href(url)` (shadcn's `asChild` with a link; the URL goes through
`safe_url`), plus the common `.id .class .attr .data .aria`.

| `Variant` | `data-variant` |
|---|---|
| `Default` | `default` |
| `Secondary` | `secondary` |
| `Destructive` | `destructive` |
| `Outline` | `outline` |
| `Ghost` | `ghost` |
| `Link` | `link` |

`Variant::ALL` lists them. Direct `<svg>` children are 12px. Link badges (`<a>`) get the hover
colours (`[a&]:hover:…`); span badges don't change on hover.

## Accessibility

- A link badge is focusable and shows the 3px focus ring.
- `.aria("invalid", "true")` gives the destructive border/ring.

## Differences from shadcn

- `asChild` is `.href(url)`.
- Variant rules use `:where([data-variant])`, so `aria-invalid:` and `focus-visible:` from the base
  string still win over a variant's border/ring, as with Tailwind utilities.
