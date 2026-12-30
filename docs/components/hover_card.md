# Hover Card

For sighted users to preview content available behind a link. Port of shadcn/ui `hover-card`
(new-york-v4). **Port path B:** the `popover` attribute (top layer) with `js/hover_card.js` for the
open/close delays, positioning (`Castanet.position`) and dismissal.

```rust
use castanet::button::{Button, Variant};
use castanet::hover_card::{Content, HoverCard, Trigger};
use castanet::text;

HoverCard::new().render(&[
    Trigger::new().apply(Button::new().variant(Variant::Link).href("/u/nextjs")).render(&text("@nextjs")),
    Content::new().render(&profile_html),
].concat());
```

In running text a `<div>` can't sit inside a `<p>`, so render the card after the paragraph and
point the link at it; several links may share one card:

```rust
let link = Trigger::new().href("/u/olivia").target("card-olivia").render(&text("@olivia"));
let card = HoverCard::new().render(&Content::new().id("card-olivia").render(&profile_html));
format!("<p>Reviewed by {}.</p>{}", link, card)
```

## Parts

| shadcn | Castanet | Element | `data-slot` | Builders |
|---|---|---|---|---|
| `HoverCard` | `hover_card::HoverCard` | `<div>` (`display: contents`) | `hover-card` | `.open_delay(ms)` (default 700), `.close_delay(ms)` (default 300) |
| `HoverCardTrigger` | `hover_card::Trigger` | `<a>` (as Radix), or `.apply(Button)` | `hover-card-trigger` (plain) | `.href(url)` (made safe), `.target(content id)` |
| `HoverCardContent` | `hover_card::Content` | `<div popover="manual">` | `hover-card-content` | `.side(Side)` (default bottom), `.align(Align)` (default center), `.side_offset(px)` (default 4), `.align_offset(px)` |
| Radix `HoverCard.Portal` | none | | | the top layer is the portal |

The content is `w-64` by default.

## Behaviour

As Radix HoverCard:

| Action | Result |
|---|---|
| mouse/pen enters the trigger, or the trigger gets focus | opens after `open_delay` (a plain `Trigger` is an `<a>`: give it `.href(url)`, or it takes no keyboard focus, as in Radix) |
| pointer leaves trigger and card, or the trigger loses focus | closes after `close_delay`; entering the card cancels it |
| Esc, a pointer press outside | closes at once |
| touch | ignored (a tap follows the link) |
| scroll / resize while open | follows the trigger (flip + clamp) |

Tabbable elements inside the card get `tabindex="-1"` (Radix does the same): the card is a preview
for pointer users, so anything essential must also be reachable on the page behind the link.
`data-state="open|closed"` on content and trigger drives shadcn's animate-in/out classes. Listeners
are delegated on the document, so triggers inserted later work without `Castanet.init`.

Events on the content: `castanet:open`, `castanet:close` (`detail.trigger`).

## Differences from shadcn

- `Trigger::target(id)` (a trigger outside the root, shared cards) is a Castanet addition, needed
  because server-rendered HTML can't portal the card out of a `<p>`.
- No `open` / `onOpenChange`; positioning options as for [Popover](popover.md).

## Shared helpers

`Castanet.floating` (`js/00-core.js`): show, animate out and hide, follow on scroll/resize; shared
with the popover, the tooltip and the menus.

