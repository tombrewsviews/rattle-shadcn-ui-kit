# Spinner

An indicator that can be used to show a loading state. Port of shadcn/ui `spinner` (new-york-v4).
**Port path A** (HTML + CSS).

```rust
use castanet::spinner::Spinner;
use castanet::button::Button;
use castanet::text;

Spinner::new().render();
Spinner::new().size(32).label("Saving").render();
Button::new().disabled(true).render(&format!("{}{}", Spinner::new().render(), text("Loading...")));
```

## Parts

| shadcn | Castanet | Element | `data-slot` |
|---|---|---|---|
| `Spinner` | `spinner::Spinner` | `<svg>` (Lucide `loader-circle`, a.k.a. `Loader2Icon`) | none (as upstream) |

Builders: `.size(px)` (default 16px, shadcn's `size-4`), `.label(text)` (default `Loading`), plus the
common `.id .class .attr .data .aria`. `render()` takes no children. Colour follows `currentColor`.

## Accessibility

`role="status"` and `aria-label="Loading"`, as upstream; not `aria-hidden`. Inside a button that
already says "Loading…", consider `.attr("aria-hidden", "true")` to avoid a double announcement.

## Differences from shadcn

- `className="size-6"` becomes `.size(24)`.
- The default-size class is `cn-spinner-size-4`: like shadcn's `size-4` it contains `size-`, so the
  `[&_svg:not([class*='size-'])]` rules of buttons and empty media leave the spinner at 16px, as
  upstream. (Badge's `[&>svg]:size-3` still makes it 12px in a badge, as upstream.)
