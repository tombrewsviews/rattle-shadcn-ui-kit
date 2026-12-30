# Collapsible

An interactive component which expands/collapses a panel. Port of shadcn/ui `collapsible`
(new-york-v4). **Port path B**: Radix markup with the native `hidden="until-found"` on closed
content (find-in-page finds and reveals it), toggled by `js/collapsible.js`.

```rust
use castanet::button::{Button, Size, Variant};
use castanet::collapsible::Collapsible;

let c = Collapsible::new().open(false);
c.render(&[
    c.trigger().apply(Button::new().variant(Variant::Ghost).size(Size::Icon)).render(&chevrons),
    c.content().render(&text("More")),
].concat());
```

## Parts

| shadcn | Castanet | Element | `data-slot` |
|---|---|---|---|
| `Collapsible` | `collapsible::Collapsible` | `<div data-state>` | `collapsible` |
| `CollapsibleTrigger` | `collapsible::Trigger` | `<button aria-expanded aria-controls>`, or `.apply(Button)` | `collapsible-trigger` |
| `CollapsibleContent` | `collapsible::Content` | `<div data-state hidden="until-found">` | `collapsible-content` |

`Collapsible`: `.open(bool)` (Radix `defaultOpen`), `.disabled(bool)`, `.trigger()` / `.content()`
(parts preset with the root's state). `Trigger`: `.open()`, `.disabled()`, `.target(id)` (control
content by id, from anywhere), `.apply(Button)` (`asChild`), `.attributes()` (the behaviour as
attribute pairs, for parts other than `Button`, e.g. `sidebar::MenuButton`). `Content`: `.open()`.

## Behaviour

A trigger toggles the content of its closest `Collapsible`, or the one it names with
`aria-controls`. `data-state="open|closed"` is set on the root, trigger(s) and content;
`--radix-collapsible-content-height/-width` are set as Radix does. The `beforematch` event
(find-in-page) opens it. Events on the root: `castanet:open`, `castanet:close`. API:
`Castanet.collapsible.open(el) / .close(el) / .toggle(el)`. The JS sets missing ids and
`aria-controls`.

## Differences from shadcn

- Closed content uses `hidden="until-found"` instead of Radix's `hidden` (searchable).
- shadcn's collapsible has no classes, so there is no open/close animation (the height variable is
  set for apps that add one).
