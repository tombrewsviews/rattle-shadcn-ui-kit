# Breadcrumb

Displays the path to the current resource using a hierarchy of links. Port of shadcn/ui `breadcrumb`
(new-york-v4). **Port path A** (HTML + CSS, no script).

```rust
use castanet::breadcrumb as bc;
use castanet::text;

bc::Breadcrumb::new().render(&bc::List::new().render(&[
    bc::Item::new().render(&bc::Link::new().href("/").render(&text("Home"))),
    bc::Separator::new().render(""),
    bc::Item::new().render(&bc::Ellipsis::new().render()),
    bc::Separator::new().render(""),
    bc::Item::new().render(&bc::Link::new().href("/docs/components").render(&text("Components"))),
    bc::Separator::new().render(""),
    bc::Item::new().render(&bc::Page::new().render(&text("Breadcrumb"))),
].concat()));
```

## Parts

| shadcn | Castanet | Element | `data-slot` | Builders |
|---|---|---|---|---|
| `Breadcrumb` | `Breadcrumb` | `<nav aria-label="breadcrumb">` | `breadcrumb` | |
| `BreadcrumbList` | `List` | `<ol>` | `breadcrumb-list` | |
| `BreadcrumbItem` | `Item` | `<li>` | `breadcrumb-item` | |
| `BreadcrumbLink` | `Link` | `<a>` | `breadcrumb-link` | `.href(url)` (through `safe_url`); `.apply(Button) -> Button` for `asChild` |
| `BreadcrumbPage` | `Page` | `<span role="link" aria-disabled="true" aria-current="page">` | `breadcrumb-page` | |
| `BreadcrumbSeparator` | `Separator` | `<li role="presentation" aria-hidden="true">` | `breadcrumb-separator` | `render("")` gives the chevron; pass an icon to replace it |
| `BreadcrumbEllipsis` | `Ellipsis` | `<span role="presentation" aria-hidden="true">` (36px box, icon + sr-only text) | `breadcrumb-ellipsis` | `.label(text)` (default "More"); `render()` |

All parts have the common `.id .class .attr .data .aria`. No variants or sizes upstream.

## Compositions

- **Custom separator:** `Separator::new().render(&icon::slash().render())`.
- **Dropdown:** put a `dropdown_menu::DropdownMenu` inside an `Item`; its trigger can hold an
  `Ellipsis` (shadcn's collapsed breadcrumb) or text + a chevron. See the demo page.
- **`asChild`:** `Link::new().apply(Button::new().variant(Variant::Link).href("/"))` keeps
  `data-slot="breadcrumb-link"` and the hover colour on the button-styled link.

## Accessibility

The `<nav>` is labelled "breadcrumb"; separators and the ellipsis are hidden from assistive tech;
the current page carries `aria-current="page"` (and, as upstream, `role="link" aria-disabled="true"`).
Change the label with `.aria("label", "…")` for other languages.

## Differences from shadcn

- `asChild` is `.href()` (plain link) or `.apply(Button)`; any other element can take the
  `cn-breadcrumb-link` class and `data-slot` by hand.
- `Ellipsis` takes a `.label()` for its sr-only text (upstream hard-codes "More").
