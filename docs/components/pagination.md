# Pagination

Pagination with page navigation, next and previous links. Port of shadcn/ui `pagination`
(new-york-v4). **Port path A** (server-rendered links, no script).

```rust
use castanet::pagination as pg;
use castanet::text;

pg::Pagination::new().render(&pg::Content::new().render(&[
    pg::Item::new().render(&pg::Previous::new().href("?page=1").render()),
    pg::Item::new().render(&pg::Link::new().href("?page=1").render(&text("1"))),
    pg::Item::new().render(&pg::Link::new().href("?page=2").active(true).render(&text("2"))),
    pg::Item::new().render(&pg::Link::new().href("?page=3").render(&text("3"))),
    pg::Item::new().render(&pg::Ellipsis::new().render()),
    pg::Item::new().render(&pg::Next::new().href("?page=3").render()),
].concat()));
```

## Parts

| shadcn | Castanet | Element | `data-slot` | Builders |
|---|---|---|---|---|
| `Pagination` | `Pagination` | `<nav role="navigation" aria-label="pagination">` | `pagination` | |
| `PaginationContent` | `Content` | `<ul>` | `pagination-content` | |
| `PaginationItem` | `Item` | `<li>` | `pagination-item` | |
| `PaginationLink` | `Link` | `<a class="cn-button …" data-variant data-size>` | `pagination-link` | `.href(url)`, `.active(bool)` (`isActive`), `.size(button::Size)` (default `Icon`), `.disabled(bool)` |
| `PaginationPrevious` | `Previous` | a `default`-size `Link`: chevron + "Previous" | `pagination-link` | `.href`, `.label(text)`, `.disabled(bool)`, common builders |
| `PaginationNext` | `Next` | a `default`-size `Link`: "Next" + chevron | `pagination-link` | as `Previous` |
| `PaginationEllipsis` | `Ellipsis` | `<span aria-hidden="true">` (36px box, icon + sr-only "More pages") | `pagination-ellipsis` | `.label(text)`; `render()` |

`Link` uses shadcn's `buttonVariants`: `data-variant="outline"` when active, `ghost` otherwise, and
the size you pass (`Size::Icon` = 36px square). Active links get `aria-current="page"` and
`data-active="true"`. The Previous/Next labels are hidden below the `sm` breakpoint, as upstream; the
`aria-label`s ("Go to previous page" / "Go to next page") stay (override with `.aria("label", …)`).

## Accessibility

A `<nav>` landmark labelled "pagination"; the current page is `aria-current="page"`; the ellipsis is
`aria-hidden`. Translate the labels with `.label()` and `.aria("label", …)`, and the landmark with
`Pagination::new().aria("label", …)`.

## Differences from shadcn

- Castanet extra: `.disabled(true)` on `Link` / `Previous` / `Next` drops the `href` and sets
  `aria-disabled="true"` + `tabindex="-1"` (shown dimmed by the button CSS). Upstream leaves the
  first/last page to the app.
- Castanet extra: `.label()` on `Previous` / `Next` / `Ellipsis` for translated text.
- shadcn merges Previous/Next's `gap-1 px-2.5 sm:pl-2.5` over the button size with tailwind-merge,
  which keeps the size's `has-[>svg]:px-3`. Here the rule is a doubled class
  (`.cn-pagination-link.cn-pagination-previous`), plus the `sm:` padding repeated under `:has(> svg)`
  so it outranks the button's `has-[>svg]:px-3`. The computed padding is upstream's: 12px on both
  sides below `sm`, then 10px on the chevron side (left for Previous, right for Next).
