# Table

A responsive table component. Port of shadcn/ui `table` (new-york-v4). **Port path A** (HTML + CSS).

```rust
use castanet::table::{Body, Caption, Cell, Footer, Head, Header, Row, Table};
use castanet::text;

Table::new().render(&[
    Caption::new().render(&text("A list of your recent invoices.")),
    Header::new().render(&Row::new().render(&[
        Head::new().render(&text("Invoice")), Head::new().render(&text("Amount"))].concat())),
    Body::new().render(&Row::new().selected(true).render(&[
        Cell::new().render(&text("INV001")), Cell::new().render(&text("$250.00"))].concat())),
].concat());
```

## Parts

| shadcn | Castanet | Element | `data-slot` |
|---|---|---|---|
| `Table` | `table::Table` | `<div>` › `<table>` | `table-container` › `table` |
| `TableHeader` | `table::Header` | `<thead>` | `table-header` |
| `TableBody` | `table::Body` | `<tbody>` | `table-body` |
| `TableFooter` | `table::Footer` | `<tfoot>` | `table-footer` |
| `TableRow` | `table::Row` | `<tr>` | `table-row` |
| `TableHead` | `table::Head` | `<th>` | `table-head` |
| `TableCell` | `table::Cell` | `<td>` | `table-cell` |
| `TableCaption` | `table::Caption` | `<caption>` | `table-caption` |

Builders: `Row::selected(bool)` (`data-state="selected"`, shadcn's data-table convention);
`Table::container_attr(k, v)` (Castanet extra: attributes on the scroll container); the common
`.id .class .attr .data .aria` on all (on `Table` they go on the `<table>`, as upstream).

Rows tint on hover, and while a menu inside them is open (`has-aria-expanded`). Cells don't wrap;
a wide table scrolls inside its container.

## Accessibility

- Add `.attr("scope", "col")` on header cells of complex tables.
- A horizontally scrolling table should be keyboard reachable:
  `.container_attr("tabindex", "0").container_attr("aria-label", "…")`.
- Selection: `data-state="selected"` is visual; the checkbox in the row carries the state.

## Differences from shadcn

- `Table::container_attr` is an addition (upstream's container takes no props).
- shadcn's data-table recipe (TanStack) is server-side here: render sort links or a form in the
  header and rows already sorted, filtered and paged. The demo page shows the full composition
  (toolbar, selection column, sort header, row actions menu, pager).
