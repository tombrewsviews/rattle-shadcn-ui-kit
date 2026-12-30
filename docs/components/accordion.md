# Accordion

A vertically stacked set of interactive headings that each reveal a section of content. Port of
shadcn/ui `accordion` (new-york-v4). **Port path B**: Radix markup (heading > button, region) with
the native `hidden="until-found"` on closed panels; `js/accordion.js` toggles items and drives
shadcn's `animate-accordion-down/up`.

```rust
use castanet::accordion::{Accordion, Item, Kind};

let item = Item::new().value("item-1").open(true);
Accordion::new().kind(Kind::Single).collapsible(true).render(&item.render(&[
    item.trigger().render(&text("Is it accessible?")),
    item.content().render(&text("Yes. It adheres to the WAI-ARIA design pattern.")),
].concat()));
```

## Parts

| shadcn | Castanet | Element | `data-slot` |
|---|---|---|---|
| `Accordion` | `accordion::Accordion` | `<div data-type data-orientation>` | `accordion` |
| `AccordionItem` | `accordion::Item` | `<div data-state data-value>` | `accordion-item` |
| (Radix `Header`) | rendered by `Trigger` | `<h3 class="flex">` | `accordion-header` |
| `AccordionTrigger` | `accordion::Trigger` | `<button aria-expanded>` + chevron | `accordion-trigger` |
| `AccordionContent` | `accordion::Content` | `<div role="region">` > padded `<div>` | `accordion-content` |

`Accordion`: `.kind(Kind::Single | Multiple)` (Radix `type`), `.collapsible(bool)` (single only;
multiple always collapses), `.orientation()` (arrow keys), `.disabled()`.
`Item`: `.value(v)`, `.open(bool)` (in `defaultValue`), `.disabled(bool)`, `.trigger()` /
`.content()` (preset parts). `Trigger`: `.open()`, `.disabled()`, `.heading(1..=6)` (default 3).
`Content`: `.open()`; `.class()` goes on the inner padded div (shadcn's `className` target),
`.id()` and other attributes on the region.

## Behaviour and keyboard (APG accordion)

- Click / Enter / Space: multiple flips the item; single opens it and closes the others. In a
  single accordion that is not collapsible the open item's trigger is `aria-disabled="true"`.
- ↓ ↑ (← → with `Orientation::Horizontal`) move between enabled triggers with wrapping; Home / End.
- Opening sets `--radix-accordion-content-height` to the content height, then `data-state=open`
  (accordion-down keyframes); closing animates back and re-hides the panel. Server-rendered open
  items don't animate on load (as Radix).
- Find-in-page (`beforematch`) opens the item. Event on the root: `castanet:value-change`
  (`detail.value`: string for single, array for multiple). API:
  `Castanet.accordion.open(item) / .close(item) / .toggle(item)`.
- The JS sets ids, `aria-controls`, `aria-labelledby` and `data-orientation` on every part.

## Differences from shadcn

- The header gets `data-slot="accordion-header"` and class `cn-accordion-header` (shadcn: `flex`).
- Closed panels use `hidden="until-found"` (searchable) instead of `hidden`.
- `<details>` was not used: it can't put the button inside a heading, which the APG pattern needs.
