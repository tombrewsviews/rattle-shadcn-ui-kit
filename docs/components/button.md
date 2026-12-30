# Button

Displays a button or a component that looks like a button. Port of shadcn/ui `button`
(new-york-v4). **Port path A** (HTML + CSS).

```rust
use castanet::button::{Button, Size, Variant};
use castanet::{icon, text};

Button::new().render(&text("Save"));
Button::new().variant(Variant::Outline).size(Size::Sm).render(&text("Cancel"));
Button::new().variant(Variant::Ghost).size(Size::Icon).aria("label", "More")
    .render(&icon::more_horizontal().render());
Button::new().variant(Variant::Link).href("/docs").render(&text("Docs"));   // renders <a>
Button::new().submit().name("intent").value("save").render(&text("Save"));
```

## Parts

| shadcn | Castanet | Element | `data-slot` |
|---|---|---|---|
| `Button` | `button::Button` | `<button type="button">`, or `<a>` with `.href()` | `button` |

Builders: `.variant(Variant)`, `.size(Size)`, `.kind(Type)` / `.submit()`, `.href(url)` (`asChild`
with a link; the URL goes through `safe_url`), `.disabled(bool)`, `.name()`, `.value()`, plus the
common `.id .class .attr .data .aria`. `render(children)`: children are trusted HTML.

| `Variant` | `data-variant` | | `Size` | `data-size` | Box |
|---|---|---|---|---|---|
| `Default` | `default` | | `Xs` | `xs` | h-6 |
| `Destructive` | `destructive` | | `Sm` | `sm` | h-8 |
| `Outline` | `outline` | | `Default` | `default` | h-9 |
| `Secondary` | `secondary` | | `Lg` | `lg` | h-10 |
| `Ghost` | `ghost` | | `IconXs` / `IconSm` / `Icon` / `IconLg` | `icon-xs` … | 24 / 32 / 36 / 40 square |
| `Link` | `link` | | | | |

`Variant::ALL` and `Size::ALL` list them all.

## Accessibility

- A `<button>` always gets an explicit `type` (`button` by default, so it never submits by accident).
- Icon-only buttons need a name: `.aria("label", "…")`, or a `<span class="sr-only">` child.
- `.disabled(true)` on a link renders `aria-disabled="true"` and `tabindex="-1"`, and drops `href`.
- Icons inside are `aria-hidden` (the `icon` default).

## Differences from shadcn

- `asChild` is `.href(url)` for links. Other components that wrap a button expose `.apply(Button)`
  (e.g. `dialog::Trigger::apply`).
